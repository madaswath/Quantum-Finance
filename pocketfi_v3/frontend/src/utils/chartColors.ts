/**
 * PocketFi v3 — Chart Colour Helpers
 *
 * IMPORTANT: Chart colours are an INDEPENDENT palette from semantic UI tokens.
 * These are optimised for graphical encoding (donut charts, bar charts, line charts).
 * NEVER use chart tokens for text labels, badges, or UI component colours.
 *
 * Chart palette is theme-aware through CSS variables:
 *   Dark  → vivid accents on near-black backgrounds
 *   Light → deeper, saturated accents on white/light backgrounds
 *
 * Usage in Recharts:
 *   <Bar fill={CHART_COLORS.income} />
 *   <Cell fill={getTransactionChartColor(tx.type)} />
 *
 * Usage in inline SVG / CSS:
 *   style={{ color: CHART_COLORS.expense }}
 */

export const CHART_COLORS = {
  income:     'var(--pf-chart-income)',
  expense:    'var(--pf-chart-expense)',
  investment: 'var(--pf-chart-investment)',
  transfer:   'var(--pf-chart-transfer)',
} as const

export type ChartColorKey = keyof typeof CHART_COLORS

/**
 * Resolve a transaction type string to its chart colour CSS variable.
 * Falls back to expense colour for unknown types.
 */
export function getTransactionChartColor(type: string): string {
  switch (type?.toLowerCase()) {
    case 'income':     return CHART_COLORS.income
    case 'expense':    return CHART_COLORS.expense
    case 'investment': return CHART_COLORS.investment
    case 'transfer':   return CHART_COLORS.transfer
    default:           return CHART_COLORS.expense
  }
}

/**
 * Ordered list for legend/tooltip rendering.
 * Use this instead of hardcoded hex arrays.
 */
export const CHART_COLOR_ORDER: ChartColorKey[] = [
  'income',
  'expense',
  'investment',
  'transfer',
]
