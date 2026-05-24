import { useSortable } from "@dnd-kit/sortable"
import { CSS } from "@dnd-kit/utilities"
import { CalendarDays, GripVertical } from "lucide-react"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { Badge } from "@/components/ui/badge"
import { cn, formatDate, initials } from "@/lib/utils"
import type { Task } from "@/lib/db-types"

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

export function TaskCard({
  task,
  onClick,
  highlight = false,
}: {
  task: Task
  onClick?: () => void
  /** Quando a tarefa não é do usuário (visualização de membro do grupo) */
  highlight?: boolean
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: task.id,
    data: { task },
  })

  const style = {
    transform: CSS.Translate.toString(transform),
    transition,
  }

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={cn(
        "group flex cursor-pointer flex-col gap-2 rounded-md border bg-card p-3 shadow-sm hover:border-foreground/20 hover:shadow-md transition-all",
        isDragging && "opacity-50",
        highlight && "border-l-4 border-l-primary/60"
      )}
      onClick={onClick}
    >
      <div className="flex items-start justify-between gap-2">
        <p className="text-sm font-medium leading-tight">{task.title}</p>
        <button
          {...attributes}
          {...listeners}
          onClick={(e) => e.stopPropagation()}
          className="opacity-0 transition-opacity group-hover:opacity-100"
          aria-label="Arrastar"
        >
          <GripVertical className="h-4 w-4 text-muted-foreground" />
        </button>
      </div>

      {task.description && (
        <p className="line-clamp-2 text-xs text-muted-foreground">{task.description}</p>
      )}

      <div className="flex flex-wrap items-center gap-2 text-xs">
        <Badge variant={priorityVariants[task.priority]} className="text-[10px]">
          {priorityLabels[task.priority]}
        </Badge>
        {task.due_date && (
          <div className="flex items-center gap-1 text-muted-foreground">
            <CalendarDays className="h-3 w-3" />
            {formatDate(task.due_date)}
          </div>
        )}
        {task.profile && (
          <div className="ml-auto flex items-center gap-1">
            <Avatar className="h-5 w-5">
              <AvatarFallback className="text-[9px]">{initials(task.profile.full_name)}</AvatarFallback>
            </Avatar>
          </div>
        )}
      </div>
    </div>
  )
}
