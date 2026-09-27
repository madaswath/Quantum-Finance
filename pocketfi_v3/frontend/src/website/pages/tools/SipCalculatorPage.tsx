import React, { useState } from 'react'
import { runPublicSipCalculator } from '../../../services/publicCalculatorsApi'
import { formatINR } from '../../../utils/formatCurrency'
import { publicCalcButton, publicInput, publicPageTitle, publicResultPanel } from '../../publicPageClasses'

export const SipCalculatorPage: React.FC = () => {
  const [monthly, setMonthly] = useState(10000)
  const [years, setYears] = useState(15)
  const [rate, setRate] = useState(12)
  const [result, setResult] = useState<any>(null)

  const calculate = async () => {
    const data = await runPublicSipCalculator({
      monthly_investment: monthly,
      investment_years: years,
      expected_return_rate: rate,
      step_up_rate_pct: 0,
    })
    setResult(data)
  }

  return (
    <div className="mx-auto max-w-2xl px-4 py-10">
      <h1 className={publicPageTitle}>SIP Calculator</h1>
      <div className="mt-6 grid gap-3">
        <input type="number" value={monthly} onChange={(e) => setMonthly(Number(e.target.value))} className={publicInput} placeholder="Monthly SIP" />
        <input type="number" value={years} onChange={(e) => setYears(Number(e.target.value))} className={publicInput} placeholder="Years" />
        <input type="number" value={rate} onChange={(e) => setRate(Number(e.target.value))} className={publicInput} placeholder="Expected return %" />
        <button type="button" onClick={calculate} className={publicCalcButton}>
          Calculate
        </button>
      </div>
      {result && (
        <div className={publicResultPanel}>
          <p>
            Estimated corpus: <strong className="pf-text">{formatINR(result.estimated_corpus)}</strong>
          </p>
          <p className="mt-1">Total invested: {formatINR(result.total_invested)}</p>
        </div>
      )}
    </div>
  )
}
