import { useEffect, useState } from "react"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import type { TransactionType } from "@/lib/db-types"
import { toast } from "sonner"

const INCOME_CATS = ["Salário", "Freelance", "Investimentos", "Vendas", "Outros"]
const EXPENSE_CATS = [
  "Alimentação",
  "Moradia",
  "Transporte",
  "Lazer",
  "Saúde",
  "Educação",
  "Assinaturas",
  "Compras",
  "Outros",
]

export function TransactionDialog({
  open,
  onOpenChange,
  defaultType = "expense",
  onSave,
}: {
  open: boolean
  onOpenChange: (v: boolean) => void
  defaultType?: TransactionType
  onSave: (data: {
    type: TransactionType
    amount: number
    category: string
    description: string
    date: string
  }) => Promise<void>
}) {
  const [type, setType] = useState<TransactionType>(defaultType)
  const [amount, setAmount] = useState("")
  const [category, setCategory] = useState("")
  const [description, setDescription] = useState("")
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10))
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (open) {
      setType(defaultType)
      setAmount("")
      setCategory("")
      setDescription("")
      setDate(new Date().toISOString().slice(0, 10))
    }
  }, [open, defaultType])

  const cats = type === "income" ? INCOME_CATS : EXPENSE_CATS

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    const n = Number(amount.replace(",", "."))
    if (!n || n <= 0) {
      toast.error("Informe um valor válido")
      return
    }
    if (!category) {
      toast.error("Selecione uma categoria")
      return
    }
    setSaving(true)
    try {
      await onSave({ type, amount: n, category, description: description.trim(), date })
      onOpenChange(false)
    } finally {
      setSaving(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Nova transação</DialogTitle>
          <DialogDescription>Registre uma entrada ou saída</DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <Tabs value={type} onValueChange={(v) => { setType(v as TransactionType); setCategory("") }}>
            <TabsList className="grid w-full grid-cols-2">
              <TabsTrigger value="income" className="data-[state=active]:text-success">
                Entrada
              </TabsTrigger>
              <TabsTrigger value="expense" className="data-[state=active]:text-destructive">
                Saída
              </TabsTrigger>
            </TabsList>
          </Tabs>

          <div className="space-y-2">
            <Label htmlFor="amount">Valor (R$)</Label>
            <Input
              id="amount"
              type="number"
              step="0.01"
              min="0"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="0,00"
              autoFocus
              className="text-lg font-semibold"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-2">
              <Label>Categoria</Label>
              <Select value={category} onValueChange={setCategory}>
                <SelectTrigger>
                  <SelectValue placeholder="Selecione" />
                </SelectTrigger>
                <SelectContent>
                  {cats.map((c) => (
                    <SelectItem key={c} value={c}>{c}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="date">Data</Label>
              <Input id="date" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="desc">Descrição (opcional)</Label>
            <Textarea
              id="desc"
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Ex.: Almoço de quinta com cliente"
            />
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancelar
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? "Salvando..." : "Salvar"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
