-- ============================================================
-- VIDA ORGANIZADA — Schema inicial
-- Sistema multi-usuário com grupos compartilhados
-- ============================================================

-- ============================================================
-- 1. PROFILES (estende auth.users)
-- ============================================================
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text,
  email text,
  avatar_url text,
  created_at timestamptz default now() not null
);

-- Trigger: cria perfil automaticamente ao registrar usuário
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  insert into public.profiles (id, full_name, email)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'full_name', split_part(new.email, '@', 1)),
    new.email
  );
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ============================================================
-- 2. GROUPS
-- ============================================================
create table public.groups (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  description text,
  owner_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz default now() not null
);

-- ============================================================
-- 3. GROUP MEMBERS
-- ============================================================
create type group_role as enum ('owner', 'admin', 'member');

create table public.group_members (
  group_id uuid not null references public.groups(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  role group_role default 'member' not null,
  created_at timestamptz default now() not null,
  primary key (group_id, user_id)
);

-- Trigger: ao criar grupo, owner vira membro automaticamente
create or replace function public.add_owner_as_member()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  insert into public.group_members (group_id, user_id, role)
  values (new.id, new.owner_id, 'owner');
  return new;
end;
$$;

create trigger on_group_created
  after insert on public.groups
  for each row execute function public.add_owner_as_member();

-- ============================================================
-- 4. GROUP INVITES (convidar por email)
-- ============================================================
create type invite_status as enum ('pending', 'accepted', 'declined');

create table public.group_invites (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups(id) on delete cascade,
  email text not null,
  invited_by uuid not null references public.profiles(id) on delete cascade,
  status invite_status default 'pending' not null,
  created_at timestamptz default now() not null,
  unique (group_id, email)
);

-- ============================================================
-- 5. TASKS
-- ============================================================
create type task_status as enum ('todo', 'doing', 'done');
create type task_scope as enum ('daily', 'weekly', 'monthly');
create type task_priority as enum ('low', 'medium', 'high');

create table public.tasks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  group_id uuid references public.groups(id) on delete set null,
  title text not null,
  description text,
  status task_status default 'todo' not null,
  scope task_scope default 'daily' not null,
  priority task_priority default 'medium' not null,
  due_date date,
  completed_at timestamptz,
  position int default 0 not null,
  created_at timestamptz default now() not null
);

create index tasks_user_idx on public.tasks(user_id);
create index tasks_group_idx on public.tasks(group_id);
create index tasks_scope_idx on public.tasks(scope);

-- Auto-set completed_at quando status muda para done
create or replace function public.set_task_completed_at()
returns trigger
language plpgsql
as $$
begin
  if new.status = 'done' and (old.status is null or old.status <> 'done') then
    new.completed_at = now();
  elsif new.status <> 'done' then
    new.completed_at = null;
  end if;
  return new;
end;
$$;

create trigger task_completed_at_trigger
  before insert or update on public.tasks
  for each row execute function public.set_task_completed_at();

-- ============================================================
-- 6. TRANSACTIONS (financeiro)
-- ============================================================
create type transaction_type as enum ('income', 'expense');

create table public.transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  group_id uuid references public.groups(id) on delete set null,
  type transaction_type not null,
  amount numeric(12,2) not null check (amount > 0),
  category text not null,
  description text,
  date date default current_date not null,
  created_at timestamptz default now() not null
);

create index transactions_user_idx on public.transactions(user_id);
create index transactions_group_idx on public.transactions(group_id);
create index transactions_date_idx on public.transactions(date desc);

-- ============================================================
-- 7. HELPER FUNCTION: usuário é membro do grupo?
-- ============================================================
create or replace function public.is_group_member(_group_id uuid, _user_id uuid)
returns boolean
language sql
security definer
stable
set search_path = public
as $$
  select exists (
    select 1 from public.group_members
    where group_id = _group_id and user_id = _user_id
  );
$$;

-- ============================================================
-- 8. ROW LEVEL SECURITY
-- ============================================================

alter table public.profiles enable row level security;
alter table public.groups enable row level security;
alter table public.group_members enable row level security;
alter table public.group_invites enable row level security;
alter table public.tasks enable row level security;
alter table public.transactions enable row level security;

-- ----- profiles -----
-- Todo usuário autenticado pode ver perfis (necessário para mostrar nomes de membros)
create policy "profiles_select_authenticated"
  on public.profiles for select
  to authenticated
  using (true);

create policy "profiles_update_self"
  on public.profiles for update
  to authenticated
  using (auth.uid() = id)
  with check (auth.uid() = id);

-- ----- groups -----
create policy "groups_select_members"
  on public.groups for select
  to authenticated
  using (public.is_group_member(id, auth.uid()));

create policy "groups_insert_authenticated"
  on public.groups for insert
  to authenticated
  with check (owner_id = auth.uid());

create policy "groups_update_owner"
  on public.groups for update
  to authenticated
  using (owner_id = auth.uid())
  with check (owner_id = auth.uid());

create policy "groups_delete_owner"
  on public.groups for delete
  to authenticated
  using (owner_id = auth.uid());

-- ----- group_members -----
create policy "group_members_select_members"
  on public.group_members for select
  to authenticated
  using (public.is_group_member(group_id, auth.uid()));

create policy "group_members_insert_owner_or_self"
  on public.group_members for insert
  to authenticated
  with check (
    -- O próprio usuário aceitando um convite OU owner adicionando alguém
    user_id = auth.uid()
    or exists (
      select 1 from public.groups
      where id = group_id and owner_id = auth.uid()
    )
  );

create policy "group_members_delete_owner_or_self"
  on public.group_members for delete
  to authenticated
  using (
    user_id = auth.uid()
    or exists (
      select 1 from public.groups
      where id = group_id and owner_id = auth.uid()
    )
  );

-- ----- group_invites -----
create policy "invites_select_member_or_invited"
  on public.group_invites for select
  to authenticated
  using (
    public.is_group_member(group_id, auth.uid())
    or email = (select email from public.profiles where id = auth.uid())
  );

create policy "invites_insert_member"
  on public.group_invites for insert
  to authenticated
  with check (public.is_group_member(group_id, auth.uid()) and invited_by = auth.uid());

create policy "invites_update_invited"
  on public.group_invites for update
  to authenticated
  using (email = (select email from public.profiles where id = auth.uid()))
  with check (email = (select email from public.profiles where id = auth.uid()));

create policy "invites_delete_member"
  on public.group_invites for delete
  to authenticated
  using (public.is_group_member(group_id, auth.uid()));

-- ----- tasks -----
-- Vê: tarefas próprias OU de qualquer membro do mesmo grupo
create policy "tasks_select_self_or_group"
  on public.tasks for select
  to authenticated
  using (
    user_id = auth.uid()
    or (group_id is not null and public.is_group_member(group_id, auth.uid()))
  );

-- Insere: apenas para si mesmo
create policy "tasks_insert_self"
  on public.tasks for insert
  to authenticated
  with check (
    user_id = auth.uid()
    and (group_id is null or public.is_group_member(group_id, auth.uid()))
  );

-- Atualiza/deleta: apenas suas próprias tarefas
create policy "tasks_update_self"
  on public.tasks for update
  to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

create policy "tasks_delete_self"
  on public.tasks for delete
  to authenticated
  using (user_id = auth.uid());

-- ----- transactions -----
create policy "transactions_select_self_or_group"
  on public.transactions for select
  to authenticated
  using (
    user_id = auth.uid()
    or (group_id is not null and public.is_group_member(group_id, auth.uid()))
  );

create policy "transactions_insert_self"
  on public.transactions for insert
  to authenticated
  with check (
    user_id = auth.uid()
    and (group_id is null or public.is_group_member(group_id, auth.uid()))
  );

create policy "transactions_update_self"
  on public.transactions for update
  to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

create policy "transactions_delete_self"
  on public.transactions for delete
  to authenticated
  using (user_id = auth.uid());

-- ============================================================
-- 9. REALTIME (opcional — habilita updates ao vivo)
-- ============================================================
alter publication supabase_realtime add table public.tasks;
alter publication supabase_realtime add table public.transactions;
alter publication supabase_realtime add table public.group_members;
