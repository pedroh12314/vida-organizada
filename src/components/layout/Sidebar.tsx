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

export default function Sidebar() {
  return (
    <aside className="hidden md:flex w-64 shrink-0 flex-col border-r border-sidebar-border bg-sidebar text-sidebar-foreground">
      <div className="flex h-16 items-center gap-2 border-b border-sidebar-border px-4">
        <div className="flex h-8 w-8 items-center justify-center rounded-md bg-primary text-primary-foreground">
          <Sparkles className="h-4 w-4" />
        </div>
        <span className="font-semibold tracking-tight">Vida Organizada</span>
      </div>

      <div className="border-b border-sidebar-border p-3">
        <GroupSwitcher />
      </div>

      <nav className="flex-1 space-y-1 p-3">
        {navItems.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.end}
            className={({ isActive }) =>
              cn(
                "flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors",
                isActive
                  ? "bg-sidebar-accent text-sidebar-accent-foreground"
                  : "text-sidebar-foreground/80 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
              )
            }
          >
            <item.icon className="h-4 w-4" />
            {item.label}
          </NavLink>
        ))}
      </nav>

      <div className="border-t border-sidebar-border p-3 text-xs text-muted-foreground">
        v1.0 · feito com cuidado
      </div>
    </aside>
  )
}
