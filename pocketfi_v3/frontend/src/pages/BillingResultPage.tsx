import React, { useEffect, useState } from 'react'
import { CheckCircle2, Loader2, XCircle, Clock } from 'lucide-react'
import { fetchBillingPaymentStatus } from '../services/api'
import { refreshBilling } from '../core/billing/billingStore'
import { APP_PATHS } from '../routing/paths'
import { closePaywall } from '../core/billing/paywallStore'
import { PENDING_BILLING_ACTION_KEY } from '../core/billing/paywall.types'

type BillingResultPageProps = {
  mode: 'success' | 'failure' | 'pending'
  onNavigate: (path: string) => void
}

export const BillingResultPage: React.FC<BillingResultPageProps> = ({ mode, onNavigate }) => {
  const [loading, setLoading] = useState(mode === 'success' || mode === 'pending')
  const [message, setMessage] = useState('')
  const [premiumUntil, setPremiumUntil] = useState<string | null>(null)
  const [status, setStatus] = useState<'idle' | 'active' | 'pending' | 'failed'>('idle')

  useEffect(() => {
    if (mode === 'failure') {
      setMessage('Payment was not completed. You can try again from Settings.')
      setStatus('failed')
      return
    }

    const params = new URLSearchParams(window.location.search)
    const txnid = params.get('txnid')
    if (!txnid) {
      setLoading(false)
      setMessage('Payment reference missing. If you were charged, contact support with your Razorpay payment ID.')
      setStatus(mode === 'pending' ? 'pending' : 'failed')
      return
    }

    let attempts = 0
    const poll = async () => {
      attempts += 1
      try {
        const res = await fetchBillingPaymentStatus(txnid)
        if (res.status === 'captured' || res.premium) {
          await refreshBilling()
          closePaywall()
          const pendingRaw = sessionStorage.getItem(PENDING_BILLING_ACTION_KEY)
          sessionStorage.removeItem(PENDING_BILLING_ACTION_KEY)
          setMessage(
            pendingRaw
              ? 'Premium is now active. You can continue where you left off.'
              : 'Premium is now active.',
          )
          setPremiumUntil(res.premium_until || null)
          setStatus('active')
          setLoading(false)
          return
        }
        if (res.status === 'pending' || res.status === 'authorized') {
          setStatus('pending')
          setMessage("We're waiting for confirmation from the payment provider.")
          setLoading(false)
          if (attempts < 12) window.setTimeout(poll, 2000)
          return
        }
      } catch {
        // keep polling briefly for webhook delay
      }

      if (attempts < 12) {
        window.setTimeout(poll, 2000)
      } else {
        setLoading(false)
        setStatus('pending')
        setMessage('Payment received. Activation may take a minute — refresh status or check Settings.')
      }
    }

    poll()
  }, [mode])

  const isSuccess = status === 'active'
  const isPending = status === 'pending' || mode === 'pending'

  return (
    <div className="mobile-page mx-auto max-w-lg rounded-2xl border border-border-subtle bg-surface-muted p-6 text-center pb-[max(1rem,env(safe-area-inset-bottom))]">
      {loading ? (
        <Loader2 className="mx-auto h-10 w-10 animate-spin text-brand" />
      ) : isSuccess ? (
        <CheckCircle2 className="mx-auto h-10 w-10 text-brand" />
      ) : isPending ? (
        <Clock className="mx-auto h-10 w-10 text-warning" />
      ) : (
        <XCircle className="mx-auto h-10 w-10 text-expense" />
      )}

      <h2 className="mt-4 text-xl font-bold pf-text">
        {loading
          ? 'Confirming payment…'
          : isSuccess
            ? 'Payment successful'
            : isPending
              ? 'Payment processing…'
              : 'Payment not completed'}
      </h2>
      <p className="mt-2 text-sm pf-text-secondary">{message}</p>

      {premiumUntil && (
        <p className="mt-3 text-xs pf-text-muted">
          Valid until {new Date(premiumUntil).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}
        </p>
      )}

      <div className="mt-6 flex flex-wrap justify-center gap-2">
        <button
          type="button"
          onClick={() => onNavigate(APP_PATHS.overview)}
          className="rounded-xl border border-border-subtle px-4 py-2.5 text-xs font-semibold pf-text hover:bg-surface-muted min-h-[44px]"
        >
          Return to Dashboard
        </button>
        {isPending && (
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="rounded-xl border border-warning-border bg-warning-bg px-4 py-2.5 text-xs font-bold text-warning min-h-[44px]"
          >
            Refresh status
          </button>
        )}
        <button
          type="button"
          onClick={() => onNavigate(APP_PATHS.settings)}
          className="rounded-xl bg-brand px-4 py-2.5 text-xs font-bold text-brand-fg min-h-[44px]"
        >
          {isSuccess ? 'Open Settings' : isPending ? 'Settings' : 'Retry payment'}
        </button>
      </div>
    </div>
  )
}
