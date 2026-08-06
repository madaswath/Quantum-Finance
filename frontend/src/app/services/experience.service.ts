import {effect, inject, Injectable} from '@angular/core';
import {EventBusService} from '../core/platform/event-bus.service';
import {ArthurWorkspaceService} from './arthur-workspace.service';
import {DashboardService} from './dashboard.service';
import {InsightService} from './insight.service';
import {NotificationService} from './notification.service';

/**
 * Coordinates cross-feature refreshes when domain events fire.
 * Stores stay focused on state; ExperienceService handles orchestration.
 */
@Injectable({providedIn: 'root'})
export class ExperienceService {
  private readonly eventBus = inject(EventBusService);
  private readonly notificationService = inject(NotificationService);
  private readonly insightService = inject(InsightService);
  private readonly dashboardService = inject(DashboardService);
  private readonly arthurWorkspaceService = inject(ArthurWorkspaceService);

  constructor() {
    effect(() => {
      const event = this.eventBus.latestEvent();
      if (!event) return;
      void this.handleEvent(event.type, event.payload);
    });
  }

  async refreshAll(): Promise<void> {
    await Promise.all([
      this.notificationService.load(),
      this.insightService.prefetchDashboard(),
      this.dashboardService.loadBriefing(),
      this.arthurWorkspaceService.load(),
    ]);
  }

  private async handleEvent(type: string, _payload: unknown): Promise<void> {
    if (
      type === 'NOTIFICATION_DISMISSED' ||
      type === 'NOTIFICATION_COMPLETED' ||
      type === 'INSIGHT_DISMISSED' ||
      type === 'INSIGHT_COMPLETED'
    ) {
      await this.refreshDomains(['notifications', 'insights', 'dashboard', 'arthur']);
      return;
    }

    if (type === 'NOTIFICATION_READ' || type === 'NOTIFICATION_PINNED') {
      await this.notificationService.refresh();
      return;
    }

    if (type.startsWith('COMMAND_SUCCESS_')) {
      await this.refreshDomains(['notifications', 'insights', 'dashboard', 'arthur']);
    }
  }

  private async refreshDomains(domains: string[]): Promise<void> {
    const tasks: Promise<void>[] = [];
    if (domains.includes('notifications')) tasks.push(this.notificationService.refresh());
    if (domains.includes('insights')) tasks.push(this.insightService.prefetchDashboard());
    if (domains.includes('dashboard')) tasks.push(this.dashboardService.loadBriefing());
    if (domains.includes('arthur')) tasks.push(this.arthurWorkspaceService.refresh());
    await Promise.all(tasks);
  }
}
