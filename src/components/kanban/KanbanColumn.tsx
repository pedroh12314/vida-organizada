import { useDroppable } from "@dnd-kit/core"
import { SortableContext, verticalListSortingStrategy } from "@dnd-kit/sortable"
import { Plus } from "lucide-react"
import { Button } from "@/components/ui/button"
import type { Task, TaskStatus } from "@/lib/db-types"
import { TaskCard } from "./TaskCard"
import { cn } from "@/lib/utils"

interface Props {
  status: TaskStatus
  title: string
  tasks: Task[]
  currentUserId?: string
  onAdd?: () => void
  onCardClick: (task: Task) => void
}

const colors: Record<TaskStatus, string> = {
  todo: "before:bg-muted-foreground/40",
  doing: "before:bg-warning",
  done: "before:bg-success",
}

export function KanbanColumn({ status, title, tasks, currentUserId, onAdd, onCardClick }: Props) {
  const { setNodeRef, isOver } = useDroppable({ id: status, data: { status } })

  return (
    <div className="flex h-full min-h-0 w-72 shrink-0 flex-col rounded-lg border bg-muted/30">
      <div className={cn(
        "flex items-center justify-between border-b px-3 py-2.5 relative before:absolute before:left-0 before:top-0 before:h-full before:w-1 before:rounded-l-lg",
        colors[status]
      )}>
        <div className="flex items-center gap-2">
          <h3 className="text-sm font-semibold">{title}</h3>
          <span className="rounded-full bg-background px-1.5 text-xs text-muted-foreground">{tasks.length}</span>
        </div>
        {onAdd && (
          <Button variant="ghost" size="icon" className="h-7 w-7" onClick={onAdd}>
            <Plus className="h-4 w-4" />
          </Button>
        )}
      </div>

      <div
        ref={setNodeRef}
        className={cn(
          "flex-1 overflow-y-auto p-2 space-y-2 transition-colors",
          isOver && "bg-accent/20"
        )}
      >
        <SortableContext items={tasks.map((t) => t.id)} strategy={verticalListSortingStrategy}>
          {tasks.map((task) => (
            <TaskCard
              key={task.id}
              task={task}
              onClick={() => onCardClick(task)}
              highlight={currentUserId !== undefined && task.user_id !== currentUserId}
            />
          ))}
        </SortableContext>
        {tasks.length === 0 && (
          <div className="flex h-24 items-center justify-center rounded-md border border-dashed text-xs text-muted-foreground">
            Sem tarefas
          </div>
        )}
      </div>
    </div>
  )
}
