import {computed, inject, Injectable} from '@angular/core';
import {DashboardBriefing, DashboardWidget} from '../../core/models/dashboard';
import {Insight} from '../../core/models/insight';
import {
  ExecutiveHeroModel,
  HealthMetric,
  WorkspaceAction,
  WorkspaceContext,
  WorkspaceStatus,
  WorkspaceWidget,
} from '../../experience/models/workspace-context';
import {WORKSPACE_PERSONALITIES} from '../../experience/models/workspace-personalities';
import {WorkspaceRegistryService} from '../registry/workspace.registry';
import {DashboardService} from '../../services/dashboard.service';
import {InsightService} from '../../services/insight.service';
import {NotificationService} from '../../services/notification.service';
import {WorkspaceOrchestrator} from '../workspace.orchestrator';

const PERSONALITY = WORKSPACE_PERSONALITIES.dashboard;

/**
 * Financial Overview workspace — reference orchestrator for all workspaces.
 * Answers: where am I → what changed → what needs action → what tools.
 */
@Injectable({providedIn: 'root'})
export class DashboardWorkspace implements WorkspaceOrchestrator {
  private readonly dashboardService = inject(DashboardService);
  private readonly insightService = inject(InsightService);
  private readonly notificationService = inject(NotificationService);
  private readonly registry = inject(WorkspaceRegistryService);

  readonly context = computed<WorkspaceContext>(() => {
    const briefing = this.dashboardService.briefing();
    const loading = this.dashboardService.isLoading() && !briefing;
    const insights = this.insightService.forWorkspace('dashboard');
    const highPriority = this.insightService.highPriority();

    return {
      identity: {
        id: 'dashboard',
        personality: PERSONALITY.personality,
        tagline: PERSONALITY.tagline,
      },
      title: 'Overview',
      subtitle: 'Your financial briefing — what changed, what needs attention, what to do next',
      hero: this.buildHero(briefing, loading, insights),
      status: this.buildStatus(briefing, highPriority),
      metrics: this.buildMetrics(briefing),
      actions: this.buildActions(),
      tabs: [],
      widgets: this.buildWidgets(),
      insights: highPriority.length > 0 ? highPriority : insights.slice(0, 5),
      timeline: this.notificationService.timeline().slice(0, 6),
      activity: this.notificationService.notifications().slice(0, 5),
      relatedModules: this.registry.relatedModules('dashboard'),
      personalization: {
        density: 'comfortable',
        expertise: 'beginner',
        hiddenSections: [],
      },
      loadingState: {
        loading,
        skeleton: loading ? 'hero' : undefined,
        message: loading ? 'Preparing your financial overview…' : undefined,
      },
      permissions: {
        canEdit: true,
        canExport: true,
        canAutomate: true,
      },
    };
  });

  private buildHero(
    briefing: DashboardBriefing | null,
    loading: boolean,
    insights: Insight[]
  ): ExecutiveHeroModel {
    if (loading || !briefing) {
      return {greeting: 'Hello', userName: '', narrative: '', loading: true};
    }

    const topInsight = insights[0] ?? this.insightService.highPriority()[0];

    return {
      greeting: briefing.greeting,
      userName: briefing.userName,
      narrative: this.buildNarrative(briefing),
      healthScore: briefing.healthScore,
      netWorth: briefing.netWorth,
      netWorthChange: {
        direction: briefing.netWorthChangeDirection,
        amount: briefing.netWorthChangeMonth,
      },
      savingsRate: briefing.savingsRate,
      focus: briefing.primaryGoalName
        ? {label: briefing.primaryGoalName, value: `${briefing.primaryGoalProgress ?? 0}%`}
        : undefined,
      recommendation: topInsight
        ? {label: 'Primary Recommendation', description: topInsight.title}
        : undefined,
      loading: false,
    };
  }

  private buildStatus(briefing: DashboardBriefing | null, highPriority: Insight[]): WorkspaceStatus {
    const attentionCount = highPriority.length || this.insightService.unreadCount();

    if (!briefing) {
      return {label: 'Loading', severity: 'neutral', summary: 'Fetching your financial snapshot…'};
    }

    if (attentionCount > 0) {
      return {
        label: 'Needs Attention',
        severity: 'warning',
        summary: `${attentionCount} item${attentionCount === 1 ? '' : 's'} require your action`,
        changedSince: 'today',
      };
    }

    if (briefing.netWorthChangeDirection === 'up') {
      return {
        label: 'Improving',
        severity: 'success',
        summary: `Net worth up ₹${this.formatCompact(briefing.netWorthChangeMonth)} this month`,
        changedSince: 'this month',
      };
    }

    if (briefing.netWorthChangeDirection === 'down') {
      return {
        label: 'Review Recommended',
        severity: 'danger',
        summary: `Net worth down ₹${this.formatCompact(briefing.netWorthChangeMonth)} this month`,
        changedSince: 'this month',
      };
    }

    return {
      label: 'Stable',
      severity: 'success',
      summary: 'Your finances are holding steady',
      changedSince: 'this week',
    };
  }

  private buildNarrative(briefing: DashboardBriefing): string {
    const parts: string[] = [];

    if (briefing.netWorthChangeDirection === 'up') {
      parts.push('Your finances improved this month.');
    } else if (briefing.netWorthChangeDirection === 'down') {
      parts.push('Your finances need attention this month.');
    } else {
      parts.push('Your finances are holding steady.');
    }

    if (briefing.highlights.length > 0) {
      parts.push(briefing.highlights[0]);
    }

    return parts.join(' ');
  }

  private buildMetrics(briefing: DashboardBriefing | null): HealthMetric[] {
    if (!briefing) return [];

    return [
      {
        key: 'health',
        label: 'Health',
        value: String(briefing.healthScore),
        icon: 'favorite_border',
        valueClass: 'text-cyan-400',
      },
      {
        key: 'savings',
        label: 'Savings',
        value: `${briefing.savingsRate}%`,
        icon: 'percent',
        valueClass: 'text-emerald-400',
      },
      {
        key: 'net-worth',
        label: 'Net Worth',
        value: `₹${this.formatCompact(briefing.netWorth)}`,
        icon: 'account_balance_wallet',
        trend: briefing.netWorthChangeDirection === 'flat' ? undefined : briefing.netWorthChangeDirection,
        trendLabel:
          briefing.netWorthChangeDirection !== 'flat'
            ? `₹${this.formatCompact(briefing.netWorthChangeMonth)}`
            : undefined,
      },
      {
        key: 'budget',
        label: 'Budget Left',
        value: `₹${briefing.remainingBudget.toLocaleString('en-IN')}`,
        hint: `₹${briefing.todaySpent.toLocaleString('en-IN')} spent today`,
        icon: 'savings',
      },
    ];
  }

  private buildActions(): WorkspaceAction[] {
    return [
      {id: 'add-expense', label: 'Add Expense', icon: 'remove_circle_outline', route: '/finances', variant: 'primary'},
      {id: 'view-activity', label: 'Activity', icon: 'notifications', route: '/activity'},
      {id: 'ask-arthur', label: 'Ask Arthur', icon: 'smart_toy', route: '/arthur'},
      {id: 'monthly-review', label: 'Monthly Review', icon: 'summarize', route: '/dashboard'},
    ];
  }

  private buildWidgets(): WorkspaceWidget[] {
    const widgets = this.dashboardService.widgets() ?? [];
    return widgets.map((w: DashboardWidget) => ({
      id: w.id,
      type: w.type,
      title: w.title,
      enabled: w.enabled,
      order: w.order,
    }));
  }

  private formatCompact(value: number): string {
    if (value >= 100000) return `${(value / 100000).toFixed(1)}L`;
    return value.toLocaleString('en-IN');
  }
}
