/** Compact Indian currency: K (<1L), L (lakhs), Cr (crores). Handles negatives. */

export function formatINRCompact(
  value: number | string | null | undefined,
  options?: { signed?: boolean; decimals?: { k?: number; l?: number; cr?: number } },
): string {
  const num = Number(value) || 0
  const abs = Math.abs(num)
  const dec = {
    k: options?.decimals?.k ?? 1,
    l: options?.decimals?.l ?? 2,
    cr: options?.decimals?.cr ?? 2,
  }

  let body: string
  if (abs >= 10_000_000) {
    body = `${(abs / 10_000_000).toFixed(dec.cr)}Cr`
  } else if (abs >= 100_000) {
    body = `${(abs / 100_000).toFixed(dec.l)}L`
  } else if (abs >= 1_000) {
    body = `${(abs / 1_000).toFixed(dec.k)}K`
  } else {
    body = abs.toFixed(0)
  }

  if (num < 0) return `-${body}`
  if (options?.signed && num > 0) return `+${body}`
  return body
}

/** ₹ prefix included — e.g. ₹10.25L, ₹-10.25L, ₹2.50Cr */
export function formatINR(value: number | string | null | undefined, options?: { signed?: boolean }): string {
  const compact = formatINRCompact(value, options)
  if (compact.startsWith('-')) return `-₹${compact.slice(1)}`
  if (compact.startsWith('+')) return `+₹${compact.slice(1)}`
  return `₹${compact}`
}

/** Axis/chart ticks — no rupee symbol */
export function formatINRAxis(value: number | string | null | undefined): string {
  return formatINRCompact(value, { decimals: { k: 0, l: 1, cr: 1 } })
}
