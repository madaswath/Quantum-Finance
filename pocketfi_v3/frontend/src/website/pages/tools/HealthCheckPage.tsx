import React, { useState } from 'react'
import { runPublicHealthCheck } from '../../../services/publicCalculatorsApi'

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
      <h1 className="text-3xl font-bold text-white">Financial Health Check</h1>
      <div className="mt-6 grid gap-3">
        <input type="number" value={income} onChange={(e) => setIncome(Number(e.target.value))} className="rounded-xl border border-white/10 bg-black/40 px-3 py-2 text-white" placeholder="Monthly income" />
        <input type="number" value={expenses} onChange={(e) => setExpenses(Number(e.target.value))} className="rounded-xl border border-white/10 bg-black/40 px-3 py-2 text-white" placeholder="Monthly expenses" />
        <input type="number" value={liquid} onChange={(e) => setLiquid(Number(e.target.value))} className="rounded-xl border border-white/10 bg-black/40 px-3 py-2 text-white" placeholder="Liquid savings" />
        <input type="number" value={debt} onChange={(e) => setDebt(Number(e.target.value))} className="rounded-xl border border-white/10 bg-black/40 px-3 py-2 text-white" placeholder="Total debt" />
        <button type="button" onClick={calculate} className="rounded-xl bg-emerald-500 py-2 font-bold text-[#052e1a]">Check score</button>
      </div>
      {result && (
        <div className="mt-6 rounded-2xl border border-white/10 bg-white/5 p-5">
          <p className="text-4xl font-bold text-white">{result.score}/100</p>
          <p className="text-emerald-400">{result.grade}</p>
          <p className="mt-2 text-sm text-slate-300">{result.top_opportunity?.detail}</p>
        </div>
      )}
    </div>
  )
}
