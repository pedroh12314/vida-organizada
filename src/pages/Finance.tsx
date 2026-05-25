import { useMemo, useState } from "react"
import { ArrowDownRight, ArrowUpRight, Plus, Search, Trash2, Upload, User, Users, Wallet } from "lucide-react"
import { format, parseISO, endOfMonth, eachDayOfInterval, isSameDay } from "date-fns"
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Input } from "@/components/ui/input"
import { formatCurrency, initials } from "@/lib/utils"
import PageHeader from "@/components/layout/PageHeader"
import { TransactionDialog } from "@/components/finance/TransactionDialog"
import { ImportStatementDialog } from "@/components/finance/ImportStatementDialog"
import { TransactionsListDialog } from "@/components/finance/TransactionsListDialog"

const PIE_COLORS = ["#8b5cf6", "#06b6d4", "#f59e0b", "#10b981", "#ef4444", "#6366f1", "#ec4899", "#84cc16"]

type Period = "all" | { year: number; month: number }

function periodToKey(p: Period): string {
  return p === "all" ? "all" : `${p.year}-${p.month}`
}

function keyToPeriod(k: string): Period {
  if (k === "all") return "all"
  const [y, m] = k.split("-").map(Number)
  return { year: y, month: m }
}

export default function Finance() {
  const { user } = useAuth()
  const { activeGroup } = useGroup()
  const [view, setView] = useState<"self" | "all">("self")
  const [dialogOpen, setDialogOpen] = useState(false)
  const [importOpen, setImportOpen] = useState(false)
  const [defaultType, setDefaultType] = useState<"income" | "expense">("expense")
  const [period, setPeriod] = useState<Period>(() => {
    const now = new Date()
    return { year: now.getFullYear(), month: now.getMonth() }
  })
  const [categoryDialog, setCategoryDialog] = useState<string | null>(null)
  const [dayDialog, setDayDialog] = useState<{ iso: string; label: string } | null>(null)

  // Filtros da lista de transações do período
  const [txTypeFilter, setTxTypeFilter] = useState<"all" | "income" | "expense">("all")
  const [txCategoryFilter, setTxCategoryFilter] = useState<string>("all")
  const [txPaymentFilter, setTxPaymentFilter] = useState<string>("all")
  const [txNameQuery, setTxNameQuery] = useState("")

  const transactions = useTransactions(view)
  const list = transactions.data ?? []

  // Meses disponíveis derivados das transações (+ mês atual sempre presente)
  const availableMonths = useMemo(() => {
    const set = new Map<string, { year: number; month: number }>()
    list.forEach((t) => {
      const d = parseISO(t.date)
      const key = `${d.getFullYear()}-${d.getMonth()}`
      set.set(key, { year: d.getFullYear(), month: d.getMonth() })
    })
    const now = new Date()
    set.set(`${now.getFullYear()}-${now.getMonth()}`, {
      year: now.getFullYear(),
      month: now.getMonth(),
    })
    return Array.from(set.values()).sort((a, b) => b.year - a.year || b.month - a.month)
  }, [list])

  const isAllPeriod = period === "all"

  const periodList = useMemo(() => {
    if (period === "all") return list
    const start = new Date(period.year, period.month, 1)
    const end = endOfMonth(start)
    return list.filter((t) => {
      const d = parseISO(t.date)
      return d >= start && d <= end
    })
  }, [list, period])

  const periodLabel = useMemo(() => {
    if (period === "all") return "Todo o histórico"
    return format(new Date(period.year, period.month, 1), "MMMM yyyy", { locale: ptBR })
  }, [period])

  const totals = useMemo(() => {
    const income = periodList
      .filter((t) => t.type === "income")
      .reduce((a, t) => a + Number(t.amount), 0)
    const expense = periodList
      .filter((t) => t.type === "expense")
      .reduce((a, t) => a + Number(t.amount), 0)
    return { income, expense, balance: income - expense }
  }, [periodList])

  // Série para o gráfico: diária se mês específico, mensal se "todos"
  const chartData = useMemo(() => {
    if (period === "all") {
      const groups = new Map<string, { entradas: number; saidas: number; iso: string }>()
      periodList.forEach((t) => {
        const d = parseISO(t.date)
        const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`
        const cur = groups.get(iso) ?? { entradas: 0, saidas: 0, iso }
        if (t.type === "income") cur.entradas += Number(t.amount)
        else cur.saidas += Number(t.amount)
        groups.set(iso, cur)
      })
      return Array.from(groups.values())
        .sort((a, b) => (a.iso < b.iso ? -1 : 1))
        .map((g) => ({
          day: format(parseISO(g.iso + "-01"), "MMM/yy", { locale: ptBR }),
          iso: g.iso,
          entradas: g.entradas,
          saidas: g.saidas,
        }))
    }
    const start = new Date(period.year, period.month, 1)
    const end = endOfMonth(start)
    const days = eachDayOfInterval({ start, end })
    let acc = 0
    return days.map((d) => {
      const dayTx = periodList.filter((t) => isSameDay(parseISO(t.date), d))
      const dayIn = dayTx
        .filter((t) => t.type === "income")
        .reduce((a, t) => a + Number(t.amount), 0)
      const dayOut = dayTx
        .filter((t) => t.type === "expense")
        .reduce((a, t) => a + Number(t.amount), 0)
      acc += dayIn - dayOut
      return {
        day: format(d, "dd/MM"),
        iso: format(d, "yyyy-MM-dd"),
        entradas: dayIn,
        saidas: dayOut,
        saldo: acc,
      }
    })
  }, [periodList, period])

  const expenseByCategory = useMemo(() => {
    const map = new Map<string, number>()
    periodList
      .filter((t) => t.type === "expense")
      .forEach((t) => {
        map.set(t.category, (map.get(t.category) ?? 0) + Number(t.amount))
      })
    return Array.from(map.entries())
      .map(([name, value]) => ({ name, value }))
      .sort((a, b) => b.value - a.value)
  }, [periodList])

  // Categorias e formas de pagamento únicas presentes no período
  const txCategoryOptions = useMemo(() => {
    const set = new Set<string>()
    periodList.forEach((t) => t.category && set.add(t.category))
    return Array.from(set).sort()
  }, [periodList])

  const txPaymentOptions = useMemo(() => {
    const set = new Set<string>()
    periodList.forEach((t) => t.payment_method && set.add(t.payment_method))
    return Array.from(set).sort()
  }, [periodList])

  // Lista da seção "Transações do período" com filtros aplicados
  const filteredPeriodList = useMemo(() => {
    const q = txNameQuery.trim().toLowerCase()
    return periodList.filter((t) => {
      if (txTypeFilter !== "all" && t.type !== txTypeFilter) return false
      if (txCategoryFilter !== "all" && t.category !== txCategoryFilter) return false
      if (txPaymentFilter !== "all" && (t.payment_method ?? "") !== txPaymentFilter) return false
      if (q) {
        const hay = `${t.description ?? ""} ${t.category} ${t.payment_method ?? ""}`.toLowerCase()
        if (!hay.includes(q)) return false
      }
      return true
    })
  }, [periodList, txTypeFilter, txCategoryFilter, txPaymentFilter, txNameQuery])

  // Listas para os popups
  const categoryDialogTx = useMemo(() => {
    if (!categoryDialog) return []
    return periodList.filter((t) => t.type === "expense" && t.category === categoryDialog)
  }, [periodList, categoryDialog])

  const dayDialogTx = useMemo(() => {
    if (!dayDialog) return []
    if (isAllPeriod) {
      // iso = "YYYY-MM" — todas transações desse mês
      return periodList.filter((t) => t.date.startsWith(dayDialog.iso))
    }
    return periodList.filter((t) => t.date === dayDialog.iso)
  }, [periodList, dayDialog, isAllPeriod])

  function openNew(type: "income" | "expense") {
    setDefaultType(type)
    setDialogOpen(true)
  }

  return (
    <div>
      <PageHeader
        title="Financeiro"
        description={periodLabel}
        actions={
          <>
            <Select
              value={periodToKey(period)}
              onValueChange={(v) => setPeriod(keyToPeriod(v))}
            >
              <SelectTrigger className="w-[180px]">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todo o histórico</SelectItem>
                {availableMonths.map((m) => {
                  const k = `${m.year}-${m.month}`
                  return (
                    <SelectItem key={k} value={k}>
                      {format(new Date(m.year, m.month, 1), "MMMM yyyy", { locale: ptBR })}
                    </SelectItem>
                  )
                })}
              </SelectContent>
            </Select>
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
            <Button variant="outline" onClick={() => setImportOpen(true)}>
              <Upload className="h-4 w-4" />
              Importar extrato
            </Button>
            <Button
              variant="outline"
              onClick={() => openNew("income")}
              className="border-success/40 text-success hover:bg-success/10 hover:text-success"
            >
              <ArrowUpRight className="h-4 w-4" />
              Entrada
            </Button>
            <Button
              variant="outline"
              onClick={() => openNew("expense")}
              className="border-destructive/40 text-destructive hover:bg-destructive/10 hover:text-destructive"
            >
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
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Saldo do período
            </CardTitle>
            <Wallet className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div
              className={`text-2xl font-bold ${
                totals.balance >= 0 ? "text-success" : "text-destructive"
              }`}
            >
              {formatCurrency(totals.balance)}
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="mt-6 grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>{isAllPeriod ? "Fluxo mensal" : "Fluxo diário"}</CardTitle>
            <CardDescription>
              {isAllPeriod
                ? "Entradas e saídas mês a mês — clique numa barra pra ver o detalhe"
                : "Entradas e saídas dia a dia — clique num ponto pra ver o detalhe"}
            </CardDescription>
          </CardHeader>
          <CardContent className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart
                data={chartData}
                onClick={(state) => {
                  // recharts 3.x devolve activeTooltipIndex como string ("9"), não number
                  const idx = Number(state?.activeTooltipIndex)
                  if (!Number.isInteger(idx) || idx < 0) return
                  const row = chartData[idx]
                  if (row?.iso) setDayDialog({ iso: row.iso, label: row.day })
                }}
                style={{ cursor: "pointer" }}
              >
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
                <YAxis
                  stroke="hsl(var(--muted-foreground))"
                  fontSize={11}
                  tickFormatter={(v) => `R$${v}`}
                />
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
                <Area
                  type="monotone"
                  dataKey="entradas"
                  stroke="hsl(var(--success))"
                  fill="url(#colorIn)"
                  strokeWidth={2}
                  activeDot={{ r: 6, style: { cursor: "pointer" } }}
                />
                <Area
                  type="monotone"
                  dataKey="saidas"
                  stroke="hsl(var(--destructive))"
                  fill="url(#colorOut)"
                  strokeWidth={2}
                  activeDot={{ r: 6, style: { cursor: "pointer" } }}
                />
              </AreaChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Despesas por categoria</CardTitle>
            <CardDescription>
              {expenseByCategory.length === 0
                ? "Onde foi o seu dinheiro"
                : "Clique numa fatia para ver os lançamentos"}
            </CardDescription>
          </CardHeader>
          <CardContent className="h-72">
            {expenseByCategory.length === 0 ? (
              <div className="flex h-full items-center justify-center text-sm text-muted-foreground">
                Sem despesas no período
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
                    onClick={(data) => {
                      const name = data?.name ?? data?.payload?.name
                      if (name != null) setCategoryDialog(String(name))
                    }}
                    style={{ cursor: "pointer" }}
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
          <CardTitle>Transações do período</CardTitle>
          <CardDescription>
            {filteredPeriodList.length} de {periodList.length}{" "}
            {periodList.length === 1 ? "lançamento" : "lançamentos"} —{" "}
            {view === "all" ? "todo o grupo" : "seu histórico"}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {periodList.length === 0 ? (
            <div className="flex flex-col items-center gap-2 py-8 text-center">
              <p className="text-sm text-muted-foreground">Nenhuma transação no período</p>
              <Button variant="outline" size="sm" onClick={() => openNew("expense")}>
                <Plus className="h-4 w-4" />
                Adicionar
              </Button>
            </div>
          ) : (
            <>
              <div className="flex flex-wrap items-center gap-2">
                <Tabs
                  value={txTypeFilter}
                  onValueChange={(v) => setTxTypeFilter(v as typeof txTypeFilter)}
                >
                  <TabsList>
                    <TabsTrigger value="all">Todas</TabsTrigger>
                    <TabsTrigger value="income">Entradas</TabsTrigger>
                    <TabsTrigger value="expense">Saídas</TabsTrigger>
                  </TabsList>
                </Tabs>

                <Select value={txCategoryFilter} onValueChange={setTxCategoryFilter}>
                  <SelectTrigger className="h-9 w-[170px]">
                    <SelectValue placeholder="Categoria" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Todas categorias</SelectItem>
                    {txCategoryOptions.map((c) => (
                      <SelectItem key={c} value={c}>
                        {c}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>

                <Select value={txPaymentFilter} onValueChange={setTxPaymentFilter}>
                  <SelectTrigger className="h-9 w-[170px]">
                    <SelectValue placeholder="Pagamento" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Todas formas</SelectItem>
                    {txPaymentOptions.map((p) => (
                      <SelectItem key={p} value={p}>
                        {p}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>

                <div className="relative min-w-[200px] flex-1">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    value={txNameQuery}
                    onChange={(e) => setTxNameQuery(e.target.value)}
                    placeholder="Buscar por nome..."
                    className="h-9 pl-9"
                  />
                </div>

                {(txTypeFilter !== "all" ||
                  txCategoryFilter !== "all" ||
                  txPaymentFilter !== "all" ||
                  txNameQuery) && (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      setTxTypeFilter("all")
                      setTxCategoryFilter("all")
                      setTxPaymentFilter("all")
                      setTxNameQuery("")
                    }}
                  >
                    Limpar
                  </Button>
                )}
              </div>

              {filteredPeriodList.length === 0 ? (
                <p className="py-8 text-center text-sm text-muted-foreground">
                  Nenhuma transação com esses filtros.
                </p>
              ) : (
                <div className="max-h-[480px] divide-y overflow-y-auto pr-1">
                  {filteredPeriodList.map((t) => (
                    <TransactionRow
                      key={t.id}
                      tx={t}
                      isMine={t.user_id === user?.id}
                      onDelete={() => {
                        if (confirm("Excluir esta transação?"))
                          transactions.remove.mutate(t.id)
                      }}
                    />
                  ))}
                </div>
              )}
            </>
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

      <ImportStatementDialog
        open={importOpen}
        onOpenChange={setImportOpen}
        onImport={async (rows) => {
          await transactions.createMany.mutateAsync(rows)
        }}
      />

      <TransactionsListDialog
        open={categoryDialog !== null}
        onOpenChange={(v) => !v && setCategoryDialog(null)}
        title={`Despesas em ${categoryDialog ?? ""}`}
        description={periodLabel}
        transactions={categoryDialogTx}
        canEdit={(t) => t.user_id === user?.id}
        onUpdate={async (id, patch) => {
          await transactions.update.mutateAsync({ id, patch })
        }}
        onDelete={async (id) => {
          await transactions.remove.mutateAsync(id)
        }}
      />

      <TransactionsListDialog
        open={dayDialog !== null}
        onOpenChange={(v) => !v && setDayDialog(null)}
        title={`Transações de ${dayDialog?.label ?? ""}`}
        description={periodLabel}
        transactions={dayDialogTx}
        canEdit={(t) => t.user_id === user?.id}
        onUpdate={async (id, patch) => {
          await transactions.update.mutateAsync({ id, patch })
        }}
        onDelete={async (id) => {
          await transactions.remove.mutateAsync(id)
        }}
      />
    </div>
  )
}

function TransactionRow({
  tx,
  isMine,
  onDelete,
}: {
  tx: Transaction
  isMine: boolean
  onDelete: () => void
}) {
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
          <p className="truncate text-sm font-medium">{tx.description || tx.category}</p>
          {tx.profile && (
            <Avatar className="h-5 w-5">
              <AvatarFallback className="text-[9px]">
                {initials(tx.profile.full_name)}
              </AvatarFallback>
            </Avatar>
          )}
        </div>
        <p className="text-xs text-muted-foreground">
          {tx.category}
          {tx.payment_method ? ` · ${tx.payment_method}` : ""}
        </p>
      </div>
      <div className="text-right">
        <p className={`text-sm font-semibold ${isIncome ? "text-success" : "text-destructive"}`}>
          {isIncome ? "+" : "-"} {formatCurrency(Number(tx.amount))}
        </p>
        <p className="text-xs text-muted-foreground">
          {format(parseISO(tx.date), "dd MMM", { locale: ptBR })}
        </p>
      </div>
      {isMine && (
        <Button
          variant="ghost"
          size="icon"
          className="h-7 w-7 opacity-0 group-hover:opacity-100"
          onClick={onDelete}
        >
          <Trash2 className="h-3.5 w-3.5" />
        </Button>
      )}
    </div>
  )
}
