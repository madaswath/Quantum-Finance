import React from 'react'
import { Edit2, Plus, Trash2 } from 'lucide-react'
import { PremiumGate } from '../billing/PremiumGate'
import { formatINR } from '../../utils/formatCurrency'
import { MobileEmptyState, MobileSection, mobileCard } from './mobileLayout'
import { HouseholdFacts } from '../goals/HouseholdFacts'
import type { HouseholdPlan } from '../../utils/householdPlan'

type GoalRow = {
  id: string
  title: string
  target_amount: number | string
  current_amount?: number | string
  target_year?: number | string
  inflation_rate?: number | string
  monthly_sip?: number | string
}

export type MobileGoalsProps = {
  targetRetireAge: number
  standardFireNumber: number
  totalCurrentPortfolio: number
  fireAchievedPct: number
  yearsToFIRE: number
  goals: GoalRow[]
  plan: HouseholdPlan
  isPremium: boolean
  atGoalLimit: boolean
  onAddGoal: () => void
  onEditGoal: (g: GoalRow) => void
  onDeleteGoal: (id: string) => void
  loanGaps?: Array<{ name: string; reason: string }>
  onOpenLoans?: () => void
}

export const MobileGoals: React.FC<MobileGoalsProps> = ({
  targetRetireAge,
  standardFireNumber,
  totalCurrentPortfolio,
  fireAchievedPct,
  yearsToFIRE,
  goals,
  plan,
  isPremium,
  atGoalLimit,
  onAddGoal,
  onEditGoal,
  onDeleteGoal,
  loanGaps = [],
  onOpenLoans,
}) => (
  <div className="mobile-page space-y-4 font-sans">
    <section id="fire" className={`${mobileCard()} space-y-3 scroll-mt-24`}>
      <p className="text-sm font-bold pf-text">FIRE target</p>
      <p className="text-2xl font-extrabold font-mono text-warning break-all">{formatINR(standardFireNumber)}</p>
      <p className="text-[11px] pf-text-muted">
        {plan.hasRetireAge ? `Retire at ${targetRetireAge} · ` : ''}
        {formatINR(totalCurrentPortfolio)} after the reserve · {fireAchievedPct}% · {yearsToFIRE || '—'} years
      </p>
      <p className="text-[11px] pf-text-secondary">
        Living cost is the budget caps{plan.monthlyEmi > 0 ? ' plus EMI' : ''}
        {plan.monthlyLiving > 0 ? ` (${formatINR(plan.monthlyLiving)}/mo)` : ''}.
      </p>
      <div className="h-2 rounded-full bg-surface-muted overflow-hidden">
        <div className="h-full bg-brand" style={{ width: `${fireAchievedPct}%` }} />
      </div>
      <HouseholdFacts plan={plan} />
      {loanGaps.length > 0 && (
        <div className="rounded-xl border border-warning-border bg-warning-muted p-3 text-xs">
          <p className="font-bold pf-text">Fill in the loans before the prediction.</p>
          <p className="mt-1 pf-text-secondary">{loanGaps.map((gap) => `${gap.name}: ${gap.reason}`).join('. ')}.</p>
          {onOpenLoans && (
            <button type="button" className="mt-2 text-sm font-bold text-brand" onClick={onOpenLoans}>
              Fill in the loans
            </button>
          )}
        </div>
      )}
    </section>

    <MobileSection
      id="goals"
      title="Goals"
      action={
        atGoalLimit && !isPremium ? (
          <span className="text-[10px] pf-text-muted">Limit reached</span>
        ) : (
          <button type="button" onClick={onAddGoal} className="text-xs font-bold text-primary touch-manipulation min-h-[44px] px-1 flex items-center gap-1">
            <Plus className="w-3.5 h-3.5" /> Add
          </button>
        )
      }
    >
      {goals.length === 0 ? (
        <MobileEmptyState title="No goals yet" hint="Track what you're building toward" actionLabel="+ Create goal" onAction={onAddGoal} />
      ) : (
        <div className="space-y-3">
          {goals.map((g) => {
            const currentVal = /emergency|backup|buffer/i.test(g.title)
              ? Math.max(parseFloat(String(g.current_amount || 0)), plan.emergencyHeld)
              : parseFloat(String(g.current_amount || 0))
            const targetVal = parseFloat(String(g.target_amount || 100000))
            const inflRate = parseFloat(String(g.inflation_rate || 6))
            const yearsLeft = Math.max(1, (parseInt(String(g.target_year), 10) || 2038) - new Date().getFullYear())
            const futureTarget = targetVal * Math.pow(1 + inflRate / 100, yearsLeft)
            const achievedPct = Math.min(100, Math.round((currentVal / Math.max(1, futureTarget)) * 100))
            return (
              <div key={g.id} className={`${mobileCard()} space-y-2`}>
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-bold pf-text truncate">{g.title}</p>
                    <p className="text-[10px] pf-text-muted font-mono">Target {g.target_year}</p>
                  </div>
                  <div className="flex gap-1 flex-shrink-0">
                    <button type="button" onClick={() => onEditGoal(g)} className="p-2 rounded-lg bg-surface-muted touch-manipulation min-h-[44px] min-w-[44px]">
                      <Edit2 className="w-3.5 h-3.5 pf-text-muted" />
                    </button>
                    <button type="button" onClick={() => onDeleteGoal(g.id)} className="p-2 rounded-lg bg-surface-muted touch-manipulation min-h-[44px] min-w-[44px]">
                      <Trash2 className="w-3.5 h-3.5 pf-text-muted" />
                    </button>
                  </div>
                </div>
                <div className="h-1.5 rounded-full bg-white/10 overflow-hidden">
                  <div className="h-full bg-primary" style={{ width: `${achievedPct}%` }} />
                </div>
                <div className="flex justify-between gap-1 text-[10px] font-mono pf-text-muted">
                  <span className="truncate">{formatINR(currentVal)} saved</span>
                  <span className="text-primary font-bold shrink-0">{achievedPct}%</span>
                  <span className="truncate text-right">{formatINR(futureTarget)} target</span>
                </div>
                <PremiumGate feature="goal_required_sip" variant="hide" layout="inline">
                  {parseFloat(String(g.monthly_sip || 0)) > 0 && (
                    <p className="text-[10px] text-success font-mono">SIP {formatINR(parseFloat(String(g.monthly_sip)))}/mo</p>
                  )}
                </PremiumGate>
              </div>
            )
          })}
        </div>
      )}
    </MobileSection>
  </div>
)
