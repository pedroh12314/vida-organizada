import { useMemo, useState } from "react"
import { ArrowDownRight, ArrowUpRight, Plus, Trash2, User, Users, Wallet } from "lucide-react"
import { format, parseISO, startOfMonth, endOfMonth, eachDayOfInterval, isSameDay } from "date-fns"
import { ptBR } from "date-fns/locale"
import {
  Area,
  AreaChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  PieChart,
  Pie,
  Cell,
} from "recharts"
import { toast } from "sonner"
import { useAuth } from "@/contexts/AuthContext"
import { useGroup } from "@/contexts/GroupContext"
import { useTransactions } from "@/hooks/useTransactions"
import type { Transaction } from "@/lib/db-types"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { formatCurrency, initials } from "@/lib/utils"
import PageHeader from "@/components/layout/PageHeader"
import { TransactionDialog } from "@/components/finance/TransactionDialog"

const PIE_COLORS = ["#8b5cf6", "#06b6d4", "#f59e0b", "#10b981", "#ef4444", "#6366f1", "#ec4899", "#84cc16"]

export default function Finance() {
  const { user } = useAuth()
  const { activeGroup } = useGroup()
  const [view, setView] = useState<"self" | "all">("self")
  const [dialogOpen, setDialogOpen] = useState(false)
  const [defaultType, setDefaultType] = useState<"income" | "expense">("expense")
  const transactions = useTransactions(view)

  const list = transactions.data ?? []
  const now = new Date()
  const monthStart = startOfMonth(now)
  const monthEnd = endOfMonth(now)

  const monthList = useMemo(
    () => list.filter((t) => {
      const d = parseISO(t.date)
      return d >= monthStart && d <= monthEnd
    }),
    [list, monthStart, monthEnd]
  )

  const totals = useMemo(() => {
    const income = monthList.filter((t) => t.type === "income").reduce((a, t) => a + Number(t.amount), 0)
    const expense = monthList.filter((t) => t.type === "expense").reduce((a, t) => a + Number(t.amount), 0)
    return { income, expense, balance: income - expense }
  }, [monthList])

  // Série diária acumulada para o gráfico
  const chartData = useMemo(() => {
    const days = eachDayOfInterval({ start: monthStart, end: monthEnd })
    let acc = 0
    return days.map((d) => {
      const dayTx = monthList.filter((t) => isSameDay(parseISO(t.date), d))
      const dayIn = dayTx.filter((t) => t.type === "income").reduce((a, t) => a + Number(t.amount), 0)
      const dayOut = dayTx.filter((t) => t.type === "expense").reduce((a, t) => a + Number(t.amount), 0)
      acc += dayIn - dayOut
      return {
        day: format(d, "dd/MM"),
        entradas: dayIn,
        saidas: dayOut,
        saldo: acc,
      }
    })
  }, [monthList, monthStart, monthEnd])

  // Categorias de despesa
  const expenseByCategory = useMemo(() => {
    const map = new Map<string, number>()
    monthList
      .filter((t) => t.type === "expense")
      .forEach((t) => {
        map.set(t.category, (map.get(t.category) ?? 0) + Number(t.amount))
      })
    return Array.from(map.entries())
      .map(([name, value]) => ({ name, value }))
      .sort((a, b) => b.value - a.value)
  }, [monthList])

  function openNew(type: "income" | "expense") {
    setDefaultType(type)
    setDialogOpen(true)
  }

  return (
    <div>
      <PageHeader
        title="Financeiro"
        description={`${format(now, "MMMM yyyy", { locale: ptBR })}`}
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
            <Button variant="outline" onClick={() => openNew("income")} className="border-success/40 text-success hover:bg-success/10 hover:text-success">
              <ArrowUpRight className="h-4 w-4" />
              Entrada
            </Button>
            <Button variant="outline" onClick={() => openNew("expense")} className="border-destructive/40 text-destructive hover:bg-destructive/10 hover:text-destructive">
              <ArrowDownRight className="h-4 w-4" />
              Saída
            </Button>
          </>
        }
      />

      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Entradas</CardTitle>
            <ArrowUpRight className="h-4 w-4 text-success" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-success">{formatCurrency(totals.income)}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Saídas</CardTitle>
            <ArrowDownRight className="h-4 w-4 text-destructive" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-destructive">{formatCurrency(totals.expense)}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Saldo do mês</CardTitle>
            <Wallet className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className={`text-2xl font-bold ${totals.balance >= 0 ? "text-success" : "text-destructive"}`}>
              {formatCurrency(totals.balance)}
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="mt-6 grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Fluxo diário</CardTitle>
            <CardDescription>Entradas, saídas e saldo acumulado ao longo do mês</CardDescription>
          </CardHeader>
          <CardContent className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={chartData}>
                <defs>
                  <linearGradient id="colorIn" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="hsl(var(--success))" stopOpacity={0.4} />
                    <stop offset="95%" stopColor="hsl(var(--success))" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="colorOut" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="hsl(var(--destructive))" stopOpacity={0.4} />
                    <stop offset="95%" stopColor="hsl(var(--destructive))" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                <XAxis dataKey="day" stroke="hsl(var(--muted-foreground))" fontSize={11} />
                <YAxis stroke="hsl(var(--muted-foreground))" fontSize={11} tickFormatter={(v) => `R$${v}`} />
                <Tooltip
                  contentStyle={{
                    background: "hsl(var(--popover))",
                    border: "1px solid hsl(var(--border))",
                    borderRadius: 8,
                    fontSize: 12,
                  }}
                  formatter={(v) => formatCurrency(Number(v))}
                />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Area type="monotone" dataKey="entradas" stroke="hsl(var(--success))" fill="url(#colorIn)" strokeWidth={2} />
                <Area type="monotone" dataKey="saidas" stroke="hsl(var(--destructive))" fill="url(#colorOut)" strokeWidth={2} />
              </AreaChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Despesas por categoria</CardTitle>
            <CardDescription>Onde foi o seu dinheiro</CardDescription>
          </CardHeader>
          <CardContent className="h-72">
            {expenseByCategory.length === 0 ? (
              <div className="flex h-full items-center justify-center text-sm text-muted-foreground">
                Sem despesas no mês
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={expenseByCategory}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={50}
                    outerRadius={85}
                    paddingAngle={2}
                  >
                    {expenseByCategory.map((_, i) => (
                      <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip
                    contentStyle={{
                      background: "hsl(var(--popover))",
                      border: "1px solid hsl(var(--border))",
                      borderRadius: 8,
                      fontSize: 12,
                    }}
                    formatter={(v) => formatCurrency(Number(v))}
                  />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                </PieChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>
      </div>

      <Card className="mt-6">
        <CardHeader>
          <CardTitle>Transações recentes</CardTitle>
          <CardDescription>Últimos lançamentos do {view === "all" ? "grupo" : "seu histórico"}</CardDescription>
        </CardHeader>
        <CardContent>
          {list.length === 0 ? (
            <div className="flex flex-col items-center gap-2 py-8 text-center">
              <p className="text-sm text-muted-foreground">Nenhuma transação ainda</p>
              <Button variant="outline" size="sm" onClick={() => openNew("expense")}>
                <Plus className="h-4 w-4" />
                Adicionar primeira
              </Button>
            </div>
          ) : (
            <div className="divide-y">
              {list.slice(0, 30).map((t) => (
                <TransactionRow
                  key={t.id}
                  tx={t}
                  isMine={t.user_id === user?.id}
                  onDelete={() => {
                    if (confirm("Excluir esta transação?")) transactions.remove.mutate(t.id)
                  }}
                />
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <TransactionDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        defaultType={defaultType}
        onSave={async (data) => {
          await transactions.create.mutateAsync(data)
          toast.success(data.type === "income" ? "Entrada registrada" : "Saída registrada")
        }}
      />
    </div>
  )
}

function TransactionRow({ tx, isMine, onDelete }: { tx: Transaction; isMine: boolean; onDelete: () => void }) {
  const isIncome = tx.type === "income"
  return (
    <div className="group flex items-center gap-3 py-3">
      <div
        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${
          isIncome ? "bg-success/10 text-success" : "bg-destructive/10 text-destructive"
        }`}
      >
        {isIncome ? <ArrowUpRight className="h-4 w-4" /> : <ArrowDownRight className="h-4 w-4" />}
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <p className="truncate text-sm font-medium">{tx.category}</p>
          {tx.profile && (
            <Avatar className="h-5 w-5">
              <AvatarFallback className="text-[9px]">{initials(tx.profile.full_name)}</AvatarFallback>
            </Avatar>
          )}
        </div>
        {tx.description && (
          <p className="line-clamp-1 text-xs text-muted-foreground">{tx.description}</p>
        )}
      </div>
      <div className="text-right">
        <p className={`text-sm font-semibold ${isIncome ? "text-success" : "text-destructive"}`}>
          {isIncome ? "+" : "-"} {formatCurrency(Number(tx.amount))}
        </p>
        <p className="text-xs text-muted-foreground">{format(parseISO(tx.date), "dd MMM", { locale: ptBR })}</p>
      </div>
      {isMine && (
        <Button variant="ghost" size="icon" className="h-7 w-7 opacity-0 group-hover:opacity-100" onClick={onDelete}>
          <Trash2 className="h-3.5 w-3.5" />
        </Button>
      )}
    </div>
  )
}
