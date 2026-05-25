import { useEffect, useMemo, useRef, useState } from "react"
import { format, parseISO } from "date-fns"
import { ptBR } from "date-fns/locale"
import { ArrowDownRight, ArrowUpRight, Check, FileText, ListChecks, Search, Sparkles, Upload, UserCheck } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import type { TransactionType } from "@/lib/db-types"
import { BANKS, getBank, type BankId, type ParsedTransaction } from "@/lib/statement-parsers"
import {
  autoCategorize,
  EXPENSE_CATEGORIES,
  extractPaymentMethod,
  INCOME_CATEGORIES,
  PAYMENT_METHODS,
  type PaymentMethod,
} from "@/lib/auto-categorize"
import { aiClassifyTransactions } from "@/lib/ai-categorize"
import { AIAnalyzingOverlay } from "@/components/finance/AIAnalyzingOverlay"
import { formatCurrency } from "@/lib/utils"

interface PreviewRow {
  externalId: string
  date: string
  type: TransactionType
  amount: number
  rawDescription: string
  description: string
  category: string
  paymentMethod: PaymentMethod
  selected: boolean
  // Chave de agrupamento (definida após IA) — linhas com mesma key recebem bulk update
  groupKey: string
  // Quais campos foram editados manualmente nesta linha (não recebem mais bulk update)
  manualCategory: boolean
  manualPaymentMethod: boolean
  manualDescription: boolean
}

export interface ImportPayload {
  type: TransactionType
  amount: number
  category: string
  description: string
  payment_method: PaymentMethod
  date: string
}

function AutoResizeTextarea({
  value,
  onChange,
  title,
}: {
  value: string
  onChange: (v: string) => void
  title?: string
}) {
  const ref = useRef<HTMLTextAreaElement>(null)

  function resize() {
    const el = ref.current
    if (!el) return
    el.style.height = "auto"
    el.style.height = `${el.scrollHeight}px`
  }

  useEffect(() => {
    resize()
  }, [value])

  return (
    <textarea
      ref={ref}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      rows={1}
      title={title}
      className="block w-full min-w-[260px] resize-none overflow-hidden bg-transparent text-sm leading-snug outline-none focus:underline"
    />
  )
}

type StepKey = "select" | "choose" | "analyzing" | "review"

const STEPS: Array<{ key: StepKey; label: string; icon: typeof Upload }> = [
  { key: "select", label: "Selecionar dados", icon: Upload },
  { key: "choose", label: "Escolher o que importar", icon: ListChecks },
  { key: "analyzing", label: "IA analisando", icon: Sparkles },
  { key: "review", label: "Revisão humana", icon: UserCheck },
]

function StepperBubbles({ current }: { current: StepKey }) {
  const currentIdx = STEPS.findIndex((s) => s.key === current)

  return (
    <div className="flex items-center justify-center gap-1.5 px-2 pb-1 pt-2 sm:gap-2">
      {STEPS.map((step, i) => {
        const Icon = step.icon
        const isDone = i < currentIdx
        const isActive = i === currentIdx
        const isAnalyzing = current === "analyzing" && i === currentIdx
        return (
          <div key={step.key} className="flex items-center gap-1.5 sm:gap-2">
            <div className="flex flex-col items-center gap-1.5">
              <div
                className={`relative flex h-10 w-10 items-center justify-center rounded-full border-2 transition-colors ${
                  isDone
                    ? "border-success bg-success/15 text-success"
                    : isActive
                      ? "border-primary bg-primary/15 text-primary"
                      : "border-muted-foreground/30 bg-muted/40 text-muted-foreground"
                }`}
              >
                {isAnalyzing && (
                  <span className="absolute inset-0 animate-ping rounded-full bg-primary/30" />
                )}
                {isDone ? <Check className="h-5 w-5" /> : <Icon className="relative h-5 w-5" />}
              </div>
              <span
                className={`text-center text-[11px] font-medium leading-tight ${
                  isActive ? "text-foreground" : isDone ? "text-foreground/70" : "text-muted-foreground"
                }`}
              >
                {step.label}
              </span>
            </div>
            {i < STEPS.length - 1 && (
              <div
                className={`mb-5 h-px w-8 transition-colors sm:w-14 ${
                  i < currentIdx ? "bg-success/60" : "bg-border"
                }`}
              />
            )}
          </div>
        )
      })}
    </div>
  )
}

export function ImportStatementDialog({
  open,
  onOpenChange,
  onImport,
}: {
  open: boolean
  onOpenChange: (v: boolean) => void
  onImport: (rows: ImportPayload[]) => Promise<void>
}) {
  const [step, setStep] = useState<"select" | "choose" | "analyzing" | "review">("select")
  const [bankId, setBankId] = useState<BankId>("nubank")
  const [rows, setRows] = useState<PreviewRow[]>([])
  const [filter, setFilter] = useState<"all" | "income" | "expense">("all")
  const [search, setSearch] = useState("")
  const [saving, setSaving] = useState(false)
  const [analyzingCount, setAnalyzingCount] = useState(0)
  const fileRef = useRef<HTMLInputElement>(null)

  const bank = useMemo(() => getBank(bankId), [bankId])

  function reset() {
    setStep("select")
    setBankId("nubank")
    setRows([])
    setFilter("all")
    setSearch("")
    setAnalyzingCount(0)
    if (fileRef.current) fileRef.current.value = ""
  }

  function backToChoose() {
    setStep("choose")
    setAnalyzingCount(0)
  }

  function handleOpenChange(v: boolean) {
    if (!v && step === "analyzing") return // bloqueia fechar durante análise IA
    if (!v) reset()
    onOpenChange(v)
  }

  async function handleFiles(files: File[]) {
    if (files.length === 0) return
    try {
      const all: ParsedTransaction[] = []
      const fails: string[] = []
      for (const f of files) {
        try {
          const text = await f.text()
          all.push(...bank.parse(text))
        } catch {
          fails.push(f.name)
        }
      }
      if (fails.length > 0) {
        toast.error(`Falha ao ler: ${fails.join(", ")}`)
      }
      if (all.length === 0) {
        toast.error("Nenhuma transação reconhecida nos arquivos.")
        return
      }
      // Dedup por externalId (caso o usuário selecione meses sobrepostos)
      const seen = new Set<string>()
      const unique: ParsedTransaction[] = []
      for (const p of all) {
        const key = p.externalId || `${p.date}|${p.amount}|${p.rawDescription}`
        if (seen.has(key)) continue
        seen.add(key)
        unique.push(p)
      }
      const dupes = all.length - unique.length
      unique.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0))
      const rows: PreviewRow[] = unique.map((p) => {
        const { paymentMethod, description } = extractPaymentMethod(p.rawDescription)
        return {
          externalId: p.externalId,
          date: p.date,
          type: p.type,
          amount: p.amount,
          rawDescription: p.rawDescription,
          description,
          category: autoCategorize(p.rawDescription, p.type),
          paymentMethod,
          selected: true,
          groupKey: "",
          manualCategory: false,
          manualPaymentMethod: false,
          manualDescription: false,
        }
      })
      setRows(rows)
      setStep("choose")
      const fileLabel = files.length === 1 ? "arquivo" : `${files.length} arquivos`
      toast.success(
        `${rows.length} transações de ${fileLabel}${dupes > 0 ? ` (${dupes} duplicadas removidas)` : ""}.`
      )
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Falha ao ler os arquivos.")
    }
  }

  function updateRow(idx: number, patch: Partial<PreviewRow>) {
    setRows((prev) => prev.map((r, i) => (i === idx ? { ...r, ...patch } : r)))
  }

  // Atualiza um campo em UMA linha, propagando para todas as linhas do mesmo grupo
  // que ainda não foram editadas manualmente naquele mesmo campo.
  function bulkUpdateField(
    idx: number,
    field: "category" | "paymentMethod",
    value: string
  ) {
    setRows((prev) => {
      const source = prev[idx]
      if (!source) return prev
      const manualFlag = field === "category" ? "manualCategory" : "manualPaymentMethod"
      const key = source.groupKey
      return prev.map((r, i) => {
        if (i === idx) {
          return { ...r, [field]: value, [manualFlag]: true }
        }
        if (key && r.groupKey === key && !r[manualFlag]) {
          return { ...r, [field]: value }
        }
        return r
      })
    })
  }

  function toggleAll(value: boolean) {
    setRows((prev) => prev.map((r) => (matchesFilter(r) ? { ...r, selected: value } : r)))
  }

  function matchesFilter(r: PreviewRow) {
    if (filter !== "all" && r.type !== filter) return false
    const q = search.trim().toLowerCase()
    if (q === "") return true
    return (
      r.description.toLowerCase().includes(q) ||
      r.rawDescription.toLowerCase().includes(q) ||
      r.category.toLowerCase().includes(q) ||
      r.paymentMethod.toLowerCase().includes(q)
    )
  }

  const visibleRows = rows.filter(matchesFilter)
  const selectedCount = rows.filter((r) => r.selected).length
  const totalIncome = rows
    .filter((r) => r.selected && r.type === "income")
    .reduce((a, r) => a + r.amount, 0)
  const totalExpense = rows
    .filter((r) => r.selected && r.type === "expense")
    .reduce((a, r) => a + r.amount, 0)
  const allVisibleSelected = visibleRows.length > 0 && visibleRows.every((r) => r.selected)

  async function handleAnalyze() {
    const selected = rows.filter((r) => r.selected)
    if (selected.length === 0) {
      toast.error("Selecione ao menos uma transação.")
      return
    }
    setAnalyzingCount(selected.length)
    setStep("analyzing")
    try {
      // Indexa pelo externalId pra mapear o resultado da IA de volta nas linhas certas
      const selectedWithIdx = selected.map((r, i) => ({ row: r, idx: i }))
      const aiResults = await aiClassifyTransactions(
        selectedWithIdx.map(({ row, idx }) => ({
          index: idx,
          date: row.date,
          type: row.type,
          amount: row.amount,
          rawDescription: row.rawDescription,
        }))
      )
      const byIndex = new Map(aiResults.map((r) => [r.index, r]))

      // Aplica o resultado da IA nas linhas selecionadas; mantém as não-selecionadas como estavam
      const idToAi = new Map<string, (typeof aiResults)[number]>()
      selectedWithIdx.forEach(({ row, idx }) => {
        const ai = byIndex.get(idx)
        if (ai) idToAi.set(row.externalId, ai)
      })

      setRows((prev) =>
        prev.map((r) => {
          const ai = idToAi.get(r.externalId)
          if (!ai) return r
          const description = (ai.description || r.description).trim()
          return {
            ...r,
            category: ai.category || r.category,
            paymentMethod: (ai.paymentMethod as PaymentMethod) || r.paymentMethod,
            description,
            // groupKey baseada na descrição normalizada — define grupos pra bulk update
            groupKey: description.toLowerCase().trim(),
            manualCategory: false,
            manualPaymentMethod: false,
            manualDescription: false,
          }
        })
      )
      setStep("review")
      toast.success("IA terminou. Revise e clique em Importar.")
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Falha na análise por IA.")
      backToChoose()
    }
  }

  async function handleImport() {
    const selected = rows.filter((r) => r.selected)
    if (selected.length === 0) {
      toast.error("Selecione ao menos uma transação.")
      return
    }
    setSaving(true)
    try {
      await onImport(
        selected.map((r) => ({
          type: r.type,
          amount: r.amount,
          category: r.category,
          description: r.description,
          payment_method: r.paymentMethod,
          date: r.date,
        }))
      )
      toast.success(`${selected.length} transações importadas.`)
      handleOpenChange(false)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Falha ao importar.")
    } finally {
      setSaving(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="max-w-5xl">
        <DialogHeader>
          <DialogTitle>Importar extrato</DialogTitle>
          <DialogDescription className="sr-only">
            Importação de extrato bancário em três passos.
          </DialogDescription>
        </DialogHeader>

        <StepperBubbles current={step} />

        {step === "analyzing" ? (
          <AIAnalyzingOverlay count={analyzingCount} />
        ) : step === "select" ? (
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Banco</Label>
              <Select value={bankId} onValueChange={(v) => setBankId(v as BankId)}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {BANKS.map((b) => (
                    <SelectItem key={b.id} value={b.id}>
                      {b.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="rounded-md border bg-muted/30 p-4">
              <p className="mb-2 text-sm font-medium">Como exportar:</p>
              <ol className="list-decimal space-y-1 pl-5 text-sm text-muted-foreground">
                {bank.instructions.map((line, i) => (
                  <li key={i}>{line}</li>
                ))}
              </ol>
              <p className="mt-3 text-xs text-muted-foreground">
                Formatos aceitos: {bank.acceptedFormats.join(", ")}
              </p>
            </div>

            <div>
              <input
                ref={fileRef}
                type="file"
                multiple
                accept={bank.acceptedFormats.join(",")}
                className="hidden"
                onChange={(e) => {
                  const files = Array.from(e.target.files ?? [])
                  if (files.length > 0) handleFiles(files)
                }}
              />
              <Button
                type="button"
                className="w-full"
                onClick={() => fileRef.current?.click()}
              >
                <Upload className="h-4 w-4" />
                Selecionar arquivo(s)
              </Button>
              <p className="mt-2 text-center text-xs text-muted-foreground">
                Você pode selecionar vários meses ao mesmo tempo (Ctrl/Shift + clique).
              </p>
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-3 text-xs">
                <span className="inline-flex items-center gap-1 text-success">
                  <ArrowUpRight className="h-3.5 w-3.5" />
                  {formatCurrency(totalIncome)}
                </span>
                <span className="inline-flex items-center gap-1 text-destructive">
                  <ArrowDownRight className="h-3.5 w-3.5" />
                  {formatCurrency(totalExpense)}
                </span>
                <span className="text-muted-foreground">
                  · {selectedCount}/{rows.length} selecionadas
                </span>
              </div>
              <Tabs value={filter} onValueChange={(v) => setFilter(v as typeof filter)}>
                <TabsList>
                  <TabsTrigger value="all">Todas</TabsTrigger>
                  <TabsTrigger value="income">Entradas</TabsTrigger>
                  <TabsTrigger value="expense">Saídas</TabsTrigger>
                </TabsList>
              </Tabs>
            </div>

            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={
                  step === "choose"
                    ? "Buscar por descrição..."
                    : "Buscar por descrição, categoria ou método..."
                }
                className="pl-9"
              />
              {search && (
                <button
                  type="button"
                  onClick={() => setSearch("")}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-muted-foreground hover:text-foreground"
                >
                  limpar
                </button>
              )}
            </div>

            <div className="max-h-[55vh] overflow-y-auto rounded-md border">
              <table className="w-full text-sm">
                <thead className="sticky top-0 bg-muted/60 backdrop-blur">
                  <tr className="text-left text-xs text-muted-foreground">
                    <th className="w-10 px-2 py-2">
                      <Checkbox
                        checked={allVisibleSelected}
                        onCheckedChange={(v) => toggleAll(v === true)}
                      />
                    </th>
                    <th className="px-2 py-2">Data</th>
                    <th className="px-2 py-2">Descrição</th>
                    {step === "review" && <th className="px-2 py-2">Pagamento</th>}
                    {step === "review" && <th className="px-2 py-2">Categoria</th>}
                    <th className="px-2 py-2 text-right">Valor</th>
                  </tr>
                </thead>
                <tbody>
                  {visibleRows.map((r) => {
                    const idx = rows.indexOf(r)
                    const cats = r.type === "income" ? INCOME_CATEGORIES : EXPENSE_CATEGORIES
                    return (
                      <tr
                        key={`${r.externalId}-${idx}`}
                        className={`border-t ${r.selected ? "" : "opacity-50"}`}
                      >
                        <td className="px-2 py-2 align-top">
                          <Checkbox
                            checked={r.selected}
                            onCheckedChange={(v) => updateRow(idx, { selected: v === true })}
                          />
                        </td>
                        <td className="whitespace-nowrap px-2 py-2 align-top text-xs text-muted-foreground">
                          {format(parseISO(r.date), "dd/MM", { locale: ptBR })}
                        </td>
                        <td className="px-2 py-2 align-top">
                          {step === "choose" ? (
                            <p
                              className="text-sm leading-snug text-foreground/90"
                              title={r.rawDescription}
                            >
                              {r.rawDescription}
                            </p>
                          ) : (
                            <AutoResizeTextarea
                              value={r.description}
                              onChange={(v) =>
                                updateRow(idx, { description: v, manualDescription: true })
                              }
                              title={r.rawDescription}
                            />
                          )}
                        </td>
                        {step === "review" && (
                          <td className="px-2 py-2 align-top">
                            <Select
                              value={r.paymentMethod}
                              onValueChange={(v) => bulkUpdateField(idx, "paymentMethod", v)}
                            >
                              <SelectTrigger className="h-8 w-[150px] text-xs">
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent>
                                {PAYMENT_METHODS.map((m) => (
                                  <SelectItem key={m} value={m}>
                                    {m}
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          </td>
                        )}
                        {step === "review" && (
                          <td className="px-2 py-2 align-top">
                            <Select
                              value={r.category}
                              onValueChange={(v) => bulkUpdateField(idx, "category", v)}
                            >
                              <SelectTrigger className="h-8 w-[160px] text-xs">
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent>
                                {cats.map((c) => (
                                  <SelectItem key={c} value={c}>
                                    {c}
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          </td>
                        )}
                        <td
                          className={`whitespace-nowrap px-2 py-2 text-right align-top font-medium ${
                            r.type === "income" ? "text-success" : "text-destructive"
                          }`}
                        >
                          {r.type === "income" ? "+" : "-"} {formatCurrency(r.amount)}
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>

            <p className="flex items-center gap-1 text-xs text-muted-foreground">
              <FileText className="h-3 w-3" />
              {step === "choose"
                ? "Deselecione transferências entre contas próprias, faturas ou qualquer linha que não queira importar."
                : "Ao alterar categoria ou pagamento de uma linha, todas as outras com a mesma descrição também mudam (exceto as que você já editou manualmente)."}
            </p>
          </div>
        )}

        {step !== "analyzing" && (
          <DialogFooter>
            {step === "choose" && (
              <Button type="button" variant="ghost" onClick={reset}>
                Voltar
              </Button>
            )}
            {step === "review" && (
              <Button type="button" variant="ghost" onClick={backToChoose} disabled={saving}>
                Voltar
              </Button>
            )}
            <Button
              type="button"
              variant="outline"
              onClick={() => handleOpenChange(false)}
              disabled={saving}
            >
              Cancelar
            </Button>
            {step === "choose" && (
              <Button
                type="button"
                onClick={handleAnalyze}
                disabled={selectedCount === 0}
              >
                <Sparkles className="h-4 w-4" />
                Analisar {selectedCount} com IA
              </Button>
            )}
            {step === "review" && (
              <Button
                type="button"
                onClick={handleImport}
                disabled={saving || selectedCount === 0}
              >
                {saving ? "Importando..." : `Importar ${selectedCount}`}
              </Button>
            )}
          </DialogFooter>
        )}
      </DialogContent>
    </Dialog>
  )
}
