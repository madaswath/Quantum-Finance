import React, { useState } from 'react'
import { CreditCard, Loader2 } from 'lucide-react'
import { runStandardRazorpayCheckout } from '../../utils/razorpayCheckout'
import { formatApiError } from '../../utils/formatApiError'
import { fetchCurrentProfile } from '../../services/api'

type RazorpayTestCheckoutPanelProps = {
  mode?: 'test' | 'live'
}

/** ₹1 minimum — exercises POST /payments/create-order + verify-payment (no plan activation). */
export const RazorpayTestCheckoutPanel: React.FC<RazorpayTestCheckoutPanelProps> = ({ mode = 'test' }) => {
  const [loading, setLoading] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')

  const runTestCheckout = async () => {
    setLoading(true)
    setMessage('')
    setError('')
    try {
      let prefill: { name?: string; email?: string } | undefined
      try {
        const profile = await fetchCurrentProfile()
        prefill = { name: profile.name, email: profile.email }
      } catch {
        prefill = undefined
      }

      const result = await runStandardRazorpayCheckout(100, {
        receipt: `pocketfi_test_${Date.now()}`,
        description: mode === 'test' ? 'PocketFi Razorpay test (₹1)' : 'PocketFi payment',
        prefill,
      })
      setMessage(
        `Payment verified. Order ${result.order_id.slice(0, 12)}… · Payment ${result.payment_id.slice(0, 12)}… — check Razorpay Dashboard → Transactions.`,
      )
    } catch (err) {
      setError(formatApiError(err, 'Test checkout failed.'))
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="rounded-xl border border-dashed border-border-subtle bg-surface-muted/60 p-4 space-y-2">
      <div className="flex items-center gap-2">
        <CreditCard className="h-4 w-4 text-brand" />
        <p className="text-[11px] font-bold pf-text">Razorpay checkout test ({mode} mode)</p>
      </div>
      <p className="text-[10px] pf-text-muted leading-relaxed">
        Runs Standard Checkout end-to-end: create order (₹1) → modal → signature verify. Use card{' '}
        <span className="font-mono">4111 1111 1111 1111</span> or UPI{' '}
        <span className="font-mono">success@razorpay</span>.
        {typeof window !== 'undefined' && window.location.protocol === 'http:' && (
          <span className="block mt-1 text-amber-600 dark:text-warning">
            Card autofill needs HTTPS — run <span className="font-mono">npm run dev:https</span> and open
            https://localhost:3000, or test on https://pocketfi.in.
          </span>
        )}
      </p>
      <button
        type="button"
        disabled={loading}
        onClick={runTestCheckout}
        className="h-9 rounded-lg bg-brand px-4 text-[11px] font-bold text-brand-fg disabled:opacity-60 flex items-center gap-2"
      >
        {loading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
        {loading ? 'Processing…' : 'Test ₹1 checkout'}
      </button>
      {message && <p className="text-[10px] text-emerald-600 dark:text-success">{message}</p>}
      {error && <p className="text-[10px] text-rose-600 dark:text-danger">{error}</p>}
    </div>
  )
}
