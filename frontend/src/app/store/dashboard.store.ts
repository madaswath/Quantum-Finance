import {Injectable, signal} from '@angular/core';
import {
  DashboardBriefing,
  DashboardSummary,
  DashboardTrends,
  DashboardWidget,
  FinancialHealth,
  MonthlySnapshot,
} from '../core/models/dashboard';

@Injectable({providedIn: 'root'})
export class DashboardStore {
  readonly briefing = signal<DashboardBriefing | null>(null);
  readonly summary = signal<DashboardSummary | null>(null);
  readonly health = signal<FinancialHealth | null>(null);
  readonly trends = signal<DashboardTrends | null>(null);
  readonly widgets = signal<DashboardWidget[]>([]);
  readonly monthlyReview = signal<MonthlySnapshot | null>(null);
  readonly isLoading = signal(false);
  readonly loadError = signal<string | null>(null);
}
