type CacheEntry = { data: unknown; expires: number }

const store = new Map<string, CacheEntry>()

export function getCached<T>(key: string): T | null {
  const entry = store.get(key)
  if (!entry || Date.now() > entry.expires) {
    store.delete(key)
    return null
  }
  return entry.data as T
}

export function setCached(key: string, data: unknown, ttlMs = 20_000): void {
  store.set(key, { data, expires: Date.now() + ttlMs })
}

/** Drop cached GET responses. Pass a prefix (e.g. `ledger:`) or omit to clear all. */
export function invalidateCache(prefix?: string): void {
  if (!prefix) {
    store.clear()
    return
  }
  for (const key of store.keys()) {
    if (key.startsWith(prefix)) store.delete(key)
  }
}

export function cacheKey(parts: Record<string, unknown>): string {
  return Object.entries(parts)
    .filter(([, v]) => v !== undefined && v !== null && v !== '')
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([k, v]) => `${k}=${v}`)
    .join('&')
}
