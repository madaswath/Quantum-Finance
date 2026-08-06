import {Injectable, inject} from '@angular/core';
import {ApiClient} from './api-client';
import {
  ActivityTimeline,
  ActivityNotification,
  NotificationActionResult,
  NotificationList,
  NotificationSummary,
} from '../models/notification';

interface ApiNotificationAction {
  label: string;
  route?: string | null;
  command?: string | null;
}

interface ApiNotification {
  id: string;
  type: ActivityNotification['type'];
  category: ActivityNotification['category'];
  severity: ActivityNotification['severity'];
  title: string;
  message: string;
  summary: string;
  created_at: string;
  expires_at?: string | null;
  is_read: boolean;
  is_pinned: boolean;
  source: ActivityNotification['source'];
  source_id?: string | null;
  actions: ApiNotificationAction[];
  deep_link?: string | null;
  status: ActivityNotification['status'];
}

interface ApiNotificationList {
  notifications: ApiNotification[];
  total: number;
}

interface ApiSummary {
  total_new: number;
  critical_count: number;
  unread_count: number;
  pinned_count: number;
}

interface ApiTimelineEntry {
  id: string;
  label: string;
  detail: string;
  when: ActivityTimeline['entries'][0]['when'];
  when_label: string;
  icon: string;
  category: ActivityNotification['category'];
  deep_link?: string | null;
  created_at: string;
}

interface ApiTimeline {
  entries: ApiTimelineEntry[];
  total: number;
}

interface ApiActionResponse {
  success: boolean;
  notification_id: string;
  status: ActivityNotification['status'];
}

@Injectable({providedIn: 'root'})
export class NotificationApi {
  private readonly api = inject(ApiClient);

  list(): Promise<ApiNotificationList> {
    return this.api.get<ApiNotificationList>('/api/notifications');
  }

  summary(): Promise<ApiSummary> {
    return this.api.get<ApiSummary>('/api/notifications/summary');
  }

  timeline(): Promise<ApiTimeline> {
    return this.api.get<ApiTimeline>('/api/notifications/timeline');
  }

  markRead(id: string): Promise<ApiActionResponse> {
    return this.api.post<ApiActionResponse>(`/api/notifications/${id}/read`, {});
  }

  pin(id: string): Promise<ApiActionResponse> {
    return this.api.post<ApiActionResponse>(`/api/notifications/${id}/pin`, {});
  }

  dismiss(id: string): Promise<ApiActionResponse> {
    return this.api.post<ApiActionResponse>(`/api/notifications/${id}/dismiss`, {});
  }

  complete(id: string): Promise<ApiActionResponse> {
    return this.api.post<ApiActionResponse>(`/api/notifications/${id}/complete`, {});
  }
}

@Injectable({providedIn: 'root'})
export class NotificationMapper {
  toNotification(data: ApiNotification): ActivityNotification {
    return {
      id: data.id,
      type: data.type,
      category: data.category,
      severity: data.severity,
      title: data.title,
      message: data.message,
      summary: data.summary || '',
      createdAt: data.created_at,
      expiresAt: data.expires_at ?? undefined,
      isRead: data.is_read,
      isPinned: data.is_pinned,
      source: data.source,
      sourceId: data.source_id ?? undefined,
      actions: (data.actions || []).map(a => ({
        label: a.label,
        route: a.route ?? undefined,
        command: a.command ?? undefined,
      })),
      deepLink: data.deep_link ?? undefined,
      status: data.status,
    };
  }

  toList(data: ApiNotificationList): NotificationList {
    return {
      notifications: (data.notifications || []).map(n => this.toNotification(n)),
      total: data.total,
    };
  }

  toSummary(data: ApiSummary): NotificationSummary {
    return {
      totalNew: data.total_new,
      criticalCount: data.critical_count,
      unreadCount: data.unread_count,
      pinnedCount: data.pinned_count,
    };
  }

  toTimeline(data: ApiTimeline): ActivityTimeline {
    return {
      entries: (data.entries || []).map(e => ({
        id: e.id,
        label: e.label,
        detail: e.detail,
        when: e.when,
        whenLabel: e.when_label,
        icon: e.icon,
        category: e.category,
        deepLink: e.deep_link ?? undefined,
        createdAt: e.created_at,
      })),
      total: data.total,
    };
  }

  toActionResult(data: ApiActionResponse): NotificationActionResult {
    return {
      success: data.success,
      notificationId: data.notification_id,
      status: data.status,
    };
  }
}
