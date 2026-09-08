import React, { useState } from 'react'
import { Plus, Upload, Sparkles, Layers, Target, Lock } from 'lucide-react'
import { dispatchQuickAction, QuickAction } from '../utils/quickActions'
import { openUpgradeModal } from './billing/BillingShell'
import { usePremiumAccess } from '../core/billing/usePremiumAccess'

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
  { id: 'add-transaction', label: 'Add Transaction', icon: <Plus className="w-4 h-4" />, path: '/ledger' },
  { id: 'import-csv', label: 'Import CSV', icon: <Upload className="w-4 h-4" />, path: '/ledger' },
  { id: 'parse-sms', label: 'Parse SMS', icon: <Sparkles className="w-4 h-4" />, path: '/ledger' },
  { id: 'add-holding', label: 'Add Asset / Liability', icon: <Layers className="w-4 h-4" />, path: '/assets' },
  { id: 'add-goal', label: 'Add Goal', icon: <Target className="w-4 h-4" />, path: '/goals' },
]

/**
 * Menu buttons use semantic tokens:
 * bg-surface-elevated = white in light, elevated surface in dark
 * border-border = theme-appropriate border
 * pf-text = theme-appropriate text
 * hover:bg-brand-muted = brand-tinted hover in both themes
 */
const menuBtnClass =
  'flex items-center gap-2 px-4 py-2.5 rounded-2xl font-bold text-xs shadow-elevated transition-all border ' +
  'bg-surface-elevated pf-text border-border hover:bg-brand-muted hover:border-brand-border'

export const GlobalQuickActionsFab: React.FC<GlobalQuickActionsFabProps> = ({ navigate, currentPath }) => {
  const [open, setOpen] = useState(false)
  const { isPremium, billing } = usePremiumAccess()
  const csvMeter = (billing.entitlements?.meters as Record<string, { used?: number; limit?: number | null }> | undefined)?.csv_import
  const csvLocked = !isPremium && csvMeter?.limit != null && (csvMeter.used ?? 0) >= csvMeter.limit

  const run = (item: MenuItem) => {
    if (item.id === 'import-csv' && csvLocked) {
      openUpgradeModal()
      setOpen(false)
      return
    }
    dispatchQuickAction(item.id)
    if (currentPath !== item.path) {
      navigate(item.path)
    }
    setOpen(false)
  }

  return (
    <div className="fixed z-40 flex flex-col items-end space-y-2 font-sans pocketfi-fab-stack right-4 sm:right-6">
      {open && (
        <div className="flex flex-col items-end space-y-2 mb-2">
          {MENU.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => run(item)}
              className={`${menuBtnClass} ${item.id === 'import-csv' && csvLocked ? 'opacity-80' : ''}`}
            >
              {item.id === 'import-csv' && csvLocked ? <Lock className="w-4 h-4" /> : item.icon}
              <span>{item.label}{item.id === 'import-csv' && csvLocked ? ' (Wealth)' : ''}</span>
            </button>
          ))}
        </div>
      )}

      {/* FAB toggle button — uses brand token so it's correct in both themes */}
      <button
        type="button"
        onClick={() => setOpen(!open)}
        className={`p-4 rounded-full shadow-modal hover:scale-110 transition-all duration-300 flex items-center justify-center border ${
          open
            ? 'bg-danger border-danger-border rotate-45'
            : 'bg-brand border-brand-border'
        }`}
        style={{ color: open ? 'var(--pf-danger-fg)' : 'var(--pf-brand-fg)' }}
        title="Add"
        aria-expanded={open}
        aria-label="Add menu"
      >
        <Plus className="w-6 h-6" />
      </button>
    </div>
  )
}
