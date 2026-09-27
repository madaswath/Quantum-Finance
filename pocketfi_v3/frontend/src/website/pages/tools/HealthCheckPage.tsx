import React, { useState } from 'react'
import { runPublicHealthCheck } from '../../../services/publicCalculatorsApi'
import { publicCalcButton, publicInput, publicPageTitle, publicResultPanel } from '../../publicPageClasses'

export const HealthCheckPage: React.FC = () => {
  const [income, setIncome] = useState(120000)
  const [expenses, setExpenses] = useState(80000)
  const [liquid, setLiquid] = useState(200000)
  const [debt, setDebt] = useState(50000)
  const [result, setResult] = useState<any>(null)

  const calculate = async () => {
    setResult(
      await runPublicHealthCheck({
        monthly_income: income,
        monthly_expenses: expenses,
        liquid_assets: liquid,
        total_debt: debt,
      }),
    )
  }

  return (
    <div className="mx-auto max-w-2xl px-4 py-10">
      <h1 className={publicPageTitle}>Financial Health Check</h1>
      <div className="mt-6 grid gap-3">
        <input type="number" value={income} onChange={(e) => setIncome(Number(e.target.value))} className={publicInput} placeholder="Monthly income" />
        <input type="number" value={expenses} onChange={(e) => setExpenses(Number(e.target.value))} className={publicInput} placeholder="Monthly expenses" />
        <input type="number" value={liquid} onChange={(e) => setLiquid(Number(e.target.value))} className={publicInput} placeholder="Liquid savings" />
        <input type="number" value={debt} onChange={(e) => setDebt(Number(e.target.value))} className={publicInput} placeholder="Total debt" />
        <button type="button" onClick={calculate} className={publicCalcButton}>
          Check score
        </button>
      </div>
      {result && (
        <div className={publicResultPanel}>
          <p className="text-4xl font-bold pf-text tabular-nums">{result.score}/100</p>
          <p className="text-brand font-medium">{result.grade}</p>
          <p className="mt-2 text-sm pf-text-secondary">{result.top_opportunity?.detail}</p>
        </div>
      )}
    </div>
  )
}
