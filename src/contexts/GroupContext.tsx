import { createContext, useContext, useEffect, useState, type ReactNode } from "react"
import { supabase } from "@/lib/supabase"
import type { Group, GroupMember } from "@/lib/db-types"
import { useAuth } from "./AuthContext"

interface GroupContextValue {
  groups: Group[]
  activeGroup: Group | null
  setActiveGroup: (group: Group | null) => void
  members: GroupMember[]
  loading: boolean
  refreshGroups: () => Promise<void>
}

const GroupContext = createContext<GroupContextValue | undefined>(undefined)

const ACTIVE_GROUP_KEY = "vida-organizada:active-group"

export function GroupProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth()
  const [groups, setGroups] = useState<Group[]>([])
  const [activeGroup, setActiveGroupState] = useState<Group | null>(null)
  const [members, setMembers] = useState<GroupMember[]>([])
  const [loading, setLoading] = useState(true)

  async function loadGroups() {
    if (!user) {
      setGroups([])
      setActiveGroupState(null)
      setMembers([])
      setLoading(false)
      return
    }

    setLoading(true)
    const { data } = await supabase
      .from("groups")
      .select("*")
      .order("created_at", { ascending: true })

    const list = data ?? []
    setGroups(list)

    const savedId = localStorage.getItem(ACTIVE_GROUP_KEY)
    const saved = list.find((g) => g.id === savedId)
    const next = saved ?? list[0] ?? null
    setActiveGroupState(next)
    if (next) localStorage.setItem(ACTIVE_GROUP_KEY, next.id)
    setLoading(false)
  }

  async function loadMembers(groupId: string) {
    const { data } = await supabase
      .from("group_members")
      .select("*, profile:profiles(*)")
      .eq("group_id", groupId)

    setMembers((data ?? []) as GroupMember[])
  }

  useEffect(() => {
    loadGroups()
  }, [user])

  useEffect(() => {
    if (activeGroup) {
      loadMembers(activeGroup.id)
    } else {
      setMembers([])
    }
  }, [activeGroup])

  const setActiveGroup = (group: Group | null) => {
    setActiveGroupState(group)
    if (group) {
      localStorage.setItem(ACTIVE_GROUP_KEY, group.id)
    } else {
      localStorage.removeItem(ACTIVE_GROUP_KEY)
    }
  }

  return (
    <GroupContext.Provider
      value={{
        groups,
        activeGroup,
        setActiveGroup,
        members,
        loading,
        refreshGroups: loadGroups,
      }}
    >
      {children}
    </GroupContext.Provider>
  )
}

export function useGroup() {
  const ctx = useContext(GroupContext)
  if (!ctx) throw new Error("useGroup deve estar dentro de GroupProvider")
  return ctx
}
