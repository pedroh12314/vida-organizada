import { useState } from "react"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { toast } from "sonner"
import { supabase } from "@/lib/supabase"
import { useAuth } from "@/contexts/AuthContext"
import type { Group } from "@/lib/db-types"

export function InviteDialog({
  open,
  onOpenChange,
  group,
  onInvited,
}: {
  open: boolean
  onOpenChange: (v: boolean) => void
  group: Group
  onInvited?: () => void
}) {
  const { user } = useAuth()
  const [email, setEmail] = useState("")
  const [saving, setSaving] = useState(false)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    const cleanEmail = email.trim().toLowerCase()
    if (!cleanEmail) {
      toast.error("Informe um email")
      return
    }
    setSaving(true)

    // Verifica se o usuário com esse email já existe e já é membro
    const { data: existing } = await supabase
      .from("profiles")
      .select("id")
      .eq("email", cleanEmail)
      .maybeSingle()

    if (existing) {
      const { data: alreadyMember } = await supabase
        .from("group_members")
        .select("user_id")
        .eq("group_id", group.id)
        .eq("user_id", existing.id)
        .maybeSingle()

      if (alreadyMember) {
        toast.error("Esse usuário já é membro do grupo")
        setSaving(false)
        return
      }
    }

    const { error } = await supabase.from("group_invites").upsert(
      {
        group_id: group.id,
        email: cleanEmail,
        invited_by: user!.id,
        status: "pending",
      },
      { onConflict: "group_id,email" }
    )

    setSaving(false)

    if (error) {
      toast.error("Falha ao convidar", { description: error.message })
      return
    }

    toast.success("Convite enviado!", {
      description: `${cleanEmail} verá o convite ao logar com este email.`,
    })
    setEmail("")
    onOpenChange(false)
    onInvited?.()
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Convidar para {group.name}</DialogTitle>
          <DialogDescription>O convite aparece automaticamente quando a pessoa logar com o email</DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="inv-email">Email</Label>
            <Input
              id="inv-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="amigo@email.com"
              autoFocus
            />
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancelar</Button>
            <Button type="submit" disabled={saving}>{saving ? "Enviando..." : "Enviar convite"}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
