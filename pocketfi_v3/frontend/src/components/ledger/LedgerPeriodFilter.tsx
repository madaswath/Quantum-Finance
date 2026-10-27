import React from 'react'
import { ArrowUpDown, ChevronDown, Filter, Landmark, Tag } from 'lucide-react'

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
]

export type LedgerPeriod =
  | 'last_30'
  | 'this_month'
  | 'last_month'
  | 'month'
  | 'all'
  | 'custom'

export function ledgerPeriodLabel(
  period: string,
  selectedMonth: number,
  selectedYear: number,
  customStart: string,
  customEnd: string,
): string {
  if (period === 'last_30') return 'Last 30 days'
  if (period === 'this_month') return 'This month'
  if (period === 'last_month') return 'Last month'
  if (period === 'all') return 'All time'
  if (period === 'custom' && customStart && customEnd) return `${customStart} – ${customEnd}`
  if (period === 'month') return `${MONTH_NAMES[selectedMonth - 1]} ${selectedYear}`
  return 'This month'
}

export function analyticsRangeForPeriod(period: string): string {
  if (period === 'last_month') return 'last_month'
  if (period === 'all') return 'all'
  if (period === 'last_30') return '3m'
  if (period === 'custom') return 'custom'
  if (period === 'month') return '12m'
  return 'this_month'
}

export function ledgerPeriodMonthCount(period: string, trendLength: number): number {
  if (period === 'this_month' || period === 'last_month' || period === 'month') return 1
  if (period === 'last_30') return 1
  if (period === 'all') return Math.max(trendLength, 1)
  if (period === 'custom') return Math.max(trendLength, 1)
  return Math.max(trendLength, 1)
}

type Props = {
  period: string
  selectedMonth: number
  selectedYear: number
  customStart: string
  customEnd: string
  sortBy: string
  filtersOpen: boolean
  sortOpen: boolean
  onToggleFilters: () => void
  onToggleSort: () => void
  onPeriod: (p: string) => void
  onMonth: (month: number, year: number) => void
  onCustomStart: (v: string) => void
  onCustomEnd: (v: string) => void
  onSort: (sort: string) => void
  onClosePanels: () => void
  filterCategory?: string
  filterAccountId?: string
  accounts?: { id: string; name: string }[]
  categoryOptions?: string[]
  onFilterCategory?: (value: string) => void
  onFilterAccount?: (value: string) => void
}

const selectClass =
  'pf-field w-full pl-9 pr-8 py-2.5 text-xs font-bold appearance-none min-h-[44px]'

export const LedgerPeriodFilter: React.FC<Props> = ({
  period,
  selectedMonth,
  selectedYear,
  customStart,
  customEnd,
  sortBy,
  filtersOpen,
  sortOpen,
  onToggleFilters,
  onToggleSort,
  onPeriod,
  onMonth,
  onCustomStart,
  onCustomEnd,
  onSort,
  filterCategory = '',
  filterAccountId = '',
  accounts = [],
  categoryOptions = [],
  onFilterCategory,
  onFilterAccount,
}) => {
  const periodText = ledgerPeriodLabel(period, selectedMonth, selectedYear, customStart, customEnd)
  const showInlineAccount = Boolean(onFilterAccount && accounts.length > 0)
  const showInlineCategory = Boolean(onFilterCategory && categoryOptions.length > 0)

  return (
    <div className="relative flex flex-wrap items-center gap-2 w-full">
      <div className="relative flex-1 min-w-[140px]">
        <button
          type="button"
          onClick={onToggleFilters}
          className="flex w-full min-w-0 items-center gap-1.5 px-3 py-2 rounded-xl border border-border-subtle bg-surface-muted text-xs font-bold touch-manipulation min-h-[44px]"
        >
          <Filter className="w-4 h-4 shrink-0" />
          <span className="truncate">{periodText}</span>
        </button>
        {filtersOpen ? (
          <div className="absolute top-full left-0 z-50 mt-1 w-72 max-h-[70vh] overflow-y-auto p-3 rounded-xl bg-surface border border-border shadow-2xl text-xs space-y-1">
            {[
              ['last_30', 'Last 30 days'],
              ['this_month', 'This month'],
              ['last_month', 'Last month'],
              ['all', 'All time'],
            ].map(([id, label]) => (
              <button
                key={id}
                type="button"
                className={`w-full text-left px-2 py-2 rounded-lg hover:bg-surface-muted ${period === id ? 'text-brand font-bold' : ''}`}
                onClick={() => {
                  onPeriod(id)
                  onToggleFilters()
                }}
              >
                {label}
              </button>
            ))}
            <p className="text-[10px] uppercase pf-text-muted pt-2 px-1">By month</p>
            {MONTH_NAMES.map((name, idx) => (
              <button
                key={name}
                type="button"
                className="w-full text-left px-2 py-1.5 rounded-lg hover:bg-surface-muted"
                onClick={() => {
                  onMonth(idx + 1, selectedYear)
                  onToggleFilters()
                }}
              >
                {name} {selectedYear}
              </button>
            ))}
            <p className="text-[10px] uppercase pf-text-muted pt-2 px-1">Custom range</p>
            <input type="date" value={customStart} onChange={(e) => onCustomStart(e.target.value)} className="pf-field w-full mb-1" />
            <input type="date" value={customEnd} onChange={(e) => onCustomEnd(e.target.value)} className="pf-field w-full" />
            <button
              type="button"
              className="w-full mt-2 py-2 rounded-lg bg-brand text-white font-bold"
              onClick={() => {
                onPeriod('custom')
                onToggleFilters()
              }}
            >
              Apply custom range
            </button>
          </div>
        ) : null}
      </div>

      {showInlineAccount ? (
        <label className="relative flex-1 min-w-[130px] sm:max-w-[200px]">
          <span className="sr-only">Accounts</span>
          <Landmark className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 pf-text-muted" />
          <select
            value={filterAccountId}
            onChange={(e) => onFilterAccount?.(e.target.value)}
            className={selectClass}
          >
            <option value="">Accounts</option>
            {accounts.map((a) => (
              <option key={a.id} value={a.id}>{a.name}</option>
            ))}
          </select>
          <ChevronDown className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 w-4 h-4 pf-text-muted" />
        </label>
      ) : null}

      {showInlineCategory ? (
        <label className="relative flex-1 min-w-[130px] sm:max-w-[200px]">
          <span className="sr-only">Categories</span>
          <Tag className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 pf-text-muted" />
          <select
            value={filterCategory}
            onChange={(e) => onFilterCategory?.(e.target.value)}
            className={selectClass}
          >
            <option value="">Categories</option>
            {categoryOptions.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
          <ChevronDown className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 w-4 h-4 pf-text-muted" />
        </label>
      ) : null}

      <div className="relative shrink-0">
        <button
          type="button"
          onClick={onToggleSort}
          className="flex items-center gap-1 px-2.5 py-2 rounded-xl border border-border-subtle bg-surface-muted touch-manipulation min-h-[44px]"
          aria-label="Sort"
        >
          <ArrowUpDown className="w-4 h-4" />
        </button>
        {sortOpen ? (
          <div className="absolute top-full right-0 z-50 mt-1 w-44 p-2 rounded-xl bg-surface border border-border shadow-2xl text-xs">
            {[
              ['date_desc', 'Newest first'],
              ['date_asc', 'Oldest first'],
              ['amount_desc', 'Amount (high)'],
              ['amount_asc', 'Amount (low)'],
              ['merchant', 'Merchant A–Z'],
            ].map(([id, label]) => (
              <button
                key={id}
                type="button"
                className={`w-full text-left px-2 py-1.5 rounded-lg hover:bg-surface-muted ${sortBy === id ? 'text-brand font-bold' : ''}`}
                onClick={() => {
                  onSort(id)
                  onToggleSort()
                }}
              >
                {label}
              </button>
            ))}
          </div>
        ) : null}
      </div>
    </div>
  )
}
