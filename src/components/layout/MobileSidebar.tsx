import { Dialog, DialogContent } from "@/components/ui/dialog"
import { NavLink } from "react-router-dom"
import {
  LayoutDashboard,
  Kanban,
  CalendarRange,
  Wallet,
  Users,
  Sparkles,
} from "lucide-react"
import { cn } from "@/lib/utils"
import { GroupSwitcher } from "./GroupSwitcher"

const navItems = [
  { to: "/", label: "Dashboard", icon: LayoutDashboard, end: true },
  { to: "/kanban", label: "Tarefas (Kanban)", icon: Kanban },
  { to: "/planejamento", label: "Planejamento", icon: CalendarRange },
  { to: "/financeiro", label: "Financeiro", icon: Wallet },
  { to: "/grupos", label: "Grupos", icon: Users },
]

export function MobileSidebar({
  open,
  onOpenChange,
}: {
  open: boolean
  onOpenChange: (v: boolean) => void
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-xs gap-0 p-0 sm:rounded-lg">
        <div className="flex h-16 items-center gap-2 border-b px-4">
          <div className="flex h-8 w-8 items-center justify-center rounded-md bg-primary text-primary-foreground">
            <Sparkles className="h-4 w-4" />
          </div>
          <span className="font-semibold tracking-tight">Vida Organizada</span>
        </div>
        <div className="border-b p-3">
          <GroupSwitcher />
        </div>
        <nav className="space-y-1 p-3">
          {navItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              onClick={() => onOpenChange(false)}
              className={({ isActive }) =>
                cn(
                  "flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors",
                  isActive
                    ? "bg-accent text-accent-foreground"
                    : "text-foreground/80 hover:bg-accent"
                )
              }
            >
              <item.icon className="h-4 w-4" />
              {item.label}
            </NavLink>
          ))}
        </nav>
      </DialogContent>
    </Dialog>
  )
}
