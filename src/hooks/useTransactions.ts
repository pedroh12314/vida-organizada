import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query"
import { supabase } from "@/lib/supabase"
import { useGroup } from "@/contexts/GroupContext"
import { useAuth } from "@/contexts/AuthContext"
import type { Transaction, TransactionType } from "@/lib/db-types"

export function useTransactions(visibility: "self" | "all" = "all") {
  const { user } = useAuth()
  const { activeGroup } = useGroup()
  const qc = useQueryClient()

  const queryKey = ["transactions", activeGroup?.id ?? "personal", visibility, user?.id]

  const query = useQuery({
    queryKey,
    enabled: !!user,
    queryFn: async () => {
      let q = supabase
        .from("transactions")
        .select("*, profile:profiles(*)")
        .order("date", { ascending: false })
        .order("created_at", { ascending: false })

      if (activeGroup) {
        q = q.eq("group_id", activeGroup.id)
        if (visibility === "self") q = q.eq("user_id", user!.id)
      } else {
        q = q.is("group_id", null).eq("user_id", user!.id)
      }

      const { data, error } = await q
      if (error) throw error
      return data as Transaction[]
    },
  })

  const create = useMutation({
    mutationFn: async (input: {
      type: TransactionType
      amount: number
      category: string
      description?: string
      date: string
    }) => {
      const { data, error } = await supabase
        .from("transactions")
        .insert({
          user_id: user!.id,
          group_id: activeGroup?.id ?? null,
          type: input.type,
          amount: input.amount,
          category: input.category,
          description: input.description ?? null,
          date: input.date,
        })
        .select()
        .single()
      if (error) throw error
      return data
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["transactions"] }),
  })

  const remove = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("transactions").delete().eq("id", id)
      if (error) throw error
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["transactions"] }),
  })

  return { ...query, create, remove }
}
