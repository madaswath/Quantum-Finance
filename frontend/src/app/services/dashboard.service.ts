import {Injectable, inject} from '@angular/core';
import {TelemetryService} from '../core/telemetry/telemetry.service';
import {DashboardApi, DashboardMapper} from '../core/api/dashboard.api';
import {
  ArthurInsight,
  DashboardBriefing,
  DashboardSummary,
  DashboardTrends,
  DashboardWidget,
  FinancialHealth,
  MonthlySnapshot,
} from '../core/models/dashboard';
import {DashboardStore} from '../store/dashboard.store';
import {InsightService} from './insight.service';

export type {ArthurInsight, DashboardBriefing, DashboardSummary, FinancialHealth, MonthlySnapshot};

@Injectable({providedIn: 'root'})
export class DashboardService {
  private readonly store = inject(DashboardStore);
  private readonly dashboardApi = inject(DashboardApi);
  private readonly mapper = inject(DashboardMapper);
  private readonly insightService = inject(InsightService);
  private readonly telemetry = inject(TelemetryService);

  readonly briefing = this.store.briefing;
  readonly summary = this.store.summary;
  readonly health = this.store.health;
  readonly trends = this.store.trends;
  readonly widgets = this.store.widgets;
  readonly monthlyReview = this.store.monthlyReview;
  readonly isLoading = this.store.isLoading;
  readonly loadError = this.store.loadError;

  async loadBriefing(): Promise<void> {
    await this.load('briefing', async () => {
      const data = await this.dashboardApi.getBriefing();
      this.briefing.set(this.mapper.toBriefing(data));
    });
  }

  async loadSummary(): Promise<void> {
    await this.load('summary', async () => {
      const data = await this.dashboardApi.getSummary();
      this.summary.set(this.mapper.toSummary(data));
    });
  }

  async loadHealth(): Promise<void> {
    await this.load('health', async () => {
      const data = await this.dashboardApi.getHealth();
      this.health.set(this.mapper.toHealth(data));
    });
  }

  async loadTrends(months = 6): Promise<void> {
    await this.load('trends', async () => {
      const data = await this.dashboardApi.getTrends(months);
      this.trends.set(this.mapper.toTrends(data));
    });
  }

  async loadWidgets(): Promise<void> {
    await this.load('widgets', async () => {
      const data = await this.dashboardApi.getWidgets();
      this.widgets.set(this.mapper.toWidgets(data));
    });
  }

  async loadMonthlyReview(): Promise<void> {
    await this.load('monthly-review', async () => {
      const data = await this.dashboardApi.getMonthlyReview();
      this.monthlyReview.set(this.mapper.toMonthlyReview(data));
    });
  }

  /** Load briefing + health + trends + insights for the overview page */
  async loadOverviewBundle(months = 6): Promise<void> {
    const started = performance.now();
    this.isLoading.set(true);
    this.loadError.set(null);
    try {
      const [briefing, health, trends] = await Promise.all([
        this.dashboardApi.getBriefing(),
        this.dashboardApi.getHealth(),
        this.dashboardApi.getTrends(months),
      ]);
      this.briefing.set(this.mapper.toBriefing(briefing));
      this.health.set(this.mapper.toHealth(health));
      this.trends.set(this.mapper.toTrends(trends));
      await this.insightService.prefetchDashboard();
      this.telemetry.track(
        'dashboard_viewed',
        {},
        'dashboard',
        Math.round(performance.now() - started)
      );
    } catch {
      this.loadError.set('Unable to load your dashboard right now.');
    } finally {
      this.isLoading.set(false);
    }
  }

  clear(): void {
    this.briefing.set(null);
    this.summary.set(null);
    this.health.set(null);
    this.trends.set(null);
    this.widgets.set([]);
    this.monthlyReview.set(null);
    this.loadError.set(null);
  }

  private async load(_key: string, fn: () => Promise<void>): Promise<void> {
    this.isLoading.set(true);
    this.loadError.set(null);
    try {
      await fn();
    } catch {
      this.loadError.set('Unable to load dashboard data right now.');
    } finally {
      this.isLoading.set(false);
    }
  }
}
