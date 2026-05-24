import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query"
import { supabase } from "@/lib/supabase"
import { useGroup } from "@/contexts/GroupContext"
import { useAuth } from "@/contexts/AuthContext"
import type { Task, TaskScope, TaskStatus } from "@/lib/db-types"

interface UseTasksOptions {
  scope?: TaskScope
  /** "self" = só do user logado | "all" = user logado + membros do grupo */
  visibility?: "self" | "all"
}

export function useTasks({ scope, visibility = "all" }: UseTasksOptions = {}) {
  const { user } = useAuth()
  const { activeGroup } = useGroup()
  const qc = useQueryClient()

  const queryKey = ["tasks", activeGroup?.id ?? "personal", scope ?? "all", visibility, user?.id]

  const query = useQuery({
    queryKey,
    enabled: !!user,
    queryFn: async () => {
      let q = supabase
        .from("tasks")
        .select("*, profile:profiles(*)")
        .order("position", { ascending: true })
        .order("created_at", { ascending: false })

      if (scope) q = q.eq("scope", scope)

      if (activeGroup) {
        q = q.eq("group_id", activeGroup.id)
        if (visibility === "self") q = q.eq("user_id", user!.id)
      } else {
        // Modo pessoal: só tarefas sem grupo do próprio user
        q = q.is("group_id", null).eq("user_id", user!.id)
      }

      const { data, error } = await q
      if (error) throw error
      return data as Task[]
    },
  })

  const create = useMutation({
    mutationFn: async (input: {
      title: string
      description?: string
      scope: TaskScope
      status?: TaskStatus
      priority?: "low" | "medium" | "high"
      due_date?: string | null
    }) => {
      const { data, error } = await supabase
        .from("tasks")
        .insert({
          user_id: user!.id,
          group_id: activeGroup?.id ?? null,
          title: input.title,
          description: input.description ?? null,
          scope: input.scope,
          status: input.status ?? "todo",
          priority: input.priority ?? "medium",
          due_date: input.due_date ?? null,
        })
        .select()
        .single()
      if (error) throw error
      return data
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["tasks"] }),
  })

  const update = useMutation({
    mutationFn: async ({ id, ...changes }: Partial<Task> & { id: string }) => {
      const { data, error } = await supabase.from("tasks").update(changes).eq("id", id).select().single()
      if (error) throw error
      return data
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["tasks"] }),
  })

  const remove = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("tasks").delete().eq("id", id)
      if (error) throw error
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["tasks"] }),
  })

  return { ...query, create, update, remove }
}
