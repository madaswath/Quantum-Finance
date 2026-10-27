import React, { useState } from 'react'
import { APP_PATHS } from '../../../routing/paths'
import { PublicLink as Link } from '../../../routing/PublicLink'
import type { NavigateFn } from '../../../routing/navigation'
import { runPublicCalculator, runPublicFireCalculator } from '../../../services/publicCalculatorsApi'
import { trackPublicAnalyticsEvent } from '../../../services/productAnalytics'
import { saveConversionIntent } from '../../../services/conversionIntent'
import { formatINR } from '../../../utils/formatCurrency'
import { PublicCompareBars, PublicCorpusPath } from '../../components/PublicToolChart'
import { ToolBackLink } from '../../components/ToolBackLink'
import { publicCalcButton, publicInputBlock, publicPageTitle } from '../../publicPageClasses'

interface FireCalculatorPageProps {
  navigate: NavigateFn
  variant?: 'fire' | 'retirement'
  seed?: Partial<{
    current_age: number
    target_retirement_age: number
    current_annual_expense: number
    monthly_investment: number
  }>
  sourceNote?: string
}

const FIELD_LABELS: Record<string, string> = {
  current_age: 'Your age',
  current_annual_expense: 'Yearly spending today (₹)',
  current_portfolio_value: 'Investments today (₹)',
  monthly_investment: 'Amount you can invest each month (₹)',
  expected_return_rate: 'Expected yearly return (%)',
  inflation_rate: 'Expected inflation (%)',
  swr_rate: 'Withdrawal rate after you stop (%)',
}

export const FireCalculatorPage: React.FC<FireCalculatorPageProps> = ({ navigate, variant = 'fire', seed, sourceNote }) => {
  const isRetirement = variant === 'retirement'
  const [form, setForm] = useState({
    current_age: seed?.current_age || (isRetirement ? 35 : 30),
    target_retirement_age: seed?.target_retirement_age || (isRetirement ? 60 : 50),
    current_annual_expense: seed?.current_annual_expense || 600000,
    current_portfolio_value: 2500000,
    monthly_investment: seed?.monthly_investment || (isRetirement ? 25000 : 50000),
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
      const data = isRetirement
        ? await runPublicCalculator('retirement', form)
        : await runPublicFireCalculator(form)
      setResult(data)
    } catch (err: any) {
      setError(err.response?.data?.detail || 'Could not calculate this plan.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
      <ToolBackLink />
      <h1 className={publicPageTitle}>{isRetirement ? 'Retirement Calculator' : 'FIRE Calculator'}</h1>
      <p className="mt-3 text-sm pf-text-secondary">
        {isRetirement
          ? 'This uses the same corpus math as the FIRE calculator. FIRE asks how soon work can become optional. Retirement asks what you need by the age you plan to stop. The default stop age here is 60.'
          : 'This estimates the corpus that lets work become optional. The default target age is 50, and the withdrawal rate starts at 4%.'}
      </p>
      {sourceNote ? <p className="mt-2 text-xs pf-text-secondary">{sourceNote}</p> : null}

      <form onSubmit={onSubmit} className="mt-8 grid gap-4 sm:grid-cols-2">
        {Object.entries(form).map(([key, value]) => (
          <label key={key} className="block text-sm pf-text-secondary">
            {key === 'target_retirement_age'
              ? (isRetirement ? 'Age you plan to stop working' : 'Age you want work to become optional')
              : FIELD_LABELS[key]}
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
            {loading ? 'Calculating…' : (isRetirement ? 'Calculate retirement corpus' : 'Calculate FIRE number')}
          </button>
        </div>
      </form>

      {error && <p className="mt-4 text-sm text-danger">{error}</p>}

      {result && (
        <div className="mt-8 border-t border-border-subtle pt-6">
          <p className="text-sm text-brand">{isRetirement ? 'Corpus by the age you plan to stop' : 'Corpus that makes work optional'}</p>
          <p className="text-3xl font-bold pf-text tabular-nums">{formatINR(result.fire_number)}</p>
          <p className="mt-3 pf-text-secondary">
            At the current monthly amount, that lands around age {form.current_age + Math.round(result.years_to_fire || 0)}.
            To hit the target age, invest about {formatINR(result.monthly_investment_needed)} a month.
          </p>
          <PublicCompareBars
            caption="Three ways to size the same spending"
            rows={[
              { label: 'Lean (20× yearly spending)', value: Number(result.lean_fire_number), color: 'var(--pf-chart-secondary)' },
              { label: isRetirement ? 'Your withdrawal rate' : 'FIRE at your withdrawal rate', value: Number(result.fire_number), color: 'var(--pf-brand)' },
              { label: 'Fat (50× yearly spending)', value: Number(result.fat_fire_number), color: 'var(--pf-chart-investment)' },
            ]}
          />
          {Array.isArray(result.corpus_projection_chart) && result.corpus_projection_chart.length > 0 && (
            <PublicCorpusPath
              caption="How today’s investments can grow toward that age"
              points={result.corpus_projection_chart.map((row: { year: number; corpus: number }) => ({
                label: String(row.year),
                value: Number(row.corpus),
              }))}
            />
          )}
          <Link
            href={APP_PATHS.signup}
            navigate={navigate}
            onClick={() => {
              saveConversionIntent(isRetirement ? 'retirement' : 'fire', {
                fire_number: result.fire_number,
                years_to_fire: result.years_to_fire,
                monthly_investment_needed: result.monthly_investment_needed,
              })
              trackPublicAnalyticsEvent('tools_cta_clicked', { calculator: isRetirement ? 'retirement' : 'fire' })
            }}
            className="mt-6 inline-flex rounded-xl bg-brand px-4 py-2 text-sm font-semibold text-brand-900 hover:bg-brand-hover"
          >
            {isRetirement ? 'Save this retirement plan' : 'Create My FIRE Plan in PocketFi'}
          </Link>
        </div>
      )}
    </div>
  )
}
