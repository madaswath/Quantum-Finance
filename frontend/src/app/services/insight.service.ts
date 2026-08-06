import {Injectable, inject} from '@angular/core';
import {EventBusService} from '../core/platform/event-bus.service';
import {InsightApi, InsightMapper} from '../core/api/insight.api';
import {Insight, InsightCapability} from '../core/models/insight';
import {
  rankInsights,
  WORKSPACE_INSIGHT_CONFIG,
} from '../experience/models/workspace-insight-config';
import {WorkspaceId} from '../experience/models/workspace-context';
import {InsightStore} from '../store/insight.store';

@Injectable({providedIn: 'root'})
export class InsightService {
  private readonly store = inject(InsightStore);
  private readonly api = inject(InsightApi);
  private readonly mapper = inject(InsightMapper);
  private readonly eventBus = inject(EventBusService);

  readonly insights = this.store.insights;
  readonly highPriority = this.store.highPriority;
  readonly history = this.store.history;
  readonly isLoading = this.store.isLoading;
  readonly error = this.store.error;
  readonly criticalInsights = this.store.criticalInsights;
  readonly budgetInsights = this.store.budgetInsights;
  readonly goalInsights = this.store.goalInsights;
  readonly portfolioInsights = this.store.portfolioInsights;
  readonly dashboardInsights = this.store.dashboardInsights;
  readonly arthurInsights = this.store.arthurInsights;
  readonly notificationInsights = this.store.notificationInsights;
  readonly mobileInsights = this.store.mobileInsights;
  readonly unreadCount = this.store.unreadCount;

  async load(): Promise<void> {
    await this.withLoading(async () => {
      const data = await this.api.getInsights();
      this.store.insights.set(this.mapper.toList(data).insights);
    });
  }

  async loadHighPriority(limit = 5): Promise<void> {
    await this.withLoading(async () => {
      const data = await this.api.getHighPriority(limit);
      this.store.highPriority.set(this.mapper.toList(data).insights);
    });
  }

  async loadHistory(): Promise<void> {
    await this.withLoading(async () => {
      const data = await this.api.getHistory();
      this.store.history.set(this.mapper.toList(data).insights);
    });
  }

  async dismiss(insightId: string): Promise<void> {
    await this.api.dismiss(insightId);
    this.store.insights.update(list => list.filter(i => i.id !== insightId));
    this.store.highPriority.update(list => list.filter(i => i.id !== insightId));
    this.eventBus.dispatch('Domain', 'INSIGHT_DISMISSED', {insightId});
  }

  async complete(insightId: string): Promise<void> {
    await this.api.complete(insightId);
    this.store.insights.update(list => list.filter(i => i.id !== insightId));
    this.store.highPriority.update(list => list.filter(i => i.id !== insightId));
    this.eventBus.dispatch('Domain', 'INSIGHT_COMPLETED', {insightId});
  }

  async refresh(): Promise<void> {
    await Promise.all([this.load(), this.loadHighPriority()]);
  }

  /** Prefetch insights alongside dashboard overview bundle */
  async prefetchDashboard(): Promise<void> {
    this.store.isLoading.set(true);
    this.store.error.set(null);
    try {
      const [all, priority] = await Promise.all([
        this.api.getInsights(),
        this.api.getHighPriority(5),
      ]);
      this.store.insights.set(this.mapper.toList(all).insights);
      this.store.highPriority.set(this.mapper.toList(priority).insights);
    } catch {
      this.store.error.set('Unable to load insights right now.');
    } finally {
      this.store.isLoading.set(false);
    }
  }

  forCapability(capability: InsightCapability): Insight[] {
    return this.insights().filter(i => i.capabilities.includes(capability));
  }

  /**
   * Workspace-scoped insight feed: workspace → capability → category → severity → score.
   */
  forWorkspace(workspace: WorkspaceId): Insight[] {
    const config = WORKSPACE_INSIGHT_CONFIG[workspace];
    let list = this.insights();

    if (config.capabilities?.length) {
      list = list.filter(i => config.capabilities!.some(c => i.capabilities.includes(c)));
    }
    if (config.categories?.length) {
      list = list.filter(i => config.categories!.includes(i.category));
    }

    return rankInsights(list);
  }

  clear(): void {
    this.store.insights.set([]);
    this.store.highPriority.set([]);
    this.store.history.set([]);
    this.store.error.set(null);
  }

  private async withLoading(fn: () => Promise<void>): Promise<void> {
    this.store.isLoading.set(true);
    this.store.error.set(null);
    try {
      await fn();
    } catch {
      this.store.error.set('Unable to load insights right now.');
    } finally {
      this.store.isLoading.set(false);
    }
  }
}
