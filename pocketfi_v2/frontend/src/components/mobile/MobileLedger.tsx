import React from 'react'
import {
  Calendar, ChevronLeft, ChevronRight, Loader2, Plus, Sparkles, Upload,
} from 'lucide-react'
import { formatINR } from '../../utils/formatCurrency'
import { QuotaGate } from '../billing/PremiumGate'
import {
  MobileActionRow,
  MobileChipBar,
  MobileEmptyState,
  MobileSection,
  mobileActionBtn,
  mobileCard,
  mobileSectionTitle,
} from './mobileLayout'

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
]

type LedgerTx = {
  id: string
  type: string
  amount: number | string
  category?: string
  subcategory?: string
  merchant?: string
  description?: string
  transaction_date?: string
}

export type MobileLedgerProps = {
  loading: boolean
  selectedMonth: number
  selectedYear: number
  onPrevMonth: () => void
  onNextMonth: () => void
  monthlySummary: { total_income: number; total_expense: number }
  transactions: LedgerTx[]
  total: number
  page: number
  totalPages: number
  onPrevPage: () => void
  onNextPage: () => void
  filterType: string
  onFilterType: (type: string) => void
  onAdd: () => void
  onImportCsv: () => void
  onParseSms: () => void
  onEdit: (tx: LedgerTx) => void
  isPremium: boolean
  csvUsageLabel?: string
}

export const MobileLedger: React.FC<MobileLedgerProps> = ({
  loading,
  selectedMonth,
  selectedYear,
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
  onAdd,
  onImportCsv,
  onParseSms,
  onEdit,
  isPremium,
  csvUsageLabel,
}) => {
  const netFlow = (monthlySummary.total_income || 0) - (monthlySummary.total_expense || 0)
  const monthLabel = `${MONTH_NAMES[selectedMonth - 1]} ${selectedYear}`

  return (
    <div className="mobile-page space-y-4 font-sans">
      <MobileActionRow>
        <button type="button" onClick={onAdd} className={`${mobileActionBtn} bg-brand text-brand-foreground text-black`}>
          <Plus className="w-4 h-4" /> Add
        </button>
        <QuotaGate feature="csv_import">
          <button type="button" onClick={onImportCsv} className={`${mobileActionBtn} bg-ai-muted border border-ai-border text-ai border border-ai-border`}>
            <Upload className="w-4 h-4" /> CSV
          </button>
        </QuotaGate>
        <button type="button" onClick={onParseSms} className={`${mobileActionBtn} bg-surface-muted text-slate-300 border border-border-subtle`}>
          <Sparkles className="w-4 h-4" /> SMS
        </button>
      </MobileActionRow>

      {!isPremium && csvUsageLabel && (
        <p className="text-[10px] pf-text-muted font-mono">{csvUsageLabel}</p>
      )}

      <div className="grid grid-cols-3 gap-2 font-mono text-center text-[10px]">
        <div className={`${mobileCard()} border-success-border`}>
          <p className={mobileSectionTitle()}>Income</p>
          <p className="mt-1 text-sm font-extrabold text-success">+{formatINR(monthlySummary.total_income)}</p>
        </div>
        <div className={`${mobileCard()} border-danger-border`}>
          <p className={mobileSectionTitle()}>Expense</p>
          <p className="mt-1 text-sm font-extrabold text-danger">-{formatINR(monthlySummary.total_expense)}</p>
        </div>
        <div className={mobileCard()}>
          <p className={mobileSectionTitle()}>Net</p>
          <p className={`mt-1 text-sm font-extrabold ${netFlow >= 0 ? 'text-success' : 'text-danger'}`}>
            {formatINR(netFlow)}
          </p>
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
        <span className="text-[10px] pf-text-muted font-mono">{total} total</span>
      </div>

      <MobileChipBar
        items={[
          { id: 'all', label: 'All', active: !filterType, onClick: () => onFilterType('') },
          { id: 'income', label: 'Income', active: filterType === 'income', onClick: () => onFilterType('income') },
          { id: 'expense', label: 'Expense', active: filterType === 'expense', onClick: () => onFilterType('expense') },
          { id: 'transfer', label: 'Transfer', active: filterType === 'transfer', onClick: () => onFilterType('transfer') },
        ]}
      />

      <MobileSection title="Transactions">
        {loading ? (
          <div className="flex items-center justify-center py-8 pf-text-muted text-sm gap-2">
            <Loader2 className="w-4 h-4 animate-spin" /> Loading…
          </div>
        ) : transactions.length === 0 ? (
          <MobileEmptyState
            title={formatINR(0)}
            hint={`No transactions in ${monthLabel}`}
            actionLabel="Add transaction →"
            onAction={onAdd}
          />
        ) : (
          <div className="space-y-2">
            {transactions.map((tx) => {
              const isIncome = tx.type === 'income'
              const isExpense = tx.type === 'expense'
              const amount = parseFloat(String(tx.amount || 0))
              let cat = tx.category || 'General'
              if (cat.includes(' - ')) cat = cat.split(' - ')[0]
              return (
                <button
                  key={tx.id}
                  type="button"
                  onClick={() => onEdit(tx)}
                  className={`w-full text-left ${mobileCard()} touch-manipulation min-h-[56px]`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-semibold pf-text truncate">
                        {tx.merchant || tx.description || cat}
                      </p>
                      <p className="text-[10px] pf-text-muted font-mono truncate">
                        {cat}
                        {tx.subcategory ? ` · ${tx.subcategory}` : ''}
                        {tx.transaction_date ? ` · ${tx.transaction_date}` : ''}
                      </p>
                    </div>
                    <div className="text-right flex-shrink-0">
                      <p
                        className={`text-sm font-extrabold font-mono ${
                          isIncome ? 'text-success' : isExpense ? 'text-danger' : 'text-investment'
                        }`}
                      >
                        {isIncome ? '+' : isExpense ? '-' : ''}
                        {formatINR(amount)}
                      </p>
                      <p className="text-[9px] uppercase pf-text-muted">{tx.type}</p>
                    </div>
                  </div>
                </button>
              )
            })}
          </div>
        )}
      </MobileSection>

      {totalPages > 1 && (
        <div className="flex items-center justify-between text-xs font-mono pf-text-muted">
          <button type="button" disabled={page <= 1} onClick={onPrevPage} className="touch-manipulation min-h-[44px] px-2 disabled:opacity-40">
            Previous
          </button>
          <span>
            Page {page} / {totalPages}
          </span>
          <button type="button" disabled={page >= totalPages} onClick={onNextPage} className="touch-manipulation min-h-[44px] px-2 disabled:opacity-40">
            Next
          </button>
        </div>
      )}
    </div>
  )
}
