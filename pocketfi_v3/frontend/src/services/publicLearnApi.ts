import axios from 'axios'
import { trackPublicAnalyticsEvent } from './productAnalytics'

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:8000/api/v1'
const client = axios.create({ baseURL: API_BASE_URL })

export async function fetchPublicLearnLessons() {
  const res = await client.get('/public/learn/lessons')
  return res.data
}

export async function fetchPublicLearnLesson(slug: string) {
  const res = await client.get(`/public/learn/lessons/${slug}`)
  trackPublicAnalyticsEvent('learn_article_viewed', { slug })
  return res.data
}
