import React from 'react'
import { ArrowDownLeft, ArrowUpRight, ArrowLeftRight, Building2, FileScan, Plus } from 'lucide-react'
import { BottomSheet } from './BottomSheet'
import { APP_PATHS } from '../../routing/paths'
import { dispatchQuickAction, type QuickAction } from '../../utils/quickActions'

type MutationSheetProps = {
  open: boolean
  onClose: () => void
  navigate: (path: string) => void
  currentPath: string
}

type ActionItem = {
  id: QuickAction
  label: string
  sub: string
  icon: React.ReactNode
  path: string
}

const ACTIONS: ActionItem[] = [
  { id: 'add-transaction', label: 'Expense', sub: 'Record a spend', icon: <ArrowDownLeft className="w-5 h-5" />, path: APP_PATHS.ledger },
  { id: 'add-transaction', label: 'Income', sub: 'Salary, refund, other', icon: <ArrowUpRight className="w-5 h-5" />, path: APP_PATHS.ledger },
  { id: 'add-transfer', label: 'Transfer', sub: 'Between accounts', icon: <ArrowLeftRight className="w-5 h-5" />, path: APP_PATHS.ledger },
  { id: 'add-holding', label: 'Account', sub: 'Bank, card, wallet', icon: <Building2 className="w-5 h-5" />, path: APP_PATHS.assets },
  { id: 'import-csv', label: 'Scan statement', sub: 'CSV or SMS import', icon: <FileScan className="w-5 h-5" />, path: APP_PATHS.ledger },
]

export const MutationSheet: React.FC<MutationSheetProps> = ({ open, onClose, navigate, currentPath }) => {
  const run = (item: ActionItem) => {
    dispatchQuickAction(item.id)
    if (currentPath !== item.path) navigate(item.path)
    onClose()
  }

  return (
    <BottomSheet isOpen={open} onClose={onClose} title="Add to money">
      <p className="text-xs pf-text-muted mb-4">Record money movement or connect an account.</p>
      <div className="grid grid-cols-2 gap-3">
        {ACTIONS.map((item, idx) => (
          <button
            key={`${item.label}-${idx}`}
            type="button"
            onClick={() => run(item)}
            className="pf-flat-card flex flex-col items-start gap-2 p-4 text-left min-h-[88px] touch-manipulation hover:border-brand-border transition-colors"
          >
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-bg text-brand">{item.icon}</span>
            <span>
              <span className="block text-sm font-bold pf-text">{item.label}</span>
              <span className="block text-[11px] pf-text-muted">{item.sub}</span>
            </span>
          </button>
        ))}
      </div>
      <button
        type="button"
        onClick={() => {
          dispatchQuickAction('add-transaction')
          navigate(APP_PATHS.ledger)
          onClose()
        }}
        className="pf-btn pf-btn-primary w-full mt-4 min-h-[48px] inline-flex items-center justify-center gap-2"
      >
        <Plus className="w-4 h-4" />
        Add transaction
      </button>
    </BottomSheet>
  )
}
