import {InsightCapability, InsightCategory} from '../../core/models/insight';
import {WorkspaceId} from './workspace-context';

export interface WorkspaceInsightFilter {
  capabilities?: InsightCapability[];
  categories?: InsightCategory[];
}

/** Maps workspace → insight filter pipeline (capability → category → severity → score) */
export const WORKSPACE_INSIGHT_CONFIG: Record<WorkspaceId, WorkspaceInsightFilter> = {
  dashboard: {capabilities: ['dashboard']},
  finances: {categories: ['Budget', 'Cashflow', 'Subscription']},
  portfolio: {categories: ['Portfolio']},
  goals: {categories: ['Goal']},
  arthur: {capabilities: ['arthur']},
  reports: {capabilities: ['monthly-review']},
  activity: {capabilities: ['notification']},
  settings: {},
  admin: {},
};

const SEVERITY_RANK: Record<string, number> = {
  high: 0,
  warning: 1,
  medium: 2,
  success: 3,
  info: 4,
  low: 5,
};

export function rankInsights<T extends {severity: string; score: number}>(insights: T[]): T[] {
  return [...insights].sort((a, b) => {
    const sev = (SEVERITY_RANK[a.severity] ?? 9) - (SEVERITY_RANK[b.severity] ?? 9);
    if (sev !== 0) return sev;
    return b.score - a.score;
  });
}
