export type TaskStatus = "todo" | "doing" | "done"
export type TaskScope = "daily" | "weekly" | "monthly"
export type TaskPriority = "low" | "medium" | "high"
export type TransactionType = "income" | "expense"
export type GroupRole = "owner" | "admin" | "member"

export interface Profile {
  id: string
  full_name: string | null
  email: string | null
  avatar_url: string | null
  created_at: string
}

export interface Group {
  id: string
  name: string
  description: string | null
  owner_id: string
  created_at: string
}

export interface GroupMember {
  group_id: string
  user_id: string
  role: GroupRole
  created_at: string
  profile?: Profile
}

export interface Task {
  id: string
  user_id: string
  group_id: string | null
  title: string
  description: string | null
  status: TaskStatus
  scope: TaskScope
  priority: TaskPriority
  due_date: string | null
  completed_at: string | null
  position: number
  created_at: string
  profile?: Profile
}

export interface Transaction {
  id: string
  user_id: string
  group_id: string | null
  type: TransactionType
  amount: number
  category: string
  description: string | null
  payment_method: string | null
  date: string
  created_at: string
  profile?: Profile
}

export interface GroupInvite {
  id: string
  group_id: string
  email: string
  invited_by: string
  status: "pending" | "accepted" | "declined"
  created_at: string
  group?: Group
}
