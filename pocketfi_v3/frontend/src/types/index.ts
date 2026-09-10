export interface UserProfile {
  id: string
  user_id: string
  name: string
  email: string
  type: string
  currency: string
  is_admin: boolean
  dob?: string
  place?: string
  monthly_take_home?: number
  planned_retirement_age?: number
  onboarding_completed?: boolean
  created_at: string
  updated_at: string
}

export interface SystemHealth {
  status: string
  service?: string
  database?: string
  database_connected?: boolean
  db_latency_ms?: number
  total_users: number
  total_transactions?: number
  total_accounts?: number
  active_connections?: number
  server_time?: string
}

export type ThemePreset = 'dark' | 'light'

/** User preference including system — resolved to ThemePreset at runtime */
export type AppearanceMode = 'light' | 'dark' | 'system'
export type DensityMode = 'cozy' | 'compact'
