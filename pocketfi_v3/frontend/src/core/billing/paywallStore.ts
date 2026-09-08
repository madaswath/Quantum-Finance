import type { PaywallErrorPayload, PaywallState } from './paywall.types'

type Listener = () => void

let state: PaywallState = { open: false }
const listeners = new Set<Listener>()

const notify = () => listeners.forEach((listener) => listener())

export const getPaywallState = (): PaywallState => state

export const subscribePaywall = (listener: Listener): (() => void) => {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export const openPaywall = (error: PaywallErrorPayload): void => {
  state = { open: true, error }
  notify()
}

export const closePaywall = (): void => {
  state = { open: false, error: undefined }
  notify()
}
