import { verifyBillingPayment, verifyRazorpayPayment, createPaymentOrder } from '../services/api'
import { refreshBilling } from '../core/billing/billingStore'
import { formatApiError } from './formatApiError'

export type RazorpayCheckoutOptions = {
  key_id: string
  order_id: string
  amount_paise: number
  currency?: string
  name?: string
  description?: string
  prefill?: {
    name?: string
    email?: string
    contact?: string
  }
  theme?: { color?: string }
}

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => {
      open: () => void
      on: (event: string, handler: (response: { reason?: string; error?: { description?: string } }) => void) => void
    }
  }
}

const RAZORPAY_SCRIPT = 'https://checkout.razorpay.com/v1/checkout.js'

let scriptPromise: Promise<void> | null = null

function loadRazorpayScript(): Promise<void> {
  if (window.Razorpay) return Promise.resolve()
  if (scriptPromise) return scriptPromise

  scriptPromise = new Promise((resolve, reject) => {
    const existing = document.querySelector(`script[src="${RAZORPAY_SCRIPT}"]`)
    if (existing) {
      existing.addEventListener('load', () => resolve())
      existing.addEventListener('error', () => reject(new Error('Failed to load Razorpay checkout script')))
      return
    }

    const script = document.createElement('script')
    script.src = RAZORPAY_SCRIPT
    script.async = true
    script.onload = () => resolve()
    script.onerror = () => reject(new Error('Failed to load Razorpay checkout script'))
    document.body.appendChild(script)
  })

  return scriptPromise
}

function resolveKeyId(options: RazorpayCheckoutOptions): string {
  return options.key_id || import.meta.env.VITE_RAZORPAY_KEY_ID || ''
}

/** End-to-end Standard Checkout: create order → modal → verify signature. */
export const runStandardRazorpayCheckout = async (
  amountPaise: number,
  options?: { receipt?: string; description?: string; prefill?: RazorpayCheckoutOptions['prefill'] },
): Promise<{ order_id: string; payment_id: string }> => {
  const order = await createPaymentOrder(amountPaise, options?.receipt)
  return launchStandardRazorpayCheckout({
    key_id: order.key_id,
    order_id: order.order_id,
    amount_paise: order.amount,
    currency: order.currency,
    description: options?.description || 'PocketFi test payment',
    prefill: options?.prefill,
  })
}

export const launchRazorpayCheckout = async (
  options: RazorpayCheckoutOptions,
  txnid: string,
): Promise<{ txnid: string }> => {
  await loadRazorpayScript()

  if (!window.Razorpay) {
    throw new Error('Razorpay checkout is unavailable.')
  }

  const key = resolveKeyId(options)
  if (!key) {
    throw new Error('Razorpay key is not configured.')
  }

  return new Promise((resolve, reject) => {
    let paymentStarted = false

    const rzp = new window.Razorpay!({
      key,
      amount: options.amount_paise,
      currency: options.currency || 'INR',
      name: options.name || 'PocketFi',
      description: options.description || 'PocketFi Wealth',
      order_id: options.order_id,
      prefill: options.prefill,
      theme: options.theme || { color: '#22d3ee' },
      handler: (response: {
        razorpay_payment_id: string
        razorpay_order_id: string
        razorpay_signature: string
      }) => {
        paymentStarted = true
        void verifyBillingPayment({
          razorpay_order_id: response.razorpay_order_id,
          razorpay_payment_id: response.razorpay_payment_id,
          razorpay_signature: response.razorpay_signature,
        })
          .then(() => refreshBilling())
          .then(() => resolve({ txnid }))
          .catch((err) => reject(new Error(formatApiError(err, 'Payment verification failed.'))))
      },
      modal: {
        ondismiss: () => {
          if (!paymentStarted) {
            reject(new Error('Payment cancelled'))
          }
        },
      },
    })

    rzp.on('payment.failed', (response) => {
      reject(new Error(response?.error?.description || response?.reason || 'Payment failed'))
    })

    rzp.open()
  })
}

/** Generic Standard Checkout flow using /payments/create-order + /payments/verify-payment. */
export const launchStandardRazorpayCheckout = async (
  options: RazorpayCheckoutOptions,
): Promise<{ order_id: string; payment_id: string }> => {
  await loadRazorpayScript()
  if (!window.Razorpay) throw new Error('Razorpay checkout is unavailable.')

  const key = resolveKeyId(options)
  if (!key) throw new Error('Razorpay key is not configured.')

  return new Promise((resolve, reject) => {
    let paymentStarted = false

    const rzp = new window.Razorpay!({
      key,
      amount: options.amount_paise,
      currency: options.currency || 'INR',
      name: options.name || 'PocketFi',
      description: options.description || 'PocketFi payment',
      order_id: options.order_id,
      prefill: options.prefill,
      theme: options.theme || { color: '#22d3ee' },
      handler: (response: {
        razorpay_payment_id: string
        razorpay_order_id: string
        razorpay_signature: string
      }) => {
        paymentStarted = true
        void verifyRazorpayPayment({
          razorpay_order_id: response.razorpay_order_id,
          razorpay_payment_id: response.razorpay_payment_id,
          razorpay_signature: response.razorpay_signature,
        })
          .then(() => refreshBilling())
          .then(() =>
            resolve({
              order_id: response.razorpay_order_id,
              payment_id: response.razorpay_payment_id,
            }),
          )
          .catch((err) => reject(new Error(formatApiError(err, 'Payment verification failed.'))))
      },
      modal: {
        ondismiss: () => {
          if (!paymentStarted) {
            reject(new Error('Payment cancelled'))
          }
        },
      },
    })

    rzp.on('payment.failed', (response) => {
      reject(new Error(response?.error?.description || response?.reason || 'Payment failed'))
    })

    rzp.open()
  })
}
