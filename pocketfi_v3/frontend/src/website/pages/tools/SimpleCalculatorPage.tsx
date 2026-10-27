import React, { useState } from 'react'
import { runPublicCalculator } from '../../../services/publicCalculatorsApi'
import { formatINR } from '../../../utils/formatCurrency'
import { PublicCompareBars, PublicShareBar, ToolNextStep } from '../../components/PublicToolChart'
import { ToolBackLink } from '../../components/ToolBackLink'
import { publicCalcButton, publicInputBlock, publicPageTitle, publicResultPanel } from '../../publicPageClasses'

type Field = {
  key: string
  label: string
  defaultValue: number | string
  kind?: 'number' | 'select'
  options?: Array<{ value: string; label: string }>
}

interface SimpleCalculatorPageProps {
  title: string
  intro: string
  slug: string
  fields: Field[]
  composePayload?: (values: Record<string, number | string>) => Record<string, unknown>
  renderResult: (result: any, values: Record<string, number | string>) => React.ReactNode
  seed?: Record<string, number | string>
  sourceNote?: string
}

export const SimpleCalculatorPage: React.FC<SimpleCalculatorPageProps> = ({
  title,
  intro,
  slug,
  fields,
  composePayload,
  renderResult,
  seed,
  sourceNote,
}) => {
  const [values, setValues] = useState<Record<string, number | string>>(() => {
    const base = Object.fromEntries(fields.map((f) => [f.key, f.defaultValue]))
    if (!seed) return base
    for (const [key, value] of Object.entries(seed)) {
      if (key in base && value !== '' && value !== 0) base[key] = value
    }
    return base
  })
  const [result, setResult] = useState<any>(null)
  const [error, setError] = useState('')

  const submit = async () => {
    setError('')
    try {
      const payload = composePayload ? composePayload(values) : values
      setResult(await runPublicCalculator(slug, payload))
    } catch (e: any) {
      setError(e.response?.data?.detail || 'Calculation failed')
    }
  }

  return (
    <div className="mx-auto max-w-2xl px-4 py-10">
      <ToolBackLink />
      <h1 className={publicPageTitle}>{title}</h1>
      <p className="mt-3 text-sm pf-text-secondary">{intro}</p>
      {sourceNote ? <p className="mt-2 text-xs pf-text-secondary">{sourceNote}</p> : null}
      <div className="mt-6 grid gap-3">
        {fields.map((field) => (
          <label key={field.key} className="text-sm pf-text-secondary">
            {field.label}
            {field.kind === 'select' ? (
              <select
                className={publicInputBlock}
                value={String(values[field.key])}
                onChange={(e) => setValues({ ...values, [field.key]: e.target.value })}
              >
                {field.options?.map((option) => (
                  <option key={option.value} value={option.value}>{option.label}</option>
                ))}
              </select>
            ) : (
              <input
                type="number"
                className={publicInputBlock}
                value={Number(values[field.key])}
                onChange={(e) => setValues({ ...values, [field.key]: Number(e.target.value) })}
              />
            )}
          </label>
        ))}
        <button type="button" onClick={submit} className={publicCalcButton}>
          Calculate
        </button>
      </div>
      {error && <p className="mt-3 text-sm text-danger">{error}</p>}
      {result && <div className={publicResultPanel}>{renderResult(result, values)}</div>}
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
  { key: 'cash', label: 'Cash and bank (₹)', defaultValue: 400000 },
  { key: 'investments', label: 'Investments (₹)', defaultValue: 1800000 },
  { key: 'property', label: 'Property (₹)', defaultValue: 2500000 },
  { key: 'other_assets', label: 'Other assets (₹)', defaultValue: 300000 },
  { key: 'home_loan', label: 'Home loan outstanding (₹)', defaultValue: 900000 },
  { key: 'other_debt', label: 'Other debt (₹)', defaultValue: 300000 },
]

export const composeNetWorth = (values: Record<string, number | string>) => ({
  assets: Number(values.cash) + Number(values.investments) + Number(values.property) + Number(values.other_assets),
  liabilities: Number(values.home_loan) + Number(values.other_debt),
})

export const emergencyFields: Field[] = [
  { key: 'monthly_expenses', label: 'Monthly expenses (₹)', defaultValue: 80000 },
  { key: 'target_months', label: 'Target months', defaultValue: 6 },
  { key: 'current_liquid_savings', label: 'Current liquid savings (₹)', defaultValue: 150000 },
]

export const allocationFields: Field[] = [
  { key: 'age', label: 'Your age', defaultValue: 32 },
  {
    key: 'risk_profile',
    label: 'How much swing you can accept',
    defaultValue: 'moderate',
    kind: 'select',
    options: [
      { value: 'conservative', label: 'Conservative — protect capital' },
      { value: 'moderate', label: 'Moderate — balance growth and stability' },
      { value: 'aggressive', label: 'Aggressive — accept larger swings' },
    ],
  },
]

const num = (values: Record<string, number | string>, key: string) => Number(values[key] || 0)

const emiSchedule = (principal: number, annualRate: number, months: number, emi: number) => {
  const monthlyRate = annualRate / 100 / 12
  let balance = principal
  const rows: Array<{ year: number; interest: number; principal: number; balance: number }> = []
  for (let year = 1; year <= Math.ceil(months / 12) && balance > 1; year += 1) {
    let interestPaid = 0
    let principalPaid = 0
    for (let month = 0; month < 12 && balance > 1; month += 1) {
      const interest = balance * monthlyRate
      const paid = Math.min(emi, balance + interest)
      const principalPart = Math.max(0, paid - interest)
      interestPaid += interest
      principalPaid += principalPart
      balance = Math.max(0, balance - principalPart)
    }
    rows.push({ year, interest: interestPaid, principal: principalPaid, balance })
  }
  return rows
}

export const renderEmi = (r: any, values: Record<string, number | string>) => {
  const schedule = emiSchedule(num(values, 'principal'), num(values, 'annual_interest_rate'), num(values, 'tenure_months'), Number(r.emi))
  return (
    <>
      <p>Monthly EMI: <strong className="pf-text">{formatINR(r.emi)}</strong></p>
      <p className="mt-1">Total interest: {formatINR(r.total_interest)} · Total paid: {formatINR(r.total_payment)}</p>
      <PublicCompareBars
        caption="What you repay"
        rows={[
          { label: 'Loan amount', value: num(values, 'principal'), color: 'var(--pf-chart-secondary)' },
          { label: 'Interest', value: Number(r.total_interest), color: 'var(--pf-chart-expense)' },
        ]}
      />
      <div className="mt-4 max-h-64 overflow-auto">
        <table className="w-full text-left text-xs">
          <caption className="mb-2 text-left font-semibold pf-text">Balance at the end of each year</caption>
          <thead className="pf-text-muted">
            <tr>
              <th className="py-1 font-medium">Year</th>
              <th className="py-1 text-right font-medium">Interest</th>
              <th className="py-1 text-right font-medium">Principal</th>
              <th className="py-1 text-right font-medium">Left</th>
            </tr>
          </thead>
          <tbody>
            {schedule.map((row) => (
              <tr key={row.year} className="border-t border-border-subtle">
                <td className="py-1.5">{row.year}</td>
                <td className="py-1.5 text-right font-mono tabular-nums">{formatINR(row.interest)}</td>
                <td className="py-1.5 text-right font-mono tabular-nums">{formatINR(row.principal)}</td>
                <td className="py-1.5 text-right font-mono tabular-nums">{formatINR(row.balance)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <ToolNextStep detail="PocketFi can keep this EMI next to your monthly budget." label="Track this loan" payload={values} />
    </>
  )
}

export const renderGoal = (r: any, values: Record<string, number | string>) => (
  <>
    <p>Required SIP: <strong className="pf-text">{formatINR(r.required_monthly_sip)}</strong>/month</p>
    <p className="mt-1">Price of the goal in {r.years_left} years, after inflation: {formatINR(r.future_target)}</p>
    <PublicCompareBars
      caption="Today’s savings against the future price"
      rows={[
        { label: 'Saved today', value: num(values, 'current_amount'), color: 'var(--pf-chart-income)' },
        { label: 'Goal after inflation', value: Number(r.future_target), color: 'var(--pf-brand)' },
      ]}
    />
    <ToolNextStep detail="Save this monthly amount as a goal and PocketFi will track it." label="Save this goal" payload={values} />
  </>
)

export const renderNetWorth = (r: any, values: Record<string, number | string>) => (
  <>
    <p>Net worth: <strong className="pf-text">{formatINR(r.net_worth)}</strong></p>
    <p className="mt-1">Debt is {r.debt_ratio_pct}% of what you own.</p>
    <PublicCompareBars
      caption="What you own and what you owe"
      rows={[
        { label: 'Cash and bank', value: num(values, 'cash'), color: 'var(--pf-chart-secondary)' },
        { label: 'Investments', value: num(values, 'investments'), color: 'var(--pf-chart-income)' },
        { label: 'Property', value: num(values, 'property'), color: 'var(--pf-chart-investment)' },
        { label: 'Other assets', value: num(values, 'other_assets'), color: 'var(--pf-chart-neutral)' },
        { label: 'Home loan', value: num(values, 'home_loan'), color: 'var(--pf-chart-expense)' },
        { label: 'Other debt', value: num(values, 'other_debt'), color: 'var(--pf-chart-warning)' },
      ]}
    />
    <ToolNextStep detail="Add these balances in PocketFi and the net worth updates with your accounts." label="Build my net worth" payload={values} />
  </>
)

export const renderEmergency = (r: any, values: Record<string, number | string>) => (
  <>
    <p>Target fund: <strong className="pf-text">{formatINR(r.target_amount)}</strong></p>
    <p className="mt-1">You cover {r.months_covered} months today. Gap: {formatINR(r.gap)}. A year of saving {formatINR(r.suggested_monthly_contribution)} a month closes it.</p>
    <PublicCompareBars
      caption="Cash buffer against the target"
      rows={[
        { label: 'Liquid savings today', value: num(values, 'current_liquid_savings'), color: 'var(--pf-chart-income)' },
        { label: 'Target fund', value: Number(r.target_amount), color: 'var(--pf-brand)' },
      ]}
    />
    <ToolNextStep detail="PocketFi can watch this buffer as you spend and save." label="Track my buffer" payload={values} />
  </>
)

export const renderAllocation = (r: any, values: Record<string, number | string>) => (
  <>
    <p className="pf-text-secondary">{r.rationale}</p>
    <PublicShareBar
      caption="Suggested mix"
      parts={[
        { label: 'Equity', pct: Number(r.equity_pct), color: 'var(--pf-chart-income)' },
        { label: 'Debt', pct: Number(r.debt_pct), color: 'var(--pf-chart-secondary)' },
        { label: 'Gold', pct: Number(r.gold_pct), color: 'var(--pf-chart-warning)' },
      ]}
    />
    <ToolNextStep detail="This is a guide, not a product recommendation. PocketFi can hold the mix next to your real accounts." label="Compare with my accounts" payload={values} />
  </>
)
