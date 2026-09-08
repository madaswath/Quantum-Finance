import React, { useEffect, useState } from 'react'
import { CheckCircle2, Loader2, XCircle } from 'lucide-react'
import { fetchBillingPaymentStatus } from '../services/api'
import { refreshBilling } from '../core/billing/billingStore'
import { closePaywall } from '../core/billing/paywallStore'
import { PENDING_BILLING_ACTION_KEY } from '../core/billing/paywall.types'

type BillingResultPageProps = {
  mode: 'success' | 'failure'
  onNavigate: (path: string) => void
}

export const BillingResultPage: React.FC<BillingResultPageProps> = ({ mode, onNavigate }) => {
  const [loading, setLoading] = useState(mode === 'success')
  const [message, setMessage] = useState('')
  const [premiumUntil, setPremiumUntil] = useState<string | null>(null)

  useEffect(() => {
    if (mode !== 'success') {
      setMessage('Payment was not completed. You can try again from Settings.')
      return
    }

    const params = new URLSearchParams(window.location.search)
    const txnid = params.get('txnid')
    if (!txnid) {
      setLoading(false)
      setMessage('Payment reference missing. If you were charged, contact support with your Razorpay payment ID.')
      return
    }

    let attempts = 0
    const poll = async () => {
      attempts += 1
      try {
        const status = await fetchBillingPaymentStatus(txnid)
        if (status.status === 'captured' || status.premium) {
          await refreshBilling()
          closePaywall()
          const pendingRaw = sessionStorage.getItem(PENDING_BILLING_ACTION_KEY)
          sessionStorage.removeItem(PENDING_BILLING_ACTION_KEY)
          setMessage(
            pendingRaw
              ? 'Your PocketFi Wealth membership is now active. You can continue where you left off.'
              : 'Your PocketFi Wealth membership is now active.',
          )
          setPremiumUntil(status.premium_until || null)
          setLoading(false)
          return
        }
      } catch {
        // keep polling briefly for webhook delay
      }

      if (attempts < 8) {
        window.setTimeout(poll, 1500)
      } else {
        setLoading(false)
        setMessage('Payment received. Activation may take a minute — refresh Settings if Wealth is not visible yet.')
      }
    }

    poll()
  }, [mode])

  const isSuccess = mode === 'success' && !loading && message.includes('active')

  return (
    <div className="mobile-page mx-auto max-w-lg rounded-2xl border border-border-subtle bg-surface-muted p-6 text-center pb-[max(1rem,env(safe-area-inset-bottom))]">
      {loading ? (
        <Loader2 className="mx-auto h-10 w-10 animate-spin text-primary" />
      ) : isSuccess ? (
        <CheckCircle2 className="mx-auto h-10 w-10 text-primary" />
      ) : (
        <XCircle className="mx-auto h-10 w-10 text-danger" />
      )}

      <h2 className="mt-4 text-xl font-bold pf-text">
        {loading ? 'Confirming payment…' : isSuccess ? 'Welcome to PocketFi Wealth' : 'Payment not completed'}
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
          onClick={() => onNavigate('/overview')}
          className="rounded-xl border border-border-subtle px-4 py-2 text-xs font-semibold pf-text hover:bg-surface-muted"
        >
          Go to Overview
        </button>
        <button
          type="button"
          onClick={() => onNavigate('/settings')}
          className="rounded-xl bg-primary px-4 py-2 text-xs font-bold text-primary-foreground"
        >
          {isSuccess ? 'Open Settings' : 'Try again'}
        </button>
      </div>
    </div>
  )
}
