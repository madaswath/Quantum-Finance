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
  MobilePageHeader,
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
      <MobilePageHeader title="Transaction Ledger" subtitle={monthLabel} />

      <MobileActionRow>
        <button type="button" onClick={onAdd} className={`${mobileActionBtn} bg-cyanAccent text-black`}>
          <Plus className="w-4 h-4" /> Add
        </button>
        <QuotaGate feature="csv_import">
          <button type="button" onClick={onImportCsv} className={`${mobileActionBtn} bg-purple-500/20 text-purple-200 border border-purple-500/30`}>
            <Upload className="w-4 h-4" /> CSV
          </button>
        </QuotaGate>
        <button type="button" onClick={onParseSms} className={`${mobileActionBtn} bg-white/[0.04] text-slate-300 border border-white/10`}>
          <Sparkles className="w-4 h-4" /> SMS
        </button>
      </MobileActionRow>

      {!isPremium && csvUsageLabel && (
        <p className="text-[10px] text-[#86868b] font-mono">{csvUsageLabel}</p>
      )}

      <div className="grid grid-cols-3 gap-2 font-mono text-center text-[10px]">
        <div className={`${mobileCard(false)} border-emerald-500/20`}>
          <p className={mobileSectionTitle(false)}>Income</p>
          <p className="mt-1 text-sm font-extrabold text-emerald-400">+{formatINR(monthlySummary.total_income)}</p>
        </div>
        <div className={`${mobileCard(false)} border-rose-500/20`}>
          <p className={mobileSectionTitle(false)}>Expense</p>
          <p className="mt-1 text-sm font-extrabold text-rose-400">-{formatINR(monthlySummary.total_expense)}</p>
        </div>
        <div className={mobileCard(false)}>
          <p className={mobileSectionTitle(false)}>Net</p>
          <p className={`mt-1 text-sm font-extrabold ${netFlow >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
            {formatINR(netFlow)}
          </p>
        </div>
      </div>

      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1 rounded-xl border border-white/10 bg-black/40 p-1">
          <button type="button" onClick={onPrevMonth} className="p-2 rounded-lg touch-manipulation min-h-[44px] min-w-[44px]">
            <ChevronLeft className="w-4 h-4" />
          </button>
          <span className="flex items-center gap-1 px-1 text-xs font-bold font-mono">
            <Calendar className="w-3.5 h-3.5 text-cyanAccent" />
            {monthLabel}
          </span>
          <button type="button" onClick={onNextMonth} className="p-2 rounded-lg touch-manipulation min-h-[44px] min-w-[44px]">
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
        <span className="text-[10px] text-[#86868b] font-mono">{total} total</span>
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
          <div className="flex items-center justify-center py-8 text-[#86868b] text-sm gap-2">
            <Loader2 className="w-4 h-4 animate-spin" /> Loading…
          </div>
        ) : transactions.length === 0 ? (
          <MobileEmptyState
            title={formatINR(0)}
            hint={`No transactions in ${monthLabel}`}
            actionLabel="Add your first transaction →"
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
                  className={`w-full text-left ${mobileCard(false)} touch-manipulation min-h-[56px]`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-semibold text-white truncate">
                        {tx.merchant || tx.description || cat}
                      </p>
                      <p className="text-[10px] text-[#86868b] font-mono truncate">
                        {cat}
                        {tx.subcategory ? ` · ${tx.subcategory}` : ''}
                        {tx.transaction_date ? ` · ${tx.transaction_date}` : ''}
                      </p>
                    </div>
                    <div className="text-right flex-shrink-0">
                      <p
                        className={`text-sm font-extrabold font-mono ${
                          isIncome ? 'text-emerald-400' : isExpense ? 'text-rose-400' : 'text-blue-300'
                        }`}
                      >
                        {isIncome ? '+' : isExpense ? '-' : ''}
                        {formatINR(amount)}
                      </p>
                      <p className="text-[9px] uppercase text-[#86868b]">{tx.type}</p>
                    </div>
                  </div>
                </button>
              )
            })}
          </div>
        )}
      </MobileSection>

      {totalPages > 1 && (
        <div className="flex items-center justify-between text-xs font-mono text-[#86868b]">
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
