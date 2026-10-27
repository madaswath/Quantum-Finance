import React, { useMemo, useState } from 'react'
import { Check, Crown, Gift, Loader2, Sparkles } from 'lucide-react'
import { PRO_BENEFITS } from '../../core/billing/featureMeta'
import { UsageMeter } from './UsageMeter'

type BillingPlan = {
  id: string
  name: string
  price_inr: number
  list_price_inr?: number
  cycle: string | null
  badge?: string
}

type EntitlementsSnapshot = {
  resources?: Record<string, { used?: number; limit?: number | null }>
  meters?: Record<string, { used?: number; limit?: number | null }>
}

export type ProUpgradePanelProps = {
  planTier?: string
  entitlements?: EntitlementsSnapshot | null
  plans: BillingPlan[]
  upgradingPlanId?: string | null
  promoCode: string
  onPromoCodeChange: (value: string) => void
  onRedeemPromo: () => void
  redeemingPromo?: boolean
  onSelectPlan: (planId: string) => void
  onStartTrial?: () => void
}

const formatInr = (n: number) => `₹${Math.round(n).toLocaleString('en-IN')}`

const cycleLabel = (cycle: string | null) => {
  if (cycle === 'annual') return '12 months'
  if (cycle === 'semiannual') return '6 months'
  if (cycle === 'quarterly') return '3 months'
  if (cycle === 'monthly') return '1 month'
  if (cycle === 'lifetime') return 'Lifetime'
  return cycle || 'Plan'
}

const monthlyEquivalent = (price: number, cycle: string | null) => {
  if (cycle === 'annual') return Math.round(price / 12)
  if (cycle === 'semiannual') return Math.round(price / 6)
  if (cycle === 'quarterly') return Math.round(price / 3)
  return price
}

export const ProUpgradePanel: React.FC<ProUpgradePanelProps> = ({
  planTier = 'free',
  entitlements,
  plans,
  upgradingPlanId,
  promoCode,
  onPromoCodeChange,
  onRedeemPromo,
  redeemingPromo,
  onSelectPlan,
  onStartTrial,
}) => {
  const [selectedPlanId, setSelectedPlanId] = useState<string>('pro_annual')

  const proPlans = useMemo(
    () => plans.filter((p) => p.id.startsWith('pro_') || p.id.startsWith('founder_')),
    [plans],
  )

  const featured =
    proPlans.find((p) => p.id === 'pro_annual') ||
    proPlans.find((p) => p.cycle === 'annual') ||
    proPlans[0]
  const alternates = proPlans.filter((p) => p.id !== featured?.id).slice(0, 2)

  const isPro = planTier === 'pro' || planTier === 'wealth'

  return (
    <div className="space-y-5 text-xs">
      {!isPro && entitlements && (
        <div className="rounded-xl border border-border-subtle bg-surface-muted p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <p className="text-sm font-bold pf-text">Current plan</p>
            <span className="rounded-md border border-border-subtle px-2 py-0.5 text-[10px] font-bold uppercase pf-text-muted">
              Free
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <UsageMeter
              label="Assets"
              used={entitlements.resources?.accounts?.used ?? 0}
              limit={entitlements.resources?.accounts?.limit}
            />
            <UsageMeter
              label="Goals"
              used={entitlements.resources?.goals?.used ?? 0}
              limit={entitlements.resources?.goals?.limit}
            />
            <UsageMeter
              label="Snapshots this month"
              used={entitlements.meters?.portfolio_snapshot?.used ?? 0}
              limit={entitlements.meters?.portfolio_snapshot?.limit}
            />
            <UsageMeter
              label="Arthur"
              used={entitlements.meters?.arthur_ai?.used ?? 0}
              limit={entitlements.meters?.arthur_ai?.limit}
            />
          </div>
        </div>
      )}

      {!isPro && featured && (
        <div className="space-y-3">
          <div className="flex items-center gap-2">
            <Crown className="w-4 h-4 text-brand" />
            <p className="text-sm font-bold pf-text">Upgrade to Pro</p>
          </div>
          <p className="text-[11px] pf-text-muted">One plan — full PocketFi intelligence. Less than a cup of tea per day.</p>

          <button
            type="button"
            onClick={() => {
              setSelectedPlanId(featured.id)
              onSelectPlan(featured.id)
            }}
            disabled={Boolean(upgradingPlanId)}
            className={`w-full text-left rounded-2xl border-2 p-4 transition-colors ${
              selectedPlanId === featured.id ? 'border-brand bg-brand-bg/30' : 'border-brand/40 bg-surface-muted'
            }`}
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <span className="text-[10px] font-bold uppercase text-brand">Recommended</span>
                <p className="text-lg font-extrabold pf-text mt-1">
                  {formatInr(featured.price_inr)} <span className="text-sm font-bold pf-text-muted">/ {cycleLabel(featured.cycle)}</span>
                </p>
                {featured.list_price_inr && featured.list_price_inr > featured.price_inr && (
                  <span className="inline-block mt-1 rounded-full bg-success-muted text-success text-[10px] font-bold px-2 py-0.5">
                    SAVE {Math.round((1 - featured.price_inr / featured.list_price_inr) * 100)}%
                  </span>
                )}
                <p className="text-[11px] pf-text-muted mt-2">
                  Just {formatInr(monthlyEquivalent(featured.price_inr, featured.cycle))}/mo
                </p>
              </div>
              {selectedPlanId === featured.id && <Check className="w-5 h-5 text-brand shrink-0" />}
            </div>
            <ul className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-1.5 text-[11px] pf-text-secondary">
              {PRO_BENEFITS.slice(0, 8).map((item) => (
                <li key={item} className="flex items-start gap-1.5">
                  <Check className="w-3.5 h-3.5 text-brand shrink-0 mt-0.5" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </button>

          {alternates.length > 0 && (
            <div className="grid grid-cols-2 gap-2">
              {alternates.map((plan) => (
                <button
                  key={plan.id}
                  type="button"
                  disabled={Boolean(upgradingPlanId)}
                  onClick={() => {
                    setSelectedPlanId(plan.id)
                    onSelectPlan(plan.id)
                  }}
                  className={`rounded-xl border px-3 py-2.5 text-left ${
                    selectedPlanId === plan.id ? 'border-brand bg-brand-bg/20' : 'border-border-subtle bg-surface-muted'
                  }`}
                >
                  <p className="text-[10px] font-bold pf-text">{cycleLabel(plan.cycle)}</p>
                  <p className="text-sm font-extrabold pf-text mt-0.5">{formatInr(plan.price_inr)}</p>
                </button>
              ))}
            </div>
          )}

          <button
            type="button"
            disabled={Boolean(upgradingPlanId)}
            onClick={() => onSelectPlan(selectedPlanId || featured.id)}
            className="w-full flex items-center justify-center gap-2 rounded-xl bg-brand text-brand-fg font-bold py-3 min-h-[48px] text-sm"
          >
            {upgradingPlanId ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Processing…
              </>
            ) : (
              <>
                <Sparkles className="w-4 h-4" />
                Get Pro — {formatInr(proPlans.find((p) => p.id === selectedPlanId)?.price_inr || featured.price_inr)}
              </>
            )}
          </button>

          <div className="flex flex-wrap items-center gap-2 border-t border-border-subtle pt-3">
            <input
              type="text"
              value={promoCode}
              onChange={(e) => onPromoCodeChange(e.target.value)}
              placeholder="Enter coupon code"
              className="min-w-0 flex-1 h-10 rounded-lg border border-border-subtle bg-surface-muted px-3 text-xs pf-text"
            />
            <button
              type="button"
              disabled={redeemingPromo}
              onClick={onRedeemPromo}
              className="h-10 rounded-lg border border-border-subtle px-3 text-[11px] font-bold pf-text hover:bg-surface-muted disabled:opacity-60"
            >
              {redeemingPromo ? 'Applying…' : 'Apply'}
            </button>
          </div>

          {onStartTrial && (
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 rounded-xl border border-dashed border-border-subtle p-3">
              <p className="text-[11px] pf-text-muted flex items-center gap-1.5">
                <Gift className="w-4 h-4 shrink-0" />
                Not sure yet? Try Pro free for 14 days, no card required.
              </p>
              <button
                type="button"
                onClick={onStartTrial}
                className="text-[11px] font-bold text-brand min-h-[44px] px-2"
              >
                Start trial
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
