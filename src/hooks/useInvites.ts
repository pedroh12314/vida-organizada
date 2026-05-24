import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query"
import { supabase } from "@/lib/supabase"
import { useAuth } from "@/contexts/AuthContext"
import type { GroupInvite } from "@/lib/db-types"

export function usePendingInvites() {
  const { profile } = useAuth()
  const qc = useQueryClient()

  const query = useQuery({
    queryKey: ["invites", "pending", profile?.id],
    enabled: !!profile?.email,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("group_invites")
        .select("*, group:groups(*)")
        .eq("email", profile!.email!)
        .eq("status", "pending")
      if (error) throw error
      return data as GroupInvite[]
    },
  })

  const accept = useMutation({
    mutationFn: async (invite: GroupInvite) => {
      // Cria membership
      const { error: e1 } = await supabase
        .from("group_members")
        .insert({ group_id: invite.group_id, user_id: profile!.id, role: "member" })
      if (e1) throw e1
      // Marca convite como aceito
      const { error: e2 } = await supabase
        .from("group_invites")
        .update({ status: "accepted" })
        .eq("id", invite.id)
      if (e2) throw e2
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["invites"] })
      qc.invalidateQueries({ queryKey: ["tasks"] })
      qc.invalidateQueries({ queryKey: ["transactions"] })
    },
  })

  const decline = useMutation({
    mutationFn: async (invite: GroupInvite) => {
      const { error } = await supabase
        .from("group_invites")
        .update({ status: "declined" })
        .eq("id", invite.id)
      if (error) throw error
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["invites"] }),
  })

  return { ...query, accept, decline }
}
