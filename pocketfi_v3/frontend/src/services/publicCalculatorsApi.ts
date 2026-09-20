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
