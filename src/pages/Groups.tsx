import { useState } from "react"
import { Crown, LogOut, Mail, Plus, Trash2, UserPlus, Users } from "lucide-react"
import { toast } from "sonner"
import { supabase } from "@/lib/supabase"
import { useAuth } from "@/contexts/AuthContext"
import { useGroup } from "@/contexts/GroupContext"
import { usePendingInvites } from "@/hooks/useInvites"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { Badge } from "@/components/ui/badge"
import { initials } from "@/lib/utils"
import PageHeader from "@/components/layout/PageHeader"
import { CreateGroupDialog } from "@/components/groups/CreateGroupDialog"
import { InviteDialog } from "@/components/groups/InviteDialog"

export default function Groups() {
  const { user } = useAuth()
  const { groups, activeGroup, members, setActiveGroup, refreshGroups } = useGroup()
  const invites = usePendingInvites()
  const [createOpen, setCreateOpen] = useState(false)
  const [inviteOpen, setInviteOpen] = useState(false)

  async function deleteGroup(id: string) {
    if (!confirm("Excluir este grupo? Tarefas e transações vinculadas ficarão sem grupo.")) return
    const { error } = await supabase.from("groups").delete().eq("id", id)
    if (error) {
      toast.error("Falha", { description: error.message })
      return
    }
    toast.success("Grupo excluído")
    if (activeGroup?.id === id) setActiveGroup(null)
    refreshGroups()
  }

  async function removeMember(groupId: string, userId: string) {
    if (!confirm("Remover este membro do grupo?")) return
    const { error } = await supabase
      .from("group_members")
      .delete()
      .eq("group_id", groupId)
      .eq("user_id", userId)
    if (error) {
      toast.error("Falha", { description: error.message })
      return
    }
    toast.success("Membro removido")
    refreshGroups()
  }

  async function leaveGroup(groupId: string) {
    if (!confirm("Sair deste grupo?")) return
    const { error } = await supabase
      .from("group_members")
      .delete()
      .eq("group_id", groupId)
      .eq("user_id", user!.id)
    if (error) {
      toast.error("Falha", { description: error.message })
      return
    }
    toast.success("Você saiu do grupo")
    refreshGroups()
  }

  const isOwner = activeGroup?.owner_id === user?.id
  const pendingInvites = invites.data ?? []

  return (
    <div>
      <PageHeader
        title="Grupos"
        description="Compartilhe tarefas e finanças com outras pessoas"
        actions={
          <Button onClick={() => setCreateOpen(true)}>
            <Plus className="h-4 w-4" />
            Novo grupo
          </Button>
        }
      />

      {pendingInvites.length > 0 && (
        <Card className="mb-6 border-primary/30 bg-primary/5">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Mail className="h-5 w-5" />
              Convites pendentes
            </CardTitle>
            <CardDescription>Aceite para começar a colaborar</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2">
            {pendingInvites.map((inv) => (
              <div key={inv.id} className="flex items-center justify-between gap-3 rounded-lg border bg-background p-3">
                <div>
                  <p className="font-medium">{inv.group?.name ?? "Grupo"}</p>
                  {inv.group?.description && (
                    <p className="text-xs text-muted-foreground">{inv.group.description}</p>
                  )}
                </div>
                <div className="flex gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={async () => {
                      await invites.decline.mutateAsync(inv)
                      toast.success("Convite recusado")
                    }}
                  >
                    Recusar
                  </Button>
                  <Button
                    size="sm"
                    onClick={async () => {
                      await invites.accept.mutateAsync(inv)
                      await refreshGroups()
                      toast.success(`Bem-vindo ao ${inv.group?.name}!`)
                    }}
                  >
                    Aceitar
                  </Button>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-1">
          <CardHeader>
            <CardTitle>Seus grupos</CardTitle>
            <CardDescription>{groups.length} {groups.length === 1 ? "grupo" : "grupos"}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2">
            {groups.length === 0 ? (
              <div className="rounded-lg border border-dashed p-6 text-center">
                <Users className="mx-auto mb-2 h-8 w-8 text-muted-foreground" />
                <p className="text-sm text-muted-foreground">Você ainda não tem grupos</p>
                <Button variant="outline" size="sm" className="mt-3" onClick={() => setCreateOpen(true)}>
                  <Plus className="h-4 w-4" />
                  Criar primeiro grupo
                </Button>
              </div>
            ) : (
              groups.map((g) => (
                <button
                  key={g.id}
                  onClick={() => setActiveGroup(g)}
                  className={`group flex w-full items-center justify-between rounded-lg border p-3 text-left transition-all hover:border-foreground/30 ${
                    activeGroup?.id === g.id ? "border-primary/50 bg-primary/5" : ""
                  }`}
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <p className="truncate font-medium">{g.name}</p>
                      {g.owner_id === user?.id && (
                        <Crown className="h-3.5 w-3.5 text-warning" />
                      )}
                    </div>
                    {g.description && (
                      <p className="line-clamp-1 text-xs text-muted-foreground">{g.description}</p>
                    )}
                  </div>
                </button>
              ))
            )}
          </CardContent>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader>
            <div className="flex items-center justify-between">
              <div>
                <CardTitle>{activeGroup ? activeGroup.name : "Nenhum grupo selecionado"}</CardTitle>
                <CardDescription>
                  {activeGroup ? `${members.length} ${members.length === 1 ? "membro" : "membros"}` : "Selecione um grupo na lista ao lado"}
                </CardDescription>
              </div>
              {activeGroup && (
                <div className="flex gap-2">
                  <Button variant="outline" size="sm" onClick={() => setInviteOpen(true)}>
                    <UserPlus className="h-4 w-4" />
                    Convidar
                  </Button>
                  {isOwner ? (
                    <Button variant="destructive" size="sm" onClick={() => deleteGroup(activeGroup.id)}>
                      <Trash2 className="h-4 w-4" />
                      Excluir
                    </Button>
                  ) : (
                    <Button variant="outline" size="sm" onClick={() => leaveGroup(activeGroup.id)}>
                      <LogOut className="h-4 w-4" />
                      Sair
                    </Button>
                  )}
                </div>
              )}
            </div>
          </CardHeader>
          <CardContent>
            {!activeGroup ? (
              <div className="flex flex-col items-center gap-2 py-12 text-center">
                <Users className="h-12 w-12 text-muted-foreground/40" />
                <p className="text-sm text-muted-foreground">Crie ou selecione um grupo para começar</p>
              </div>
            ) : (
              <div className="space-y-2">
                {members.map((m) => (
                  <div key={m.user_id} className="flex items-center justify-between rounded-lg border p-3">
                    <div className="flex items-center gap-3">
                      <Avatar>
                        <AvatarFallback>{initials(m.profile?.full_name)}</AvatarFallback>
                      </Avatar>
                      <div>
                        <div className="flex items-center gap-2">
                          <p className="font-medium">{m.profile?.full_name ?? "Usuário"}</p>
                          {m.role === "owner" && <Badge variant="secondary" className="text-[10px]">dono</Badge>}
                          {m.user_id === user?.id && <Badge variant="outline" className="text-[10px]">você</Badge>}
                        </div>
                        <p className="text-xs text-muted-foreground">{m.profile?.email}</p>
                      </div>
                    </div>
                    {isOwner && m.user_id !== user?.id && (
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8 text-destructive hover:text-destructive"
                        onClick={() => removeMember(activeGroup.id, m.user_id)}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <CreateGroupDialog open={createOpen} onOpenChange={setCreateOpen} />
      {activeGroup && (
        <InviteDialog open={inviteOpen} onOpenChange={setInviteOpen} group={activeGroup} />
      )}
    </div>
  )
}
