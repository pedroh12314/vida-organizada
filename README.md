# Vida Organizada

App pessoal para gestão de **tarefas (Kanban)**, **metas semanais/mensais** e **finanças** — com suporte a **grupos compartilhados** onde cada membro lança suas próprias métricas mas todos veem as dos outros.

## Stack

- **React 19** + **TypeScript** + **Vite**
- **TailwindCSS v3** + componentes estilo **shadcn/ui**
- **Supabase** (Auth + Postgres com RLS + Realtime)
- **React Router** + **TanStack Query**
- **dnd-kit** (Kanban drag-and-drop)
- **Recharts** (gráficos financeiros)
- **Sonner** (toasts) + **lucide-react** (ícones)

## Recursos

- **Dashboard** — visão geral de tarefas e saldo do mês; quando em grupo, mostra a produtividade e o saldo de cada membro
- **Kanban diário** — colunas *A Fazer / Fazendo / Concluído* com arrastar e soltar
- **Planejamento** — metas/tarefas semanais e mensais com barra de progresso
- **Financeiro** — entradas e saídas, gráfico de fluxo diário e despesas por categoria
- **Grupos** — convide por email, gerencie membros, alterne entre o contexto pessoal e cada grupo
- **Tema claro/escuro** com troca persistida

## Setup

### 1. Pré-requisitos

- Node.js ≥ 18
- Conta gratuita no [Supabase](https://supabase.com/)

### 2. Criar projeto no Supabase

1. Acesse o dashboard do Supabase e crie um novo projeto.
2. Anote a **URL do projeto** e a **anon key** (Settings → API → Project URL e `anon`/`public`).
3. Em **Authentication → Providers**, mantenha **Email** habilitado. Para testar sem confirmação de email, desabilite *Confirm email* em **Authentication → Sign In / Up**.

### 3. Rodar a migration

No painel do Supabase abra o **SQL Editor**, cole todo o conteúdo de [`supabase/migrations/0001_initial_schema.sql`](supabase/migrations/0001_initial_schema.sql) e execute. Isso cria:

- Tabelas: `profiles`, `groups`, `group_members`, `group_invites`, `tasks`, `transactions`
- Triggers: criação automática de perfil ao registrar e do owner como membro do grupo
- **Row Level Security** completa: cada usuário só edita suas próprias linhas, mas vê dados dos membros do mesmo grupo
- Realtime habilitado nas tabelas principais

### 4. Configurar o frontend

```bash
cp .env.example .env
```

Edite `.env` com os valores do seu projeto:

```env
VITE_SUPABASE_URL=https://xxxxx.supabase.co
VITE_SUPABASE_ANON_KEY=eyJhbGciOi...
```

### 5. Instalar e rodar

```bash
npm install
npm run dev
```

Abra http://localhost:5173.

## Fluxo de uso

1. **Criar conta** em `/signup` (apenas email + senha).
2. Comece a usar o modo **pessoal** — tarefas e transações sem grupo ficam visíveis só para você.
3. Quando quiser compartilhar, vá em **Grupos** → *Novo grupo*.
4. Dentro do grupo, clique em **Convidar** e digite o email da pessoa. Ao logar com esse email, ela verá o convite pendente na própria tela de grupos.
5. Use o seletor no topo da barra lateral para alternar entre **Pessoal** e cada grupo. Tudo que você criar enquanto um grupo está ativo fica vinculado a ele.
6. Nas páginas de **Kanban**, **Planejamento** e **Financeiro** use o toggle **Minhas / Do grupo** para alternar entre só os seus lançamentos ou os de todos os membros.

## Modelo de permissões (RLS)

- **Visualização**: você vê seus próprios dados + os dados de qualquer pessoa que esteja em um grupo do qual você participa.
- **Edição/exclusão**: cada pessoa só pode alterar seus próprios lançamentos.
- **Gestão de grupo**: apenas o *owner* pode excluir o grupo ou remover membros. Membros podem sair a qualquer momento.

## Build de produção

```bash
npm run build
```

Os arquivos ficam em `dist/`. Hospede em qualquer estática (Vercel, Netlify, Cloudflare Pages).

## Estrutura

```
src/
├── components/
│   ├── ui/             # shadcn — Button, Card, Dialog, Select, etc.
│   ├── layout/         # Sidebar, TopBar, AppLayout, ProtectedRoute
│   ├── kanban/         # TaskCard, KanbanColumn, TaskDialog
│   ├── finance/        # TransactionDialog
│   └── groups/         # CreateGroupDialog, InviteDialog
├── contexts/           # AuthContext, GroupContext
├── hooks/              # useTasks, useTransactions, useInvites
├── lib/                # supabase client, utils, db-types
└── pages/              # Dashboard, Kanban, Planning, Finance, Groups, Login, Signup
supabase/
└── migrations/
    └── 0001_initial_schema.sql
```
