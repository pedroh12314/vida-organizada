import { useState } from "react"
import { ArrowDownRight, ArrowUpRight, Check, Pencil, Trash2, X } from "lucide-react"
import { format, parseISO } from "date-fns"
import { ptBR } from "date-fns/locale"
import { toast } from "sonner"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { Button } from "@/components/ui/button"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Input } from "@/components/ui/input"
import { formatCurrency, initials } from "@/lib/utils"
import type { Transaction } from "@/lib/db-types"
import {
  EXPENSE_CATEGORIES,
  INCOME_CATEGORIES,
  PAYMENT_METHODS,
} from "@/lib/auto-categorize"

export interface TransactionPatch {
  category?: string
  description?: string | null
  payment_method?: string | null
}

export function TransactionsListDialog({
  open,
  onOpenChange,
  title,
  description,
  transactions,
  onUpdate,
  onDelete,
  canEdit,
}: {
  open: boolean
  onOpenChange: (v: boolean) => void
  title: string
  description?: string
  transactions: Transaction[]
  onUpdate?: (id: string, patch: TransactionPatch) => Promise<void>
  onDelete?: (id: string) => Promise<void> | void
  canEdit?: (tx: Transaction) => boolean
}) {
  const total = transactions.reduce((a, t) => a + Number(t.amount), 0)
  const hasMixed =
    transactions.some((t) => t.type === "income") &&
    transactions.some((t) => t.type === "expense")
  const allIncome = transactions.length > 0 && transactions.every((t) => t.type === "income")

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          {description && <DialogDescription>{description}</DialogDescription>}
        </DialogHeader>

        <div className="flex items-center justify-between border-y py-2 text-sm">
          <span className="text-muted-foreground">
            {transactions.length} {transactions.length === 1 ? "transação" : "transações"}
          </span>
          <span
            className={`font-semibold ${
              hasMixed ? "" : allIncome ? "text-success" : "text-destructive"
            }`}
          >
            {hasMixed ? "" : allIncome ? "+ " : "- "}
            {formatCurrency(total)}
          </span>
        </div>

        <div className="max-h-[60vh] overflow-y-auto">
          {transactions.length === 0 ? (
            <p className="py-8 text-center text-sm text-muted-foreground">
              Nenhuma transação encontrada.
            </p>
          ) : (
            <div className="divide-y">
              {transactions.map((t) => (
                <TransactionEditableRow
                  key={t.id}
                  tx={t}
                  editable={canEdit ? canEdit(t) : !!onUpdate}
                  onUpdate={onUpdate}
                  onDelete={onDelete}
                />
              ))}
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  )
}

function TransactionEditableRow({
  tx,
  editable,
  onUpdate,
  onDelete,
}: {
  tx: Transaction
  editable: boolean
  onUpdate?: (id: string, patch: TransactionPatch) => Promise<void>
  onDelete?: (id: string) => Promise<void> | void
}) {
  const [editing, setEditing] = useState(false)
  const [busy, setBusy] = useState(false)
  const [draft, setDraft] = useState({
    description: tx.description ?? "",
    category: tx.category,
    paymentMethod: tx.payment_method ?? "",
  })

  const isIncome = tx.type === "income"
  const cats = isIncome ? INCOME_CATEGORIES : EXPENSE_CATEGORIES

  function startEdit() {
    setDraft({
      description: tx.description ?? "",
      category: tx.category,
      paymentMethod: tx.payment_method ?? "",
    })
    setEditing(true)
  }

  function cancelEdit() {
    setEditing(false)
  }

  async function saveAll() {
    if (!onUpdate) {
      setEditing(false)
      return
    }
    const patch: TransactionPatch = {}
    const nextDesc = draft.description.trim()
    if (nextDesc !== (tx.description ?? "").trim()) patch.description = nextDesc || null
    if (draft.category !== tx.category) patch.category = draft.category
    if ((draft.paymentMethod || null) !== (tx.payment_method ?? null)) {
      patch.payment_method = draft.paymentMethod || null
    }
    if (Object.keys(patch).length === 0) {
      setEditing(false)
      return
    }
    setBusy(true)
    try {
      await onUpdate(tx.id, patch)
      toast.success("Salvo")
      setEditing(false)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Falha ao salvar")
    } finally {
      setBusy(false)
    }
  }

  async function handleDelete() {
    if (!onDelete) return
    if (!confirm("Excluir esta transação? Esta ação não pode ser desfeita.")) return
    await onDelete(tx.id)
  }

  return (
    <div className="group flex items-start gap-3 py-3">
      <div
        className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${
          isIncome ? "bg-success/10 text-success" : "bg-destructive/10 text-destructive"
        }`}
      >
        {isIncome ? <ArrowUpRight className="h-4 w-4" /> : <ArrowDownRight className="h-4 w-4" />}
      </div>

      <div className="min-w-0 flex-1 space-y-1.5">
        <div className="flex items-center gap-2">
          {editing ? (
            <Input
              autoFocus
              value={draft.description}
              onChange={(e) => setDraft((d) => ({ ...d, description: e.target.value }))}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault()
                  saveAll()
                } else if (e.key === "Escape") {
                  cancelEdit()
                }
              }}
              disabled={busy}
              placeholder="Descrição"
              className="h-7 text-sm"
            />
          ) : (
            <>
              <p className="truncate text-sm font-medium">{tx.description || tx.category}</p>
              {tx.profile && (
                <Avatar className="h-5 w-5">
                  <AvatarFallback className="text-[9px]">
                    {initials(tx.profile.full_name)}
                  </AvatarFallback>
                </Avatar>
              )}
            </>
          )}
        </div>

        {editing ? (
          <div className="flex flex-wrap items-center gap-2">
            <Select
              value={draft.category}
              onValueChange={(v) => setDraft((d) => ({ ...d, category: v }))}
              disabled={busy}
            >
              <SelectTrigger className="h-7 w-[150px] text-xs">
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
            <Select
              value={draft.paymentMethod}
              onValueChange={(v) => setDraft((d) => ({ ...d, paymentMethod: v }))}
              disabled={busy}
            >
              <SelectTrigger className="h-7 w-[140px] text-xs">
                <SelectValue placeholder="Pagamento" />
              </SelectTrigger>
              <SelectContent>
                {PAYMENT_METHODS.map((m) => (
                  <SelectItem key={m} value={m}>
                    {m}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        ) : (
          <p className="text-xs text-muted-foreground">
            {tx.category}
            {tx.payment_method ? ` · ${tx.payment_method}` : ""}
          </p>
        )}
      </div>

      <div className="flex items-start gap-2">
        <div className="text-right">
          <p className={`text-sm font-semibold ${isIncome ? "text-success" : "text-destructive"}`}>
            {isIncome ? "+" : "-"} {formatCurrency(Number(tx.amount))}
          </p>
          <p className="text-xs text-muted-foreground">
            {format(parseISO(tx.date), "dd MMM yyyy", { locale: ptBR })}
          </p>
        </div>

        {editable && (
          <div
            className={`flex items-start gap-1 transition-opacity ${
              editing ? "opacity-100" : "opacity-0 group-hover:opacity-100"
            }`}
          >
            {editing ? (
              <>
                <Button
                  variant="ghost"
                  size="icon"
                  className="mt-0.5 h-7 w-7 text-success hover:text-success"
                  onClick={saveAll}
                  disabled={busy}
                  title="Salvar"
                >
                  <Check className="h-3.5 w-3.5" />
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  className="mt-0.5 h-7 w-7"
                  onClick={cancelEdit}
                  disabled={busy}
                  title="Cancelar"
                >
                  <X className="h-3.5 w-3.5" />
                </Button>
              </>
            ) : (
              <>
                {onUpdate && (
                  <Button
                    variant="ghost"
                    size="icon"
                    className="mt-0.5 h-7 w-7"
                    onClick={startEdit}
                    title="Editar"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </Button>
                )}
                {onDelete && (
                  <Button
                    variant="ghost"
                    size="icon"
                    className="mt-0.5 h-7 w-7 hover:text-destructive"
                    onClick={handleDelete}
                    title="Excluir"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                )}
              </>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
