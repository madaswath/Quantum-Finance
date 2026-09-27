import React, { useMemo, useState } from 'react'
import {
  Calendar, ChevronLeft, ChevronRight, Filter, X,
} from 'lucide-react'
import { formatINR } from '../../utils/formatCurrency'
import { FilterSheet } from '../ui/FilterSheet'
import { Skeleton } from '../ui/Skeleton'
import {
  MobileChipBar,
  MobileEmptyState,
  MobileSection,
  mobileCard,
} from './mobileLayout'

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
]

function ledgerDayHeading(dateKey: string): string {
  if (dateKey === 'unknown') return 'UNKNOWN DATE'
  const txDay = new Date(`${dateKey}T12:00:00`)
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  const compare = new Date(txDay)
  compare.setHours(0, 0, 0, 0)
  const diffDays = Math.round((today.getTime() - compare.getTime()) / 86400000)
  if (diffDays === 0) return 'TODAY'
  if (diffDays === 1) return 'YESTERDAY'
  return txDay.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' }).toUpperCase()
}

function groupLedgerByDay(transactions: LedgerTx[]): Array<[string, LedgerTx[]]> {
  const map = new Map<string, LedgerTx[]>()
  for (const tx of transactions) {
    const key = tx.transaction_date?.slice(0, 10) || 'unknown'
    const bucket = map.get(key)
    if (bucket) bucket.push(tx)
    else map.set(key, [tx])
  }
  return Array.from(map.entries()).sort(([a], [b]) => b.localeCompare(a))
}

type LedgerTx = {
  id: string
  type: string
  amount: number | string
  category?: string
  subcategory?: string
  merchant?: string
  description?: string
  transaction_date?: string
  account_name?: string
  balance?: number | string
}

export type MobileLedgerProps = {
  loading: boolean
  /** When false, parent renders period summary + filter (LedgerPage). */
  showPeriodChrome?: boolean
  showTypeChips?: boolean
  /** Category/account live in LedgerPeriodFilter on parent. */
  hideDetailFilters?: boolean
  periodLabel?: string
  selectedMonth?: number
  selectedYear?: number
  onPrevMonth?: () => void
  onNextMonth?: () => void
  monthlySummary: { total_income: number; total_expense: number }
  transactions: LedgerTx[]
  total: number
  page: number
  totalPages: number
  onPrevPage: () => void
  onNextPage: () => void
  filterType: string
  onFilterType: (type: string) => void
  filterCategory?: string
  onFilterCategory?: (category: string) => void
  filterAccountId?: string
  onFilterAccount?: (accountId: string) => void
  accountOptions?: { id: string; name: string }[]
  categoryOptions?: string[]
  onEdit: (tx: LedgerTx) => void
}

export const MobileLedger: React.FC<MobileLedgerProps> = ({
  loading,
  showPeriodChrome = true,
  showTypeChips = true,
  hideDetailFilters = false,
  periodLabel: periodLabelProp,
  selectedMonth = 1,
  selectedYear = new Date().getFullYear(),
  onPrevMonth,
  onNextMonth,
  monthlySummary,
  transactions,
  total,
  page,
  totalPages,
  onPrevPage,
  onNextPage,
  filterType,
  onFilterType,
  filterCategory = '',
  onFilterCategory,
  filterAccountId = '',
  onFilterAccount,
  accountOptions = [],
  categoryOptions = [],
  onEdit,
}) => {
  const [filtersOpen, setFiltersOpen] = useState(false)
  const netFlow = (monthlySummary.total_income || 0) - (monthlySummary.total_expense || 0)
  const monthLabel = periodLabelProp || `${MONTH_NAMES[selectedMonth - 1]} ${selectedYear}`
  const activeFilterCount = [filterType, filterCategory, filterAccountId].filter(Boolean).length

  const activeChips = useMemo(() => {
    const chips: { key: string; label: string; onClear: () => void }[] = []
    if (showTypeChips && filterType) chips.push({ key: 'type', label: filterType, onClear: () => onFilterType('') })
    if (!hideDetailFilters && filterCategory && onFilterCategory) {
      chips.push({ key: 'cat', label: filterCategory, onClear: () => onFilterCategory('') })
    }
    if (!hideDetailFilters && filterAccountId && onFilterAccount) {
      const acc = accountOptions.find((a) => a.id === filterAccountId)
      chips.push({ key: 'acc', label: acc?.name || 'Account', onClear: () => onFilterAccount('') })
    }
    return chips
  }, [filterType, filterCategory, filterAccountId, accountOptions, onFilterType, onFilterCategory, onFilterAccount, showTypeChips, hideDetailFilters])

  const groupedTransactions = useMemo(() => groupLedgerByDay(transactions), [transactions])

  return (
    <div className="mobile-page space-y-4 font-sans">
      {showPeriodChrome ? (
        <>
          <div className="grid grid-cols-3 gap-2 font-mono text-center text-[10px]">
            <div className={`${mobileCard()} border-income/30 bg-income-bg/30`}>
              <p className="text-text-muted font-sans font-medium text-[11px]">Income</p>
              <p className="mt-1 text-sm font-extrabold text-income">+{formatINR(monthlySummary.total_income)}</p>
            </div>
            <div className={`${mobileCard()} border-expense/30 bg-expense-bg/30`}>
              <p className="text-text-muted font-sans font-medium text-[11px]">Expense</p>
              <p className="mt-1 text-sm font-extrabold text-expense">-{formatINR(monthlySummary.total_expense)}</p>
            </div>
            <div className={`${mobileCard()} border-border bg-surface`}>
              <p className="text-text-muted font-sans font-medium text-[11px]">Net Flow</p>
              <p className={`mt-1 text-sm font-extrabold ${netFlow >= 0 ? 'text-income' : 'text-expense'}`}>{formatINR(netFlow)}</p>
            </div>
          </div>

          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1 rounded-xl border border-border-subtle bg-surface-muted p-1">
              <button type="button" onClick={onPrevMonth} className="p-2 rounded-lg touch-manipulation min-h-[44px] min-w-[44px]">
                <ChevronLeft className="w-4 h-4" />
              </button>
              <span className="flex items-center gap-1 px-1 text-xs font-bold font-mono">
                <Calendar className="w-3.5 h-3.5 text-brand" />
                {monthLabel}
              </span>
              <button type="button" onClick={onNextMonth} className="p-2 rounded-lg touch-manipulation min-h-[44px] min-w-[44px]">
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
            <button
              type="button"
              onClick={() => setFiltersOpen(true)}
              className="pf-touch-target inline-flex items-center gap-1.5 rounded-xl border border-border-subtle bg-surface-muted px-3 py-2 text-xs font-bold"
            >
              <Filter className="w-4 h-4" />
              Filters{activeFilterCount > 0 ? ` ${activeFilterCount}` : ''}
            </button>
          </div>
        </>
      ) : !hideDetailFilters ? (
        <div className="flex justify-end">
          <button
            type="button"
            onClick={() => setFiltersOpen(true)}
            className="pf-touch-target inline-flex items-center gap-1.5 rounded-xl border border-border-subtle bg-surface-muted px-3 py-2 text-xs font-bold"
          >
            <Filter className="w-4 h-4" />
            Filters{activeFilterCount > 0 ? ` ${activeFilterCount}` : ''}
          </button>
        </div>
      ) : null}

      {activeChips.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {activeChips.map((chip) => (
            <button
              key={chip.key}
              type="button"
              onClick={chip.onClear}
              className="inline-flex items-center gap-1 rounded-full border border-border-subtle bg-surface-muted px-2.5 py-1 text-[10px] font-bold"
            >
              {chip.label}
              <X className="w-3 h-3" />
            </button>
          ))}
        </div>
      )}

      {showTypeChips ? (
        <MobileChipBar
          items={[
            { id: 'all', label: 'All', active: !filterType, onClick: () => onFilterType('') },
            { id: 'income', label: 'Income', active: filterType === 'income', onClick: () => onFilterType('income') },
            { id: 'expense', label: 'Expense', active: filterType === 'expense', onClick: () => onFilterType('expense') },
            { id: 'transfer', label: 'Transfer', active: filterType === 'transfer', onClick: () => onFilterType('transfer') },
          ]}
        />
      ) : null}

      <MobileSection title="Transactions">
        {loading ? (
          <div className="space-y-2">
            <Skeleton variant="card" className="h-16" />
            <Skeleton variant="card" className="h-16" />
            <Skeleton variant="card" className="h-16" />
          </div>
        ) : transactions.length === 0 ? (
          <MobileEmptyState
            title="No transactions yet"
            hint={`Tap Add below to add, import CSV, or parse SMS for ${monthLabel}`}
          />
        ) : (
          <div className="space-y-4">
            {groupedTransactions.map(([dayKey, dayTxs]) => (
              <div key={dayKey} className="space-y-2">
                <p className="pf-ledger-day-label">{ledgerDayHeading(dayKey)}</p>
                {dayTxs.map((tx) => {
              const isIncome = tx.type === 'income'
              const isExpense = tx.type === 'expense'
              const amount = parseFloat(String(tx.amount || 0))
              let cat = tx.category || 'General'
              if (cat.includes(' - ')) cat = cat.split(' - ')[0]
              return (
                <button key={tx.id} type="button" onClick={() => onEdit(tx)} className={`w-full text-left ${mobileCard()} touch-manipulation min-h-[72px] space-y-1 pf-ledger-row`}>
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <p className="text-[10px] font-mono pf-text-muted">{cat}{tx.account_name ? ` · ${tx.account_name}` : ''}</p>
                      <p className="text-sm font-semibold pf-text truncate">{tx.merchant || tx.description || cat}</p>
                    </div>
                    <p className={`text-sm font-extrabold font-mono flex-shrink-0 ${isIncome ? 'pf-txn-amount--income' : isExpense ? 'pf-txn-amount--expense' : 'pf-text'}`}>
                      {isIncome ? '+' : isExpense ? '-' : ''}{formatINR(amount)}
                    </p>
                  </div>
                  {tx.subcategory && (
                    <div className="text-[10px] pf-text-muted font-mono truncate">{tx.subcategory}</div>
                  )}
                </button>
              )
                })}
              </div>
            ))}
          </div>
        )}
      </MobileSection>

      {totalPages > 1 && (
        <div className="flex items-center justify-between text-xs font-mono pf-text-muted">
          <button type="button" disabled={page <= 1} onClick={onPrevPage} className="touch-manipulation min-h-[44px] px-2 disabled:opacity-40">Previous</button>
          <span>Page {page} / {totalPages}</span>
          <button type="button" disabled={page >= totalPages} onClick={onNextPage} className="touch-manipulation min-h-[44px] px-2 disabled:opacity-40">Next</button>
        </div>
      )}

      {!hideDetailFilters ? (
        <FilterSheet
          isOpen={filtersOpen}
          onClose={() => setFiltersOpen(false)}
          onApply={() => undefined}
          onClear={() => {
            onFilterType('')
            onFilterCategory?.('')
            onFilterAccount?.('')
          }}
          activeCount={activeFilterCount}
          title="Filters"
        >
          {onFilterCategory && (
            <label className="block space-y-1">
              <span className="text-xs font-bold pf-text">Category</span>
              <select value={filterCategory} onChange={(e) => onFilterCategory(e.target.value)} className="pf-select w-full min-h-[44px]">
                <option value="">All categories</option>
                {categoryOptions.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </label>
          )}
          {onFilterAccount && (
            <label className="block space-y-1">
              <span className="text-xs font-bold pf-text">Account</span>
              <select value={filterAccountId} onChange={(e) => onFilterAccount(e.target.value)} className="pf-select w-full min-h-[44px]">
                <option value="">All accounts</option>
                {accountOptions.map((a) => (
                  <option key={a.id} value={a.id}>{a.name}</option>
                ))}
              </select>
            </label>
          )}
        </FilterSheet>
      ) : null}
    </div>
  )
}
