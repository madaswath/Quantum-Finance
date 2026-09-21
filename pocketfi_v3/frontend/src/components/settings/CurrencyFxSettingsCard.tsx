import React, { useEffect, useState } from 'react'
import { CheckCircle2, IndianRupee, Loader2, Sparkles } from 'lucide-react'
import { GlassCard } from '../GlassCard'
import { SettingsTabHeader } from '../mobile/SettingsTabHeader'
import { useIsPremium } from '../../core/billing/usePremiumAccess'
import { openUpgradeModal } from '../billing/BillingShell'
import { updateUserProfile } from '../../services/api'
import { formatApiError } from '../../utils/formatApiError'
import { PF_LABEL, PF_SELECT } from '../../utils/formClasses'
import {
  getRollupCurrency,
  ROLLUP_CURRENCY_OPTIONS,
  setRollupCurrency,
} from '../../utils/settingsPreferences'
import { formatFxTimestamp, getFxRatesCache, refreshFxRates, type FxRatesCache } from '../../services/fxRates'

interface CurrencyFxSettingsCardProps {
  profileCurrency?: string
  onProfileSaved?: () => void
}

export const CurrencyFxSettingsCard: React.FC<CurrencyFxSettingsCardProps> = ({
  profileCurrency = 'INR',
  onProfileSaved,
}) => {
  const isPremium = useIsPremium()
  const [currency, setCurrency] = useState(() => getRollupCurrency(profileCurrency))
  const [saving, setSaving] = useState(false)
  const [refreshing, setRefreshing] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [fxCache, setFxCache] = useState<FxRatesCache | null>(() => getFxRatesCache())

  useEffect(() => {
    setCurrency(getRollupCurrency(profileCurrency))
  }, [profileCurrency])

  useEffect(() => {
    const cached = getFxRatesCache()
    if (cached) {
      setFxCache(cached)
      return
    }
    void refreshFxRates(getRollupCurrency(profileCurrency))
      .then(setFxCache)
      .catch(() => {})
  }, [profileCurrency])

  const handleSave = async () => {
    if (!isPremium) {
      openUpgradeModal('pro_annual')
      return
    }
    setSaving(true)
    setError('')
    setMessage('')
    try {
      const code = currency.toUpperCase()
      await updateUserProfile({ currency: code })
      setRollupCurrency(code)
      onProfileSaved?.()
      setMessage('Roll-up currency saved.')
    } catch (err) {
      setError(formatApiError(err, 'Could not save currency.'))
    } finally {
      setSaving(false)
    }
  }

  const handleRefreshRates = async () => {
    setRefreshing(true)
    setError('')
    try {
      const cache = await refreshFxRates(currency)
      setFxCache(cache)
      setMessage('')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not refresh FX rates.')
    } finally {
      setRefreshing(false)
    }
  }

  return (
    <GlassCard elevated className="space-y-5">
      <SettingsTabHeader
        icon={IndianRupee}
        title="Currency & FX"
        mobileTitle="Currency"
        subtitle="Used for the All Profiles view, and for any profile that has not set its own currency."
      />

      <div>
        <label className={PF_LABEL} htmlFor="rollup-currency">
          Roll-up currency
        </label>
        <select
          id="rollup-currency"
          value={currency}
          disabled={!isPremium}
          onChange={(e) => setCurrency(e.target.value)}
          className={`${PF_SELECT} mt-1 max-w-md`}
        >
          {ROLLUP_CURRENCY_OPTIONS.map((opt) => (
            <option key={opt.code} value={opt.code}>
              {opt.label}
            </option>
          ))}
        </select>
        {!isPremium ? (
          <button
            type="button"
            onClick={() => openUpgradeModal('pro_annual')}
            className="mt-2 flex items-center gap-1.5 text-xs font-semibold pf-pro-upgrade-link"
          >
            <Sparkles className="w-3.5 h-3.5 shrink-0" />
            Upgrade to Pro to change currency
          </button>
        ) : null}
      </div>

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => void handleSave()}
          disabled={saving}
          className="pf-btn pf-btn-primary min-h-[44px] px-4 text-sm font-bold disabled:opacity-60"
        >
          {saving ? <Loader2 className="w-4 h-4 animate-spin inline mr-1" /> : null}
          Save Currency
        </button>
        <button
          type="button"
          onClick={() => void handleRefreshRates()}
          disabled={refreshing}
          className="pf-btn pf-btn-secondary min-h-[44px] px-4 text-sm font-bold disabled:opacity-60"
        >
          {refreshing ? <Loader2 className="w-4 h-4 animate-spin inline mr-1" /> : null}
          Force Refresh Rates
        </button>
      </div>

      {message ? <p className="text-xs text-success font-medium">{message}</p> : null}
      {error ? <p className="text-xs text-danger font-medium">{error}</p> : null}

      {fxCache ? (
        <div className="pf-fx-status-banner flex items-start gap-2 rounded-xl border px-3 py-2.5 text-sm">
          <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-success" />
          <p>
            <span className="font-semibold pf-text">FX rates loaded.</span>{' '}
            <span className="pf-text-secondary">
              Last updated: {formatFxTimestamp(fxCache.fetchedAt)}
            </span>
          </p>
        </div>
      ) : null}
    </GlassCard>
  )
}
