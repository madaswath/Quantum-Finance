import axios from 'axios'
import { UserProfile, SystemHealth } from '../types'
import { getCached, setCached, invalidateCache, cacheKey } from '../utils/requestCache'
import { openPaywall } from '../core/billing/paywallStore'
import { parsePaywallError } from '../core/billing/paywall.types'

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:8000/api/v1'

export const PROFILE_CACHE_KEY = 'pocketfi_profile_cache'

export const POCKETFI_AUTH_SESSION_EVENT = 'pocketfi:auth-session-changed'

export type AuthSessionEventDetail = {
  reason: 'updated' | 'cleared' | 'expired'
  message?: string
}

const emitAuthSessionEvent = (detail: AuthSessionEventDetail) => {
  if (typeof window === 'undefined') return
  window.dispatchEvent(new CustomEvent(POCKETFI_AUTH_SESSION_EVENT, { detail }))
}

async function cachedGet<T>(
  namespace: string,
  keyParts: Record<string, unknown>,
  fetcher: () => Promise<T>,
  ttlMs = 20_000,
): Promise<T> {
  const key = `${namespace}:${cacheKey(keyParts)}`
  const hit = getCached<T>(key)
  if (hit !== null) return hit
  const data = await fetcher()
  setCached(key, data, ttlMs)
  return data
}

export const invalidateApiCache = (prefix?: string) => invalidateCache(prefix)

export const getActiveUserId = (): string | null =>
  localStorage.getItem('pocketfi_user_id')

export const getActiveUserEmail = (): string | null =>
  localStorage.getItem('pocketfi_user_email')

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
  },
})

export const hasStoredSession = (): boolean =>
  !!localStorage.getItem('pocketfi_user_id') || !!localStorage.getItem('pocketfi_token')

/** Normalize FastAPI / axios error bodies for login and SSO banners. */
export const formatApiErrorDetail = (detail: unknown, fallback: string): string => {
  if (typeof detail === 'string' && detail.trim()) return detail
  if (Array.isArray(detail)) {
    const parts = detail
      .map((item) => {
        if (typeof item === 'string') return item
        if (item && typeof item === 'object' && 'msg' in item) {
          return String((item as { msg?: string }).msg || '')
        }
        return ''
      })
      .filter(Boolean)
    if (parts.length) return parts.join(' ')
  }
  return fallback
}

export const getActiveToken = (): string | null =>
  localStorage.getItem('pocketfi_token')

const isPublicAuthApiPath = (url: string): boolean =>
  url.includes('/auth/login') ||
  url.includes('/auth/signup') ||
  url.includes('/auth/sso-login') ||
  url.includes('/auth/forgot-password') ||
  url.includes('/auth/reset-password') ||
  url.includes('/auth/verify-otp') ||
  url.includes('/auth/resend-otp') ||
  url.includes('/auth/logout') ||
  url.includes('/auth/session/refresh')

/** True when a 401 should end the client session (not login-form / background poll noise). */
export const isSessionInvalid401 = (url: string, status: number | undefined): boolean => {
  if (status !== 401) return false
  if (isPublicAuthApiPath(url)) return false
  if (url.includes('/billing/') || url.includes('/payments/')) return false
  const token = localStorage.getItem('pocketfi_token')
  if (!token || token.split('.').length !== 3) return false
  // Only /auth/me (and explicit refresh failure) should force logout — not notification polls.
  return url.includes('/auth/me') || url.includes('/auth/session/refresh')
}

const wipeAuthStorage = () => {
  localStorage.removeItem('pocketfi_token')
  localStorage.removeItem('pocketfi_user_id')
  localStorage.removeItem('pocketfi_user_email')
  sessionStorage.removeItem(PROFILE_CACHE_KEY)
  invalidateCache()
  delete apiClient.defaults.headers.common['Authorization']
}

export const clearAuthSession = (message?: string) => {
  wipeAuthStorage()
  emitAuthSessionEvent({ reason: 'cleared', message })
}

const PENDING_OTP_KEY = 'pocketfi_pending_otp'

export type PendingOtpState = {
  purpose: 'signup' | 'reactivate' | 'reset'
  email: string
  message?: string
}

export const savePendingOtp = (state: PendingOtpState) => {
  sessionStorage.setItem(PENDING_OTP_KEY, JSON.stringify(state))
}

export const readPendingOtp = (): PendingOtpState | null => {
  try {
    const raw = sessionStorage.getItem(PENDING_OTP_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as PendingOtpState
    if (!parsed?.email || !parsed?.purpose) return null
    return parsed
  } catch {
    return null
  }
}

export const clearPendingOtp = () => {
  sessionStorage.removeItem(PENDING_OTP_KEY)
}

/** First argument must be PocketFi `user_id`. Pass JWT as `explicitToken`. */
export const setAuthSession = (
  userIdOrToken: string,
  email?: string,
  explicitToken?: string,
) => {
  let token = ''
  let userId = ''

  if (userIdOrToken && userIdOrToken.includes('.') && userIdOrToken.split('.').length === 3) {
    token = userIdOrToken
  } else if (userIdOrToken) {
    userId = userIdOrToken
  }

  if (explicitToken && explicitToken.includes('.') && explicitToken.split('.').length === 3) {
    token = explicitToken
  }

  if (!token) {
    const existing = localStorage.getItem('pocketfi_token')
    if (existing && existing.includes('.') && existing.split('.').length === 3) {
      token = existing
    }
  }

  if (token) {
    localStorage.setItem('pocketfi_token', token)
    apiClient.defaults.headers.common['Authorization'] = `Bearer ${token}`
    invalidateCache('auth:')
  }

  if (userId) {
    localStorage.setItem('pocketfi_user_id', userId)
  }
  if (email) {
    localStorage.setItem('pocketfi_user_email', email.toLowerCase().trim())
  }

  if (token || userId) {
    emitAuthSessionEvent({ reason: 'updated' })
  }
}

/** @deprecated Use setAuthSession / clearAuthSession */
export const setAuthToken = (token: string | null) => {
  if (token) {
    setAuthSession(token)
  } else {
    clearAuthSession()
  }
}

apiClient.interceptors.request.use((config) => {
  const token = localStorage.getItem('pocketfi_token')
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  } else {
    delete config.headers.Authorization
  }
  return config
})

apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    const url = error.config?.url || ''
    const status = error.response?.status
    if (isSessionInvalid401(url, status)) {
      const detail = error.response?.data?.detail
      const msg =
        typeof detail === 'string'
          ? detail
          : 'Your session was signed out. Please sign in again.'
      wipeAuthStorage()
      emitAuthSessionEvent({ reason: 'expired', message: msg })
    }
    if (error.response?.status === 402) {
      const detail = error.response?.data?.detail
      const parsed = parsePaywallError(detail)
      if (parsed) {
        openPaywall(parsed)
      } else {
        openPaywall({
          code: 'PLAN_LIMIT_REACHED',
          message: typeof detail === 'string' ? detail : 'Upgrade to PocketFi Pro to continue.',
          feature: 'subscription',
          plan: 'free',
          required_plan: 'wealth',
        })
      }
    }
    return Promise.reject(error)
  },
)

export const syncUserProfile = async (): Promise<UserProfile> => {
  const response = await apiClient.post<UserProfile>('/auth/sync-profile')
  return response.data
}

export const ssoLogin = async (payload: {
  email: string
  name?: string
  provider?: string
  clerk_token?: string
  token?: string
}): Promise<any> => {
  const response = await apiClient.post('/auth/sso-login', payload)
  return response.data
}

export const fetchCurrentProfile = async (): Promise<UserProfile> => {
  const uid = getActiveUserId() || 'anon'
  const tokenTail = (getActiveToken() || '').slice(-12)
  return cachedGet('auth:profile', { uid, tokenTail }, async () => {
    const response = await apiClient.get<UserProfile>('/auth/me')
    sessionStorage.setItem(PROFILE_CACHE_KEY, JSON.stringify(response.data))
    return response.data
  }, 30_000)
}

export const refreshAuthSession = async (): Promise<string | null> => {
  if (!getActiveToken()) return null
  try {
    const response = await apiClient.post<{ access_token: string }>('/auth/session/refresh')
    const accessToken = response.data?.access_token
    if (!accessToken) return null
    const uid = getActiveUserId()
    const email = getActiveUserEmail()
    if (uid) setAuthSession(uid, email || undefined, accessToken)
    return accessToken
  } catch {
    return null
  }
}

export const updateUserProfile = async (payload: any): Promise<UserProfile> => {
  const response = await apiClient.put<UserProfile>('/auth/profile', payload)
  invalidateCache('auth:')
  invalidateCache('dashboard:')
  sessionStorage.setItem(PROFILE_CACHE_KEY, JSON.stringify(response.data))
  return response.data
}

export interface OnboardingState {
  current_step: number
  steps_completed: Record<string, boolean>
  completion_percentage: number
  primary_goal?: string | null
  onboarding_completed?: boolean
}

export const fetchOnboardingState = async (): Promise<OnboardingState> => {
  const response = await apiClient.get<OnboardingState>('/auth/onboarding-state')
  return response.data
}

export const patchOnboardingState = async (payload: Partial<OnboardingState>): Promise<OnboardingState> => {
  const response = await apiClient.patch<OnboardingState>('/auth/onboarding-state', payload)
  invalidateCache('auth:')
  return response.data
}

export const revertOperation = async (operationId: string) => {
  const response = await apiClient.post(`/operations/${operationId}/revert`)
  invalidateCache('ledger:')
  invalidateCache('dashboard:')
  invalidateCache('budget:')
  invalidateCache('accounts:')
  return response.data
}

export const fetchAdminUsers = async (): Promise<UserProfile[]> => {
  const response = await apiClient.get<UserProfile[]>('/admin/users')
  return response.data
}

export const resetUserDataAdmin = async (targetUserId: string) => {
  const response = await apiClient.post(`/admin/users/${encodeURIComponent(targetUserId)}/reset-data`)
  return response.data
}

export const fetchSystemHealth = async (): Promise<SystemHealth> => {
  const response = await apiClient.get<SystemHealth>('/admin/health')
  return response.data
}

export const seedDemoData = async () => {
  const response = await apiClient.post('/admin/seed-demo-data')
  return response.data
}

// --- Notifications APIs ---
export const fetchNotifications = async () => {
  const response = await apiClient.get('/notifications')
  return response.data
}

export const resolveNotification = async (id: string, action: 'keep' | 'delete' = 'keep') => {
  const response = await apiClient.post(`/notifications/${id}/resolve`, { action })
  return response.data
}

// --- Dashboard APIs ---
export const seedGoalFromIntent = async (intent: string, payload: Record<string, unknown>) => {
  const response = await apiClient.post('/goals/seed-from-intent', { intent, payload })
  return response.data
}

export const fetchDashboardIntelligence = async () => {
  return cachedGet('dashboard:intelligence', {}, async () => {
    const response = await apiClient.get('/dashboard/intelligence')
    return response.data
  }, 30_000)
}

export const fetchDashboardSummary = async (range: string = 'ytd') => {
  return cachedGet('dashboard:summary', { range }, async () => {
    const response = await apiClient.get('/dashboard/summary', { params: { range } })
    return response.data
  }, 30_000)
}

/** Progressive analytics load — falls back to summary payload if endpoint unavailable. */
export const fetchDashboardAnalytics = async (range: string = 'ytd') => {
  try {
    return await cachedGet('dashboard:analytics', { range }, async () => {
      const response = await apiClient.get('/dashboard/analytics', { params: { range } })
      return response.data
    }, 30_000)
  } catch {
    const summary = await fetchDashboardSummary(range)
    return {
      monthly_trend: summary?.monthly_trend,
      expense_by_category: summary?.expense_by_category,
      income_by_category: summary?.income_by_category,
      wealth_summary: summary?.wealth_summary,
      goals_summary: summary?.goals_summary,
    }
  }
}

// --- Ledger APIs ---
export const fetchTransactions = async (
  category?: string,
  type?: string,
  page: number = 1,
  limit: number = 10,
  month?: number,
  year?: number,
  subcategory?: string,
  account_id?: string,
  range?: { period?: string; start_date?: string; end_date?: string; sort?: string }
) => {
  const params: Record<string, string | number> = { page, limit }
  if (category) params.category = category
  if (type) params.trans_type = type
  if (month) params.month = month
  if (year) params.year = year
  if (subcategory) params.subcategory = subcategory
  if (account_id) params.account_id = account_id
  if (range?.period) params.period = range.period
  if (range?.start_date) params.start_date = range.start_date
  if (range?.end_date) params.end_date = range.end_date
  if (range?.sort) params.sort = range.sort
  return cachedGet('ledger:transactions', params, async () => {
    const response = await apiClient.get('/ledger/transactions', { params })
    return response.data
  }, 15_000)
}

export const createTransaction = async (payload: any) => {
  const response = await apiClient.post('/ledger/transactions', payload)
  invalidateCache('ledger:')
  invalidateCache('dashboard:')
  invalidateCache('budget:')
  invalidateCache('accounts:')
  return response.data
}

export const updateTransaction = async (id: string, payload: any) => {
  const response = await apiClient.put(`/ledger/transactions/${id}`, payload)
  invalidateCache('ledger:')
  invalidateCache('dashboard:')
  invalidateCache('budget:')
  invalidateCache('accounts:')
  return response.data
}

export const deleteTransaction = async (id: string) => {
  const response = await apiClient.delete(`/ledger/transactions/${id}`)
  invalidateCache('ledger:')
  invalidateCache('dashboard:')
  invalidateCache('budget:')
  invalidateCache('accounts:')
  return response.data
}

export const parseSMS = async (smsText: string) => {
  const response = await apiClient.post('/parser/sms', { sms_text: smsText })
  return response.data
}

export type ImportPreviewOptions = {
  columnMap?: Record<string, string>
  rememberFormat?: boolean
  templateDisplayName?: string
  /** UI hint: investments | transactions — prefers matching sheet kind server-side */
  importIntent?: 'investments' | 'transactions'
  onProgress?: (progress: ImportPreviewProgress) => void
}

export type NormalizedHoldingCandidate = {
  instrument_name: string
  symbol: string
  isin: string
  quantity: number | null
  average_cost: number | null
  current_price: number | null
  current_value: number | null
  asset_class: string
  currency: string
  broker_account_hint: string
  source_sheet: string
  row_number: number
  requires_review: boolean
  confidence: string
  review_reasons: string[]
  import_action?: 'CREATE' | 'UPDATE' | 'UNCHANGED' | 'REVIEW' | 'SKIP' | 'ERROR'
  import_action_reason?: string
  matched_asset_id?: string | null
}

export type ImportAccountCandidate = {
  candidate_id: string
  institution?: string | null
  display_name: string
  account_type: string
  resolution_status: 'EXACT_MATCH' | 'LIKELY_MATCH' | 'AMBIGUOUS' | 'NO_MATCH'
  matched_account_id?: string | null
  confidence?: number
  candidates: { account_id: string; name: string; account_type: string; score: number; reason?: string }[]
  requires_review?: boolean
  requires_user_selection?: boolean
  allow_create?: boolean
  source_labels?: string[]
}

export type ImportAccountResolution = {
  status: 'EXACT_MATCH' | 'LIKELY_MATCH' | 'AMBIGUOUS' | 'NO_MATCH'
  matched_account_id?: string | null
  display_name: string
  institution?: string | null
  confidence?: number
  candidates: ImportAccountCandidate['candidates']
  requires_user_selection?: boolean
  allow_create?: boolean
}

export type FileImportPreviewResponse = {
  import_kind?: 'holdings' | 'bank_transactions' | string
  document_type?: string
  institution?: string | null
  confidence?: number
  holdings?: NormalizedHoldingCandidate[]
  preview_holdings?: NormalizedHoldingCandidate[]
  preview_transactions?: unknown[]
  accounts?: ImportAccountCandidate[]
  account_resolution?: ImportAccountResolution
  sheets?: {
    sheet_name?: string
    detected_kind?: string
    selected?: boolean
    row_count?: number
    confidence?: number
  }[]
  requires_review?: boolean
  warnings?: string[]
  commit_enabled?: boolean
  commit_message?: string
  column_mapping?: { requires_manual_mapping?: boolean }
  total_records?: number
  row_stats?: { import_actions?: Record<string, number> }
  existing_accounts?: { id: string; name: string; type: string }[]
  import_fingerprint?: string
}

export type ImportPreviewProgress = {
  completed: number
  total: number
  phase: string
  pct: number
  etaSeconds: number
}

async function consumeImportPreviewStream(
  response: Response,
  onProgress?: (progress: ImportPreviewProgress) => void,
): Promise<any> {
  if (!response.ok) {
    let detail = response.statusText
    try {
      const errBody = await response.json()
      detail = formatApiErrorDetail(errBody?.detail, detail)
    } catch {
      /* ignore */
    }
    throw new Error(detail)
  }

  const reader = response.body?.getReader()
  if (!reader) {
    throw new Error('Preview stream unavailable')
  }

  const decoder = new TextDecoder()
  let buffer = ''
  const startMs = Date.now()

  while (true) {
    const { done, value } = await reader.read()
    if (done) break
    buffer += decoder.decode(value, { stream: true })
    const lines = buffer.split('\n')
    buffer = lines.pop() || ''
    for (const line of lines) {
      const trimmed = line.trim()
      if (!trimmed) continue
      const event = JSON.parse(trimmed) as {
        event: string
        completed?: number
        total?: number
        phase?: string
        data?: unknown
        detail?: string
      }
      if (event.event === 'progress') {
        const completed = event.completed ?? 0
        const total = Math.max(1, event.total ?? 1)
        const pct = Math.min(100, Math.round((completed / total) * 100))
        const elapsedSec = (Date.now() - startMs) / 1000
        const speed = completed / Math.max(0.05, elapsedSec)
        const etaSeconds = Math.max(0, Math.ceil((total - completed) / Math.max(speed, 0.01)))
        onProgress?.({
          completed,
          total,
          phase: event.phase || 'parsing_rows',
          pct,
          etaSeconds,
        })
      } else if (event.event === 'complete') {
        return event.data
      } else if (event.event === 'error') {
        throw new Error(event.detail || 'Import preview failed')
      }
    }
  }
  throw new Error('Import preview ended before completion')
}

function importPreviewAuthHeaders(): Record<string, string> {
  const headers: Record<string, string> = {}
  const token = getActiveToken()
  if (token) headers.Authorization = `Bearer ${token}`
  return headers
}

export const previewCSVImport = async (
  csvText: string,
  filename = 'upload.csv',
  options?: ImportPreviewOptions,
) => {
  if (options?.onProgress) {
    const response = await fetch(`${API_BASE_URL}/parser/csv-preview-stream`, {
      method: 'POST',
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        ...importPreviewAuthHeaders(),
      },
      body: JSON.stringify({
        csv_text: csvText,
        filename,
        column_map: options?.columnMap,
        remember_format: options?.rememberFormat ?? false,
        template_display_name: options?.templateDisplayName,
      }),
    })
    return consumeImportPreviewStream(response, options.onProgress)
  }

  const response = await apiClient.post('/parser/csv-preview', {
    csv_text: csvText,
    filename,
    column_map: options?.columnMap,
    remember_format: options?.rememberFormat ?? false,
    template_display_name: options?.templateDisplayName,
  })
  return response.data
}

/** Upload CSV/TSV/TXT/XLSX for server-side tabular extraction + preview. */
export const previewFileImport = async (file: File, options?: ImportPreviewOptions) => {
  if (options?.onProgress) {
    const form = new FormData()
    form.append('file', file)
    if (options?.columnMap) {
      form.append('column_map_json', JSON.stringify(options.columnMap))
    }
    if (options?.rememberFormat) {
      form.append('remember_format', 'true')
    }
    if (options?.templateDisplayName) {
      form.append('template_display_name', options.templateDisplayName)
    }
    if (options?.importIntent) {
      form.append('import_intent', options.importIntent)
    }
    const response = await fetch(`${API_BASE_URL}/parser/file-preview-stream`, {
      method: 'POST',
      body: form,
      credentials: 'include',
      headers: importPreviewAuthHeaders(),
    })
    return consumeImportPreviewStream(response, options.onProgress)
  }

  const form = new FormData()
  form.append('file', file)
  if (options?.columnMap) {
    form.append('column_map_json', JSON.stringify(options.columnMap))
  }
  if (options?.rememberFormat) {
    form.append('remember_format', 'true')
  }
  if (options?.templateDisplayName) {
    form.append('template_display_name', options.templateDisplayName)
  }
  if (options?.importIntent) {
    form.append('import_intent', options.importIntent)
  }
  const response = await apiClient.post('/parser/file-preview', form, {
    headers: { 'Content-Type': 'multipart/form-data' },
  })
  return response.data
}

export type HoldingsCommitPayload = {
  account_id: string
  account_confirmed: boolean
  holdings: NormalizedHoldingCandidate[]
  idempotency_key: string
  skip_row_numbers?: number[]
}

export const commitHoldingsImport = async (payload: HoldingsCommitPayload) => {
  const response = await apiClient.post('/parser/holdings-commit', payload)
  invalidateCache('portfolio:')
  invalidateCache('accounts:')
  invalidateCache('dashboard:')
  return response.data as {
    status: string
    stats: Record<string, number>
    row_errors: { row_number: number; code: string; message: string }[]
  }
}

export const commitCSVImport = async (accountResolutions: any, transactions: any[]) => {
  const response = await apiClient.post('/parser/csv-commit', {
    account_resolutions: accountResolutions,
    transactions: transactions
  })
  invalidateCache('ledger:')
  invalidateCache('dashboard:')
  invalidateCache('budget:')
  invalidateCache('accounts:')
  invalidateCache('portfolio:')
  return response.data
}

// --- Accounts APIs ---
export const fetchAccounts = async () => {
  return cachedGet('accounts:list', {}, async () => {
    const response = await apiClient.get('/accounts')
    return response.data
  }, 30_000)
}

export const createAccount = async (payload: any) => {
  const response = await apiClient.post('/accounts', payload)
  invalidateCache('accounts:')
  invalidateCache('portfolio:')
  invalidateCache('dashboard:')
  return response.data
}

export const updateAccount = async (id: string, payload: any) => {
  const response = await apiClient.put(`/accounts/${encodeURIComponent(id)}`, payload)
  invalidateCache('accounts:')
  invalidateCache('portfolio:')
  invalidateCache('dashboard:')
  return response.data
}

export const deleteAccount = async (id: string) => {
  const response = await apiClient.delete(`/accounts/${encodeURIComponent(id)}`)
  invalidateCache('accounts:')
  invalidateCache('portfolio:')
  invalidateCache('dashboard:')
  return response.data
}

// --- Portfolio & Assets APIs ---
export const fetchAssets = async () => {
  return cachedGet('portfolio:assets', {}, async () => {
    const response = await apiClient.get('/portfolio/assets')
    return response.data
  }, 30_000)
}

export const createAsset = async (payload: any) => {
  const response = await apiClient.post('/portfolio/assets', payload)
  invalidateCache('portfolio:')
  invalidateCache('dashboard:')
  return response.data
}

export const updateAsset = async (id: string, payload: any) => {
  const response = await apiClient.put(`/portfolio/assets/${encodeURIComponent(id)}`, payload)
  invalidateCache('portfolio:')
  invalidateCache('dashboard:')
  return response.data
}

export const deleteAsset = async (id: string) => {
  const response = await apiClient.delete(`/portfolio/assets/${encodeURIComponent(id)}`)
  invalidateCache('portfolio:')
  invalidateCache('dashboard:')
  return response.data
}

export const fetchLiabilities = async () => {
  return cachedGet('portfolio:liabilities', {}, async () => {
    const response = await apiClient.get('/portfolio/liabilities')
    return response.data
  }, 30_000)
}

export const createLiability = async (payload: any) => {
  const response = await apiClient.post('/portfolio/liabilities', payload)
  invalidateCache('portfolio:')
  invalidateCache('dashboard:')
  return response.data
}

export const updateLiability = async (id: string, payload: any) => {
  const response = await apiClient.put(`/portfolio/liabilities/${encodeURIComponent(id)}`, payload)
  invalidateCache('portfolio:')
  invalidateCache('dashboard:')
  return response.data
}

export const deleteLiability = async (id: string) => {
  const response = await apiClient.delete(`/portfolio/liabilities/${encodeURIComponent(id)}`)
  invalidateCache('portfolio:')
  invalidateCache('dashboard:')
  return response.data
}

// --- Goals & FIRE APIs ---
export const fetchGoals = async () => {
  const response = await apiClient.get('/goals')
  return response.data
}

export const createGoal = async (payload: any) => {
  const response = await apiClient.post('/goals', payload)
  return response.data
}

export const updateGoal = async (id: string, payload: any) => {
  const response = await apiClient.put(`/goals/${id}`, payload)
  return response.data
}

export const deleteGoal = async (id: string) => {
  const response = await apiClient.delete(`/goals/${id}`)
  return response.data
}

export const fetchMasterPlannerSummary = async () => {
  const response = await apiClient.get('/goals/master-planner-summary')
  return response.data
}

export const simulateFIRE = async (payload: any) => {
  const response = await apiClient.post('/goals/fire-simulate', payload)
  return response.data
}

export const simulateMonteCarloFIRE = async (payload: any) => {
  const response = await apiClient.post('/fire/monte-carlo', payload)
  return response.data
}

export const fetchHealthScore = async () => {
  const response = await apiClient.get('/dashboard/health-score')
  return response.data
}

export const fetchFinancialSnapshot = async () => {
  const response = await apiClient.get('/dashboard/financial-snapshot')
  return response.data
}

export const fetchProactiveInsights = async () => {
  const response = await apiClient.get('/dashboard/insights')
  return response.data
}

export const submitPublicContact = async (payload: {
  name: string
  email: string
  category: string
  subject: string
  message: string
}) => {
  const response = await apiClient.post('/public/contact', payload)
  return response.data as { status: string; message: string; reference?: string }
}

export const fetchBillingPlans = async () => {
  const response = await apiClient.get('/billing/plans')
  return response.data
}

export const fetchBillingStatus = async () => {
  const response = await apiClient.get('/billing/status')
  return response.data
}

export const upgradeBillingPlan = async (planId: string, founderCode?: string, promoCode?: string) => {
  const response = await apiClient.post('/billing/upgrade', {
    plan_id: planId,
    founder_code: founderCode,
    promo_code: promoCode,
  })
  return response.data
}

export const redeemBillingPromo = async (promoCode: string) => {
  const response = await apiClient.post('/billing/redeem-promo', {
    promo_code: promoCode,
  })
  return response.data
}

export const fetchBillingManage = async () => {
  const response = await apiClient.get('/billing/manage')
  return response.data
}

export const changeBillingPlan = async (planId: string) => {
  const response = await apiClient.post('/billing/change-plan', { plan_id: planId })
  return response.data
}

export const cancelBillingSubscription = async (immediate = false) => {
  const response = await apiClient.post('/billing/cancel', { immediate })
  return response.data
}

export const reactivateBillingSubscription = async () => {
  const response = await apiClient.post('/billing/reactivate')
  return response.data
}

export const createBillingCheckout = async (planId: string, founderCode?: string) => {
  const response = await apiClient.post('/billing/checkout', {
    plan_id: planId,
    founder_code: founderCode,
  })
  return response.data
}

/** Razorpay Standard Checkout — create order (amount in paise). */
export const createPaymentOrder = async (amountPaise: number, receipt?: string) => {
  const response = await apiClient.post('/payments/create-order', {
    amount: amountPaise,
    currency: 'INR',
    receipt,
  })
  return response.data as {
    order_id: string
    amount: number
    currency: string
    key_id: string
    receipt: string
  }
}

export const verifyBillingPayment = async (payload: Record<string, string | undefined>) => {
  const response = await apiClient.post('/billing/verify', payload)
  return response.data
}

/** Razorpay Standard Checkout — verify payment signature. */
export const verifyRazorpayPayment = async (payload: {
  razorpay_order_id: string
  razorpay_payment_id: string
  razorpay_signature: string
}) => {
  const response = await apiClient.post('/payments/verify-payment', payload)
  return response.data
}

export const fetchBillingPaymentStatus = async (txnid: string) => {
  const response = await apiClient.get(`/billing/payment-status/${encodeURIComponent(txnid)}`)
  return response.data
}

export const fetchBillingMe = async () => {
  const response = await apiClient.get('/billing/me')
  return response.data
}

export const fetchBillingEntitlements = async () => {
  const response = await apiClient.get('/billing/entitlements')
  return response.data
}

export const exportAccountData = async () => {
  const response = await apiClient.get('/account/export', { responseType: 'blob' })
  const blob = new Blob([response.data], { type: 'application/json' })
  const url = window.URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = `pocketfi-export-${new Date().toISOString().slice(0, 10)}.json`
  document.body.appendChild(link)
  link.click()
  link.remove()
  window.URL.revokeObjectURL(url)
}

export const chatArthurAI = async (prompt: string) => {
  const response = await apiClient.post('/ai/arthur-chat', { prompt })
  return response.data
}

// --- Budgeting & Rules APIs ---
export const fetchBudgets = async (month?: number, year?: number) => {
  const params: Record<string, number> = {}
  if (month) params.month = month
  if (year) params.year = year
  return cachedGet('budget:list', params, async () => {
    const response = await apiClient.get('/budget', { params })
    return response.data
  }, 15_000)
}

export const saveBudget = async (category: string, allocated_amount: number) => {
  const response = await apiClient.post('/budget', { category, allocated_amount })
  invalidateCache('budget:')
  return response.data
}

export const deleteBudget = async (id: string) => {
  const response = await apiClient.delete(`/budget/${id}`)
  invalidateCache('budget:')
  return response.data
}

export const autoAllocateBudgets = async (monthlyIncome?: number) => {
  const response = await apiClient.post('/budget/auto-allocate', null, {
    params: monthlyIncome != null ? { monthly_income: monthlyIncome } : {},
  })
  invalidateCache('budget:')
  return response.data
}

export const fetchBudgetSuggestions = async (monthlyIncome: number = 350000) => {
  const response = await apiClient.get('/budget/suggestions', { params: { monthly_income: monthlyIncome } })
  return response.data
}

export const fetchRecurringEntries = async () => {
  const response = await apiClient.get('/budget/recurring')
  return response.data
}

export const createRecurringEntry = async (payload: any) => {
  const response = await apiClient.post('/budget/recurring', payload)
  return response.data
}

export const deleteRecurringEntry = async (id: string) => {
  const response = await apiClient.delete(`/budget/recurring/${id}`)
  return response.data
}

export const fetchCustomCategories = async () => {
  const response = await apiClient.get('/budget/custom-categories')
  return response.data
}

export const createCustomCategory = async (payload: any) => {
  const response = await apiClient.post('/budget/custom-categories', payload)
  return response.data
}

export const updateCustomCategory = async (id: string, payload: any) => {
  const response = await apiClient.put(`/budget/custom-categories/${encodeURIComponent(id)}`, payload)
  return response.data
}

export const deleteCustomCategory = async (id: string) => {
  const response = await apiClient.delete(`/budget/custom-categories/${encodeURIComponent(id)}`)
  return response.data
}

export const fetchTaxonomyOverrides = async () => {
  const response = await apiClient.get('/budget/taxonomy-overrides')
  return response.data
}

export const createTaxonomyOverride = async (payload: any) => {
  const response = await apiClient.post('/budget/taxonomy-overrides', payload)
  return response.data
}

export const updateTaxonomyOverride = async (id: string, payload: any) => {
  const response = await apiClient.put(`/budget/taxonomy-overrides/${encodeURIComponent(id)}`, payload)
  return response.data
}

export const deleteTaxonomyOverride = async (id: string) => {
  const response = await apiClient.delete(`/budget/taxonomy-overrides/${encodeURIComponent(id)}`)
  return response.data
}

export const fetchBudgetRules = async () => {
  const response = await apiClient.get('/budget/rules')
  return response.data
}

export const createBudgetRule = async (payload: any) => {
  const response = await apiClient.post('/budget/rules', payload)
  return response.data
}

// --- OTP Signup & Verification APIs ---
export const signupUser = async (payload: any) => {
  const response = await apiClient.post('/auth/signup', payload)
  return response.data
}

export const verifyOTP = async (payload: any) => {
  const response = await apiClient.post('/auth/verify-otp', payload)
  return response.data
}

export const resendOtp = async (payload: { email: string; purpose: 'signup' | 'reset' | 'reactivate' }) => {
  const response = await apiClient.post('/auth/resend-otp', payload)
  return response.data
}

export const logoutUser = async () => {
  const response = await apiClient.post('/auth/logout')
  return response.data
}

export const forgotPassword = async (payload: { email: string }) => {
  const response = await apiClient.post('/auth/forgot-password', payload)
  return response.data
}

export const resetPassword = async (payload: {
  email: string
  otp_code: string
  password: string
  confirm_password: string
}) => {
  const response = await apiClient.post('/auth/reset-password', payload)
  return response.data
}

// --- Feedback & Support Ticket APIs ---
export const createSupportTicket = async (payload: any) => {
  const response = await apiClient.post('/support/tickets', payload)
  return response.data
}

export const fetchUserTickets = async () => {
  const response = await apiClient.get('/support/tickets')
  return response.data
}

export const fetchAdminTickets = async () => {
  const response = await apiClient.get('/admin/support/tickets')
  return response.data
}

export const replySupportTicket = async (ticketId: string, replyMessage: string) => {
  const response = await apiClient.post(`/admin/support/tickets/${ticketId}/reply`, { reply_message: replyMessage })
  return response.data
}

// --- Login & Account Management APIs ---
export const loginUser = async (payload: any) => {
  const response = await apiClient.post('/auth/login', payload)
  const data = response.data
  if (data?.access_token && data?.profile?.user_id) {
    setAuthSession(data.profile.user_id, data.profile.email, data.access_token)
  }
  return data
}

export const suspendUserAccount = async () => {
  const response = await apiClient.post('/auth/suspend-account')
  return response.data
}

export const deleteUserAccount = async () => {
  const response = await apiClient.delete('/auth/delete-account')
  return response.data
}

export const deleteAdminUser = async (userId: string) => {
  const response = await apiClient.delete(`/admin/users/${encodeURIComponent(userId)}`)
  return response.data
}

export const fetchAdminBillingOverview = async () => {
  const response = await apiClient.get('/admin/billing/overview')
  return response.data
}

export const fetchAdminBillingPayments = async (limit = 100) => {
  const response = await apiClient.get('/admin/billing/payments', { params: { limit } })
  return response.data
}

export const fetchAdminBillingUsers = async () => {
  const response = await apiClient.get('/admin/billing/users')
  return response.data
}

export const adminSetUserPlan = async (
  userId: string,
  payload: {
    action: 'grant_wealth' | 'revoke_wealth' | 'set_free' | 'grant_trial'
    plan_id?: string
    note?: string
  },
) => {
  const response = await apiClient.post(`/admin/billing/users/${encodeURIComponent(userId)}/plan`, payload)
  return response.data
}

export const fetchAdminBillingPricing = async () => {
  const response = await apiClient.get('/admin/billing/pricing')
  return response.data
}

export const updateAdminBillingPricing = async (payload: {
  wealth_monthly_inr?: number | null
  wealth_annual_inr?: number | null
  founder_annual_inr?: number | null
  founder_lifetime_inr?: number | null
}) => {
  const response = await apiClient.put('/admin/billing/pricing', payload)
  return response.data
}

export const updateAdminUserPricing = async (
  userId: string,
  payload: {
    wealth_monthly_inr?: number | null
    wealth_annual_inr?: number | null
    founder_annual_inr?: number | null
    founder_lifetime_inr?: number | null
    note?: string | null
  },
) => {
  const response = await apiClient.post(`/admin/billing/users/${encodeURIComponent(userId)}/pricing`, payload)
  return response.data
}

export const fetchAdminBillingInsights = async () => {
  const response = await apiClient.post('/admin/billing/insights')
  return response.data
}
