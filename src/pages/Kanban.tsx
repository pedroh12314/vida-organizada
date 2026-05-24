import { useMemo, useState } from "react"
import {
  DndContext,
  type DragEndEvent,
  DragOverlay,
  type DragStartEvent,
  PointerSensor,
  useSensor,
  useSensors,
  closestCenter,
} from "@dnd-kit/core"
import { Plus, Users, User } from "lucide-react"
import { toast } from "sonner"
import { useAuth } from "@/contexts/AuthContext"
import { useGroup } from "@/contexts/GroupContext"
import { useTasks } from "@/hooks/useTasks"
import type { Task, TaskStatus } from "@/lib/db-types"
import { Button } from "@/components/ui/button"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import PageHeader from "@/components/layout/PageHeader"
import { TaskDialog } from "@/components/kanban/TaskDialog"
import { TaskCard } from "@/components/kanban/TaskCard"
import { KanbanColumn } from "@/components/kanban/KanbanColumn"

const COLUMNS: { id: TaskStatus; title: string }[] = [
  { id: "todo", title: "A Fazer" },
  { id: "doing", title: "Fazendo" },
  { id: "done", title: "Concluído" },
]

export default function Kanban() {
  const { user } = useAuth()
  const { activeGroup } = useGroup()
  const [view, setView] = useState<"self" | "all">("self")
  const tasks = useTasks({ scope: "daily", visibility: view })

  const [dialogOpen, setDialogOpen] = useState(false)
  const [editing, setEditing] = useState<Task | null>(null)
  const [defaultStatus, setDefaultStatus] = useState<TaskStatus>("todo")
  const [activeTask, setActiveTask] = useState<Task | null>(null)

  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 5 } }))

  const grouped = useMemo(() => {
    const all = tasks.data ?? []
    return COLUMNS.reduce<Record<TaskStatus, Task[]>>(
      (acc, col) => {
        acc[col.id] = all.filter((t) => t.status === col.id)
        return acc
      },
      { todo: [], doing: [], done: [] }
    )
  }, [tasks.data])

  function onDragStart(e: DragStartEvent) {
    const t = (tasks.data ?? []).find((x) => x.id === e.active.id)
    setActiveTask(t ?? null)
  }

  async function onDragEnd(e: DragEndEvent) {
    setActiveTask(null)
    const { active, over } = e
    if (!over) return

    const task = (tasks.data ?? []).find((t) => t.id === active.id)
    if (!task) return

    if (task.user_id !== user?.id) {
      toast.error("Você só pode mover suas próprias tarefas")
      return
    }

    // Soltou sobre uma coluna OU sobre outro card
    const overData = over.data.current
    const overTask = (tasks.data ?? []).find((t) => t.id === over.id)
    const newStatus: TaskStatus = (overData?.status as TaskStatus) ?? overTask?.status ?? task.status

    if (newStatus === task.status) return

    await tasks.update.mutateAsync({ id: task.id, status: newStatus })
  }

  function openNew(status: TaskStatus) {
    setEditing(null)
    setDefaultStatus(status)
    setDialogOpen(true)
  }

  function openEdit(task: Task) {
    setEditing(task)
    setDialogOpen(true)
  }

  return (
    <div className="flex h-full flex-col">
      <PageHeader
        title="Tarefas diárias"
        description="Arraste entre as colunas para atualizar o status"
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
            <Button onClick={() => openNew("todo")}>
              <Plus className="h-4 w-4" />
              Nova tarefa
            </Button>
          </>
        }
      />

      <div className="flex-1 min-h-0">
        <DndContext sensors={sensors} collisionDetection={closestCenter} onDragStart={onDragStart} onDragEnd={onDragEnd}>
          <div className="flex h-full gap-4 overflow-x-auto pb-2">
            {COLUMNS.map((col) => (
              <KanbanColumn
                key={col.id}
                status={col.id}
                title={col.title}
                tasks={grouped[col.id]}
                currentUserId={view === "all" ? user?.id : undefined}
                onAdd={() => openNew(col.id)}
                onCardClick={openEdit}
              />
            ))}
          </div>
          <DragOverlay>
            {activeTask && (
              <div className="rotate-2 opacity-95">
                <TaskCard task={activeTask} />
              </div>
            )}
          </DragOverlay>
        </DndContext>
      </div>

      <TaskDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        initial={editing ?? undefined}
        defaultScope="daily"
        defaultStatus={defaultStatus}
        onSave={async (data) => {
          if (editing) {
            await tasks.update.mutateAsync({ id: editing.id, ...data })
            toast.success("Tarefa atualizada")
          } else {
            await tasks.create.mutateAsync(data)
            toast.success("Tarefa criada")
          }
        }}
        onDelete={
          editing
            ? async () => {
                await tasks.remove.mutateAsync(editing.id)
                toast.success("Tarefa excluída")
              }
            : undefined
        }
      />
    </div>
  )
}
