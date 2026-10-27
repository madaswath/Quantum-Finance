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
  primary:    'var(--pf-chart-primary)',
  secondary:  'var(--pf-chart-secondary)',
  tertiary:   'var(--pf-chart-tertiary)',
  income:     'var(--pf-chart-income)',
  expense:    'var(--pf-chart-expense)',
  warning:    'var(--pf-chart-warning)',
  ai:         'var(--pf-chart-ai)',
  neutral:    'var(--pf-chart-neutral)',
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

export function getCategoryChartColor(index: number): string {
  return CATEGORY_CHART_PALETTE[index % CATEGORY_CHART_PALETTE.length]
}

/**
 * Categorical palette for multi-series charts (donut, stacked areas).
 * Green/red income/expense tokens are reserved for cash-flow semantics only.
 */
export const CATEGORY_CHART_PALETTE = [
  CHART_COLORS.primary,
  CHART_COLORS.secondary,
  CHART_COLORS.tertiary,
  CHART_COLORS.ai,
  CHART_COLORS.warning,
  CHART_COLORS.investment,
  CHART_COLORS.transfer,
  CHART_COLORS.neutral,
] as const

export function resolveCategoryChartColor(name: string, index: number, overrides?: Record<string, string>): string {
  return overrides?.[name] ?? getCategoryChartColor(index)
}

/**
 * Ordered list for legend/tooltip rendering.
 * Use this instead of hardcoded hex arrays.
 */
export const CHART_COLOR_ORDER: ChartColorKey[] = [
  'primary',
  'secondary',
  'income',
  'expense',
  'ai',
  'investment',
  'transfer',
  'neutral',
]
