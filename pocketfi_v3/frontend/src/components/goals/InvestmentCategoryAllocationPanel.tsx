import React, { useState } from 'react'
import { ChevronDown, ChevronRight, PieChart } from 'lucide-react'
import { GlassCard } from '../GlassCard'
import { PremiumGate } from '../billing/PremiumGate'
import type { InvestmentAllocationRow } from '../../utils/budget503020'

interface InvestmentCategoryAllocationPanelProps {
  investmentAllocations: InvestmentAllocationRow[]
  monthlyInvestSurplus: number
  formatAmount: (n: number) => string
  defaultExpanded?: boolean
}

export const InvestmentCategoryAllocationPanel: React.FC<InvestmentCategoryAllocationPanelProps> = ({
  investmentAllocations,
  monthlyInvestSurplus,
  formatAmount,
  defaultExpanded = false,
}) => {
  const [expanded, setExpanded] = useState(defaultExpanded)

  return (
    <GlassCard className="!p-4 lg:!p-6">
      <button
        type="button"
        onClick={() => setExpanded((prev) => !prev)}
        className={`flex w-full flex-col gap-2 text-left sm:flex-row sm:items-center sm:justify-between sm:gap-3 ${
          expanded ? 'border-b border-border-subtle pb-3' : ''
        }`}
      >
        <div className="flex min-w-0 items-start gap-2">
          {expanded ? (
            <ChevronDown className="mt-0.5 h-4 w-4 flex-shrink-0 text-ai" />
          ) : (
            <ChevronRight className="mt-0.5 h-4 w-4 flex-shrink-0 pf-text-muted" />
          )}
          <div className="min-w-0">
            <h3 className="text-sm lg:text-base font-bold pf-text flex items-center gap-2">
              <PieChart className="w-4 h-4 lg:w-5 lg:h-5 text-ai flex-shrink-0" />
              Investment category allocation
            </h3>
            <p className="text-[10px] pf-text-muted mt-0.5">Wealth / Pro — 50-30-20 invest surplus by category</p>
          </div>
        </div>
        <span className="self-start flex-shrink-0 px-2 py-0.5 lg:px-3 lg:py-1 rounded-full text-[10px] lg:text-xs font-mono font-bold bg-ai-muted border border-ai-border text-ai sm:self-center">
          ₹{formatAmount(monthlyInvestSurplus)}/mo
        </span>
      </button>

      {expanded && (
        <PremiumGate feature="investment_allocations" layout="section">
          <div className="mt-4 grid grid-cols-1 md:grid-cols-2 gap-4 font-mono text-xs">
            {investmentAllocations.map((item) => {
              const gap = Math.max(0, item.suggestedAmount - item.doneAmount)
              const allocPct = Math.min(100, Math.round((item.doneAmount / Math.max(1, item.suggestedAmount)) * 100))

              return (
                <div key={item.type} className="p-4 rounded-2xl bg-surface-muted border border-border-subtle space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="pf-text font-sans font-bold text-sm truncate">{item.type}</span>
                    <span
                      className={`px-2 py-0.5 rounded text-[10px] ${item.bg} ${item.color} font-bold border ${item.border} shrink-0`}
                    >
                      {item.sharePct}% Target
                    </span>
                  </div>

                  <div className="grid grid-cols-3 gap-2 text-xs">
                    <div className="min-w-0">
                      <span className="pf-text-muted text-[10px] block uppercase">Target</span>
                      <span className={`font-bold ${item.color} break-all`}>₹{formatAmount(item.suggestedAmount)}/mo</span>
                    </div>
                    <div className="min-w-0">
                      <span className="pf-text-muted text-[10px] block uppercase">Set</span>
                      <span className="font-bold text-success break-all">₹{formatAmount(item.doneAmount)}/mo</span>
                    </div>
                    <div className="min-w-0">
                      <span className="pf-text-muted text-[10px] block uppercase">Gap</span>
                      <span className="font-bold text-warning break-all">₹{formatAmount(gap)}/mo</span>
                    </div>
                  </div>

                  <div className="space-y-1">
                    <div className="flex justify-between text-[10px] pf-text-muted">
                      <span>Allocation progress</span>
                      <span className="pf-text font-bold">{allocPct}%</span>
                    </div>
                    <div className="w-full bg-white/10 h-2 rounded-full overflow-hidden">
                      <div
                        className={`h-full transition-all duration-300 ${allocPct >= 100 ? 'bg-emerald-400' : 'bg-brand'}`}
                        style={{ width: `${allocPct}%` }}
                      />
                    </div>
                  </div>
                </div>
              )
            })}
          </div>
        </PremiumGate>
      )}
    </GlassCard>
  )
}
