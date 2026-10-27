export function floatVal(v: unknown): number {
  if (v == null || v === '') return 0
  const n = typeof v === 'number' ? v : parseFloat(String(v))
  return Number.isFinite(n) ? n : 0
}

/** True when user has no meaningful financial data yet. */
export function isFinancialEmpty(summary: {
  transaction_count?: number
  total_assets?: unknown
  total_liabilities?: unknown
  net_worth?: unknown
} | null | undefined): boolean {
  if (!summary) return true
  const txCount = summary.transaction_count ?? 0
  const assets = floatVal(summary.total_assets)
  const liabilities = floatVal(summary.total_liabilities)
  const netWorth = floatVal(summary.net_worth)
  return txCount === 0 && assets === 0 && liabilities === 0 && netWorth === 0
}
