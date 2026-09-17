import React, { useEffect, useMemo, useState } from 'react'
import { Check, Crown, Loader2, X } from 'lucide-react'
import { PRICING_OPTIONS, WEALTH_BENEFITS, PRO_BENEFITS } from '../../core/billing/featureMeta'
import { APP_PATHS } from '../../routing/paths'
import { appUrl } from '../../routing/appOrigin'
import { createBillingCheckout, fetchBillingPlans } from '../../services/api'
import { launchRazorpayCheckout } from '../../utils/razorpayCheckout'
import { formatApiError } from '../../utils/formatApiError'

const formatPlanPrice = (value: number) =>
  `₹${Math.round(value).toLocaleString('en-IN', { maximumFractionDigits: 0 })}`

const cycleSuffix: Record<string, string> = {
  wealth_monthly: '/mo',
  wealth_quarterly: '/qtr',
  wealth_semiannual: '/6 mo',
  wealth_annual: '/yr',
  pro_monthly: '/mo',
  pro_quarterly: '/qtr',
  pro_semiannual: '/6 mo',
  pro_annual: '/yr',
}

type UpgradeModalProps = {
  open: boolean
  onClose: () => void
  onPaymentStarted?: () => void
  defaultPlanId?: string
}

export const UpgradeModal: React.FC<UpgradeModalProps> = ({
  open,
  onClose,
  onPaymentStarted,
  defaultPlanId = 'wealth_annual',
}) => {
  const [selectedPlan, setSelectedPlan] = useState(defaultPlanId)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [planPrices, setPlanPrices] = useState<Record<string, number>>({})

  useEffect(() => {
    if (!open) return
    setSelectedPlan(defaultPlanId)
    fetchBillingPlans()
      .then((data) => {
        const prices: Record<string, number> = {}
        for (const plan of data.plans || []) {
          if (plan?.id && typeof plan.price_inr === 'number') {
            prices[plan.id] = plan.price_inr
          }
        }
        setPlanPrices(prices)
      })
      .catch(() => setPlanPrices({}))
  }, [open, defaultPlanId])

  const pricingOptions = useMemo(
    () =>
      PRICING_OPTIONS.map((plan) => ({
        ...plan,
        price: planPrices[plan.id] != null ? formatPlanPrice(planPrices[plan.id]) : plan.price,
        cycle: cycleSuffix[plan.id] || plan.cycle,
      })),
    [planPrices],
  )

  if (!open) return null

  const handleUpgrade = async () => {
    setLoading(true)
    setError('')
    try {
      const checkout = await createBillingCheckout(selectedPlan)
      if (checkout?.razorpay) {
        onPaymentStarted?.()
        await launchRazorpayCheckout(checkout.razorpay, checkout.txnid)
        onClose()
        window.location.href = `${appUrl(APP_PATHS.billingSuccess)}?txnid=${encodeURIComponent(checkout.txnid)}`
        return
      }
      setError('Checkout could not be started.')
    } catch (err: any) {
      setError(formatApiError(err, 'Checkout failed.'))
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="fixed inset-0 z-[var(--z-critical-modal)] flex items-end sm:items-center justify-center p-4 pb-[max(1rem,env(safe-area-inset-bottom))] bg-black/70 backdrop-blur-sm overflow-y-auto">
      <div className="w-full max-w-2xl max-h-[min(90dvh,calc(100dvh-2rem))] overflow-y-auto rounded-2xl border border-border-subtle bg-[#121212] pf-modal p-5 shadow-2xl">
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <Crown className="h-5 w-5 text-primary" />
              <h3 className="text-lg font-bold pf-text">Upgrade your PocketFi plan</h3>
            </div>
            <p className="mt-1 text-sm pf-text-muted">Free · Premium · Pro — pick the intelligence level you need.</p>
          </div>
          <button type="button" onClick={onClose} className="rounded-lg p-1 pf-text-muted hover:pf-text">
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-5 grid grid-cols-1 md:grid-cols-3 gap-3">
          <div className="rounded-xl border border-border-subtle p-4">
            <p className="text-xs font-bold uppercase tracking-wide pf-text-muted">Free</p>
            <ul className="mt-3 space-y-1.5 text-xs pf-text-muted">
              <li>Daily quest & trivia</li>
              <li>Learning center</li>
              <li>8 accounts · 2 goals</li>
              <li>5 Arthur chats / month</li>
            </ul>
          </div>
          <div className="rounded-xl border border-primary/30 bg-primary/[0.04] p-4">
            <p className="text-xs font-bold uppercase tracking-wide text-primary">Premium</p>
            <ul className="mt-3 space-y-1.5 text-xs pf-text-secondary">
              {WEALTH_BENEFITS.slice(0, 5).map((item) => (
                <li key={item} className="flex items-start gap-2">
                  <Check className="mt-0.5 h-3.5 w-3.5 text-primary" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>
          <div className="rounded-xl border border-ai/30 bg-ai/5 p-4">
            <p className="text-xs font-bold uppercase tracking-wide pf-text-ai">Pro</p>
            <ul className="mt-3 space-y-1.5 text-xs pf-text-secondary">
              {PRO_BENEFITS.slice(0, 5).map((item) => (
                <li key={item} className="flex items-start gap-2">
                  <Check className="mt-0.5 h-3.5 w-3.5 text-ai" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className="mt-5 grid grid-cols-2 lg:grid-cols-4 gap-2">
          {pricingOptions.map((plan) => (
            <button
              key={plan.id}
              type="button"
              onClick={() => setSelectedPlan(plan.id)}
              className={`rounded-xl border px-3 py-3 text-left transition-colors ${
                selectedPlan === plan.id
                  ? 'border-primary/50 bg-primary/[0.08]'
                  : 'border-border-subtle hover:bg-surface-muted'
              }`}
            >
              <div className="flex items-center justify-between gap-1">
                <span className="text-[11px] font-bold pf-text">{plan.label}</span>
                {'badge' in plan && plan.badge && (
                  <span className="text-[8px] font-bold uppercase text-primary">{plan.badge}</span>
                )}
              </div>
              <p className="mt-1 text-sm font-bold pf-text">
                {plan.price}
                <span className="text-[10px] font-normal pf-text-muted">{plan.cycle}</span>
              </p>
            </button>
          ))}
        </div>

        {error && <p className="mt-3 text-xs text-danger">{error}</p>}

        <div className="mt-5 flex flex-wrap justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-border-subtle px-4 py-2 text-xs font-semibold pf-text-muted hover:bg-surface-muted"
          >
            Maybe later
          </button>
          <button
            type="button"
            disabled={loading}
            onClick={handleUpgrade}
            className="rounded-xl bg-primary px-5 py-2 text-xs font-bold text-primary-foreground hover:opacity-90 disabled:opacity-60 flex items-center gap-2"
          >
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
            <span>{loading ? 'Starting checkout…' : selectedPlan.startsWith('pro_') ? 'Upgrade to Pro' : 'Upgrade to Premium'}</span>
          </button>
        </div>
      </div>
    </div>
  )
}
