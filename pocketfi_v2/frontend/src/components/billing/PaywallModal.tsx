import React from 'react'
import { Crown, Sparkles, X } from 'lucide-react'
import type { PaywallErrorPayload } from '../../core/billing/paywall.types'
import { getFeatureMeta, WEALTH_BENEFITS } from '../../core/billing/featureMeta'

type PaywallModalProps = {
  open: boolean
  error?: PaywallErrorPayload
  onClose: () => void
  onUpgrade: () => void
  onViewPlans: () => void
}

export const PaywallModal: React.FC<PaywallModalProps> = ({
  open,
  error,
  onClose,
  onUpgrade,
  onViewPlans,
}) => {
  if (!open || !error) return null

  const meta = getFeatureMeta(error.feature)
  const isArthur = error.feature === 'arthur_ai'
  const title = error.code === 'FEATURE_REQUIRES_PLAN' ? meta.title : meta.title
  const usageText =
    error.limit != null && error.usage != null
      ? `You've used ${error.usage} of ${error.limit} available on the Free plan.`
      : error.message

  return (
    <div className="fixed inset-0 z-[120] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
      <div className="w-full max-w-lg rounded-2xl border border-white/10 bg-[#121212] pf-modal p-5 shadow-2xl">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2">
            <div className={`rounded-xl p-2 ${isArthur ? 'bg-purple-500/15 text-purple-300' : 'bg-primary/15 text-primary'}`}>
              {isArthur ? <Sparkles className="h-5 w-5" /> : <Crown className="h-5 w-5" />}
            </div>
            <div>
              <h3 className="text-base font-bold text-white">{title}</h3>
              <p className="text-[11px] text-[#86868b]">{meta.subtitle}</p>
            </div>
          </div>
          <button type="button" onClick={onClose} className="rounded-lg p-1 text-[#86868b] hover:text-white">
            <X className="h-4 w-4" />
          </button>
        </div>

        <p className="mt-4 text-sm text-slate-300">{usageText}</p>
        <p className="mt-2 text-sm text-[#86868b]">{meta.benefit}</p>

        <div className="mt-4 grid grid-cols-2 gap-2 rounded-xl border border-white/10 p-3 text-[11px]">
          <div>
            <p className="font-bold uppercase tracking-wide text-[#86868b]">Free</p>
            <p className="mt-1 text-white">{meta.freeLabel}</p>
          </div>
          <div>
            <p className="font-bold uppercase tracking-wide text-primary">Wealth</p>
            <p className="mt-1 text-white">{meta.wealthLabel}</p>
          </div>
        </div>

        {isArthur && (
          <ul className="mt-3 space-y-1 text-[11px] text-slate-300">
            {WEALTH_BENEFITS.slice(0, 4).map((item) => (
              <li key={item}>✓ {item}</li>
            ))}
          </ul>
        )}

        {meta.priceHint && (
          <p className="mt-3 text-xs font-semibold text-primary">{meta.priceHint}</p>
        )}

        <div className="mt-5 flex flex-wrap justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-white/10 px-4 py-2 text-xs font-semibold text-slate-300 hover:bg-white/[0.04]"
          >
            Maybe later
          </button>
          <button
            type="button"
            onClick={onViewPlans}
            className="rounded-xl border border-white/10 px-4 py-2 text-xs font-semibold text-white hover:bg-white/[0.04]"
          >
            View plans
          </button>
          <button
            type="button"
            onClick={onUpgrade}
            className="rounded-xl bg-primary px-4 py-2 text-xs font-bold text-primary-foreground hover:opacity-90"
          >
            {meta.cta}
          </button>
        </div>

        <p className="mt-3 text-[10px] text-[#86868b]">Secure payments powered by Razorpay · Your data stays private</p>
      </div>
    </div>
  )
}
