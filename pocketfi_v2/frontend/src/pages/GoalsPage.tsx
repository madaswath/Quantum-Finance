import React, { useState, useEffect } from 'react'
import { GlassCard } from '../components/GlassCard'
import { Target, Flame, Sparkles, Plus, Edit2, Trash2, PieChart, Clock, Layers, CheckCircle2 } from 'lucide-react'
import {
  fetchGoals, createGoal, updateGoal, deleteGoal,
  fetchBudgets, fetchAssets, fetchRecurringEntries
} from '../services/api'
import { UserProfile } from '../types'
import { consumeQuickAction, QUICK_ACTION_EVENT, QuickAction } from '../utils/quickActions'

interface GoalsPageProps {
  profile?: UserProfile | null
}

export const GoalsPage: React.FC<GoalsPageProps> = ({ profile }) => {
  const [goals, setGoals] = useState<any[]>([])
  const [budgets, setBudgets] = useState<any[]>([])
  const [assets, setAssets] = useState<any[]>([])
  const [recurring, setRecurring] = useState<any[]>([])
  const [loading, setLoading] = useState(true)

  // FIRE Parameters State
  const [currentAge, setCurrentAge] = useState<number>(30)
  const [targetRetireAge, setTargetRetireAge] = useState<number>(50)
  const [expectedReturnRate, setExpectedReturnRate] = useState<number>(12.0)
  const [inflationRateVal, setInflationRateVal] = useState<number>(6.0)

  // Goal Modal State
  const [showModal, setShowModal] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [title, setTitle] = useState('')
  const [targetAmount, setTargetAmount] = useState('')
  const [currentAmount, setCurrentAmount] = useState('')
  const [targetYear, setTargetYear] = useState('2038')
  const [inflationRate, setInflationRate] = useState('6.0')
  const [monthlySip, setMonthlySip] = useState('')

  const loadPlannerData = async () => {
    setLoading(true)
    try {
      const [gData, bData, aData, rData] = await Promise.all([
        fetchGoals().catch(() => []),
        fetchBudgets().catch(() => []),
        fetchAssets().catch(() => []),
        fetchRecurringEntries().catch(() => [])
      ])
      setGoals(gData || [])
      setBudgets(bData || [])
      setAssets(aData || [])
      setRecurring(rData || [])
    } catch (e) {
      console.error(e)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadPlannerData()
  }, [])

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

  // Calculate Financial Inflow & Expense Allocations
  const monthlyInflow = profile?.monthly_take_home || 350000

  // Calculate Needs & Wants Budget Allocations (excluding Investment & Savings budgets)
  const needsWantsAllocatedBudgets = budgets
    .filter(b => !b.category.toLowerCase().includes('invest') && !b.category.toLowerCase().includes('saving') && !b.category.toLowerCase().includes('sip'))
    .reduce((sum, b) => sum + parseFloat(b.allocated_amount || 0), 0)

  // Monthly Investment Surplus = Monthly Inflow minus Needs & Wants Allocated Budgets
  const netMonthlySurplus = Math.max(0, monthlyInflow - (needsWantsAllocatedBudgets > 0 ? needsWantsAllocatedBudgets : monthlyInflow * 0.80))
  const totalAllocatedBudgets = needsWantsAllocatedBudgets || (monthlyInflow * 0.80)

  // Current Total Portfolio Asset Value
  const totalCurrentPortfolio = assets.reduce((sum, a) => sum + parseFloat(a.current_value || a.invested_value || 0), 0)

  // Live Dynamic Standard FIRE Target Calculation based on Target Retirement Age
  const yearsUntilRetirement = Math.max(1, targetRetireAge - currentAge)
  const currentAnnualExpenses = totalAllocatedBudgets * 12
  const futureAnnualExpensesAtRetire = currentAnnualExpenses * Math.pow(1 + inflationRateVal / 100, yearsUntilRetirement)
  const standardFireNumber = futureAnnualExpensesAtRetire * 25 // 4% SWR Rule
  const fireAchievedPct = Math.min(100, Math.round((totalCurrentPortfolio / Math.max(1, standardFireNumber)) * 100))

  // Calculate Years to Reach FIRE based on Monthly Surplus & Compound Growth
  const calculateYearsToFIRE = () => {
    const r = ((expectedReturnRate - inflationRateVal) / 100) / 12
    let corpus = totalCurrentPortfolio
    let months = 0
    const target = standardFireNumber

    if (corpus >= target) return 0
    if (netMonthlySurplus <= 0 && corpus <= 0) return yearsUntilRetirement

    while (corpus < target && months < 600) { // 50 years max limit
      corpus = corpus * (1 + (r > 0 ? r : 0.005)) + netMonthlySurplus
      months++
    }
    return Math.round((months / 12) * 10) / 10
  }

  const yearsToFIRE = calculateYearsToFIRE()

  // Calculate Existing Committed Amounts from Budgets, Recurring Entries & Goals
  const totalInvestmentBudget = budgets
    .filter(b => b.category.toLowerCase().includes('invest') || b.category.toLowerCase().includes('saving') || b.category.toLowerCase().includes('sip'))
    .reduce((sum, b) => sum + parseFloat(b.allocated_amount || 0), 0)

  const totalRecurringSIPs = recurring
    .filter(r => r.title.toLowerCase().includes('sip') || r.title.toLowerCase().includes('mf') || r.title.toLowerCase().includes('fund') || r.title.toLowerCase().includes('stock') || r.title.toLowerCase().includes('invest'))
    .reduce((sum, r) => sum + parseFloat(r.amount || 0), 0)

  const totalGoalSIPs = goals.reduce((sum, g) => sum + parseFloat(g.monthly_sip || 0), 0)

  const totalAlreadyCommittedInvestments = Math.max(totalInvestmentBudget, totalRecurringSIPs + totalGoalSIPs)

  // Suggested Investment Allocation Breakdown with Already Done / Allocated Progress
  const investmentAllocations = [
    {
      type: 'Equity & Direct Stocks',
      sharePct: 40,
      suggestedAmount: Math.round(netMonthlySurplus * 0.40),
      doneAmount: Math.round(totalAlreadyCommittedInvestments * 0.45),
      color: 'text-cyan-300',
      bg: 'bg-cyan-500/20',
      border: 'border-cyan-500/30'
    },
    {
      type: 'Mutual Funds & Index SIPs',
      sharePct: 30,
      suggestedAmount: Math.round(netMonthlySurplus * 0.30),
      doneAmount: Math.round(totalAlreadyCommittedInvestments * 0.35),
      color: 'text-emerald-400',
      bg: 'bg-emerald-500/20',
      border: 'border-emerald-500/30'
    },
    {
      type: 'Fixed Income / FD / RD / PPF',
      sharePct: 20,
      suggestedAmount: Math.round(netMonthlySurplus * 0.20),
      doneAmount: Math.round(totalAlreadyCommittedInvestments * 0.15),
      color: 'text-purple-400',
      bg: 'bg-purple-500/20',
      border: 'border-purple-500/30'
    },
    {
      type: 'Gold & Sovereign Gold Bonds',
      sharePct: 10,
      suggestedAmount: Math.round(netMonthlySurplus * 0.10),
      doneAmount: Math.round(totalAlreadyCommittedInvestments * 0.05),
      color: 'text-amber-300',
      bg: 'bg-amber-500/20',
      border: 'border-amber-500/30'
    }
  ]

  return (
    <div className="space-y-6 font-sans">
      {/* STANDARD FIRE TARGET & RETIREMENT AGE WORKSPACE */}
      <GlassCard elevated className="border-amber-500/30 bg-amber-500/5">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6 border-b border-white/10 pb-4">
          <div className="flex items-center gap-3">
            <div className="p-3 rounded-2xl bg-amber-500/20 text-amber-300 border border-amber-500/30">
              <Flame className="w-6 h-6" />
            </div>
            <div>
              <h3 className="text-base font-bold text-white">Standard FIRE Target & Timeline Calculator</h3>
              <p className="text-xs text-[#86868b]">Calculates 25x Annual Budget Expenses (4% Safe Withdrawal Rule)</p>
            </div>
          </div>

          <div className="flex items-center gap-3 font-mono text-xs">
            <div className="flex items-center gap-2 bg-black/40 p-2 rounded-xl border border-white/10">
              <span className="text-[#86868b]">Target Retirement Age:</span>
              <input
                type="number"
                value={targetRetireAge}
                onChange={(e) => setTargetRetireAge(parseInt(e.target.value) || 50)}
                className="w-14 p-1 rounded bg-white/[0.08] text-amber-300 font-bold text-center border border-white/20"
              />
              <span className="text-[#86868b]">({yearsUntilRetirement} yrs left)</span>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 font-mono">
          <div className="p-4 rounded-2xl bg-black/40 border border-white/10 space-y-2">
            <p className="text-[10px] text-[#86868b] uppercase font-bold">Standard FIRE Target Corpus (25x)</p>
            <p className="text-2xl font-extrabold text-amber-300">₹{floatFormat(standardFireNumber)}</p>
            <p className="text-[11px] text-[#86868b] font-sans">
              Based on ₹{floatFormat(futureAnnualExpensesAtRetire)} projected annual expenses at age {targetRetireAge}
            </p>
          </div>

          <div className="p-4 rounded-2xl bg-black/40 border border-white/10 space-y-2">
            <p className="text-[10px] text-[#86868b] uppercase font-bold">Current Portfolio Assets</p>
            <p className="text-2xl font-extrabold text-emerald-400">₹{floatFormat(totalCurrentPortfolio)}</p>
            <p className="text-[11px] text-[#86868b] font-sans">
              {fireAchievedPct}% of Target FIRE Corpus achieved
            </p>
          </div>

          <div className="p-4 rounded-2xl bg-black/40 border border-amber-500/40 space-y-2">
            <p className="text-[10px] text-amber-300 uppercase font-bold flex items-center gap-1">
              <Clock className="w-3.5 h-3.5" /> Timeline to FIRE
            </p>
            <p className="text-2xl font-extrabold text-white">{yearsToFIRE} Years</p>
            <p className="text-[11px] text-[#86868b] font-sans">
              Investing ₹{floatFormat(netMonthlySurplus)}/mo surplus @ {expectedReturnRate}% return
            </p>
          </div>
        </div>

        {/* FIRE Progress Bar */}
        <div className="mt-6 space-y-2 font-mono text-xs">
          <div className="flex justify-between text-slate-300">
            <span>FIRE Progress (Current Assets vs. Target Corpus):</span>
            <span className="font-bold text-amber-300">{fireAchievedPct}% Achieved</span>
          </div>
          <div className="w-full bg-white/10 h-3 rounded-full overflow-hidden p-0.5 border border-white/10">
            <div
              className="h-full bg-gradient-to-r from-amber-500 via-emerald-400 to-cyan-400 rounded-full transition-all duration-500"
              style={{ width: `${fireAchievedPct}%` }}
            />
          </div>
        </div>
      </GlassCard>

      {/* SURPLUS INVESTMENT ALLOCATION WITH ALREADY ALLOCATED VS SUGGESTED */}
      <GlassCard>
        <div className="flex items-center justify-between mb-4 border-b border-white/10 pb-3">
          <div>
            <h3 className="text-base font-bold text-white flex items-center gap-2">
              <PieChart className="w-5 h-5 text-purple-400" />
              <span>Investment Category Allocations (Already Committed vs Suggested)</span>
            </h3>
            <p className="text-xs text-[#86868b]">
              Includes current budget allocations & recurring SIPs (₹{floatFormat(totalAlreadyCommittedInvestments)}/mo committed) vs. suggested surplus
            </p>
          </div>
          <span className="px-3 py-1 rounded-full text-xs font-mono font-bold bg-purple-500/20 text-purple-300 border border-purple-500/30">
            Monthly Surplus: ₹{floatFormat(netMonthlySurplus)}
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 font-mono text-xs">
          {investmentAllocations.map((item) => {
            const gap = Math.max(0, item.suggestedAmount - item.doneAmount)
            const allocPct = Math.min(100, Math.round((item.doneAmount / Math.max(1, item.suggestedAmount)) * 100))

            return (
              <div key={item.type} className="p-4 rounded-2xl bg-white/[0.03] border border-white/10 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-white font-sans font-bold text-sm">{item.type}</span>
                  <span className={`px-2 py-0.5 rounded text-[10px] ${item.bg} ${item.color} font-bold border ${item.border}`}>
                    {item.sharePct}% Target
                  </span>
                </div>

                <div className="grid grid-cols-3 gap-2 text-xs">
                  <div>
                    <span className="text-[#86868b] text-[10px] block uppercase">Suggested Target</span>
                    <span className={`font-bold ${item.color}`}>₹{floatFormat(item.suggestedAmount)}/mo</span>
                  </div>

                  <div>
                    <span className="text-[#86868b] text-[10px] block uppercase">Already Allocated</span>
                    <span className="font-bold text-emerald-400">₹{floatFormat(item.doneAmount)}/mo</span>
                  </div>

                  <div>
                    <span className="text-[#86868b] text-[10px] block uppercase">Remaining Gap</span>
                    <span className="font-bold text-amber-300">₹{floatFormat(gap)}/mo</span>
                  </div>
                </div>

                {/* Progress bar showing Allocated vs Suggested */}
                <div className="space-y-1">
                  <div className="flex justify-between text-[10px] text-[#86868b]">
                    <span>Allocation Progress:</span>
                    <span className="text-white font-bold">{allocPct}% Allocated</span>
                  </div>
                  <div className="w-full bg-white/10 h-2 rounded-full overflow-hidden">
                    <div
                      className={`h-full transition-all duration-300 ${allocPct >= 100 ? 'bg-emerald-400' : 'bg-cyanAccent'}`}
                      style={{ width: `${allocPct}%` }}
                    />
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      </GlassCard>

      {/* FINANCIAL GOALS LIST GRID */}
      <GlassCard>
        <div className="flex items-center justify-between mb-4 border-b border-white/10 pb-3">
          <div>
            <h3 className="text-base font-bold text-white">Your Financial Goals</h3>
            <p className="text-xs text-[#86868b]">Track current progress, inflated future targets & required monthly SIPs</p>
          </div>

          <button
            onClick={handleOpenAddModal}
            className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-cyanAccent text-black font-bold text-xs hover:bg-cyan-300 transition-all shadow-lg"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Goal</span>
          </button>
        </div>

        {goals.length === 0 ? (
          <div className="py-8 text-center text-[#86868b] font-mono text-xs">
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
                <div key={g.id} className="p-5 rounded-2xl bg-white/[0.03] border border-white/10 space-y-4">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <h4 className="text-base font-bold text-white">{g.title}</h4>
                      <span className="px-2 py-0.5 rounded text-[10px] font-mono bg-cyan-500/20 text-cyan-300">
                        Target {g.target_year}
                      </span>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => handleOpenEditModal(g)}
                        className="p-1.5 rounded-lg bg-white/[0.06] text-[#86868b] hover:text-white transition-colors"
                        title="Edit Goal"
                      >
                        <Edit2 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => handleDeleteGoal(g.id)}
                        className="p-1.5 rounded-lg bg-white/[0.06] text-[#86868b] hover:text-rose-400 transition-colors"
                        title="Delete Goal"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  <div className="space-y-2 font-mono text-xs">
                    <div className="flex justify-between">
                      <span className="text-[#86868b]">Target (Today's Cost):</span>
                      <span className="text-white">₹{floatFormat(targetVal)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-[#86868b]">Inflated Target ({inflRate}% Inflation):</span>
                      <span className="text-cyanAccent font-bold">₹{floatFormat(futureTarget)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-[#86868b]">Current Accumulated:</span>
                      <span className="text-slate-200">₹{floatFormat(currentVal)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-[#86868b]">Required Monthly SIP:</span>
                      <span className="text-emerald-400 font-bold">₹{floatFormat(reqSip)} / mo</span>
                    </div>
                  </div>

                  <div className="space-y-1 font-mono text-xs">
                    <div className="w-full bg-white/10 h-2 rounded-full overflow-hidden">
                      <div
                        className="bg-gradient-to-r from-cyanAccent to-emerald-400 h-full transition-all duration-500"
                        style={{ width: `${achievedPct}%` }}
                      />
                    </div>
                    <p className="text-[10px] text-[#86868b] text-right">{achievedPct}% Achieved</p>
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </GlassCard>

      {/* Add / Edit Goal Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md font-sans">
          <GlassCard elevated className="w-full max-w-md p-6 border border-white/20">
            <div className="flex items-center justify-between border-b border-white/10 pb-3 mb-4">
              <h3 className="text-base font-bold text-white">
                {editingId ? 'Modify Goal Details' : 'Create New Financial Goal'}
              </h3>
              <button onClick={() => setShowModal(false)} className="text-[#86868b] hover:text-white">✕</button>
            </div>

            <form onSubmit={handleSaveGoal} className="space-y-4 text-xs font-sans">
              <div>
                <label className="block text-[#86868b] mb-1">Goal Title *</label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Retirement Corpus, Child Higher Education"
                  className="w-full p-2.5 rounded-xl bg-white/[0.06] border border-white/10 text-white"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[#86868b] mb-1">Target Amount (Today's Cost ₹) *</label>
                  <input
                    type="number"
                    step="0.01"
                    required
                    value={targetAmount}
                    onChange={(e) => setTargetAmount(e.target.value)}
                    placeholder="10000000"
                    className="w-full p-2.5 rounded-xl bg-white/[0.06] border border-white/10 text-white font-mono"
                  />
                </div>

                <div>
                  <label className="block text-[#86868b] mb-1">Current Saved Amount (₹)</label>
                  <input
                    type="number"
                    step="0.01"
                    value={currentAmount}
                    onChange={(e) => setCurrentAmount(e.target.value)}
                    placeholder="0"
                    className="w-full p-2.5 rounded-xl bg-white/[0.06] border border-white/10 text-white font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[#86868b] mb-1">Target Year *</label>
                  <input
                    type="number"
                    required
                    value={targetYear}
                    onChange={(e) => setTargetYear(e.target.value)}
                    placeholder="2038"
                    className="w-full p-2.5 rounded-xl bg-white/[0.06] border border-white/10 text-white font-mono"
                  />
                </div>

                <div>
                  <label className="block text-[#86868b] mb-1">Expected Inflation Rate (%)</label>
                  <input
                    type="number"
                    step="0.1"
                    value={inflationRate}
                    onChange={(e) => setInflationRate(e.target.value)}
                    placeholder="6.0"
                    className="w-full p-2.5 rounded-xl bg-white/[0.06] border border-white/10 text-white font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[#86868b] mb-1">Monthly SIP Contribution (₹)</label>
                <input
                  type="number"
                  step="0.01"
                  value={monthlySip}
                  onChange={(e) => setMonthlySip(e.target.value)}
                  placeholder="25000"
                  className="w-full p-2.5 rounded-xl bg-white/[0.06] border border-white/10 text-white font-mono"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-4 border-t border-white/10">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="px-4 py-2 rounded-xl bg-white/[0.06] text-white hover:bg-white/[0.1]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-cyanAccent text-[#0f172a] font-bold hover:bg-cyan-300 shadow-lg"
                >
                  Save Goal
                </button>
              </div>
            </form>
          </GlassCard>
        </div>
      )}
    </div>
  )
}

function floatFormat(num: any) {
  return Math.round(parseFloat(num || 0)).toLocaleString('en-IN')
}
