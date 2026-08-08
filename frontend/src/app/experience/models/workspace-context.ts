import {Insight} from '../../core/models/insight';
import {ActivityNotification, ActivityTimelineEntry} from '../../core/models/notification';

/** PocketFi Experience Framework — workspace identifiers */
export type WorkspaceId =
  | 'dashboard'
  | 'finances'
  | 'portfolio'
  | 'goals'
  | 'arthur'
  | 'reports'
  | 'activity'
  | 'settings'
  | 'admin';

export interface WorkspaceIdentity {
  id: WorkspaceId;
  /** User-facing workspace personality, e.g. "Financial Overview" */
  personality: string;
  /** Answers: where am I? (e.g. "Financial Inbox") */
  tagline?: string;
}

export interface StoryBeat {
  label: string;
  value: string;
}

export interface DashboardStoryModel {
  today: StoryBeat;
  risk: StoryBeat;
  opportunity: StoryBeat;
}

export interface ExecutiveHeroModel {
  greeting: string;
  userName: string;
  narrative: string;
  healthScore?: number;
  netWorth?: number;
  netWorthChange?: {direction: 'up' | 'down' | 'flat'; amount: number};
  netWorthChangePercent?: number;
  savingsRate?: number;
  focus?: {label: string; value: string};
  recommendation?: {label: string; description: string};
  /** Tier 3 — Arthur fiduciary voice (max 120 chars) */
  arthurInsight?: string;
  /** 3-question briefing: Today → Risk → Opportunity */
  story?: DashboardStoryModel;
  /** Workspace-specific hero focal metric (overrides net worth display) */
  primaryMetric?: {
    label: string;
    value: string;
    hint?: string;
    changeBadge?: string;
    changeDirection?: 'up' | 'down' | 'flat';
  };
  loading?: boolean;
}

/** Answers: what changed? */
export interface WorkspaceStatus {
  label: string;
  severity: 'success' | 'warning' | 'danger' | 'neutral';
  summary: string;
  changedSince?: string;
}

export interface HealthMetric {
  key: string;
  label: string;
  value: string;
  hint?: string;
  trend?: 'up' | 'down' | 'flat';
  trendLabel?: string;
  icon?: string;
  valueClass?: string;
}

export interface WorkspaceAction {
  id: string;
  label: string;
  icon?: string;
  route?: string;
  command?: string;
  variant?: 'primary' | 'secondary' | 'ghost';
}

export interface WorkspaceTab {
  id: string;
  label: string;
  icon?: string;
  route?: string;
  badge?: number;
}

export interface WorkspaceWidget {
  id: string;
  type: string;
  title: string;
  enabled: boolean;
  order: number;
}

export interface RelatedModule {
  id: WorkspaceId;
  label: string;
  route: string;
  icon: string;
  description?: string;
}

export interface WorkspaceEmptyState {
  title: string;
  message: string;
  emoji?: string;
  actionLabel?: string;
  actionRoute?: string;
}

export interface WorkspaceLoadingState {
  loading: boolean;
  message?: string;
  skeleton?: 'hero' | 'full' | 'content';
}

export interface WorkspacePermissions {
  canEdit: boolean;
  canExport: boolean;
  canAutomate: boolean;
}

export interface WorkspacePersonalization {
  density: 'comfortable' | 'compact';
  expertise: 'beginner' | 'investor' | 'business' | 'student';
  hiddenSections: string[];
}

/**
 * Universal workspace contract — every financial workspace implements this.
 * Orchestrators build context; PageShell renders it.
 */
export interface WorkspaceContext {
  identity: WorkspaceIdentity;
  title: string;
  subtitle: string;
  hero: ExecutiveHeroModel;
  status: WorkspaceStatus;
  metrics: HealthMetric[];
  actions: WorkspaceAction[];
  tabs: WorkspaceTab[];
  widgets: WorkspaceWidget[];
  insights: Insight[];
  timeline: ActivityTimelineEntry[];
  activity: ActivityNotification[];
  relatedModules: RelatedModule[];
  personalization: WorkspacePersonalization;
  emptyState?: WorkspaceEmptyState;
  loadingState: WorkspaceLoadingState;
  permissions: WorkspacePermissions;
}

/** @deprecated Use identity.id — kept for transitional access */
export function workspaceId(ctx: WorkspaceContext): WorkspaceId {
  return ctx.identity.id;
}
