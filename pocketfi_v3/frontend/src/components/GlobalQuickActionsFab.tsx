import React, { useState } from 'react'
import { Plus } from 'lucide-react'
import { dispatchQuickAction } from '../utils/quickActions'
import { QUICK_ACTION_MENU } from './navigation/quickActionsMenu'

interface GlobalQuickActionsFabProps {
  navigate: (path: string) => void
  currentPath: string
}

const menuBtnClass =
  'flex items-center gap-2 px-4 py-2.5 rounded-2xl font-bold text-xs shadow-elevated transition-all border ' +
  'bg-surface-elevated pf-text border-border hover:bg-brand-muted hover:border-brand-border'

export const GlobalQuickActionsFab: React.FC<GlobalQuickActionsFabProps> = ({ navigate, currentPath }) => {
  const [open, setOpen] = useState(false)

  const run = (path: string, action: (typeof QUICK_ACTION_MENU)[number]['id']) => {
    dispatchQuickAction(action)
    if (currentPath !== path) {
      navigate(path)
    }
    setOpen(false)
  }

  return (
    <>
      {open && (
        <div className="flex flex-col items-end space-y-2 mb-2">
          {QUICK_ACTION_MENU.map((item) => {
            const Icon = item.icon
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => run(item.path, item.id)}
                className={menuBtnClass}
              >
                <Icon className="w-4 h-4" />
                <span>{item.label}</span>
              </button>
            )
          })}
        </div>
      )}

      <button
        type="button"
        onClick={() => setOpen(!open)}
        className={`h-12 w-12 rounded-full shadow-modal transition-all duration-300 flex items-center justify-center border ${
          open ? 'bg-expense border-expense-border' : 'bg-brand border-brand-border'
        }`}
        style={{ color: open ? 'var(--pf-expense-fg)' : 'var(--pf-brand-fg)' }}
        title={open ? 'Close' : 'Add'}
        aria-expanded={open}
        aria-label={open ? 'Close add menu' : 'Add'}
      >
        <Plus className={`w-5 h-5 ${open ? 'rotate-45' : ''}`} />
      </button>
    </>
  )
}
