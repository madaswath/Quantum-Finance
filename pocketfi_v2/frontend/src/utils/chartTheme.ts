import { ThemePreset } from '../types'

export const formatChartCurrency = (val: number): string => {
  const amount = Number(val) || 0
  if (amount >= 10000000) return `₹${(amount / 10000000).toFixed(2)}Cr`
  if (amount >= 100000) return `₹${(amount / 100000).toFixed(2)}L`
  if (amount >= 1000) return `₹${(amount / 1000).toFixed(1)}K`
  return `₹${amount.toFixed(0)}`
}

/** Pie slices: category label lives on payload.name, not the formatter name arg. */
export const pieTooltipFormatter = (
  value: number,
  _name: string,
  item: { payload?: { name?: string }; name?: string },
): [string, string] => {
  const label = item?.payload?.name ?? item?.name ?? _name ?? 'Category'
  return [formatChartCurrency(Number(value)), label]
}

/** Bar / area series: use dataKey as the visible label (Income, Expenses, or category). */
export const seriesTooltipFormatter = (value: number, name: string): [string, string] => {
  const label =
    name === 'income' ? 'Income' : name === 'expenses' ? 'Expenses' : name || 'Value'
  return [formatChartCurrency(Number(value)), label]
}

const chartCssVar = (name: string, fallback: string) => {
  if (typeof document === 'undefined') return fallback
  const value = getComputedStyle(document.documentElement).getPropertyValue(name).trim()
  return value || fallback
}

export const getChartColors = () => ({
  income: chartCssVar('--pf-chart-income', '#34d399'),
  expense: chartCssVar('--pf-chart-expense', '#fb7185'),
  investment: chartCssVar('--pf-chart-investment', '#60a5fa'),
  transfer: chartCssVar('--pf-chart-transfer', '#67e8f9'),
  grid: chartCssVar('--pf-chart-grid', 'rgba(255,255,255,0.08)'),
  axis: chartCssVar('--pf-chart-axis', '#86868b'),
})

export const getRechartsTooltipProps = (theme: ThemePreset) => {
  const isLight = theme === 'light'
  const tooltipBg = isLight ? '#ffffff' : chartCssVar('--pf-chart-tooltip-bg', '#18181c')
  const tooltipBorder = isLight
    ? chartCssVar('--pf-chart-tooltip-border', '#d7e0db')
    : chartCssVar('--pf-chart-tooltip-border', '#3f3f46')
  const labelColor = isLight ? '#102018' : chartCssVar('--pf-chart-tooltip-text', '#f8fafc')
  const itemColor = isLight ? '#405248' : '#e2e8f0'

  return {
    contentStyle: {
      background: tooltipBg,
      border: `1px solid ${tooltipBorder}`,
      borderRadius: '12px',
      fontSize: '12px',
      boxShadow: isLight
        ? 'var(--pf-shadow-elevated, 0 8px 24px rgba(16,32,24,0.08))'
        : 'var(--pf-shadow-modal, 0 8px 24px rgba(0,0,0,0.45))',
    },
    labelStyle: {
      color: labelColor,
      fontWeight: 600,
      marginBottom: 4,
    },
    itemStyle: {
      color: itemColor,
    },
    wrapperStyle: {
      zIndex: 50,
      outline: 'none',
    },
  }
}

export const getRechartsAxisStroke = (theme: ThemePreset) =>
  theme === 'light'
    ? chartCssVar('--pf-chart-axis', '#687970')
    : chartCssVar('--pf-chart-axis', '#86868b')

export const getRechartsGridStroke = (theme: ThemePreset) =>
  theme === 'light'
    ? chartCssVar('--pf-chart-grid', '#e6ece8')
    : chartCssVar('--pf-chart-grid', 'rgba(255,255,255,0.08)')
