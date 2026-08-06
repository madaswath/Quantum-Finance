import {computed, Injectable, signal} from '@angular/core';
import {Insight, InsightCapability} from '../core/models/insight';

@Injectable({providedIn: 'root'})
export class InsightStore {
  readonly insights = signal<Insight[]>([]);
  readonly highPriority = signal<Insight[]>([]);
  readonly history = signal<Insight[]>([]);
  readonly isLoading = signal(false);
  readonly error = signal<string | null>(null);

  readonly criticalInsights = computed(() =>
    this.insights().filter(i => i.severity === 'high' || i.severity === 'medium' || i.severity === 'warning')
  );

  readonly budgetInsights = computed(() =>
    this.insights().filter(i => i.category === 'Budget')
  );

  readonly goalInsights = computed(() =>
    this.insights().filter(i => i.category === 'Goal')
  );

  readonly portfolioInsights = computed(() =>
    this.insights().filter(i => i.category === 'Portfolio')
  );

  readonly dashboardInsights = computed(() =>
    this.filterByCapability(this.insights(), 'dashboard')
  );

  readonly arthurInsights = computed(() =>
    this.filterByCapability(this.insights(), 'arthur')
  );

  readonly notificationInsights = computed(() =>
    this.filterByCapability(this.insights(), 'notification')
  );

  readonly mobileInsights = computed(() =>
    this.filterByCapability(this.insights(), 'mobile')
  );

  readonly unreadCount = computed(() => this.criticalInsights().length);

  private filterByCapability(insights: Insight[], capability: InsightCapability): Insight[] {
    return insights.filter(i => i.capabilities.includes(capability));
  }
}
