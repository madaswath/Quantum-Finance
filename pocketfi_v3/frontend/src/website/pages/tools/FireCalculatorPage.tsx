import React, { useState } from 'react'
import { APP_PATHS } from '../../../routing/paths'
import { PublicLink as Link } from '../../../routing/PublicLink'
import type { NavigateFn } from '../../../routing/navigation'
import { runPublicFireCalculator } from '../../../services/publicCalculatorsApi'
import { trackPublicAnalyticsEvent } from '../../../services/productAnalytics'
import { saveConversionIntent } from '../../../services/conversionIntent'
import { formatINR } from '../../../utils/formatCurrency'
import { publicCalcButton, publicInputBlock, publicPageTitle } from '../../publicPageClasses'

interface FireCalculatorPageProps {
  navigate: NavigateFn
}

export const FireCalculatorPage: React.FC<FireCalculatorPageProps> = ({ navigate }) => {
  const [form, setForm] = useState({
    current_age: 30,
    target_retirement_age: 50,
    current_annual_expense: 600000,
    current_portfolio_value: 2500000,
    monthly_investment: 50000,
    expected_return_rate: 12,
    inflation_rate: 6,
    swr_rate: 4,
  })
  const [result, setResult] = useState<any>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    setError('')
    try {
      const data = await runPublicFireCalculator(form)
      setResult(data)
    } catch (err: any) {
      setError(err.response?.data?.detail || 'Could not calculate FIRE plan.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
      <h1 className={publicPageTitle}>FIRE Calculator (India)</h1>
      <p className="mt-2 pf-text-muted">Powered by the same engine as PocketFi Goals & FIRE planning.</p>

      <form onSubmit={onSubmit} className="mt-8 grid gap-4 sm:grid-cols-2">
        {Object.entries(form).map(([key, value]) => (
          <label key={key} className="block text-sm pf-text-secondary">
            {key.replace(/_/g, ' ')}
            <input
              type="number"
              className={publicInputBlock}
              value={value}
              onChange={(e) => setForm({ ...form, [key]: Number(e.target.value) })}
            />
          </label>
        ))}
        <div className="sm:col-span-2">
          <button type="submit" disabled={loading} className={publicCalcButton}>
            {loading ? 'Calculating…' : 'Calculate FIRE number'}
          </button>
        </div>
      </form>

      {error && <p className="mt-4 text-sm text-danger">{error}</p>}

      {result && (
        <div className="mt-8 rounded-2xl border border-brand-border bg-brand-muted/40 p-6">
          <p className="text-sm text-brand-300">Your FIRE target</p>
          <p className="text-3xl font-bold pf-text tabular-nums">{formatINR(result.fire_number)}</p>
          <p className="mt-3 pf-text-secondary">
            Estimated FIRE age: {form.current_age + Math.round(result.years_to_fire || 0)} · Required monthly:{' '}
            {formatINR(result.monthly_investment_needed)}
          </p>
          <Link
            href={APP_PATHS.signup}
            navigate={navigate}
            onClick={() => {
              saveConversionIntent('fire', {
                fire_number: result.fire_number,
                years_to_fire: result.years_to_fire,
                monthly_investment_needed: result.monthly_investment_needed,
              })
              trackPublicAnalyticsEvent('tools_cta_clicked', { calculator: 'fire' })
            }}
            className="mt-6 inline-flex rounded-xl bg-brand px-4 py-2 text-sm font-semibold text-brand-900 hover:bg-brand-hover"
          >
            Create My FIRE Plan in PocketFi
          </Link>
        </div>
      )}
    </div>
  )
}
