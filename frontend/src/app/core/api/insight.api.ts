import {Injectable, inject} from '@angular/core';
import {ApiClient} from './api-client';
import {Insight, InsightActionResult, InsightList} from '../models/insight';

interface ApiInsightAction {
  label: string;
  route?: string | null;
  command?: string | null;
}

interface ApiInsight {
  id: string;
  type: Insight['type'];
  category: Insight['category'];
  severity: Insight['severity'];
  title: string;
  description: string;
  summary: string;
  score: number;
  confidence: number;
  actions: ApiInsightAction[];
  tags: string[];
  capabilities: Insight['capabilities'];
  source: Insight['source'];
  status: Insight['status'];
  created_at: string;
  expires_at?: string | null;
}

interface ApiInsightList {
  insights: ApiInsight[];
  total: number;
}

interface ApiInsightActionResponse {
  success: boolean;
  insight_id: string;
  status: Insight['status'];
}

@Injectable({providedIn: 'root'})
export class InsightApi {
  private readonly api = inject(ApiClient);

  getInsights(): Promise<ApiInsightList> {
    return this.api.get<ApiInsightList>('/api/insights');
  }

  getHighPriority(limit = 5): Promise<ApiInsightList> {
    return this.api.get<ApiInsightList>(`/api/insights/high-priority?limit=${limit}`);
  }

  getHistory(): Promise<ApiInsightList> {
    return this.api.get<ApiInsightList>('/api/insights/history');
  }

  dismiss(insightId: string): Promise<ApiInsightActionResponse> {
    return this.api.post<ApiInsightActionResponse>(`/api/insights/${insightId}/dismiss`, {});
  }

  complete(insightId: string): Promise<ApiInsightActionResponse> {
    return this.api.post<ApiInsightActionResponse>(`/api/insights/${insightId}/complete`, {});
  }
}

@Injectable({providedIn: 'root'})
export class InsightMapper {
  toInsight(data: ApiInsight): Insight {
    return {
      id: data.id,
      type: data.type,
      category: data.category,
      severity: data.severity,
      title: data.title,
      description: data.description,
      summary: data.summary,
      score: data.score,
      confidence: data.confidence,
      actions: (data.actions || []).map(a => ({
        label: a.label,
        route: a.route ?? undefined,
        command: a.command ?? undefined,
      })),
      tags: data.tags || [],
      capabilities: data.capabilities || ['dashboard', 'arthur'],
      source: data.source,
      status: data.status,
      createdAt: data.created_at,
      expiresAt: data.expires_at ?? undefined,
    };
  }

  toList(data: ApiInsightList): InsightList {
    return {
      insights: (data.insights || []).map(i => this.toInsight(i)),
      total: data.total,
    };
  }

  toActionResult(data: ApiInsightActionResponse): InsightActionResult {
    return {
      success: data.success,
      insightId: data.insight_id,
      status: data.status,
    };
  }
}
