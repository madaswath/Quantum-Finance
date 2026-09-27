import React, { useState } from 'react'
import { ChevronDown, ChevronRight, Lightbulb, PieChart } from 'lucide-react'
import { GlassCard } from '../GlassCard'
import { PremiumGate } from '../billing/PremiumGate'
import type { InvestmentAllocationRow } from '../../utils/budget503020'
import type { AllocationInsight, LiveAllocationRow } from '../../utils/firePortfolioAllocation'
import { formatINRCompact } from '../../utils/formatCurrency'

interface InvestmentCategoryAllocationPanelProps {
  liveRows: LiveAllocationRow[]
  liveTotalAssets: number
  insights: AllocationInsight[]
  investmentAllocations: InvestmentAllocationRow[]
  monthlyInvestSurplus: number
  formatAmount: (n: number) => string
  defaultExpanded?: boolean
}

const INSIGHT_STYLES: Record<AllocationInsight['tone'], string> = {
  success: 'border-success-border bg-success-muted',
  warning: 'border-warning-border bg-warning-muted',
  brand: 'border-brand/30 bg-brand-muted',
  muted: 'border-border-subtle bg-surface-muted',
}

export const InvestmentCategoryAllocationPanel: React.FC<InvestmentCategoryAllocationPanelProps> = ({
  liveRows,
  liveTotalAssets,
  insights,
  investmentAllocations,
  monthlyInvestSurplus,
  formatAmount,
  defaultExpanded = false,
}) => {
  const [expanded, setExpanded] = useState(defaultExpanded)
  const [showMonthlySip, setShowMonthlySip] = useState(false)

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
            <p className="text-[10px] pf-text-muted mt-0.5">
              Live mix from Portfolio accounts & holdings vs FIRE targets
            </p>
          </div>
        </div>
        <span className="self-start flex-shrink-0 px-2 py-0.5 lg:px-3 lg:py-1 rounded-full text-[10px] lg:text-xs font-mono font-bold bg-ai-muted border border-ai-border text-ai sm:self-center">
          {liveTotalAssets > 0 ? formatINRCompact(liveTotalAssets) : '—'} total
        </span>
      </button>

      {expanded && (
        <PremiumGate feature="investment_allocations" layout="section">
          <div className="mt-4 space-y-4">
            {insights.length > 0 && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                {insights.map((insight) => (
                  <div
                    key={insight.id}
                    className={`rounded-xl border p-3 ${INSIGHT_STYLES[insight.tone]}`}
                  >
                    <p className="text-xs font-bold pf-text flex items-center gap-1.5">
                      <Lightbulb className="w-3.5 h-3.5 text-warning shrink-0" />
                      {insight.title}
                    </p>
                    <p className="mt-1 text-[11px] leading-relaxed pf-text-secondary">{insight.body}</p>
                  </div>
                ))}
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 font-mono text-xs">
              {liveRows.map((item) => {
                const gapPctDisplay = item.gapPctPoints
                const isOver = gapPctDisplay < -2
                const isUnder = gapPctDisplay > 2

                return (
                  <div key={item.id} className="p-4 rounded-2xl bg-surface-muted border border-border-subtle space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="pf-text font-sans font-bold text-sm truncate">{item.type}</span>
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] ${item.bg} ${item.color} font-bold border ${item.border} shrink-0`}
                      >
                        {item.targetPct}% target
                      </span>
                    </div>

                    <div className="grid grid-cols-3 gap-2 text-xs">
                      <div className="min-w-0">
                        <span className="pf-text-muted text-[10px] block uppercase">Live</span>
                        <span className={`font-bold ${item.color} break-all`}>
                          {item.actualPct.toFixed(1)}%
                        </span>
                        <span className="block text-[10px] pf-text-muted">₹{formatAmount(item.actualAmount)}</span>
                      </div>
                      <div className="min-w-0">
                        <span className="pf-text-muted text-[10px] block uppercase">Should be</span>
                        <span className="font-bold pf-text break-all">{item.targetPct}%</span>
                        <span className="block text-[10px] pf-text-muted">₹{formatAmount(item.targetAmount)}</span>
                      </div>
                      <div className="min-w-0">
                        <span className="pf-text-muted text-[10px] block uppercase">Gap</span>
                        <span
                          className={`font-bold break-all ${
                            isOver ? 'text-warning' : isUnder ? 'text-brand' : 'text-success'
                          }`}
                        >
                          {isOver
                            ? `${Math.abs(gapPctDisplay).toFixed(1)} pts high`
                            : item.gapAmount > 0
                              ? `₹${formatAmount(item.gapAmount)}`
                              : 'On target'}
                        </span>
                      </div>
                    </div>

                    <div className="space-y-1">
                      <div className="flex justify-between text-[10px] pf-text-muted">
                        <span>Target mix</span>
                        <span className="pf-text font-bold">{item.actualPct.toFixed(1)}% / {item.targetPct}%</span>
                      </div>
                      <div className="relative w-full bg-white/10 h-2 rounded-full overflow-hidden">
                        <div
                          className="absolute inset-y-0 left-0 bg-white/20"
                          style={{ width: `${Math.min(100, item.targetPct)}%` }}
                        />
                        <div
                          className={`relative h-full transition-all duration-300 ${isOver ? 'bg-warning' : 'bg-brand'}`}
                          style={{ width: `${Math.min(100, item.actualPct)}%` }}
                        />
                      </div>
                    </div>
                  </div>
                )
              })}
            </div>

            <div className="rounded-xl border border-border-subtle bg-black/20">
              <button
                type="button"
                onClick={() => setShowMonthlySip((v) => !v)}
                className="flex w-full items-center justify-between px-3 py-2.5 text-left text-[11px] font-bold pf-text"
              >
                Monthly SIP plan (20% invest surplus)
                <span className="text-brand font-medium">{showMonthlySip ? 'Hide ▲' : 'Show ▼'}</span>
              </button>
              {showMonthlySip && (
                <div className="border-t border-border-subtle px-3 pb-3 pt-2 space-y-2">
                  <p className="text-[10px] pf-text-muted">
                    Committed SIPs & budget lines vs ₹{formatAmount(monthlyInvestSurplus)}/mo invest surplus.
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {investmentAllocations.map((item) => {
                      const gap = Math.max(0, item.suggestedAmount - item.doneAmount)
                      return (
                        <div
                          key={item.id}
                          className="rounded-lg border border-border-subtle bg-surface-muted p-2.5 text-[11px]"
                        >
                          <p className="font-bold pf-text truncate">{item.type}</p>
                          <p className="mt-1 pf-text-muted">
                            Set ₹{formatAmount(item.doneAmount)} / target ₹{formatAmount(item.suggestedAmount)}
                            {gap > 0 ? ` · gap ₹${formatAmount(gap)}` : ''}
                          </p>
                        </div>
                      )
                    })}
                  </div>
                </div>
              )}
            </div>
          </div>
        </PremiumGate>
      )}
    </GlassCard>
  )
}
