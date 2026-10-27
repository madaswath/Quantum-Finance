/** Predictive budget burn colors — never color-only; pair with text labels. */
export type BudgetBurnLevel = 'brand' | 'warning' | 'strong-warning' | 'expense'

export function getBudgetBurnLevel(spent: number, allocated: number): BudgetBurnLevel {
  if (allocated <= 0) return 'brand'
  const pct = (spent / allocated) * 100
  if (pct > 100) return 'expense'
  if (pct >= 90) return 'strong-warning'
  if (pct >= 70) return 'warning'
  return 'brand'
}

export function getBudgetBurnBarClass(level: BudgetBurnLevel): string {
  switch (level) {
    case 'expense':
      return 'bg-expense'
    case 'strong-warning':
      return 'bg-warning'
    case 'warning':
      return 'bg-warning/70'
    default:
      return 'bg-brand'
  }
}

/** Bar fill width (0–100) from spent vs allocated; full bar when over budget or spent with zero cap. */
export function budgetSpentBarWidthPct(spent: number, allocated: number): number {
  if (allocated <= 0) return spent > 0 ? 100 : 0
  return Math.min(100, (spent / allocated) * 100)
}

export function getBudgetBurnLabel(spent: number, allocated: number): string | null {
  if (allocated <= 0) return null
  const pct = Math.round((spent / allocated) * 100)
  if (spent > allocated) {
    const over = spent - allocated
    return `${pct}% · ₹${Math.round(over).toLocaleString('en-IN')} over budget`
  }
  if (pct >= 90) return `${pct}% · Near limit`
  if (pct >= 70) return `${pct}% · Approaching limit`
  return null
}
