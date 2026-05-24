import { useMemo, useState, type ReactNode } from "react"
import { CheckCircle2, Circle, Loader2, Plus, Trash2, Users, User } from "lucide-react"
import { format, startOfWeek, endOfWeek, startOfMonth, endOfMonth } from "date-fns"
import { ptBR } from "date-fns/locale"
import { toast } from "sonner"
import { useAuth } from "@/contexts/AuthContext"
import { useGroup } from "@/contexts/GroupContext"
import { useTasks } from "@/hooks/useTasks"
import type { Task, TaskScope, TaskStatus } from "@/lib/db-types"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Badge } from "@/components/ui/badge"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { cn, formatDate, initials } from "@/lib/utils"
import PageHeader from "@/components/layout/PageHeader"
import { TaskDialog } from "@/components/kanban/TaskDialog"

const priorityVariants: Record<Task["priority"], "secondary" | "warning" | "destructive"> = {
  low: "secondary",
  medium: "warning",
  high: "destructive",
}
const priorityLabels: Record<Task["priority"], string> = {
  low: "Baixa",
  medium: "Média",
  high: "Alta",
}

const statusIcons: Record<TaskStatus, ReactNode> = {
  todo: <Circle className="h-4 w-4 text-muted-foreground" />,
  doing: <Loader2 className="h-4 w-4 text-warning animate-spin" />,
  done: <CheckCircle2 className="h-4 w-4 text-success" />,
}

export default function Planning() {
  const [scope, setScope] = useState<TaskScope>("weekly")
  const [view, setView] = useState<"self" | "all">("self")
  const { user } = useAuth()
  const { activeGroup } = useGroup()
  const tasks = useTasks({ scope, visibility: view })

  const [dialogOpen, setDialogOpen] = useState(false)
  const [editing, setEditing] = useState<Task | null>(null)

  const periodLabel = useMemo(() => {
    const now = new Date()
    if (scope === "weekly") {
      const start = startOfWeek(now, { weekStartsOn: 1 })
      const end = endOfWeek(now, { weekStartsOn: 1 })
      return `${format(start, "dd MMM", { locale: ptBR })} – ${format(end, "dd MMM", { locale: ptBR })}`
    }
    const start = startOfMonth(now)
    const end = endOfMonth(now)
    return `${format(start, "dd MMM", { locale: ptBR })} – ${format(end, "dd MMM", { locale: ptBR })}`
  }, [scope])

  const list = tasks.data ?? []
  const total = list.length
  const done = list.filter((t) => t.status === "done").length
  const progress = total ? Math.round((done / total) * 100) : 0

  function toggleStatus(t: Task) {
    if (t.user_id !== user?.id) {
      toast.error("Você só pode atualizar suas próprias tarefas")
      return
    }
    const next: TaskStatus = t.status === "done" ? "todo" : "done"
    tasks.update.mutate({ id: t.id, status: next })
  }

  return (
    <div>
      <PageHeader
        title="Planejamento"
        description={`${scope === "weekly" ? "Semana" : "Mês"} · ${periodLabel}`}
        actions={
          <>
            {activeGroup && (
              <Tabs value={view} onValueChange={(v) => setView(v as "self" | "all")}>
                <TabsList>
                  <TabsTrigger value="self">
                    <User className="mr-1 h-3.5 w-3.5" />
                    Minhas
                  </TabsTrigger>
                  <TabsTrigger value="all">
                    <Users className="mr-1 h-3.5 w-3.5" />
                    Do grupo
                  </TabsTrigger>
                </TabsList>
              </Tabs>
            )}
            <Button onClick={() => { setEditing(null); setDialogOpen(true) }}>
              <Plus className="h-4 w-4" />
              Nova meta
            </Button>
          </>
        }
      />

      <Tabs value={scope} onValueChange={(v) => setScope(v as TaskScope)} className="mb-6">
        <TabsList>
          <TabsTrigger value="weekly">Semana</TabsTrigger>
          <TabsTrigger value="monthly">Mês</TabsTrigger>
        </TabsList>
      </Tabs>

      <div className="grid gap-4 md:grid-cols-3">
        <Card className="md:col-span-1">
          <CardHeader>
            <CardTitle>Progresso</CardTitle>
            <CardDescription>Período atual</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="flex items-end gap-2">
              <span className="text-4xl font-bold">{progress}%</span>
              <span className="pb-1.5 text-sm text-muted-foreground">
                {done}/{total} concluídas
              </span>
            </div>
            <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-muted">
              <div
                className="h-full bg-success transition-all duration-500"
                style={{ width: `${progress}%` }}
              />
            </div>
          </CardContent>
        </Card>

        <Card className="md:col-span-2">
          <CardHeader>
            <CardTitle>Metas e tarefas</CardTitle>
            <CardDescription>
              {scope === "weekly" ? "Objetivos da semana" : "Objetivos do mês"}
            </CardDescription>
          </CardHeader>
          <CardContent>
            {tasks.isLoading ? (
              <p className="text-sm text-muted-foreground">Carregando...</p>
            ) : list.length === 0 ? (
              <div className="flex flex-col items-center gap-2 py-8 text-center">
                <p className="text-sm text-muted-foreground">Nenhuma meta cadastrada</p>
                <Button variant="outline" size="sm" onClick={() => { setEditing(null); setDialogOpen(true) }}>
                  <Plus className="h-4 w-4" />
                  Adicionar primeira meta
                </Button>
              </div>
            ) : (
              <div className="space-y-2">
                {list.map((t) => (
                  <div
                    key={t.id}
                    className={cn(
                      "group flex items-center gap-3 rounded-lg border p-3 transition-all hover:border-foreground/20",
                      t.status === "done" && "opacity-60",
                      view === "all" && t.user_id !== user?.id && "border-l-4 border-l-primary/60"
                    )}
                  >
                    <button
                      onClick={() => toggleStatus(t)}
                      className="shrink-0"
                      aria-label="Alternar status"
                    >
                      {statusIcons[t.status]}
                    </button>
                    <button
                      onClick={() => { setEditing(t); setDialogOpen(true) }}
                      className="min-w-0 flex-1 text-left"
                    >
                      <p className={cn("text-sm font-medium", t.status === "done" && "line-through")}>
                        {t.title}
                      </p>
                      {t.description && (
                        <p className="line-clamp-1 text-xs text-muted-foreground">{t.description}</p>
                      )}
                    </button>
                    <div className="flex items-center gap-2">
                      {t.due_date && (
                        <span className="hidden text-xs text-muted-foreground sm:inline">
                          {formatDate(t.due_date)}
                        </span>
                      )}
                      <Badge variant={priorityVariants[t.priority]} className="text-[10px]">
                        {priorityLabels[t.priority]}
                      </Badge>
                      {t.profile && view === "all" && (
                        <Avatar className="h-6 w-6">
                          <AvatarFallback className="text-[9px]">{initials(t.profile.full_name)}</AvatarFallback>
                        </Avatar>
                      )}
                      {t.user_id === user?.id && (
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-7 w-7 opacity-0 group-hover:opacity-100"
                          onClick={() => {
                            if (confirm("Excluir esta meta?")) tasks.remove.mutate(t.id)
                          }}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <TaskDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        initial={editing ?? undefined}
        defaultScope={scope}
        onSave={async (data) => {
          if (editing) {
            await tasks.update.mutateAsync({ id: editing.id, ...data })
            toast.success("Meta atualizada")
          } else {
            await tasks.create.mutateAsync(data)
            toast.success("Meta criada")
          }
        }}
        onDelete={editing ? async () => {
          await tasks.remove.mutateAsync(editing.id)
          toast.success("Meta excluída")
        } : undefined}
      />
    </div>
  )
}
