const FX_CACHE_KEY = 'pocketfi.fxRates.v1'

export type FxRatesCache = {
  base: string
  rates: Record<string, number>
  fetchedAt: string
}

function readCache(): FxRatesCache | null {
  try {
    const raw = localStorage.getItem(FX_CACHE_KEY)
    if (!raw) return null
    return JSON.parse(raw) as FxRatesCache
  } catch {
    return null
  }
}

function writeCache(cache: FxRatesCache): void {
  localStorage.setItem(FX_CACHE_KEY, JSON.stringify(cache))
}

export function getFxRatesCache(): FxRatesCache | null {
  return readCache()
}

/** Public ECB-backed rates (no API key). */
export async function refreshFxRates(base: string): Promise<FxRatesCache> {
  const normalized = base.toUpperCase()
  const response = await fetch(`https://api.frankfurter.app/latest?from=${encodeURIComponent(normalized)}`)
  if (!response.ok) {
    throw new Error('Could not refresh FX rates. Try again in a moment.')
  }
  const data = (await response.json()) as { base: string; rates: Record<string, number> }
  const cache: FxRatesCache = {
    base: data.base || normalized,
    rates: data.rates || {},
    fetchedAt: new Date().toISOString(),
  }
  writeCache(cache)
  return cache
}

export function formatFxTimestamp(iso: string): string {
  try {
    return new Date(iso).toLocaleString('en-IN')
  } catch {
    return iso
  }
}
