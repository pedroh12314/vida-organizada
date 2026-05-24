import { useMemo } from "react"
import { CheckCircle2, ListTodo, TrendingDown, TrendingUp, Wallet } from "lucide-react"
import { format, startOfWeek, endOfWeek, startOfMonth, endOfMonth, isWithinInterval } from "date-fns"
import { ptBR } from "date-fns/locale"
import { useAuth } from "@/contexts/AuthContext"
import { useGroup } from "@/contexts/GroupContext"
import { useTasks } from "@/hooks/useTasks"
import { useTransactions } from "@/hooks/useTransactions"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { Progress } from "@/components/ui/progress"
import { Badge } from "@/components/ui/badge"
import { formatCurrency, initials } from "@/lib/utils"
import PageHeader from "@/components/layout/PageHeader"

export default function Dashboard() {
  const { profile } = useAuth()
  const { activeGroup, members } = useGroup()
  const tasks = useTasks()
  const transactions = useTransactions()

  const allTasks = tasks.data ?? []
  const allTx = transactions.data ?? []

  const now = new Date()
  const weekStart = startOfWeek(now, { weekStartsOn: 1 })
  const weekEnd = endOfWeek(now, { weekStartsOn: 1 })
  const monthStart = startOfMonth(now)
  const monthEnd = endOfMonth(now)

  const stats = useMemo(() => {
    const myTasks = allTasks.filter((t) => t.user_id === profile?.id)
    const myDone = myTasks.filter((t) => t.status === "done")
    const myOpen = myTasks.filter((t) => t.status !== "done")
    const total = myTasks.length || 1

    const monthIncome = allTx
      .filter((t) => t.user_id === profile?.id && t.type === "income" && isWithinInterval(new Date(t.date), { start: monthStart, end: monthEnd }))
      .reduce((acc, t) => acc + Number(t.amount), 0)
    const monthExpense = allTx
      .filter((t) => t.user_id === profile?.id && t.type === "expense" && isWithinInterval(new Date(t.date), { start: monthStart, end: monthEnd }))
      .reduce((acc, t) => acc + Number(t.amount), 0)

    return {
      myDone: myDone.length,
      myOpen: myOpen.length,
      myDonePct: Math.round((myDone.length / total) * 100),
      monthIncome,
      monthExpense,
      monthBalance: monthIncome - monthExpense,
    }
  }, [allTasks, allTx, profile, monthStart, monthEnd])

  const groupStats = useMemo(() => {
    if (!activeGroup) return []
    return members.map((m) => {
      const memberTasks = allTasks.filter((t) => t.user_id === m.user_id)
      const doneWeek = memberTasks.filter(
        (t) => t.status === "done" && t.completed_at && isWithinInterval(new Date(t.completed_at), { start: weekStart, end: weekEnd })
      ).length
      const open = memberTasks.filter((t) => t.status !== "done").length

      const memberTx = allTx.filter((t) => t.user_id === m.user_id)
      const monthIn = memberTx
        .filter((t) => t.type === "income" && isWithinInterval(new Date(t.date), { start: monthStart, end: monthEnd }))
        .reduce((acc, t) => acc + Number(t.amount), 0)
      const monthOut = memberTx
        .filter((t) => t.type === "expense" && isWithinInterval(new Date(t.date), { start: monthStart, end: monthEnd }))
        .reduce((acc, t) => acc + Number(t.amount), 0)

      return {
        userId: m.user_id,
        name: m.profile?.full_name ?? "Usuário",
        email: m.profile?.email ?? "",
        role: m.role,
        doneWeek,
        open,
        balance: monthIn - monthOut,
      }
    })
  }, [activeGroup, members, allTasks, allTx, weekStart, weekEnd, monthStart, monthEnd])

  return (
    <div>
      <PageHeader
        title="Dashboard"
        description={
          activeGroup
            ? `Visão geral do grupo ${activeGroup.name} · ${format(now, "EEEE, dd MMM", { locale: ptBR })}`
            : `Sua visão pessoal · ${format(now, "EEEE, dd MMM", { locale: ptBR })}`
        }
      />

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Tarefas concluídas</CardTitle>
            <CheckCircle2 className="h-4 w-4 text-success" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.myDone}</div>
            <p className="text-xs text-muted-foreground">{stats.myDonePct}% do total</p>
            <Progress value={stats.myDonePct} className="mt-3 h-1.5" />
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Em aberto</CardTitle>
            <ListTodo className="h-4 w-4 text-warning" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.myOpen}</div>
            <p className="text-xs text-muted-foreground">tarefas pendentes</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Entradas (mês)</CardTitle>
            <TrendingUp className="h-4 w-4 text-success" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-success">{formatCurrency(stats.monthIncome)}</div>
            <p className="text-xs text-muted-foreground">{format(now, "MMMM yyyy", { locale: ptBR })}</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Saldo</CardTitle>
            <Wallet className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className={`text-2xl font-bold ${stats.monthBalance >= 0 ? "text-success" : "text-destructive"}`}>
              {formatCurrency(stats.monthBalance)}
            </div>
            <p className="text-xs text-muted-foreground">
              <TrendingDown className="mr-1 inline h-3 w-3" />
              {formatCurrency(stats.monthExpense)} em despesas
            </p>
          </CardContent>
        </Card>
      </div>

      {activeGroup && groupStats.length > 0 && (
        <Card className="mt-6">
          <CardHeader>
            <CardTitle>Membros do grupo</CardTitle>
            <CardDescription>Tarefas concluídas na semana e saldo do mês de cada um</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {groupStats.map((m) => (
                <div
                  key={m.userId}
                  className="flex items-center justify-between rounded-lg border bg-background/60 p-3 hover:bg-accent/30 transition-colors"
                >
                  <div className="flex items-center gap-3">
                    <Avatar>
                      <AvatarFallback>{initials(m.name)}</AvatarFallback>
                    </Avatar>
                    <div>
                      <div className="flex items-center gap-2">
                        <p className="font-medium">{m.name}</p>
                        {m.role === "owner" && <Badge variant="secondary" className="text-[10px]">dono</Badge>}
                        {m.userId === profile?.id && <Badge variant="outline" className="text-[10px]">você</Badge>}
                      </div>
                      <p className="text-xs text-muted-foreground">{m.email}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-4 text-right">
                    <div>
                      <p className="text-xs text-muted-foreground">Semana</p>
                      <p className="font-semibold">
                        <span className="text-success">{m.doneWeek}</span>{" "}
                        <span className="text-xs text-muted-foreground">/ {m.open + m.doneWeek}</span>
                      </p>
                    </div>
                    <div>
                      <p className="text-xs text-muted-foreground">Saldo mês</p>
                      <p className={`font-semibold ${m.balance >= 0 ? "text-success" : "text-destructive"}`}>
                        {formatCurrency(m.balance)}
                      </p>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  )
}
