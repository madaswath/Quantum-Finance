import React, { useState } from 'react'
import { runPublicCalculator } from '../../../services/publicCalculatorsApi'
import { formatINR } from '../../../utils/formatCurrency'
import { publicCalcButton, publicInput, publicPageTitle, publicResultPanel } from '../../publicPageClasses'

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
      <h1 className={publicPageTitle}>Step-up SIP Calculator</h1>
      <div className="mt-6 grid gap-3">
        <input type="number" value={monthly} onChange={(e) => setMonthly(Number(e.target.value))} className={publicInput} placeholder="Starting monthly SIP" />
        <input type="number" value={years} onChange={(e) => setYears(Number(e.target.value))} className={publicInput} placeholder="Years" />
        <input type="number" value={rate} onChange={(e) => setRate(Number(e.target.value))} className={publicInput} placeholder="Expected return %" />
        <input type="number" value={stepUp} onChange={(e) => setStepUp(Number(e.target.value))} className={publicInput} placeholder="Annual step-up %" />
        <button type="button" onClick={calculate} className={publicCalcButton}>
          Calculate
        </button>
      </div>
      {result && (
        <div className={publicResultPanel}>
          Estimated corpus: <strong className="pf-text">{formatINR(result.estimated_corpus)}</strong>
        </div>
      )}
    </div>
  )
}
