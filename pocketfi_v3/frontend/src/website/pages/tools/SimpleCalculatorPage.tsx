import React, { useState } from 'react'
import { runPublicCalculator } from '../../../services/publicCalculatorsApi'
import { formatINR } from '../../../utils/formatCurrency'

type Field = { key: string; label: string; defaultValue: number }

interface SimpleCalculatorPageProps {
  title: string
  slug: string
  fields: Field[]
  renderResult: (result: any) => React.ReactNode
}

export const SimpleCalculatorPage: React.FC<SimpleCalculatorPageProps> = ({ title, slug, fields, renderResult }) => {
  const [values, setValues] = useState<Record<string, number>>(
    Object.fromEntries(fields.map((f) => [f.key, f.defaultValue])),
  )
  const [result, setResult] = useState<any>(null)
  const [error, setError] = useState('')

  const submit = async () => {
    setError('')
    try {
      setResult(await runPublicCalculator(slug, values))
    } catch (e: any) {
      setError(e.response?.data?.detail || 'Calculation failed')
    }
  }

  return (
    <div className="mx-auto max-w-2xl px-4 py-10">
      <h1 className="text-3xl font-bold text-white">{title}</h1>
      <div className="mt-6 grid gap-3">
        {fields.map((field) => (
          <label key={field.key} className="text-sm text-slate-300">
            {field.label}
            <input
              type="number"
              className="mt-1 w-full rounded-xl border border-white/10 bg-black/40 px-3 py-2 text-white"
              value={values[field.key]}
              onChange={(e) => setValues({ ...values, [field.key]: Number(e.target.value) })}
            />
          </label>
        ))}
        <button type="button" onClick={submit} className="rounded-xl bg-emerald-500 py-2 font-bold text-[#052e1a]">
          Calculate
        </button>
      </div>
      {error && <p className="mt-3 text-sm text-rose-400">{error}</p>}
      {result && <div className="mt-6 rounded-2xl border border-white/10 bg-white/5 p-5 text-slate-200">{renderResult(result)}</div>}
    </div>
  )
}

export const emiFields: Field[] = [
  { key: 'principal', label: 'Loan amount (₹)', defaultValue: 3000000 },
  { key: 'annual_interest_rate', label: 'Interest rate (% p.a.)', defaultValue: 9 },
  { key: 'tenure_months', label: 'Tenure (months)', defaultValue: 240 },
]

export const goalFields: Field[] = [
  { key: 'target_amount', label: 'Target today (₹)', defaultValue: 1000000 },
  { key: 'current_amount', label: 'Saved today (₹)', defaultValue: 100000 },
  { key: 'target_year', label: 'Target year', defaultValue: 2031 },
  { key: 'inflation_rate', label: 'Inflation %', defaultValue: 6 },
  { key: 'expected_return_rate', label: 'Expected return %', defaultValue: 10 },
]

export const netWorthFields: Field[] = [
  { key: 'assets', label: 'Total assets (₹)', defaultValue: 5000000 },
  { key: 'liabilities', label: 'Total liabilities (₹)', defaultValue: 1200000 },
]

export const emergencyFields: Field[] = [
  { key: 'monthly_expenses', label: 'Monthly expenses (₹)', defaultValue: 80000 },
  { key: 'target_months', label: 'Target months', defaultValue: 6 },
  { key: 'current_liquid_savings', label: 'Current liquid savings (₹)', defaultValue: 150000 },
]

export const allocationFields: Field[] = [
  { key: 'age', label: 'Age', defaultValue: 32 },
]

export const renderEmi = (r: any) => (
  <>
    <p>EMI: <strong>{formatINR(r.emi)}</strong></p>
    <p className="mt-1">Total interest: {formatINR(r.total_interest)}</p>
  </>
)

export const renderGoal = (r: any) => (
  <>
    <p>Required SIP: <strong>{formatINR(r.required_monthly_sip)}</strong>/month</p>
    <p className="mt-1">Inflated target: {formatINR(r.future_target)}</p>
  </>
)

export const renderNetWorth = (r: any) => (
  <p>Net worth: <strong>{formatINR(r.net_worth)}</strong> · Debt ratio {r.debt_ratio_pct}%</p>
)

export const renderEmergency = (r: any) => (
  <>
    <p>Target fund: <strong>{formatINR(r.target_amount)}</strong></p>
    <p className="mt-1">Gap: {formatINR(r.gap)} · Suggested monthly: {formatINR(r.suggested_monthly_contribution)}</p>
  </>
)

export const renderAllocation = (r: any) => (
  <p>Equity {r.equity_pct}% · Debt {r.debt_pct}% · Gold {r.gold_pct}% — {r.rationale}</p>
)
