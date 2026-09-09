import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  ResponsiveContainer,
  ComposedChart,
  Area,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts'
import { Sparkles, Loader2, RefreshCw, TrendingUp, ChevronRight, ChevronDown, HelpCircle } from 'lucide-react'
import { GlassCard } from '../GlassCard'
import { PremiumGate } from '../billing/PremiumGate'
import { usePremiumAccess } from '../../core/billing/usePremiumAccess'
import { simulateMonteCarloFIRE } from '../../services/api'
import { formatINR, formatINRAxis } from '../../utils/formatCurrency'
import { getFireProbabilityBand } from '../arthur/ArthurStructuredMessage'

type MonteCarloFirePanelProps = {
  currentAge: number
  onCurrentAgeChange?: (age: number) => void
  targetRetireAge: number
  onTargetRetireAgeChange?: (age: number) => void
  portfolioValue: number
  monthlyInflow: number
  onMonthlyInflowChange?: (amount: number) => void
  monthlyExpense: number
  onMonthlyExpenseChange?: (amount: number) => void
}

type MonteCarloPayload = {
  current_age: number
  target_retirement_age: number
  current_annual_expense: number
  current_portfolio_value: number
  monthly_investment: number
  expected_return_rate: number
  volatility: number
  inflation_rate: number
  swr_rate: number
  simulation_count: number
}

type MonteCarloResult = {
  success_probability: number
  fire_year: { p10?: number; p50?: number; p90?: number }
  portfolio_at_fire: { p10?: number; p50?: number; p90?: number }
  retirement_survival_probability: number
  fire_number: number
  simulations: number
  assumptions: {
    expected_return_rate: number
    volatility: number
    inflation_rate: number
    swr_rate: number
    simulation_count: number
  }
  yearly_distribution: Array<{
    year: number
    age: number
    p10: number
    p50: number
    p90: number
  }>
  arthur_take: string
  disclaimer: string
}

type RiskPreset = 'conservative' | 'balanced' | 'aggressive'

const RISK_PRESETS: Record<RiskPreset, { label: string; expected_return_rate: number; volatility: number; hint: string }> = {
  conservative: {
    label: 'Conservative',
    expected_return_rate: 8,
    volatility: 10,
    hint: 'Lower growth, smaller swings',
  },
  balanced: {
    label: 'Balanced',
    expected_return_rate: 10,
    volatility: 15,
    hint: 'Typical long-term mix',
  },
  aggressive: {
    label: 'Aggressive',
    expected_return_rate: 12,
    volatility: 20,
    hint: 'Higher growth, bigger swings',
  },
}

const WHAT_IF_SCENARIOS = [
  { id: 'sip_10k', label: '+₹10K/month savings', apply: (p: MonteCarloPayload) => ({ ...p, monthly_investment: p.monthly_investment + 10_000 }) },
  { id: 'retire_later', label: 'Retire 2 years later', apply: (p: MonteCarloPayload) => ({ ...p, target_retirement_age: Math.min(100, p.target_retirement_age + 2) }) },
  { id: 'lower_expense', label: 'Spend 10% less', apply: (p: MonteCarloPayload) => ({ ...p, current_annual_expense: p.current_annual_expense * 0.9 }) },
] as const

function buildPayload(
  props: Pick<MonteCarloFirePanelProps, 'currentAge' | 'targetRetireAge' | 'portfolioValue' | 'monthlyInflow' | 'monthlyExpense'>,
  risk: RiskPreset,
  extras: { inflation: number; swr: number; simulationCount: number },
): MonteCarloPayload {
  const preset = RISK_PRESETS[risk]
  const monthlySurplus = Math.max(0, props.monthlyInflow - props.monthlyExpense)
  return {
    current_age: props.currentAge,
    target_retirement_age: props.targetRetireAge,
    current_annual_expense: Math.max(0, props.monthlyExpense) * 12,
    current_portfolio_value: Math.max(0, props.portfolioValue),
    monthly_investment: monthlySurplus,
    expected_return_rate: preset.expected_return_rate,
    volatility: preset.volatility,
    inflation_rate: extras.inflation,
    swr_rate: extras.swr,
    simulation_count: extras.simulationCount,
  }
}

function detectRiskPreset(params: MonteCarloPayload): RiskPreset {
  for (const [key, preset] of Object.entries(RISK_PRESETS) as [RiskPreset, (typeof RISK_PRESETS)[RiskPreset]][]) {
    if (
      params.expected_return_rate === preset.expected_return_rate
      && params.volatility === preset.volatility
    ) {
      return key
    }
  }
  return 'balanced'
}

export const MonteCarloFirePanel: React.FC<MonteCarloFirePanelProps> = ({
  currentAge,
  onCurrentAgeChange,
  targetRetireAge,
  onTargetRetireAgeChange,
  portfolioValue,
  monthlyInflow,
  onMonthlyInflowChange,
  monthlyExpense,
  onMonthlyExpenseChange,
}) => {
  const { canAccess } = usePremiumAccess()
  const hasMonteCarloAccess = canAccess('monte_carlo_fire')
  const monthlySurplus = Math.max(0, monthlyInflow - monthlyExpense)

  const [riskPreset, setRiskPreset] = useState<RiskPreset>('balanced')
  const [params, setParams] = useState<MonteCarloPayload>(() =>
    buildPayload(
      { currentAge, targetRetireAge, portfolioValue, monthlyInflow, monthlyExpense },
      'balanced',
      { inflation: 6, swr: 4, simulationCount: 3000 },
    ),
  )
  const [showHowItWorks, setShowHowItWorks] = useState(false)
  const [showAdvanced, setShowAdvanced] = useState(false)
  const [isExpanded, setIsExpanded] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [result, setResult] = useState<MonteCarloResult | null>(null)
  const [baselineProb, setBaselineProb] = useState<number | null>(null)
  const [activeWhatIf, setActiveWhatIf] = useState<string | null>(null)
  const simRequestRef = useRef(0)

  useEffect(() => {
    setParams((prev) => ({
      ...buildPayload(
        { currentAge, targetRetireAge, portfolioValue, monthlyInflow, monthlyExpense },
        detectRiskPreset(prev),
        {
          inflation: prev.inflation_rate,
          swr: prev.swr_rate,
          simulationCount: prev.simulation_count,
        },
      ),
    }))
  }, [currentAge, targetRetireAge, portfolioValue, monthlyInflow, monthlyExpense])

  const runSimulation = useCallback(async (payload: MonteCarloPayload, trackBaseline = false) => {
    const requestId = ++simRequestRef.current
    setLoading(true)
    setError(null)
    try {
      const data = (await simulateMonteCarloFIRE(payload)) as MonteCarloResult
      if (requestId !== simRequestRef.current) return
      setResult(data)
      if (trackBaseline) {
        setBaselineProb(Math.round(data.success_probability * 100))
        setActiveWhatIf(null)
      }
    } catch (err: any) {
      if (requestId !== simRequestRef.current) return
      setError(err?.response?.data?.detail?.error?.message || 'Unable to run simulation.')
    } finally {
      if (requestId === simRequestRef.current) setLoading(false)
    }
  }, [])

  useEffect(() => {
    if (!hasMonteCarloAccess) return
    if (params.current_portfolio_value <= 0 && params.current_annual_expense <= 0) return
    const timer = window.setTimeout(() => {
      runSimulation(params, true)
    }, 400)
    return () => window.clearTimeout(timer)
  }, [params, runSimulation, hasMonteCarloAccess])

  const applyRiskPreset = (preset: RiskPreset) => {
    setRiskPreset(preset)
    setParams((prev) => ({
      ...prev,
      expected_return_rate: RISK_PRESETS[preset].expected_return_rate,
      volatility: RISK_PRESETS[preset].volatility,
    }))
    setActiveWhatIf(null)
  }

  const updateParam = <K extends keyof MonteCarloPayload>(key: K, value: MonteCarloPayload[K]) => {
    setParams((prev) => ({ ...prev, [key]: value }))
    setActiveWhatIf(null)
  }

  const probPct = result ? Math.round(result.success_probability * 100) : null
  const probBand = probPct != null ? getFireProbabilityBand(probPct) : null
  const yearsToRetire = Math.max(1, params.target_retirement_age - params.current_age)

  const fireTargetBreakdown = useMemo(() => {
    const inflation = params.inflation_rate / 100
    const futureAnnualExpense = params.current_annual_expense * (1 + inflation) ** yearsToRetire
    const multiplier = 100 / params.swr_rate
    const estimatedTarget = futureAnnualExpense * multiplier
    const target = result?.fire_number ?? estimatedTarget
    return { futureAnnualExpense, multiplier, target, monthlyExpense: params.current_annual_expense / 12 }
  }, [params, yearsToRetire, result])

  const calculationSteps = useMemo(() => {
    const { futureAnnualExpense, multiplier, target } = fireTargetBreakdown
    return [
      {
        title: 'Step 1 — How much you need (FIRE target)',
        body: `We grow today's monthly spending (${formatINR(fireTargetBreakdown.monthlyExpense)}/mo → ${formatINR(params.current_annual_expense)}/yr) by ${params.inflation_rate}% inflation for ${yearsToRetire} years → about ${formatINR(fireTargetBreakdown.futureAnnualExpense)}/year at retirement. With a ${params.swr_rate}% withdrawal rule, you need roughly ${formatINR(target)} saved (${multiplier.toFixed(0)}× that future yearly spend).`,
      },
      {
        title: 'Step 2 — Many possible futures',
        body: `We run ${params.simulation_count.toLocaleString()} random market scenarios (${RISK_PRESETS[riskPreset].label}: ~${params.expected_return_rate}% average return, year-to-year swings up to ~${params.volatility}%).`,
      },
      {
        title: 'Step 3 — Save, then live off the corpus',
        body: `Each scenario starts with ${formatINR(params.current_portfolio_value)} today, adds ${formatINR(params.monthly_investment)}/month from your surplus (inflow ${formatINR(monthlyInflow)} − expense ${formatINR(monthlyExpense)}) until age ${params.target_retirement_age}, then withdraws living costs every year after that.`,
      },
      {
        title: 'Step 4 — Your success score',
        body: probPct != null
          ? `${probPct}% of scenarios hit ${formatINR(target)} before retirement and still had money left through retirement.`
          : 'Run the simulation to see what share of paths reach your target on time.',
      },
    ]
  }, [params, yearsToRetire, fireTargetBreakdown, riskPreset, probPct, monthlyInflow, monthlyExpense])

  const chartData = useMemo(
    () =>
      (result?.yearly_distribution || []).map((row) => ({
        year: row.year,
        floor: row.p10,
        band: Math.max(0, row.p90 - row.p10),
        likely: row.p50,
        low: row.p10,
        high: row.p90,
      })),
    [result],
  )

  const outcomeCards = result
    ? [
        {
          label: 'Conservative case',
          sub: 'Only 1 in 10 paths do this well or better',
          year: result.fire_year.p10,
          corpus: result.portfolio_at_fire.p10,
          tone: 'pf-text-secondary',
        },
        {
          label: 'Most likely case',
          sub: 'Typical outcome (middle of the pack)',
          year: result.fire_year.p50,
          corpus: result.portfolio_at_fire.p50,
          tone: 'text-warning',
        },
        {
          label: 'Optimistic case',
          sub: '9 out of 10 paths do worse than this',
          year: result.fire_year.p90,
          corpus: result.portfolio_at_fire.p90,
          tone: 'text-brand',
        },
      ]
    : []

  return (
    <GlassCard elevated className="pf-fire-panel p-3 sm:p-4">
      <button
        type="button"
        onClick={() => setIsExpanded((prev) => !prev)}
        className={`flex w-full items-center justify-between gap-2.5 text-left ${
          isExpanded ? 'border-b border-border-subtle pb-3' : ''
        }`}
      >
        <div className="flex min-w-0 items-center gap-2.5">
          {isExpanded ? (
            <ChevronDown className="h-4 w-4 flex-shrink-0 text-brand" />
          ) : (
            <ChevronRight className="h-4 w-4 flex-shrink-0 pf-text-muted" />
          )}
          <div className="rounded-xl border border-brand/30 bg-brand-muted p-2 text-brand">
            <TrendingUp className="h-4 w-4" />
          </div>
          <div className="min-w-0">
            <h3 className="text-sm font-bold pf-text">Monte Carlo FIRE Check</h3>
            <p className="text-[11px] pf-text-muted truncate">
              Plain-language odds of reaching financial independence
            </p>
          </div>
        </div>
        {!isExpanded && probPct !== null && (
          <span className="flex-shrink-0 rounded-full border border-brand/30 bg-brand-muted px-2.5 py-0.5 text-[11px] font-bold text-brand">
            {probPct}% on track
          </span>
        )}
      </button>

      {isExpanded && !hasMonteCarloAccess && (
        <div className="mt-3">
          <PremiumGate feature="monte_carlo_fire" layout="section" />
        </div>
      )}

      {isExpanded && hasMonteCarloAccess && (
        <div className="mt-3 space-y-3.5">
          {/* How it works toggle */}
          <div className="rounded-xl border border-border-subtle bg-surface-muted p-3">
            <button
              type="button"
              onClick={() => setShowHowItWorks((v) => !v)}
              className="flex w-full items-center justify-between gap-2 text-left"
            >
              <span className="flex items-center gap-1.5 text-xs font-bold pf-text">
                <HelpCircle className="h-3.5 w-3.5 text-brand" />
                How the calculation works
              </span>
              <span className="text-[11px] text-brand font-medium">
                {showHowItWorks ? 'Hide ▲' : 'Learn more ▼'}
              </span>
            </button>
            {showHowItWorks && (
              <ol className="mt-3 space-y-2 border-t border-border-subtle pt-2.5">
                {calculationSteps.map((step) => (
                  <li key={step.title} className="text-xs leading-relaxed pf-text-secondary">
                    <span className="font-bold pf-text">{step.title}</span>
                    <span className="mt-0.5 block pf-text-muted text-[11px]">{step.body}</span>
                  </li>
                ))}
              </ol>
            )}
          </div>

          {/* Simple inputs */}
          <div className="rounded-xl border border-border-subtle bg-surface-muted p-3">
            <p className="mb-2 text-xs font-bold pf-text">Your plan</p>
            <p className="mb-2 text-[10px] pf-text-muted">
              Defaults from Settings profile & ledger. Adjust here to see how your FIRE number changes.
            </p>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
              <label className="space-y-1 text-[11px]">
                <span className="pf-text-muted">Your age</span>
                <input
                  type="number"
                  min={18}
                  max={100}
                  value={currentAge}
                  onChange={(e) => {
                    const age = parseInt(e.target.value, 10) || currentAge
                    onCurrentAgeChange?.(age)
                    updateParam('current_age', age)
                  }}
                  className="w-full rounded-lg border border-border-subtle bg-surface-muted p-1.5 text-xs pf-text"
                />
              </label>
              <label className="space-y-1 text-[11px]">
                <span className="pf-text-muted">Monthly inflow (settings)</span>
                <input
                  type="number"
                  min={0}
                  value={Math.round(monthlyInflow)}
                  onChange={(e) => {
                    const amount = parseFloat(e.target.value) || 0
                    onMonthlyInflowChange?.(amount)
                  }}
                  className="w-full rounded-lg border border-success-border bg-surface-muted p-1.5 text-xs text-success"
                />
              </label>
              <label className="space-y-1 text-[11px]">
                <span className="pf-text-muted">Monthly expense</span>
                <input
                  type="number"
                  min={0}
                  value={Math.round(monthlyExpense)}
                  onChange={(e) => {
                    const amount = parseFloat(e.target.value) || 0
                    onMonthlyExpenseChange?.(amount)
                  }}
                  className="w-full rounded-lg border border-danger-border bg-surface-muted p-1.5 text-xs text-danger"
                />
              </label>
              <label className="space-y-1 text-[11px]">
                <span className="pf-text-muted">Retire at age</span>
                <input
                  type="number"
                  min={currentAge + 1}
                  max={100}
                  value={params.target_retirement_age}
                  onChange={(e) => {
                    const age = parseInt(e.target.value, 10) || targetRetireAge
                    onTargetRetireAgeChange?.(age)
                    updateParam('target_retirement_age', age)
                  }}
                  className="w-full rounded-lg border border-warning-border bg-surface-muted p-1.5 text-xs text-warning"
                />
              </label>
            </div>
            <p className="mt-2 text-[10px] pf-text-muted">
              Investable surplus: <span className="font-bold text-brand">{formatINR(monthlySurplus)}/mo</span>
              {' '}· FIRE target updates when expense or retirement age changes
            </p>

            <div className="mt-3">
              <span className="text-[11px] pf-text-muted">Market assumption</span>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {(Object.keys(RISK_PRESETS) as RiskPreset[]).map((key) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => applyRiskPreset(key)}
                    className={`rounded-xl px-3 py-2 text-left text-[11px] font-semibold transition-all ${
                      riskPreset === key
                        ? 'bg-brand text-brand-fg shadow-sm'
                        : 'border border-border bg-surface text-text hover:bg-surface-muted'
                    }`}
                  >
                    <div>{RISK_PRESETS[key].label}</div>
                    <span className="mt-0.5 block font-normal opacity-75 text-[10px]">{RISK_PRESETS[key].hint}</span>
                  </button>
                ))}
              </div>
            </div>

            <button
              type="button"
              onClick={() => setShowAdvanced((v) => !v)}
              className="mt-2.5 text-[11px] font-bold text-brand hover:text-brand"
            >
              {showAdvanced ? 'Hide advanced settings ▲' : 'Advanced settings ▼'}
            </button>

            {showAdvanced && (
              <div className="mt-2.5 grid grid-cols-2 gap-2.5 border-t border-border-subtle pt-2.5 text-[11px] lg:grid-cols-4">
                <label className="space-y-1">
                  <span className="pf-text-muted">Inflation (%)</span>
                  <input
                    type="number"
                    step="0.1"
                    value={params.inflation_rate}
                    onChange={(e) => updateParam('inflation_rate', parseFloat(e.target.value) || 0)}
                    className="w-full rounded-lg border border-border-subtle bg-surface-muted p-1.5 text-xs pf-text"
                  />
                </label>
                <label className="space-y-1">
                  <span className="pf-text-muted">Withdrawal rate (%)</span>
                  <input
                    type="number"
                    step="0.1"
                    value={params.swr_rate}
                    onChange={(e) => updateParam('swr_rate', parseFloat(e.target.value) || 4)}
                    className="w-full rounded-lg border border-border-subtle bg-surface-muted p-1.5 text-xs pf-text"
                  />
                </label>
                <label className="space-y-1">
                  <span className="pf-text-muted">Return (%)</span>
                  <input
                    type="number"
                    step="0.1"
                    value={params.expected_return_rate}
                    onChange={(e) => updateParam('expected_return_rate', parseFloat(e.target.value) || 0)}
                    className="w-full rounded-lg border border-border-subtle bg-surface-muted p-1.5 text-xs pf-text"
                  />
                </label>
                <label className="space-y-1">
                  <span className="pf-text-muted">Volatility (%)</span>
                  <input
                    type="number"
                    step="0.1"
                    value={params.volatility}
                    onChange={(e) => updateParam('volatility', parseFloat(e.target.value) || 0)}
                    className="w-full rounded-lg border border-border-subtle bg-surface-muted p-1.5 text-xs pf-text"
                  />
                </label>
              </div>
            )}

            <div className="mt-2.5 flex justify-end">
              <button
                type="button"
                disabled={loading}
                onClick={() => runSimulation(params, true)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-border-subtle bg-surface-muted px-2.5 py-1.5 text-xs font-bold pf-text hover:bg-surface-elevated disabled:opacity-50"
              >
                {loading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <RefreshCw className="h-3.5 w-3.5" />}
                Recalculate
              </button>
            </div>
          </div>

          {error && (
            <div className="rounded-xl border border-danger-border bg-danger-muted p-3 text-xs text-danger">
              {error}
            </div>
          )}

          {/* Results */}
          <div className="grid grid-cols-1 gap-3 lg:grid-cols-3">
            <div className="rounded-xl border border-brand/30 bg-surface-muted p-3.5 lg:col-span-1">
              <p className="text-[10px] font-bold uppercase pf-text-muted">Chance of reaching FIRE on time</p>
              <p className="mt-1.5 text-3xl font-extrabold text-brand">
                {loading && !result ? '—' : `${probPct ?? 0}%`}
              </p>
              <p className="mt-1.5 text-xs pf-text-muted">
                Share of {params.simulation_count.toLocaleString()} scenarios that hit your target before age{' '}
                {params.target_retirement_age}.
              </p>
              {result && (
                <p className="mt-2.5 text-[11px] pf-text-secondary">
                  Money lasts through retirement in{' '}
                  <span className="font-bold text-success">
                    {Math.round(result.retirement_survival_probability * 100)}%
                  </span>{' '}
                  of paths.
                </p>
              )}
            </div>

            <div className="rounded-xl border border-border-subtle bg-black/30 p-3 lg:col-span-2">
              <p className="mb-0.5 text-xs font-bold pf-text">Portfolio over time</p>
              <p className="mb-2 text-[10px] pf-text-muted">
                Shaded band = range of outcomes · Gold line = most likely path
              </p>
              <div className="h-40 sm:h-44 w-full">
                {chartData.length > 0 ? (
                  <ResponsiveContainer width="100%" height="100%">
                    <ComposedChart data={chartData} margin={{ top: 6, right: 6, left: 0, bottom: 0 }}>
                      <CartesianGrid stroke="rgba(255,255,255,0.06)" vertical={false} />
                      <XAxis dataKey="year" tick={{ fill: '#86868b', fontSize: 10 }} />
                      <YAxis
                        tickFormatter={(v) => formatINRAxis(v)}
                        tick={{ fill: '#86868b', fontSize: 10 }}
                        width={48}
                      />
                      <Tooltip
                        contentStyle={{
                          background: '#111827',
                          border: '1px solid rgba(255,255,255,0.1)',
                          borderRadius: 12,
                          fontSize: 11,
                        }}
                        formatter={(value: number, name: string) => {
                          const labels: Record<string, string> = {
                            likely: 'Most likely',
                            low: 'Conservative',
                            high: 'Optimistic',
                          }
                          return [formatINR(value), labels[name] || name]
                        }}
                      />
                      <Area type="monotone" dataKey="floor" stackId="fan" stroke="none" fill="transparent" legendType="none" />
                      <Area
                        type="monotone"
                        dataKey="band"
                        stackId="fan"
                        stroke="none"
                        fill="#22d3ee"
                        fillOpacity={0.15}
                        legendType="none"
                      />
                      <Line type="monotone" dataKey="likely" stroke="#fbbf24" strokeWidth={2} dot={false} name="likely" />
                      <Line type="monotone" dataKey="low" stroke="#64748b" strokeWidth={1} strokeDasharray="4 4" dot={false} name="low" />
                      <Line type="monotone" dataKey="high" stroke="#67e8f9" strokeWidth={1} dot={false} name="high" />
                    </ComposedChart>
                  </ResponsiveContainer>
                ) : (
                  <div className="flex h-full items-center justify-center text-xs pf-text-muted">
                    {loading ? 'Calculating…' : 'Adjust your plan above to run the simulation'}
                  </div>
                )}
              </div>
            </div>
          </div>

          {outcomeCards.length > 0 && (
            <div className="grid grid-cols-1 gap-2.5 md:grid-cols-3">
              {outcomeCards.map((card) => (
                <div key={card.label} className="rounded-xl border border-border-subtle bg-surface-muted p-2.5">
                  <p className={`text-xs font-bold ${card.tone}`}>{card.label}</p>
                  <p className="mt-0.5 text-[10px] pf-text-muted">{card.sub}</p>
                  <p className="mt-1.5 text-xs sm:text-sm font-bold pf-text">
                    FIRE by {card.year ?? '—'}
                  </p>
                  <p className="text-[10px] sm:text-[11px] pf-text-muted">
                    Corpus at FIRE: {card.corpus != null ? formatINR(card.corpus) : '—'}
                  </p>
                </div>
              ))}
            </div>
          )}

          {result && probPct != null && probBand && (
            <div className="rounded-xl border border-warning-border bg-warning-muted p-3 text-xs pf-text">
              <div className="flex items-center justify-between gap-2">
                <p className="font-bold pf-text-warning">{probBand.label}</p>
                <span className="text-[10px] pf-text-muted">{probBand.disclaimer}</span>
              </div>
              <p className="mt-1 leading-relaxed pf-text-secondary">
                <strong className="pf-text">{probPct}% probability</strong> of reaching your target under the assumptions shown.
                With your current surplus of {formatINR(monthlySurplus)}/month, there is a{' '}
                <strong className="pf-text">{probPct}%</strong> chance you reach {formatINR(fireTargetBreakdown.target)} before age{' '}
                {params.target_retirement_age}.
              </p>
              <p className="mt-2 pf-text-muted text-[11px]">What could change this? Lower returns, higher inflation, or lower monthly savings.</p>
            </div>
          )}

          {/* What-if */}
          <div className="rounded-xl border border-border-subtle bg-surface-muted p-3">
            <p className="mb-1 text-xs font-bold pf-text">Quick what-if checks</p>
            <p className="mb-2.5 text-[10px] pf-text-muted">See how small plan changes affect your odds.</p>
            <div className="flex flex-wrap gap-2">
              {WHAT_IF_SCENARIOS.map((scenario) => (
                <button
                  key={scenario.id}
                  type="button"
                  disabled={loading}
                  onClick={() => {
                    const next = scenario.apply(params)
                    setActiveWhatIf(scenario.id)
                    runSimulation(next, false)
                  }}
                  className={`rounded-lg px-2.5 py-1 text-[11px] font-bold transition-colors disabled:opacity-50 ${
                    activeWhatIf === scenario.id
                      ? 'bg-brand text-brand-foreground text-black'
                      : 'border border-border-subtle bg-black/30 text-white hover:bg-surface-muted'
                  }`}
                >
                  {scenario.label}
                </button>
              ))}
              {activeWhatIf && baselineProb != null && probPct != null && (
                <span className="self-center text-[11px] text-success">
                  {baselineProb}% → {probPct}%
                </span>
              )}
            </div>
          </div>

          {result?.arthur_take && (
            <div className="rounded-xl border border-ai-border bg-ai-muted p-3">
              <p className="mb-1.5 flex items-center gap-1.5 text-xs font-bold text-ai">
                <Sparkles className="h-3.5 w-3.5" /> Arthur&apos;s take
              </p>
              <p className="text-xs leading-relaxed pf-text-secondary">{result.arthur_take}</p>
            </div>
          )}

          {result?.disclaimer && (
            <p className="text-[10px] italic pf-text-muted">{result.disclaimer}</p>
          )}
        </div>
      )}
    </GlassCard>
  )
}
