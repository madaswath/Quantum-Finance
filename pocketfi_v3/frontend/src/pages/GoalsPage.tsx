import React, { useState, useEffect } from 'react'
import { GlassCard } from '../components/GlassCard'
import { Plus, Edit2, Trash2, Clock } from 'lucide-react'
import { createGoal, updateGoal, deleteGoal } from '../services/api'
import { UserProfile } from '../types'
import { consumeQuickAction, QUICK_ACTION_EVENT, QuickAction } from '../utils/quickActions'
import { PremiumGate } from '../components/billing/PremiumGate'
import { usePremiumAccess } from '../core/billing/usePremiumAccess'
import { MobileGoals } from '../components/mobile/MobileGoals'
import { useGoalsPlannerData } from '../hooks/useGoalsPlannerData'
import { PageIntro } from '../components/navigation/PageIntro'
import { HouseholdFacts } from '../components/goals/HouseholdFacts'
import { MonteCarloFirePanel } from '../components/goals/MonteCarloFirePanel'
import { InvestmentCategoryAllocationPanel } from '../components/goals/InvestmentCategoryAllocationPanel'
import type { NavigateFn } from '../routing/navigation'
import { APP_PATHS } from '../routing/paths'

interface GoalsPageProps {
  profile?: UserProfile | null
  navigate: NavigateFn
}

export const GoalsPage: React.FC<GoalsPageProps> = ({ profile, navigate }) => {
  const { isPremium } = usePremiumAccess()
  const FREE_GOAL_LIMIT = 2
  const planner = useGoalsPlannerData(profile)
  const {
    goals,
    plan,
    targetRetireAge,
    standardFireNumber,
    fireAchievedPct,
    yearsToFIRE,
    totalCurrentPortfolio,
    currentAge,
    fireMonthlyExpense,
    fireMonthlyInflow,
    monthlyInvestSurplus,
    loanGaps,
    readyLoans,
    incomeHikeRate,
    investmentAllocations,
    livePortfolioAllocation,
    loadPlannerData,
  } = planner

  // Goal Modal State
  const [showModal, setShowModal] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [title, setTitle] = useState('')
  const [targetAmount, setTargetAmount] = useState('')
  const [currentAmount, setCurrentAmount] = useState('')
  const [targetYear, setTargetYear] = useState('2038')
  const [inflationRate, setInflationRate] = useState('6.0')
  const [monthlySip, setMonthlySip] = useState('')
  useEffect(() => {
    const openGoalModal = () => {
      setEditingId(null)
      setTitle('')
      setTargetAmount('')
      setCurrentAmount('')
      setTargetYear('2038')
      setInflationRate('6.0')
      setMonthlySip('')
      setShowModal(true)
    }

    if (consumeQuickAction() === 'add-goal') openGoalModal()

    const onQuickAction = (event: Event) => {
      if ((event as CustomEvent<QuickAction>).detail === 'add-goal') openGoalModal()
    }
    window.addEventListener(QUICK_ACTION_EVENT, onQuickAction)
    return () => window.removeEventListener(QUICK_ACTION_EVENT, onQuickAction)
  }, [])

  const handleOpenAddModal = () => {
    if (!isPremium && goals.length >= FREE_GOAL_LIMIT) {
      return
    }
    setEditingId(null)
    setTitle('')
    setTargetAmount('')
    setCurrentAmount('')
    setTargetYear('2038')
    setInflationRate('6.0')
    setMonthlySip('')
    setShowModal(true)
  }

  const handleOpenEditModal = (g: any) => {
    setEditingId(g.id)
    setTitle(g.title)
    setTargetAmount(g.target_amount.toString())
    setCurrentAmount(g.current_amount.toString())
    setTargetYear(g.target_year.toString())
    setInflationRate(g.inflation_rate.toString())
    setMonthlySip(g.monthly_sip.toString())
    setShowModal(true)
  }

  const handleSaveGoal = async (e: React.FormEvent) => {
    e.preventDefault()
    try {
      const payload = {
        title,
        target_amount: parseFloat(targetAmount),
        current_amount: parseFloat(currentAmount || '0'),
        target_year: parseInt(targetYear),
        inflation_rate: parseFloat(inflationRate),
        monthly_sip: parseFloat(monthlySip || '0')
      }

      if (editingId) {
        await updateGoal(editingId, payload)
      } else {
        await createGoal(payload)
      }

      setShowModal(false)
      loadPlannerData()
    } catch (err) {
      console.error(err)
    }
  }

  const handleDeleteGoal = async (id: string) => {
    try {
      await deleteGoal(id)
      loadPlannerData()
    } catch (err) {
      console.error(err)
    }
  }

  return (
    <>
      <PageIntro title="Goals" />
      <div className="lg:hidden space-y-4">
        <MobileGoals
          targetRetireAge={targetRetireAge}
          standardFireNumber={standardFireNumber}
          totalCurrentPortfolio={totalCurrentPortfolio}
          fireAchievedPct={fireAchievedPct}
          yearsToFIRE={yearsToFIRE}
          goals={goals}
          plan={plan}
          isPremium={isPremium}
          atGoalLimit={goals.length >= FREE_GOAL_LIMIT}
          onAddGoal={handleOpenAddModal}
          onEditGoal={handleOpenEditModal}
          onDeleteGoal={handleDeleteGoal}
          loanGaps={loanGaps}
          onOpenLoans={() => navigate(`${APP_PATHS.assets}#liabilities`)}
        />
        {isPremium && (
          <ProPlanTools
            plan={plan}
            currentAge={currentAge}
            targetRetireAge={targetRetireAge}
            fireMonthlyExpense={fireMonthlyExpense}
            fireMonthlyInflow={fireMonthlyInflow}
            monthlyInvestSurplus={monthlyInvestSurplus}
            loanGaps={loanGaps}
            readyLoans={readyLoans}
            incomeHikeRate={incomeHikeRate}
            onOpenLoans={() => navigate(`${APP_PATHS.assets}#liabilities`)}
            totalCurrentPortfolio={totalCurrentPortfolio}
            investmentAllocations={investmentAllocations}
            livePortfolioAllocation={livePortfolioAllocation}
          />
        )}
      </div>

      <div className="hidden lg:block space-y-6 font-sans">
      <div id="fire" className="scroll-mt-24">
      <GlassCard elevated>
        <div className="mb-4">
          <h3 className="text-base font-bold pf-text">FIRE target</h3>
          <p className="text-xs pf-text-muted">{plan.hasRetireAge ? `Retire at ${targetRetireAge}` : 'Retirement age is not set'}</p>
        </div>
        <HouseholdFacts plan={plan} />
        {loanGaps.length > 0 && (
          <div className="mt-3 rounded-xl border border-warning-border bg-warning-muted p-3 text-xs">
            <p className="font-bold pf-text">Fill in the loans before the prediction.</p>
            <p className="mt-1 pf-text-secondary">
              {loanGaps.map((gap) => `${gap.name}: ${gap.reason}`).join('. ')}. A credit card is paid every month and is left out. A term loan needs its EMI, tenure in months, and start date. A gold or jewel loan needs its rate and end date.
            </p>
            <button type="button" className="mt-2 text-sm font-bold text-brand" onClick={() => navigate(`${APP_PATHS.assets}#liabilities`)}>
              Fill in the loans
            </button>
          </div>
        )}

        <div className="mt-4 grid grid-cols-1 md:grid-cols-3 gap-6 font-mono">
          <div className="p-4 rounded-2xl bg-surface-muted border border-border-subtle space-y-2">
            <p className="text-[10px] pf-text-muted uppercase font-bold">Target</p>
            <p className="text-2xl font-extrabold text-warning">₹{floatFormat(standardFireNumber)}</p>
            <p className="text-[11px] pf-text-secondary font-sans">
              Living cost is your budget caps{plan.monthlyEmi > 0 ? ' plus EMI' : ''}.
              {plan.monthlyLiving > 0 ? ` That is ${floatFormat(plan.monthlyLiving)} a month.` : ' Add income and a budget so this number has a cost behind it.'}
            </p>
          </div>

          <div className="p-4 rounded-2xl bg-surface-muted border border-border-subtle space-y-2">
            <p className="text-[10px] pf-text-muted uppercase font-bold">After the reserve</p>
            <p className="text-2xl font-extrabold text-success">₹{floatFormat(totalCurrentPortfolio)}</p>
          </div>

          <div className="p-4 rounded-2xl bg-surface-muted border border-warning-border space-y-2">
            <p className="text-[10px] text-warning uppercase font-bold flex items-center gap-1">
              <Clock className="w-3.5 h-3.5" /> Timeline to FIRE
            </p>
            <p className="text-2xl font-extrabold pf-text">{yearsToFIRE} Years</p>
          </div>
        </div>

        {/* FIRE Progress Bar */}
        <div className="mt-6 space-y-2 font-mono text-xs">
          <div className="flex justify-between text-xs pf-text-muted">
            <span>Of the target</span>
            <span className="font-bold text-warning">{fireAchievedPct}% reached</span>
          </div>
          <div className="w-full bg-surface-muted h-3 rounded-full overflow-hidden border border-border-subtle">
            <div
              className="h-full bg-brand rounded-full transition-all duration-500"
              style={{ width: `${fireAchievedPct}%` }}
            />
          </div>
        </div>
      </GlassCard>
      </div>

      <div id="goals" className="scroll-mt-24">
      <GlassCard>
        <div className="flex items-center justify-between mb-4 border-b border-border-subtle pb-3">
          <div>
            <h3 className="text-base font-bold pf-text">Goals</h3>
          </div>

          {!isPremium && goals.length >= FREE_GOAL_LIMIT ? (
            <span className="text-[11px] pf-text-muted font-mono">Goal limit reached</span>
          ) : (
            <button
              onClick={handleOpenAddModal}
              className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-brand text-brand-foreground text-black font-bold text-xs hover:brightness-110 transition-all shadow-lg"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Goal</span>
            </button>
          )}
        </div>

        {goals.length === 0 ? (
          <div className="py-8 text-center pf-text-muted font-mono text-xs">
            No goals created yet. Click "+ Add Goal" above to create your first goal.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {goals.map((g: any) => {
              const isEmergency = /emergency|backup|buffer/i.test(String(g.title || ''))
              const currentVal = isEmergency ? plan.emergencyHeld : parseFloat(g.current_amount || 0)
              const targetVal = parseFloat(g.target_amount || 100000)
              const inflRate = parseFloat(g.inflation_rate || 6.0)
              const yearsLeft = Math.max(1, (parseInt(g.target_year) || 2038) - new Date().getFullYear())
              
              const futureTarget = targetVal * Math.pow(1 + inflRate / 100, yearsLeft)
              const reqSip = parseFloat(g.monthly_sip || 0) || Math.round((futureTarget - currentVal) / (yearsLeft * 12))
              const achievedPct = Math.min(100, Math.round((currentVal / Math.max(1, futureTarget)) * 100))

              return (
                <div key={g.id} className="p-5 rounded-2xl bg-surface-muted border border-border-subtle space-y-4">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <h4 className="text-base font-bold pf-text">{g.title}</h4>
                      <span className="px-2 py-0.5 rounded text-[10px] font-mono bg-brand-muted border border-brand-border text-brand">
                        Target {g.target_year}
                      </span>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => handleOpenEditModal(g)}
                        className="p-1.5 rounded-lg bg-surface-muted pf-text-muted hover:pf-text transition-colors"
                        title="Edit Goal"
                      >
                        <Edit2 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => handleDeleteGoal(g.id)}
                        className="p-1.5 rounded-lg bg-surface-muted pf-text-muted hover:text-danger transition-colors"
                        title="Delete Goal"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  <div className="space-y-2 font-mono text-xs">
                    <div className="flex justify-between">
                      <span className="pf-text-muted">Today</span>
                      <span className="pf-text">₹{floatFormat(targetVal)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="pf-text-muted">With inflation</span>
                      <span className="text-brand font-bold">₹{floatFormat(futureTarget)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="pf-text-muted">Saved</span>
                      <span className="pf-text">₹{floatFormat(currentVal)}</span>
                    </div>
                    <PremiumGate feature="goal_required_sip" variant="hide" layout="inline">
                      <div className="flex justify-between items-center w-full">
                        <span className="pf-text-muted">Monthly</span>
                        <span className="text-success font-bold">₹{floatFormat(reqSip)} / mo</span>
                      </div>
                    </PremiumGate>
                  </div>

                  <div className="space-y-1 font-mono text-xs">
                    <div className="w-full bg-white/10 h-2 rounded-full overflow-hidden">
                      <div
                        className="bg-gradient-to-r from-brand to-success h-full transition-all duration-500"
                        style={{ width: `${achievedPct}%` }}
                      />
                    </div>
                    <p className="text-[10px] pf-text-muted text-right">{achievedPct}% Achieved</p>
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </GlassCard>
      </div>

      {isPremium && (
        <ProPlanTools
          plan={plan}
          currentAge={currentAge}
          targetRetireAge={targetRetireAge}
          fireMonthlyExpense={fireMonthlyExpense}
          fireMonthlyInflow={fireMonthlyInflow}
          monthlyInvestSurplus={monthlyInvestSurplus}
          loanGaps={loanGaps}
          readyLoans={readyLoans}
          incomeHikeRate={incomeHikeRate}
          totalCurrentPortfolio={totalCurrentPortfolio}
          investmentAllocations={investmentAllocations}
          livePortfolioAllocation={livePortfolioAllocation}
          onOpenLoans={() => navigate(`${APP_PATHS.assets}#liabilities`)}
        />
      )}

      </div>

      {/* Add / Edit Goal Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md font-sans">
          <GlassCard elevated className="w-full max-w-md p-6 border border-border">
            <div className="flex items-center justify-between border-b border-border-subtle pb-3 mb-4">
              <h3 className="text-base font-bold pf-text">
                {editingId ? 'Modify Goal Details' : 'Create New Financial Goal'}
              </h3>
              <button onClick={() => setShowModal(false)} className="pf-text-muted hover:pf-text">✕</button>
            </div>

            <form onSubmit={handleSaveGoal} className="space-y-4 text-xs font-sans">
              <div>
                <label className="block pf-text-muted mb-1">Goal Title *</label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Retirement Corpus, Child Higher Education"
                  className="w-full p-2.5 rounded-xl bg-surface-muted border border-border-subtle pf-text"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block pf-text-muted mb-1">Target Amount (Today's Cost ₹) *</label>
                  <input
                    type="number"
                    step="0.01"
                    required
                    value={targetAmount}
                    onChange={(e) => setTargetAmount(e.target.value)}
                    placeholder="10000000"
                    className="w-full p-2.5 rounded-xl bg-surface-muted border border-border-subtle pf-text font-mono"
                  />
                </div>

                <div>
                  <label className="block pf-text-muted mb-1">Current Saved Amount (₹)</label>
                  <input
                    type="number"
                    step="0.01"
                    value={currentAmount}
                    onChange={(e) => setCurrentAmount(e.target.value)}
                    placeholder="0"
                    className="w-full p-2.5 rounded-xl bg-surface-muted border border-border-subtle pf-text font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block pf-text-muted mb-1">Target Year *</label>
                  <input
                    type="number"
                    required
                    value={targetYear}
                    onChange={(e) => setTargetYear(e.target.value)}
                    placeholder="2038"
                    className="w-full p-2.5 rounded-xl bg-surface-muted border border-border-subtle pf-text font-mono"
                  />
                </div>

                <div>
                  <label className="block pf-text-muted mb-1">Expected Inflation Rate (%)</label>
                  <input
                    type="number"
                    step="0.1"
                    value={inflationRate}
                    onChange={(e) => setInflationRate(e.target.value)}
                    placeholder="6.0"
                    className="w-full p-2.5 rounded-xl bg-surface-muted border border-border-subtle pf-text font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="block pf-text-muted mb-1">Monthly SIP Contribution (₹)</label>
                <input
                  type="number"
                  step="0.01"
                  value={monthlySip}
                  onChange={(e) => setMonthlySip(e.target.value)}
                  placeholder="25000"
                  className="w-full p-2.5 rounded-xl bg-surface-muted border border-border-subtle pf-text font-mono"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-4 border-t border-border-subtle">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="px-4 py-2 rounded-xl bg-surface-muted pf-text hover:bg-surface-elevated"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-brand text-brand-foreground font-bold hover:brightness-110 shadow-lg"
                >
                  Save Goal
                </button>
              </div>
            </form>
          </GlassCard>
        </div>
      )}
    </>
  )
}

function floatFormat(num: any) {
  return Math.round(parseFloat(num || 0)).toLocaleString('en-IN')
}

function ProPlanTools({
  plan,
  currentAge,
  targetRetireAge,
  fireMonthlyExpense,
  fireMonthlyInflow,
  monthlyInvestSurplus,
  loanGaps,
  readyLoans,
  incomeHikeRate,
  totalCurrentPortfolio,
  investmentAllocations,
  livePortfolioAllocation,
  onOpenLoans,
}: {
  plan: ReturnType<typeof useGoalsPlannerData>['plan']
  currentAge: number
  targetRetireAge: number
  fireMonthlyExpense: number
  fireMonthlyInflow: number
  monthlyInvestSurplus: number
  loanGaps: Array<{ name: string; reason: string }>
  readyLoans: Array<{ outstanding: number; annual_interest_rate: number; monthly_emi: number; months_to_close: number; kind: 'term' | 'interest'; months_remaining: number }>
  incomeHikeRate: number
  totalCurrentPortfolio: number
  investmentAllocations: ReturnType<typeof useGoalsPlannerData>['investmentAllocations']
  livePortfolioAllocation: ReturnType<typeof useGoalsPlannerData>['livePortfolioAllocation']
  onOpenLoans: () => void
}) {
  return (
    <>
      <MonteCarloFirePanel
        defaultExpanded
        ready={plan.canProject}
        monthlyInvestment={monthlyInvestSurplus}
        currentAge={currentAge}
        targetRetireAge={targetRetireAge}
        portfolioValue={totalCurrentPortfolio}
        monthlyInflow={fireMonthlyInflow}
        monthlyExpense={fireMonthlyExpense}
        monthlyEmi={plan.monthlyEmi}
        loans={readyLoans}
        loanGaps={loanGaps}
        incomeHikeRate={incomeHikeRate}
        onOpenLoans={onOpenLoans}
      />
      <InvestmentCategoryAllocationPanel
        liveRows={livePortfolioAllocation.rows}
        liveTotalAssets={livePortfolioAllocation.totalAssets}
        insights={livePortfolioAllocation.insights}
        investmentAllocations={investmentAllocations}
        monthlyInvestSurplus={monthlyInvestSurplus}
        formatAmount={floatFormat}
        defaultExpanded
      />
    </>
  )
}
