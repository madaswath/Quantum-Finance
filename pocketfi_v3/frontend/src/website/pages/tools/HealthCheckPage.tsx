import React, { useState } from 'react'
import { runPublicHealthCheck } from '../../../services/publicCalculatorsApi'
import { PublicMeters, ToolNextStep } from '../../components/PublicToolChart'
import { ToolBackLink } from '../../components/ToolBackLink'
import { publicCalcButton, publicInputBlock, publicPageTitle, publicResultPanel } from '../../publicPageClasses'

export const HealthCheckPage: React.FC = () => {
  const [income, setIncome] = useState(120000)
  const [expenses, setExpenses] = useState(80000)
  const [liquid, setLiquid] = useState(200000)
  const [debt, setDebt] = useState(50000)
  const [result, setResult] = useState<any>(null)
  const [error, setError] = useState('')

  const calculate = async () => {
    setError('')
    try {
      setResult(await runPublicHealthCheck({
        monthly_income: income,
        monthly_expenses: expenses,
        liquid_assets: liquid,
        total_debt: debt,
      }))
    } catch (err: any) {
      setError(err.response?.data?.detail || 'Could not score this snapshot.')
    }
  }

  return (
    <div className="mx-auto max-w-2xl px-4 py-10">
      <ToolBackLink />
      <h1 className={publicPageTitle}>Financial Health Check</h1>
      <p className="mt-3 text-sm pf-text-secondary">
        A snapshot of savings rate, cash buffer, and debt. The bars compare you with a 25% savings rate and a 6-month buffer.
      </p>
      <div className="mt-6 grid gap-3">
        <label className="text-sm pf-text-secondary">
          Monthly income (₹)
          <input type="number" value={income} onChange={(e) => setIncome(Number(e.target.value))} className={publicInputBlock} />
        </label>
        <label className="text-sm pf-text-secondary">
          Monthly expenses (₹)
          <input type="number" value={expenses} onChange={(e) => setExpenses(Number(e.target.value))} className={publicInputBlock} />
        </label>
        <label className="text-sm pf-text-secondary">
          Cash you can use quickly (₹)
          <input type="number" value={liquid} onChange={(e) => setLiquid(Number(e.target.value))} className={publicInputBlock} />
        </label>
        <label className="text-sm pf-text-secondary">
          Total debt (₹)
          <input type="number" value={debt} onChange={(e) => setDebt(Number(e.target.value))} className={publicInputBlock} />
        </label>
        <button type="button" onClick={calculate} className={publicCalcButton}>
          Check score
        </button>
      </div>
      {error && <p className="mt-4 text-sm text-danger">{error}</p>}
      {result && (
        <div className={publicResultPanel}>
          <p className="text-4xl font-bold pf-text tabular-nums">{result.score}/100</p>
          <p className="text-brand font-medium">{result.grade}</p>
          <div className="mt-3 h-2.5 overflow-hidden rounded-full bg-surface" aria-hidden>
            <div className="h-full rounded-full bg-brand" style={{ width: `${Math.min(100, Number(result.score))}%` }} />
          </div>
          <p className="mt-3 text-sm pf-text-secondary">{result.top_opportunity?.detail}</p>
          <PublicMeters
            caption="Where the score comes from"
            rows={[
              {
                label: 'Savings rate, against a 25% mark',
                valueLabel: `${result.savings_rate_pct}%`,
                pct: (Number(result.savings_rate_pct) / 25) * 100,
              },
              {
                label: 'Emergency fund, against 6 months',
                valueLabel: `${result.emergency_fund_months} months`,
                pct: (Number(result.emergency_fund_months) / 6) * 100,
              },
              {
                label: 'Share of wealth that is not debt',
                valueLabel: `${Math.max(0, 100 - Number(result.debt_ratio_pct)).toFixed(0)}%`,
                pct: Math.max(0, 100 - Number(result.debt_ratio_pct)),
              },
            ]}
          />
          <ToolNextStep detail="PocketFi can keep this score updated from your own accounts." label="Track this in PocketFi" />
        </div>
      )}
    </div>
  )
}
