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

export const getRechartsTooltipProps = (theme: ThemePreset) => {
  const isLight = theme === 'light'
  return {
    contentStyle: {
      background: isLight
        ? 'linear-gradient(160deg, #ffffff 0%, #f8fafc 100%)'
        : '#18181c',
      border: `1px solid ${isLight ? '#2d5a41' : '#3f3f46'}`,
      borderRadius: '12px',
      fontSize: '12px',
      boxShadow: isLight
        ? '0 12px 32px -8px rgba(45, 90, 65, 0.18)'
        : '0 8px 24px rgba(0, 0, 0, 0.45)',
    },
    labelStyle: {
      color: isLight ? '#0f172a' : '#f8fafc',
      fontWeight: 600,
      marginBottom: 4,
    },
    itemStyle: {
      color: isLight ? '#334155' : '#e2e8f0',
    },
    wrapperStyle: {
      zIndex: 50,
      outline: 'none',
    },
  }
}

export const getRechartsAxisStroke = (theme: ThemePreset) => (theme === 'light' ? '#64748b' : '#86868b')
