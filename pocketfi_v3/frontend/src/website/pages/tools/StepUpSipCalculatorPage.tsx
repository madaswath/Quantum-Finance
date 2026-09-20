import React, { useState } from 'react'
import { runPublicCalculator } from '../../../services/publicCalculatorsApi'
import { formatINR } from '../../../utils/formatCurrency'

export const StepUpSipCalculatorPage: React.FC = () => {
  const [monthly, setMonthly] = useState(10000)
  const [years, setYears] = useState(15)
  const [rate, setRate] = useState(12)
  const [stepUp, setStepUp] = useState(10)
  const [result, setResult] = useState<any>(null)

  const calculate = async () => {
    setResult(
      await runPublicCalculator('step-up-sip', {
        monthly_investment: monthly,
        investment_years: years,
        expected_return_rate: rate,
        step_up_rate_pct: stepUp,
      }),
    )
  }

  return (
    <div className="mx-auto max-w-2xl px-4 py-10">
      <h1 className="text-3xl font-bold text-white">Step-up SIP Calculator</h1>
      <div className="mt-6 grid gap-3">
        <input type="number" value={monthly} onChange={(e) => setMonthly(Number(e.target.value))} className="rounded-xl border border-white/10 bg-black/40 px-3 py-2 text-white" placeholder="Starting monthly SIP" />
        <input type="number" value={years} onChange={(e) => setYears(Number(e.target.value))} className="rounded-xl border border-white/10 bg-black/40 px-3 py-2 text-white" placeholder="Years" />
        <input type="number" value={rate} onChange={(e) => setRate(Number(e.target.value))} className="rounded-xl border border-white/10 bg-black/40 px-3 py-2 text-white" placeholder="Expected return %" />
        <input type="number" value={stepUp} onChange={(e) => setStepUp(Number(e.target.value))} className="rounded-xl border border-white/10 bg-black/40 px-3 py-2 text-white" placeholder="Annual step-up %" />
        <button type="button" onClick={calculate} className="rounded-xl bg-emerald-500 py-2 font-bold text-[#052e1a]">Calculate</button>
      </div>
      {result && (
        <div className="mt-6 rounded-2xl border border-white/10 bg-white/5 p-5 text-slate-200">
          Estimated corpus: <strong>{formatINR(result.estimated_corpus)}</strong>
        </div>
      )}
    </div>
  )
}
