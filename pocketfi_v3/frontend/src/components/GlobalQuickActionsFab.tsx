import React, { useState } from 'react'
import { Plus, Sparkles, Target, Upload } from 'lucide-react'
import { dispatchQuickAction, QuickAction } from '../utils/quickActions'
import { APP_PATHS } from '../routing/paths'

interface GlobalQuickActionsFabProps {
  navigate: (path: string) => void
  currentPath: string
}

type MenuItem = {
  id: QuickAction
  label: string
  icon: React.ReactNode
  path: string
}

const MENU: MenuItem[] = [
  { id: 'add-transaction', label: 'Add Transaction', icon: <Plus className="w-4 h-4" />, path: APP_PATHS.ledger },
  { id: 'import-csv', label: 'Import CSV', icon: <Upload className="w-4 h-4" />, path: APP_PATHS.ledger },
  { id: 'parse-sms', label: 'Parse SMS', icon: <Sparkles className="w-4 h-4" />, path: APP_PATHS.ledger },
  { id: 'add-holding', label: 'Add Account', icon: <Plus className="w-4 h-4" />, path: APP_PATHS.assets },
  { id: 'add-goal', label: 'Quick Goal', icon: <Target className="w-4 h-4" />, path: APP_PATHS.goals },
]

const menuBtnClass =
  'flex items-center gap-2 px-4 py-2.5 rounded-2xl font-bold text-xs shadow-elevated transition-all border ' +
  'bg-surface-elevated pf-text border-border hover:bg-brand-muted hover:border-brand-border'

export const GlobalQuickActionsFab: React.FC<GlobalQuickActionsFabProps> = ({ navigate, currentPath }) => {
  const [open, setOpen] = useState(false)

  const run = (item: MenuItem) => {
    dispatchQuickAction(item.id)
    if (currentPath !== item.path) {
      navigate(item.path)
    }
    setOpen(false)
  }

  return (
    <>
      {open && (
        <div className="flex flex-col items-end space-y-2 mb-2">
          {MENU.map((item) => (
            <button key={item.id} type="button" onClick={() => run(item)} className={menuBtnClass}>
              {item.icon}
              <span>{item.label}</span>
            </button>
          ))}
        </div>
      )}

      <button
        type="button"
        onClick={() => setOpen(!open)}
        className={`p-4 rounded-full shadow-modal hover:scale-110 transition-all duration-300 flex items-center justify-center border min-h-[56px] min-w-[56px] ${
          open ? 'bg-expense border-expense-border rotate-45' : 'bg-brand border-brand-border'
        }`}
        style={{ color: open ? 'var(--pf-expense-fg)' : 'var(--pf-brand-fg)' }}
        title="Quick actions"
        aria-expanded={open}
        aria-label="Quick actions menu"
      >
        <Plus className="w-6 h-6" />
      </button>
    </>
  )
}
