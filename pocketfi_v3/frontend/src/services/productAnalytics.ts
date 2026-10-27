import { apiClient } from './api'

const ANON_ID_KEY = 'pocketfi.analytics.anon_id'

function getAnonymousId(): string {
  let id = localStorage.getItem(ANON_ID_KEY)
  if (!id) {
    id = `anon_${Math.random().toString(36).slice(2, 12)}`
    localStorage.setItem(ANON_ID_KEY, id)
  }
  return id
}

export type ProductAnalyticsEvent =
  | 'signup_completed'
  | 'onboarding_completed'
  | 'transaction_created'
  | 'asset_created'
  | 'goal_created'
  | 'fire_calculated'
  | 'arthur_question_asked'
  | 'paywall_viewed'
  | 'checkout_started'
  | 'subscription_activated'
  | 'subscription_cancelled'
  | 'public_calculator_used'
  | 'learn_article_viewed'
  | 'tools_cta_clicked'

export function trackProductEvent(event: ProductAnalyticsEvent, properties?: Record<string, unknown>) {
  void apiClient.post('/analytics/events', { event, properties }).catch(() => {})
}

export function trackPublicAnalyticsEvent(
  event: 'public_calculator_used' | 'tools_cta_clicked' | 'learn_article_viewed',
  properties?: Record<string, unknown>,
) {
  const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:8000/api/v1'
  void fetch(`${API_BASE_URL}/analytics/public/events`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ event, properties, anonymous_id: getAnonymousId() }),
  }).catch(() => {})
}
