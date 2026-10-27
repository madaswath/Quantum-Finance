import React, { useState } from 'react'
import { runPublicCalculator } from '../../../services/publicCalculatorsApi'
import { formatINR } from '../../../utils/formatCurrency'
import { PublicYearChart, ToolNextStep } from '../../components/PublicToolChart'
import { ToolBackLink } from '../../components/ToolBackLink'
import { publicCalcButton, publicInputBlock, publicPageTitle, publicResultPanel } from '../../publicPageClasses'

export const StepUpSipCalculatorPage: React.FC = () => {
  const [monthly, setMonthly] = useState(10000)
  const [years, setYears] = useState(15)
  const [rate, setRate] = useState(12)
  const [stepUp, setStepUp] = useState(10)
  const [result, setResult] = useState<any>(null)
  const [error, setError] = useState('')

  const calculate = async () => {
    setError('')
    try {
      setResult(await runPublicCalculator('step-up-sip', {
        monthly_investment: monthly,
        investment_years: years,
        expected_return_rate: rate,
        step_up_rate_pct: stepUp,
      }))
    } catch (err: any) {
      setError(err.response?.data?.detail || 'Could not calculate this step-up SIP.')
    }
  }

  const points = Array.isArray(result?.yearly_projection)
    ? result.yearly_projection.map((row: { year: number; invested: number; corpus: number }) => ({
        label: `Year ${row.year}`,
        invested: Number(row.invested),
        corpus: Number(row.corpus),
      }))
    : []

  return (
    <div className="mx-auto max-w-2xl px-4 py-10">
      <ToolBackLink />
      <h1 className={publicPageTitle}>Step-up SIP Calculator</h1>
      <p className="mt-3 text-sm pf-text-secondary">
        Start with a monthly SIP, then raise it every year. The chart shows invested money against the growing corpus.
      </p>
      <div className="mt-6 grid gap-3">
        <label className="text-sm pf-text-secondary">
          Starting monthly SIP (₹)
          <input type="number" value={monthly} onChange={(e) => setMonthly(Number(e.target.value))} className={publicInputBlock} />
        </label>
        <label className="text-sm pf-text-secondary">
          Years you stay invested
          <input type="number" value={years} onChange={(e) => setYears(Number(e.target.value))} className={publicInputBlock} />
        </label>
        <label className="text-sm pf-text-secondary">
          Expected yearly return (%)
          <input type="number" value={rate} onChange={(e) => setRate(Number(e.target.value))} className={publicInputBlock} />
        </label>
        <label className="text-sm pf-text-secondary">
          Yearly increase in the SIP (%)
          <input type="number" value={stepUp} onChange={(e) => setStepUp(Number(e.target.value))} className={publicInputBlock} />
        </label>
        <button type="button" onClick={calculate} className={publicCalcButton}>
          Calculate
        </button>
      </div>
      {error && <p className="mt-4 text-sm text-danger">{error}</p>}
      {result && (
        <div className={publicResultPanel}>
          <p>
            Estimated corpus: <strong className="pf-text">{formatINR(result.estimated_corpus)}</strong>
          </p>
          <p className="mt-1">
            You invest {formatINR(result.total_invested)}. Growth adds {formatINR(result.wealth_gained)}.
          </p>
          {points.length > 0 && <PublicYearChart caption="Invested money and corpus each year" points={points} />}
          <ToolNextStep detail="PocketFi can keep this rising SIP next to a goal." label="Save this step-up SIP" payload={{ monthly_sip: monthly, years, rate, step_up: stepUp }} />
        </div>
      )}
    </div>
  )
}
