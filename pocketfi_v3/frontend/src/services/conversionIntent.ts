const STORAGE_KEY = 'pocketfi.conversion.intent.v1'

export type ConversionIntent = {
  intent: string
  payload: Record<string, unknown>
  source?: string
  saved_at: string
}

export function saveConversionIntent(intent: string, payload: Record<string, unknown>, source?: string) {
  const record: ConversionIntent = {
    intent,
    payload,
    source,
    saved_at: new Date().toISOString(),
  }
  localStorage.setItem(STORAGE_KEY, JSON.stringify(record))
}

export function peekConversionIntent(): ConversionIntent | null {
  const raw = localStorage.getItem(STORAGE_KEY)
  if (!raw) return null
  try {
    return JSON.parse(raw) as ConversionIntent
  } catch {
    return null
  }
}

export function clearConversionIntent() {
  localStorage.removeItem(STORAGE_KEY)
}
