import axios from 'axios'
import { trackPublicAnalyticsEvent } from './productAnalytics'

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:8000/api/v1'

const publicClient = axios.create({
  baseURL: API_BASE_URL,
  headers: { 'Content-Type': 'application/json' },
})

export async function listPublicCalculators() {
  const res = await publicClient.get('/public/calculators')
  return res.data
}

export async function runPublicFireCalculator(payload: Record<string, unknown>) {
  const res = await publicClient.post('/public/calculators/fire', payload)
  trackPublicAnalyticsEvent('public_calculator_used', { calculator: 'fire' })
  return res.data
}

export async function runPublicSipCalculator(payload: Record<string, unknown>) {
  const res = await publicClient.post('/public/calculators/sip', payload)
  trackPublicAnalyticsEvent('public_calculator_used', { calculator: 'sip' })
  return res.data
}

export async function runPublicHealthCheck(payload: Record<string, unknown>) {
  const res = await publicClient.post('/public/calculators/health', payload)
  trackPublicAnalyticsEvent('public_calculator_used', { calculator: 'health' })
  return res.data
}

export async function runPublicCalculator(slug: string, payload: Record<string, unknown>) {
  const pathMap: Record<string, string> = {
    emi: '/public/calculators/emi',
    goal: '/public/calculators/goal',
    'net-worth': '/public/calculators/net-worth',
    'emergency-fund': '/public/calculators/emergency-fund',
    'asset-allocation': '/public/calculators/asset-allocation',
    retirement: '/public/calculators/retirement',
    'step-up-sip': '/public/calculators/step-up-sip',
  }
  const path = pathMap[slug]
  if (!path) throw new Error(`Unknown calculator: ${slug}`)
  const body =
    slug === 'asset-allocation'
      ? { ...payload, risk_profile: payload.risk_profile || 'moderate' }
      : slug === 'step-up-sip'
        ? { ...payload, step_up_rate_pct: payload.step_up_rate_pct ?? 10 }
        : payload
  const res = await publicClient.post(path, body)
  trackPublicAnalyticsEvent('public_calculator_used', { calculator: slug })
  return res.data
}
