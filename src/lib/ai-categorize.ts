import { supabase } from "@/lib/supabase"
import type { TransactionType } from "@/lib/db-types"
import type { PaymentMethod } from "@/lib/auto-categorize"

export interface AIClassifyInput {
  index: number
  date: string
  type: TransactionType
  amount: number
  rawDescription: string
}

export interface AIClassifyResult {
  index: number
  category: string
  paymentMethod: PaymentMethod
  description: string
}

export async function aiClassifyTransactions(
  items: AIClassifyInput[]
): Promise<AIClassifyResult[]> {
  if (items.length === 0) return []
  const { data, error } = await supabase.functions.invoke<{
    results?: AIClassifyResult[]
    error?: string
  }>("ai-categorize", {
    body: { transactions: items },
  })
  if (error) throw new Error(error.message)
  if (data?.error) throw new Error(data.error)
  return data?.results ?? []
}
