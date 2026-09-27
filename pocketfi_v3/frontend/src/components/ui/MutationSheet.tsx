import React from 'react'
import { ArrowDownLeft, ArrowUpRight, ArrowLeftRight, Building2, Sparkles, Upload } from 'lucide-react'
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

const RECORD_ACTIONS: ActionItem[] = [
  { id: 'add-transaction', label: 'Expense', sub: 'Record a spend', icon: <ArrowDownLeft className="w-5 h-5" />, path: APP_PATHS.ledger },
  { id: 'add-transaction', label: 'Income', sub: 'Salary, refund, other', icon: <ArrowUpRight className="w-5 h-5" />, path: APP_PATHS.ledger },
  { id: 'add-transfer', label: 'Transfer', sub: 'Between accounts', icon: <ArrowLeftRight className="w-5 h-5" />, path: APP_PATHS.ledger },
  { id: 'add-holding', label: 'Account', sub: 'Bank, card, wallet', icon: <Building2 className="w-5 h-5" />, path: APP_PATHS.assets },
]

const IMPORT_ACTIONS: ActionItem[] = [
  { id: 'import-csv', label: 'Import CSV', sub: 'Assets, liabilities & transactions', icon: <Upload className="w-5 h-5" />, path: APP_PATHS.import },
  { id: 'parse-sms', label: 'Parse SMS', sub: 'Paste a bank SMS alert', icon: <Sparkles className="w-5 h-5" />, path: APP_PATHS.ledger },
]

const actionTileClass =
  'pf-flat-card flex flex-col items-start gap-2 p-4 text-left min-h-[88px] touch-manipulation hover:border-brand-border transition-colors'

function ActionGrid({ items, onSelect }: { items: ActionItem[]; onSelect: (item: ActionItem) => void }) {
  return (
    <div className="grid grid-cols-2 gap-3">
      {items.map((item, idx) => (
        <button
          key={`${item.id}-${item.label}-${idx}`}
          type="button"
          onClick={() => onSelect(item)}
          className={actionTileClass}
        >
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-bg text-brand">{item.icon}</span>
          <span>
            <span className="block text-sm font-bold pf-text">{item.label}</span>
            <span className="block text-[11px] pf-text-muted">{item.sub}</span>
          </span>
        </button>
      ))}
    </div>
  )
}

export const MutationSheet: React.FC<MutationSheetProps> = ({ open, onClose, navigate, currentPath }) => {
  const run = (item: ActionItem) => {
    dispatchQuickAction(item.id)
    if (currentPath !== item.path) navigate(item.path)
    onClose()
  }

  return (
    <BottomSheet isOpen={open} onClose={onClose} title="Add to money">
      <p className="text-xs pf-text-muted mb-4">Record money movement, import transactions, or connect an account.</p>

      <div className="space-y-4">
        <section className="space-y-2">
          <p className="pf-section-label">Record</p>
          <ActionGrid items={RECORD_ACTIONS} onSelect={run} />
        </section>

        <section className="space-y-2">
          <p className="pf-section-label">Import</p>
          <ActionGrid items={IMPORT_ACTIONS} onSelect={run} />
        </section>
      </div>
    </BottomSheet>
  )
}
