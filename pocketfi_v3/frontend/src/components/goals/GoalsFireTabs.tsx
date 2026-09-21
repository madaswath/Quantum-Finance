import React from 'react'
import { Flame, Target } from 'lucide-react'
import { cn } from '../../utils/cn'

export type GoalsFireMode = 'goals' | 'fire'

interface GoalsFireTabsProps {
  mode: GoalsFireMode
  onSelectGoals: () => void
  onSelectFire: () => void
  className?: string
}

export const GoalsFireTabs: React.FC<GoalsFireTabsProps> = ({
  mode,
  onSelectGoals,
  onSelectFire,
  className,
}) => (
  <div
    className={cn(
      'flex p-1 rounded-xl bg-surface-muted border border-border-subtle gap-1',
      className,
    )}
    role="tablist"
    aria-label="Goals and FIRE"
  >
    <button
      type="button"
      role="tab"
      aria-selected={mode === 'goals'}
      onClick={onSelectGoals}
      className={cn(
        'flex-1 flex items-center justify-center gap-1.5 py-2.5 rounded-lg text-xs font-bold touch-manipulation min-h-[44px] transition-colors',
        mode === 'goals' ? 'bg-surface-elevated pf-text shadow-sm' : 'pf-text-muted',
      )}
    >
      <Target className="w-4 h-4 shrink-0" />
      Goals
    </button>
    <button
      type="button"
      role="tab"
      aria-selected={mode === 'fire'}
      onClick={onSelectFire}
      className={cn(
        'flex-1 flex items-center justify-center gap-1.5 py-2.5 rounded-lg text-xs font-bold touch-manipulation min-h-[44px] transition-colors',
        mode === 'fire' ? 'bg-surface-elevated pf-text shadow-sm' : 'pf-text-muted',
      )}
    >
      <Flame className="w-4 h-4 shrink-0 text-warning" />
      FIRE
    </button>
  </div>
)
