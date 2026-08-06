export type NotificationCategory =
  | 'Financial'
  | 'Arthur'
  | 'Goals'
  | 'Budget'
  | 'Portfolio'
  | 'Subscription'
  | 'Bills'
  | 'Security'
  | 'System';

export type NotificationSeverity =
  | 'low'
  | 'medium'
  | 'high'
  | 'info'
  | 'warning'
  | 'success';

export type NotificationType =
  | 'insight'
  | 'arthur_message'
  | 'goal_reminder'
  | 'budget_alert'
  | 'subscription_renewal'
  | 'bill_due'
  | 'system'
  | 'command_result';

export type NotificationSource = 'insight' | 'arthur' | 'goal' | 'subscription' | 'system' | 'command';

export type NotificationStatus = 'active' | 'read' | 'dismissed' | 'completed' | 'pinned';

export interface NotificationAction {
  label: string;
  route?: string;
  command?: string;
}

/** Financial activity notification — not the DOM Notification API */
export interface ActivityNotification {
  id: string;
  type: NotificationType;
  category: NotificationCategory;
  severity: NotificationSeverity;
  title: string;
  message: string;
  summary: string;
  createdAt: string;
  expiresAt?: string;
  isRead: boolean;
  isPinned: boolean;
  source: NotificationSource;
  sourceId?: string;
  actions: NotificationAction[];
  deepLink?: string;
  status: NotificationStatus;
}

export interface NotificationList {
  notifications: ActivityNotification[];
  total: number;
}

export interface NotificationSummary {
  totalNew: number;
  criticalCount: number;
  unreadCount: number;
  pinnedCount: number;
}

export type ActivityWhen = 'today' | 'yesterday' | 'last_week' | 'older';

export interface ActivityTimelineEntry {
  id: string;
  label: string;
  detail: string;
  when: ActivityWhen;
  whenLabel: string;
  icon: string;
  category: NotificationCategory;
  deepLink?: string;
  createdAt: string;
}

export interface ActivityTimeline {
  entries: ActivityTimelineEntry[];
  total: number;
}

export interface NotificationActionResult {
  success: boolean;
  notificationId: string;
  status: NotificationStatus;
}
