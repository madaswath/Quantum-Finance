import React, { useState, useEffect } from 'react'
import { GlassCard } from '../components/GlassCard'
import { Flame, Plus, Edit2, Trash2, Clock } from 'lucide-react'
import { createGoal, updateGoal, deleteGoal } from '../services/api'
import { UserProfile } from '../types'
import { consumeQuickAction, QUICK_ACTION_EVENT, QuickAction } from '../utils/quickActions'
import { PremiumGate } from '../components/billing/PremiumGate'
import { usePremiumAccess } from '../core/billing/usePremiumAccess'
import { MobileGoals } from '../components/mobile/MobileGoals'
import { useGoalsPlannerData } from '../hooks/useGoalsPlannerData'
import type { NavigateFn } from '../routing/navigation'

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
    loading,
    currentAge,
    setCurrentAge,
    targetRetireAge,
    setTargetRetireAge,
    fireMonthlyInflow,
    setFireMonthlyInflow,
    fireMonthlyExpense,
    setFireMonthlyExpense,
    yearsUntilRetirement,
    standardFireNumber,
    futureAnnualExpensesAtRetire,
    fireAchievedPct,
    yearsToFIRE,
    readinessScore,
    netMonthlySurplus,
    totalCurrentPortfolio,
    monthlyInvestSurplus,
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

  const expectedReturnRate = 12.0

  return (
    <>
      <div className="lg:hidden">
        <MobileGoals
          currentAge={currentAge}
          targetRetireAge={targetRetireAge}
          fireMonthlyExpense={fireMonthlyExpense}
          fireMonthlyInflow={fireMonthlyInflow}
          standardFireNumber={standardFireNumber}
          totalCurrentPortfolio={totalCurrentPortfolio}
          fireAchievedPct={fireAchievedPct}
          yearsToFIRE={yearsToFIRE}
          goals={goals}
          isPremium={isPremium}
          atGoalLimit={goals.length >= FREE_GOAL_LIMIT}
          onAddGoal={handleOpenAddModal}
          onEditGoal={handleOpenEditModal}
          onDeleteGoal={handleDeleteGoal}
          onAgeChange={setCurrentAge}
          onRetireAgeChange={setTargetRetireAge}
          onInflowChange={setFireMonthlyInflow}
          onExpenseChange={setFireMonthlyExpense}
        />
      </div>

      <div className="hidden lg:block space-y-6 font-sans">
      <div id="fire" className="scroll-mt-24">
      <GlassCard elevated className="border-warning-border bg-warning-muted">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6 border-b border-border-subtle pb-4">
          <div className="flex items-center gap-3">
            <div className="p-3 rounded-2xl bg-warning-muted border border-warning-border text-warning border border-warning-border">
              <Flame className="w-6 h-6" />
            </div>
            <div>
              <h3 className="text-base font-bold pf-text">FIRE target</h3>
              <p className="text-xs pf-text-muted">Retire at {targetRetireAge} · {readinessScore}% ready</p>
            </div>
          </div>

          <div className="flex flex-col gap-3 font-mono text-xs">
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
              <label className="space-y-1">
                <span className="text-[10px] pf-text-muted uppercase font-bold">Your age</span>
                <input
                  type="number"
                  min={18}
                  max={100}
                  value={currentAge}
                  onChange={(e) => setCurrentAge(parseInt(e.target.value, 10) || 30)}
                  className="w-full p-2 rounded-xl bg-surface-muted pf-text font-bold text-center border border-border-subtle"
                />
              </label>
              <label className="space-y-1">
                <span className="text-[10px] pf-text-muted uppercase font-bold">Monthly inflow (settings)</span>
                <input
                  type="number"
                  min={0}
                  value={Math.round(fireMonthlyInflow)}
                  onChange={(e) => setFireMonthlyInflow(parseFloat(e.target.value) || 0)}
                  className="w-full p-2 rounded-xl bg-surface-muted text-success font-bold text-center border border-success-border"
                />
              </label>
              <label className="space-y-1">
                <span className="text-[10px] pf-text-muted uppercase font-bold">Monthly expense</span>
                <input
                  type="number"
                  min={0}
                  value={Math.round(fireMonthlyExpense)}
                  onChange={(e) => setFireMonthlyExpense(parseFloat(e.target.value) || 0)}
                  className="w-full p-2 rounded-xl bg-surface-muted text-danger font-bold text-center border border-danger-border"
                />
              </label>
              <label className="space-y-1">
                <span className="text-[10px] pf-text-muted uppercase font-bold">Retire at age</span>
                <input
                  type="number"
                  min={currentAge + 1}
                  max={100}
                  value={targetRetireAge}
                  onChange={(e) => setTargetRetireAge(parseInt(e.target.value, 10) || 50)}
                  className="w-full p-2 rounded-xl bg-surface-muted text-warning font-bold text-center border border-warning-border"
                />
              </label>
            </div>
            <p className="text-[10px] pf-text-muted">
              Need/want expense: ₹{floatFormat(fireMonthlyExpense)}/mo · 20% invest surplus: ₹{floatFormat(monthlyInvestSurplus)}/mo · {yearsUntilRetirement} years to retirement
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 font-mono">
          <div className="p-4 rounded-2xl bg-surface-muted border border-border-subtle space-y-2">
            <p className="text-[10px] pf-text-muted uppercase font-bold">Standard FIRE Target Corpus (25x)</p>
            <p className="text-2xl font-extrabold text-warning">₹{floatFormat(standardFireNumber)}</p>
            <p className="text-[11px] pf-text-muted font-sans">
              Based on ₹{floatFormat(fireMonthlyExpense)}/mo expenses today → ₹{floatFormat(futureAnnualExpensesAtRetire / 12)}/mo at age {targetRetireAge}
            </p>
          </div>

          <div className="p-4 rounded-2xl bg-surface-muted border border-border-subtle space-y-2">
            <p className="text-[10px] pf-text-muted uppercase font-bold">Current Portfolio Assets</p>
            <p className="text-2xl font-extrabold text-success">₹{floatFormat(totalCurrentPortfolio)}</p>
            <p className="text-[11px] pf-text-muted font-sans">
              {fireAchievedPct}% of Target FIRE Corpus achieved
            </p>
          </div>

          <div className="p-4 rounded-2xl bg-surface-muted border border-warning-border space-y-2">
            <p className="text-[10px] text-warning uppercase font-bold flex items-center gap-1">
              <Clock className="w-3.5 h-3.5" /> Timeline to FIRE
            </p>
            <p className="text-2xl font-extrabold pf-text">{yearsToFIRE} Years</p>
            <p className="text-[11px] pf-text-muted font-sans">
              Investing ₹{floatFormat(netMonthlySurplus)}/mo surplus @ {expectedReturnRate}% return
            </p>
          </div>
        </div>

        {/* FIRE Progress Bar */}
        <div className="mt-6 space-y-2 font-mono text-xs">
          <div className="flex justify-between text-slate-300">
            <span>FIRE Progress (Current Assets vs. Target Corpus):</span>
            <span className="font-bold text-warning">{fireAchievedPct}% Achieved</span>
          </div>
          <div className="w-full bg-white/10 h-3 rounded-full overflow-hidden p-0.5 border border-border-subtle">
            <div
              className="h-full bg-gradient-to-r from-amber-500 via-emerald-400 to-cyan-400 rounded-full transition-all duration-500"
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
            <h3 className="text-base font-bold pf-text">Your Financial Goals</h3>
            <p className="text-xs pf-text-muted">Track progress and inflated targets.</p>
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
              const currentVal = parseFloat(g.current_amount || 0)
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
                      <span className="pf-text-muted">Target (Today's Cost):</span>
                      <span className="pf-text">₹{floatFormat(targetVal)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="pf-text-muted">Inflated Target ({inflRate}% Inflation):</span>
                      <span className="text-brand font-bold">₹{floatFormat(futureTarget)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="pf-text-muted">Current Accumulated:</span>
                      <span className="text-slate-200">₹{floatFormat(currentVal)}</span>
                    </div>
                    <PremiumGate feature="goal_required_sip" variant="hide" layout="inline">
                      <div className="flex justify-between items-center w-full">
                        <span className="pf-text-muted">Required Monthly SIP:</span>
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
