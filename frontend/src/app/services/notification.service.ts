import {Injectable, inject} from '@angular/core';
import {EventBusService} from '../core/platform/event-bus.service';
import {NotificationAction, NotificationCategory, ActivityNotification} from '../core/models/notification';
import {NotificationApi, NotificationMapper} from '../core/api/notification.api';
import {NotificationStore} from '../store/notification.store';

@Injectable({providedIn: 'root'})
export class NotificationService {
  private readonly store = inject(NotificationStore);
  private readonly api = inject(NotificationApi);
  private readonly mapper = inject(NotificationMapper);
  private readonly eventBus = inject(EventBusService);

  readonly notifications = this.store.notifications;
  readonly timeline = this.store.timeline;
  readonly summary = this.store.summary;
  readonly isLoading = this.store.isLoading;
  readonly error = this.store.error;
  readonly activeCategory = this.store.activeCategory;
  readonly needsAttention = this.store.needsAttention;
  readonly arthurMessages = this.store.arthurMessages;
  readonly completedActions = this.store.completedActions;
  readonly upcomingEvents = this.store.upcomingEvents;
  readonly systemNotifications = this.store.systemNotifications;
  readonly filteredNotifications = this.store.filteredNotifications;
  readonly unreadCount = this.store.unreadCount;
  readonly criticalCount = this.store.criticalCount;

  setCategory(category: NotificationCategory | 'all'): void {
    this.store.activeCategory.set(category);
  }

  async load(): Promise<void> {
    await this.withLoading(async () => {
      const [list, summary, timeline] = await Promise.all([
        this.api.list(),
        this.api.summary(),
        this.api.timeline(),
      ]);
      this.store.notifications.set(this.mapper.toList(list).notifications);
      this.store.summary.set(this.mapper.toSummary(summary));
      this.store.timeline.set(this.mapper.toTimeline(timeline).entries);
    });
  }

  async refresh(): Promise<void> {
    await this.load();
  }

  async markRead(id: string): Promise<void> {
    await this.api.markRead(id);
    this.store.notifications.update(list =>
      list.map(n => n.id === id ? {...n, isRead: true, status: 'read'} : n)
    );
    this.eventBus.dispatch('Domain', 'NOTIFICATION_READ', {id});
    await this.refreshSummary();
  }

  async pin(id: string): Promise<void> {
    await this.api.pin(id);
    this.store.notifications.update(list =>
      list.map(n => n.id === id ? {...n, isPinned: true, status: 'pinned'} : n)
    );
    this.eventBus.dispatch('Domain', 'NOTIFICATION_PINNED', {id});
    await this.refreshSummary();
  }

  async dismiss(id: string): Promise<void> {
    await this.api.dismiss(id);
    this.store.notifications.update(list => list.filter(n => n.id !== id));
    this.eventBus.dispatch('Domain', 'NOTIFICATION_DISMISSED', {id});
  }

  async complete(id: string): Promise<void> {
    await this.api.complete(id);
    this.store.notifications.update(list => list.filter(n => n.id !== id));
    this.eventBus.dispatch('Domain', 'NOTIFICATION_COMPLETED', {id});
  }

  async executeAction(notification: ActivityNotification, action: NotificationAction): Promise<void> {
    if (action.command) {
      this.eventBus.dispatch('Domain', 'NOTIFICATION_ACTION', {
        notificationId: notification.id,
        command: action.command,
      });
    }
    await this.markRead(notification.id);
  }

  clear(): void {
    this.store.notifications.set([]);
    this.store.timeline.set([]);
    this.store.summary.set({totalNew: 0, criticalCount: 0, unreadCount: 0, pinnedCount: 0});
    this.store.error.set(null);
  }


  private async refreshSummary(): Promise<void> {
    const summary = await this.api.summary();
    this.store.summary.set(this.mapper.toSummary(summary));
  }

  private async withLoading(fn: () => Promise<void>): Promise<void> {
    this.store.isLoading.set(true);
    this.store.error.set(null);
    try {
      await fn();
    } catch {
      this.store.error.set('Unable to load activity center right now.');
    } finally {
      this.store.isLoading.set(false);
    }
  }
}
