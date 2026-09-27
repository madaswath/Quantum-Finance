export type DashboardInsightPayload = {
  text: string
  scoreOpportunity?: { title?: string; detail?: string } | null
  healthScore?: { score: number; grade?: string } | null
}

export const DASHBOARD_INSIGHT_EVENT = 'pocketfi-dashboard-insight'

let currentInsight: DashboardInsightPayload | null = null

export function setDashboardInsight(payload: DashboardInsightPayload | null): void {
  currentInsight = payload
  window.dispatchEvent(new CustomEvent(DASHBOARD_INSIGHT_EVENT, { detail: payload }))
}

export function getDashboardInsight(): DashboardInsightPayload | null {
  return currentInsight
}
