import React from 'react'

export type DashboardTimeFilter = 'This Month' | 'Last Month' | '3M' | '6M' | '12M' | 'YTD'

export const ALL_DASHBOARD_TIME_FILTERS: DashboardTimeFilter[] = [
  'This Month',
  'Last Month',
  '3M',
  '6M',
  '12M',
  'YTD',
]

interface DashboardTimeFiltersProps {
  value: DashboardTimeFilter
  onChange: (filter: DashboardTimeFilter) => void
  filters?: DashboardTimeFilter[]
  className?: string
}

export const DashboardTimeFilters: React.FC<DashboardTimeFiltersProps> = ({
  value,
  onChange,
  filters = ALL_DASHBOARD_TIME_FILTERS,
  className = '',
}) => (
  <div
    className={`flex items-center gap-1 p-1 rounded-xl text-[11px] font-mono overflow-x-auto flex-nowrap scrollbar-none pf-filter-bar ${className}`}
  >
    {filters.map((tf) => (
      <button
        key={tf}
        type="button"
        onClick={() => onChange(tf)}
        className={`flex-shrink-0 px-3 py-2 min-h-[44px] rounded-lg font-bold border transition-all touch-manipulation ${
          value === tf ? 'pf-filter-active border shadow-sm' : 'pf-filter-idle border-transparent'
        }`}
      >
        {tf}
      </button>
    ))}
  </div>
)
