import { Injectable, inject, signal } from '@angular/core';
import { AuthService } from './auth.service';

export interface ArthurInsight {
  id: string;
  title: string;
  message: string;
  severity: 'info' | 'warning' | 'success';
  actionLabel?: string;
  actionRoute?: string;
}

export interface DashboardBriefing {
  greeting: string;
  userName: string;
  netWorth: number;
  netWorthChangeMonth: number;
  netWorthChangeDirection: 'up' | 'down' | 'flat';
  savingsRate: number;
  primaryGoalName?: string;
  primaryGoalProgress?: number;
  arthurInsightCount: number;
  potentialMonthlySavings: number;
  insights: ArthurInsight[];
  todaySpent: number;
  remainingBudget: number;
}

@Injectable({
  providedIn: 'root',
})
export class DashboardService {
  private authService = inject(AuthService);

  briefing = signal<DashboardBriefing | null>(null);
  isLoading = signal(false);
  loadError = signal<string | null>(null);

  async loadBriefing(): Promise<void> {
    const token = this.authService.token();
    if (!token) return;

    this.isLoading.set(true);
    this.loadError.set(null);

    try {
      const res = await fetch(this.authService.getApiUrl('/api/dashboard/briefing'), {
        headers: { Authorization: `Bearer ${token}` },
      });

      if (!res.ok) {
        if (res.status === 401 || res.status === 403) {
          this.authService.logout();
        }
        this.loadError.set('Unable to load your briefing right now.');
        return;
      }

      const data = await res.json();
      this.briefing.set({
        greeting: data.greeting,
        userName: data.user_name,
        netWorth: Number(data.net_worth),
        netWorthChangeMonth: Number(data.net_worth_change_month),
        netWorthChangeDirection: data.net_worth_change_direction,
        savingsRate: Number(data.savings_rate),
        primaryGoalName: data.primary_goal_name ?? undefined,
        primaryGoalProgress: data.primary_goal_progress ?? undefined,
        arthurInsightCount: data.arthur_insight_count,
        potentialMonthlySavings: Number(data.potential_monthly_savings),
        insights: (data.insights || []).map((insight: any) => ({
          id: insight.id,
          title: insight.title,
          message: insight.message,
          severity: insight.severity,
          actionLabel: insight.action_label ?? undefined,
          actionRoute: insight.action_route ?? undefined,
        })),
        todaySpent: Number(data.today_spent),
        remainingBudget: Number(data.remaining_budget),
      });
    } catch {
      this.loadError.set('Network error while loading briefing.');
    } finally {
      this.isLoading.set(false);
    }
  }

  clear() {
    this.briefing.set(null);
    this.loadError.set(null);
  }
}
