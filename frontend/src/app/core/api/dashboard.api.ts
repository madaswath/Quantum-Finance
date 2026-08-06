import {Injectable, inject} from '@angular/core';
import {ApiClient} from './api-client';
import {
  CashFlowPoint,
  DashboardBriefing,
  DashboardSummary,
  DashboardTrends,
  DashboardWidget,
  FinancialHealth,
  MonthlySnapshot,
  NetWorthPoint,
  DashboardRecommendation,
} from '../models/dashboard';

interface ApiRecommendation {
  id: string;
  title: string;
  message: string;
  severity: 'info' | 'warning' | 'success';
  action_label?: string | null;
  action_route?: string | null;
}

interface ApiBriefing {
  greeting: string;
  user_name: string;
  health_score: number;
  net_worth: number;
  change: number;
  change_direction: 'up' | 'down' | 'flat';
  savings_rate: number;
  highlights: string[];
  recommendations: ApiRecommendation[];
  insights: ApiRecommendation[];
  today_spent: number;
  remaining_budget: number;
  primary_goal_name?: string | null;
  primary_goal_progress?: number | null;
  potential_monthly_savings: number;
}

interface ApiSummary {
  net_worth: number;
  total_assets: number;
  total_liabilities: number;
  monthly_income: number;
  monthly_expenses: number;
  monthly_savings: number;
  savings_rate: number;
  transaction_count: number;
  goal_count: number;
}

interface ApiHealth {
  score: number;
  dimensions: Array<{
    key: string;
    label: string;
    score: number;
    icon: string;
    hint: string;
  }>;
}

interface ApiTrends {
  net_worth: Array<{label: string; value: number}>;
  cash_flow: Array<{label: string; income: number; expense: number}>;
  months: number;
}

interface ApiMonthlyReview {
  label: string;
  income: number;
  expenses: number;
  savings: number;
  savings_rate: number;
  transaction_count: number;
  top_expense_category?: string | null;
  top_expense_amount?: number | null;
  ai_summary: string;
}

interface ApiWidgets {
  widgets: Array<{
    id: string;
    type: DashboardWidget['type'];
    title: string;
    enabled: boolean;
    order: number;
    config: Record<string, unknown>;
  }>;
}

@Injectable({providedIn: 'root'})
export class DashboardApi {
  private readonly api = inject(ApiClient);

  getSummary(): Promise<ApiSummary> {
    return this.api.get<ApiSummary>('/api/dashboard/summary');
  }

  getBriefing(): Promise<ApiBriefing> {
    return this.api.get<ApiBriefing>('/api/dashboard/briefing');
  }

  getHealth(): Promise<ApiHealth> {
    return this.api.get<ApiHealth>('/api/dashboard/health');
  }

  getTrends(months = 6): Promise<ApiTrends> {
    return this.api.get<ApiTrends>(`/api/dashboard/trends?months=${months}`);
  }

  getWidgets(): Promise<ApiWidgets> {
    return this.api.get<ApiWidgets>('/api/dashboard/widgets');
  }

  getMonthlyReview(): Promise<ApiMonthlyReview> {
    return this.api.get<ApiMonthlyReview>('/api/dashboard/monthly-review');
  }
}

@Injectable({providedIn: 'root'})
export class DashboardMapper {
  toRecommendation(item: ApiRecommendation): DashboardRecommendation {
    return {
      id: item.id,
      title: item.title,
      message: item.message,
      severity: item.severity,
      actionLabel: item.action_label ?? undefined,
      actionRoute: item.action_route ?? undefined,
    };
  }

  toBriefing(data: ApiBriefing): DashboardBriefing {
    const insights = (data.insights || []).map(i => this.toRecommendation(i));
    return {
      greeting: data.greeting,
      userName: data.user_name,
      healthScore: data.health_score,
      netWorth: Number(data.net_worth),
      netWorthChangeMonth: Number(data.change),
      netWorthChangeDirection: data.change_direction,
      savingsRate: Number(data.savings_rate),
      highlights: data.highlights || [],
      recommendations: (data.recommendations || []).map(i => this.toRecommendation(i)),
      insights,
      todaySpent: Number(data.today_spent),
      remainingBudget: Number(data.remaining_budget),
      primaryGoalName: data.primary_goal_name ?? undefined,
      primaryGoalProgress: data.primary_goal_progress ?? undefined,
      potentialMonthlySavings: Number(data.potential_monthly_savings),
      arthurInsightCount: insights.length,
    };
  }

  toSummary(data: ApiSummary): DashboardSummary {
    return {
      netWorth: Number(data.net_worth),
      totalAssets: Number(data.total_assets),
      totalLiabilities: Number(data.total_liabilities),
      monthlyIncome: Number(data.monthly_income),
      monthlyExpenses: Number(data.monthly_expenses),
      monthlySavings: Number(data.monthly_savings),
      savingsRate: Number(data.savings_rate),
      transactionCount: data.transaction_count,
      goalCount: data.goal_count,
    };
  }

  toHealth(data: ApiHealth): FinancialHealth {
    return {
      score: data.score,
      dimensions: data.dimensions.map(d => ({
        key: d.key,
        label: d.label,
        score: d.score,
        icon: d.icon,
        hint: d.hint,
      })),
    };
  }

  toTrends(data: ApiTrends): DashboardTrends {
    return {
      netWorth: data.net_worth.map((p): NetWorthPoint => ({label: p.label, value: Number(p.value)})),
      cashFlow: data.cash_flow.map((p): CashFlowPoint => ({
        label: p.label,
        income: Number(p.income),
        expense: Number(p.expense),
      })),
      months: data.months,
    };
  }

  toMonthlyReview(data: ApiMonthlyReview): MonthlySnapshot {
    return {
      label: data.label,
      income: Number(data.income),
      expenses: Number(data.expenses),
      savings: Number(data.savings),
      savingsRate: Number(data.savings_rate),
      transactionCount: data.transaction_count,
      topExpenseCategory: data.top_expense_category ?? undefined,
      topExpenseAmount: data.top_expense_amount != null ? Number(data.top_expense_amount) : undefined,
      aiSummary: data.ai_summary,
    };
  }

  toWidgets(data: ApiWidgets): DashboardWidget[] {
    return data.widgets.map(w => ({
      id: w.id,
      type: w.type,
      title: w.title,
      enabled: w.enabled,
      order: w.order,
      config: w.config || {},
    }));
  }
}
