import React from 'react'
import { Clock, Edit2, Flame, Plus, Trash2 } from 'lucide-react'
import { PremiumGate } from '../billing/PremiumGate'
import { formatINR } from '../../utils/formatCurrency'
import {
  MobileEmptyState,
  MobilePageHeader,
  MobileSection,
  mobileCard,
  mobileSectionTitle,
} from './mobileLayout'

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
  currentAge: number
  targetRetireAge: number
  fireMonthlyExpense: number
  fireMonthlyInflow: number
  standardFireNumber: number
  totalCurrentPortfolio: number
  fireAchievedPct: number
  yearsToFIRE: number
  goals: GoalRow[]
  isPremium: boolean
  atGoalLimit: boolean
  onAddGoal: () => void
  onEditGoal: (g: GoalRow) => void
  onDeleteGoal: (id: string) => void
  onAgeChange: (age: number) => void
  onRetireAgeChange: (age: number) => void
  onInflowChange: (v: number) => void
  onExpenseChange: (v: number) => void
}

export const MobileGoals: React.FC<MobileGoalsProps> = ({
  currentAge,
  targetRetireAge,
  fireMonthlyExpense,
  fireMonthlyInflow,
  standardFireNumber,
  totalCurrentPortfolio,
  fireAchievedPct,
  yearsToFIRE,
  goals,
  isPremium,
  atGoalLimit,
  onAddGoal,
  onEditGoal,
  onDeleteGoal,
  onAgeChange,
  onRetireAgeChange,
  onInflowChange,
  onExpenseChange,
}) => (
  <div className="mobile-page space-y-4 font-sans">
    <MobilePageHeader title="Goals & FIRE" subtitle="Standard FIRE · 25× expenses" />

    <section className={`${mobileCard(false)} border-amber-500/30 space-y-3`}>
      <div className="flex items-center gap-2">
        <Flame className="w-5 h-5 text-amber-300" />
        <p className="text-sm font-bold text-white">FIRE snapshot</p>
      </div>
      <p className="text-2xl font-extrabold font-mono text-amber-300">{formatINR(standardFireNumber)}</p>
      <p className="text-[11px] text-[#86868b]">
        Portfolio {formatINR(totalCurrentPortfolio)} · {fireAchievedPct}% of target · {yearsToFIRE}y timeline
      </p>
      <div className="h-2 rounded-full bg-white/10 overflow-hidden">
        <div className="h-full bg-gradient-to-r from-amber-500 to-emerald-400" style={{ width: `${fireAchievedPct}%` }} />
      </div>
      <div className="grid grid-cols-2 gap-2 text-[11px] font-mono">
        <label className="space-y-1">
          <span className={mobileSectionTitle(false)}>Age</span>
          <input type="number" value={currentAge} onChange={(e) => onAgeChange(parseInt(e.target.value, 10) || currentAge)} className="pf-field h-9 text-center text-xs" />
        </label>
        <label className="space-y-1">
          <span className={mobileSectionTitle(false)}>Retire at</span>
          <input type="number" value={targetRetireAge} onChange={(e) => onRetireAgeChange(parseInt(e.target.value, 10) || targetRetireAge)} className="pf-field h-9 text-center text-xs" />
        </label>
        <label className="space-y-1">
          <span className={mobileSectionTitle(false)}>Inflow/mo</span>
          <input type="number" value={Math.round(fireMonthlyInflow)} onChange={(e) => onInflowChange(parseFloat(e.target.value) || 0)} className="pf-field h-9 text-center text-xs text-emerald-300" />
        </label>
        <label className="space-y-1">
          <span className={mobileSectionTitle(false)}>Expense/mo</span>
          <input type="number" value={Math.round(fireMonthlyExpense)} onChange={(e) => onExpenseChange(parseFloat(e.target.value) || 0)} className="pf-field h-9 text-center text-xs text-rose-300" />
        </label>
      </div>
      <p className="text-[10px] text-[#86868b] flex items-center gap-1">
        <Clock className="w-3 h-3" /> Surplus {formatINR(Math.max(0, fireMonthlyInflow - fireMonthlyExpense))}/mo
      </p>
    </section>

    <MobileSection
      title="Your goals"
      action={
        atGoalLimit && !isPremium ? (
          <PremiumGate feature="goals" layout="inline" />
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
            const currentVal = parseFloat(String(g.current_amount || 0))
            const targetVal = parseFloat(String(g.target_amount || 100000))
            const inflRate = parseFloat(String(g.inflation_rate || 6))
            const yearsLeft = Math.max(1, (parseInt(String(g.target_year), 10) || 2038) - new Date().getFullYear())
            const futureTarget = targetVal * Math.pow(1 + inflRate / 100, yearsLeft)
            const achievedPct = Math.min(100, Math.round((currentVal / Math.max(1, futureTarget)) * 100))
            return (
              <div key={g.id} className={`${mobileCard(false)} space-y-2`}>
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-white truncate">{g.title}</p>
                    <p className="text-[10px] text-[#86868b] font-mono">Target {g.target_year}</p>
                  </div>
                  <div className="flex gap-1 flex-shrink-0">
                    <button type="button" onClick={() => onEditGoal(g)} className="p-2 rounded-lg bg-white/[0.06] touch-manipulation min-h-[44px] min-w-[44px]">
                      <Edit2 className="w-3.5 h-3.5 text-[#86868b]" />
                    </button>
                    <button type="button" onClick={() => onDeleteGoal(g.id)} className="p-2 rounded-lg bg-white/[0.06] touch-manipulation min-h-[44px] min-w-[44px]">
                      <Trash2 className="w-3.5 h-3.5 text-[#86868b]" />
                    </button>
                  </div>
                </div>
                <div className="h-1.5 rounded-full bg-white/10 overflow-hidden">
                  <div className="h-full bg-primary" style={{ width: `${achievedPct}%` }} />
                </div>
                <div className="flex justify-between text-[10px] font-mono text-[#86868b]">
                  <span>{formatINR(currentVal)} saved</span>
                  <span className="text-primary font-bold">{achievedPct}%</span>
                  <span>{formatINR(futureTarget)} target</span>
                </div>
                <PremiumGate feature="goal_required_sip" layout="inline">
                  {parseFloat(String(g.monthly_sip || 0)) > 0 && (
                    <p className="text-[10px] text-emerald-400 font-mono">SIP {formatINR(parseFloat(String(g.monthly_sip)))}/mo</p>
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
