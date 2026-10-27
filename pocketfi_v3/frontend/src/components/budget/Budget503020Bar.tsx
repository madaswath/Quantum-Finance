import React from 'react'

export interface Budget503020BarProps {
  monthlyTakeHome: number
  needsAllocated: number
  wantsAllocated: number
  savingsAllocated: number
  className?: string
}

export const Budget503020Bar: React.FC<Budget503020BarProps> = ({
  monthlyTakeHome,
  needsAllocated,
  wantsAllocated,
  savingsAllocated,
  className = '',
}) => {
  const base = Math.max(1, monthlyTakeHome)
  const needPct = (needsAllocated / base) * 100
  const wantPct = (wantsAllocated / base) * 100
  const savePct = (savingsAllocated / base) * 100

  return (
    <div className={className}>
      <div className="flex items-center justify-between text-[10px] font-mono pf-text-muted mb-1.5 px-0.5">
        <span className="text-brand font-semibold">50% Needs</span>
        <span className="text-info font-semibold">30% Wants</span>
        <span className="text-income font-semibold">20% Savings</span>
      </div>
      <div className="h-3 w-full rounded-full bg-surface-muted overflow-hidden flex shadow-inner">
        <div style={{ width: `${needPct}%` }} className="bg-brand transition-all min-w-0" title="Needs" />
        <div style={{ width: `${wantPct}%` }} className="bg-info transition-all min-w-0" title="Wants" />
        <div style={{ width: `${savePct}%` }} className="bg-income transition-all min-w-0" title="Savings" />
      </div>
      <div className="flex items-center justify-between text-[10px] font-mono pf-text-muted mt-1 px-0.5">
        <span>₹{Math.round(needsAllocated).toLocaleString('en-IN')}</span>
        <span>₹{Math.round(wantsAllocated).toLocaleString('en-IN')}</span>
        <span>₹{Math.round(savingsAllocated).toLocaleString('en-IN')}</span>
      </div>
    </div>
  )
}
