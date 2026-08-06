import {computed, Injectable, signal} from '@angular/core';
import {ActivityTimelineEntry, ActivityNotification, NotificationCategory} from '../core/models/notification';

@Injectable({providedIn: 'root'})
export class NotificationStore {
  readonly notifications = signal<ActivityNotification[]>([]);
  readonly timeline = signal<ActivityTimelineEntry[]>([]);
  readonly summary = signal({
    totalNew: 0,
    criticalCount: 0,
    unreadCount: 0,
    pinnedCount: 0,
  });
  readonly isLoading = signal(false);
  readonly error = signal<string | null>(null);
  readonly activeCategory = signal<NotificationCategory | 'all'>('all');

  readonly needsAttention = computed(() =>
    this.notifications().filter(
      n => !n.isRead && n.status === 'active' && (n.severity === 'high' || n.severity === 'medium' || n.severity === 'warning')
    )
  );

  readonly arthurMessages = computed(() =>
    this.notifications().filter(n => n.category === 'Arthur' || n.type === 'arthur_message')
  );

  readonly completedActions = computed(() =>
    this.notifications().filter(n => n.status === 'completed')
  );

  readonly upcomingEvents = computed(() =>
    this.notifications().filter(
      n => n.type === 'subscription_renewal' || n.type === 'bill_due' || n.type === 'goal_reminder'
    )
  );

  readonly systemNotifications = computed(() =>
    this.notifications().filter(n => n.category === 'System' || n.type === 'system')
  );

  readonly filteredNotifications = computed(() => {
    const cat = this.activeCategory();
    if (cat === 'all') return this.notifications();
    return this.notifications().filter(n => n.category === cat);
  });

  readonly unreadCount = computed(() => this.summary().unreadCount);
  readonly criticalCount = computed(() => this.summary().criticalCount);
}
