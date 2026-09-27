import React from 'react'
import { MobileChipBar } from '../mobile/mobileLayout'

export type LedgerSubTab = 'all' | 'income' | 'expense' | 'transfer' | 'insights'

type Props = {
  active: LedgerSubTab
  onChange: (tab: LedgerSubTab) => void
  compact?: boolean
}

export const LedgerSubTabBar: React.FC<Props> = ({ active, onChange, compact }) => (
  <MobileChipBar
    compact={compact}
    items={[
      { id: 'all', label: 'All', active: active === 'all', onClick: () => onChange('all') },
      { id: 'income', label: 'Income', active: active === 'income', onClick: () => onChange('income') },
      { id: 'expense', label: 'Expense', active: active === 'expense', onClick: () => onChange('expense') },
      { id: 'transfer', label: 'Transfer', active: active === 'transfer', onClick: () => onChange('transfer') },
      { id: 'insights', label: 'Insights', active: active === 'insights', onClick: () => onChange('insights') },
    ]}
  />
)

export function ledgerSubTabFromFilterType(filterType: string): LedgerSubTab {
  if (filterType === 'income') return 'income'
  if (filterType === 'expense') return 'expense'
  if (filterType === 'transfer') return 'transfer'
  return 'all'
}
