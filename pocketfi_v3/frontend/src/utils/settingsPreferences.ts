export type TextScale = 'sm' | 'default' | 'lg' | 'xl'

export type NotificationChannelPrefs = {
  email: boolean
  inApp: boolean
}

export type NotificationPreferences = {
  subscription_renewal: NotificationChannelPrefs
  recurring_payment: NotificationChannelPrefs
  weekly_portfolio: NotificationChannelPrefs
  budget_alerts: NotificationChannelPrefs
  daily_transaction_reminder: NotificationChannelPrefs
}

const TEXT_SCALE_KEY = 'pocketfi.settings.textScale.v1'
const NOTIFICATION_PREFS_KEY = 'pocketfi.settings.notifications.v1'
const ROLLUP_CURRENCY_KEY = 'pocketfi.settings.rollupCurrency.v1'

const TEXT_SCALE_MULTIPLIERS: Record<TextScale, number> = {
  sm: 0.9375,
  default: 1,
  lg: 1.0625,
  xl: 1.125,
}

export const TEXT_SCALE_LABELS: Record<TextScale, string> = {
  sm: 'Small',
  default: 'Default',
  lg: 'Large',
  xl: 'Extra large',
}

export const TEXT_SCALE_ORDER: TextScale[] = ['sm', 'default', 'lg', 'xl']

export const DEFAULT_NOTIFICATION_PREFERENCES: NotificationPreferences = {
  subscription_renewal: { email: true, inApp: true },
  recurring_payment: { email: true, inApp: true },
  weekly_portfolio: { email: true, inApp: false },
  budget_alerts: { email: false, inApp: true },
  daily_transaction_reminder: { email: false, inApp: false },
}

export function mergeNotificationPreferences(
  server: Partial<NotificationPreferences> | null | undefined,
): NotificationPreferences {
  const base = { ...DEFAULT_NOTIFICATION_PREFERENCES }
  if (!server) return base
  for (const key of Object.keys(base) as (keyof NotificationPreferences)[]) {
    const row = server[key]
    if (row && typeof row === 'object') {
      base[key] = {
        email: Boolean(row.email),
        inApp: Boolean(row.inApp),
      }
    }
  }
  return base
}

export const ROLLUP_CURRENCY_OPTIONS = [
  { code: 'INR', label: '₹ INR (Indian Rupee)' },
  { code: 'USD', label: '$ USD (US Dollar)' },
  { code: 'EUR', label: '€ EUR (Euro)' },
  { code: 'GBP', label: '£ GBP (British Pound)' },
  { code: 'AED', label: 'د.إ AED (UAE Dirham)' },
  { code: 'SGD', label: 'S$ SGD (Singapore Dollar)' },
] as const

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key)
    if (!raw) return fallback
    return JSON.parse(raw) as T
  } catch {
    return fallback
  }
}

export function getTextScale(): TextScale {
  const raw = localStorage.getItem(TEXT_SCALE_KEY)
  if (raw === 'sm' || raw === 'default' || raw === 'lg' || raw === 'xl') return raw
  return 'default'
}

export function setTextScale(scale: TextScale): void {
  localStorage.setItem(TEXT_SCALE_KEY, scale)
  applyTextScale(scale)
  window.dispatchEvent(new CustomEvent('pocketfi:text-scale', { detail: scale }))
}

export function applyTextScale(scale: TextScale = getTextScale()): void {
  const multiplier = TEXT_SCALE_MULTIPLIERS[scale] ?? 1
  document.documentElement.style.setProperty('--pf-text-scale', String(multiplier))
  document.documentElement.dataset.pfTextScale = scale
}

export function getNotificationPreferences(): NotificationPreferences {
  return readJson(NOTIFICATION_PREFS_KEY, DEFAULT_NOTIFICATION_PREFERENCES)
}

export function setNotificationPreferences(prefs: NotificationPreferences): void {
  localStorage.setItem(NOTIFICATION_PREFS_KEY, JSON.stringify(prefs))
}

export function getRollupCurrency(fallback = 'INR'): string {
  return localStorage.getItem(ROLLUP_CURRENCY_KEY) || fallback
}

export function setRollupCurrency(code: string): void {
  localStorage.setItem(ROLLUP_CURRENCY_KEY, code.toUpperCase())
}
