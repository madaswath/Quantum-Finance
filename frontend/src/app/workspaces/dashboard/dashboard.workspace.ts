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
  DashboardStoryModel,
} from '../../experience/models/workspace-context';
import {WORKSPACE_PERSONALITIES} from '../../experience/models/workspace-personalities';
import {formatArthurInsight} from '../../experience/arthur/arthur-insight.util';
import {WorkspaceRegistryService} from '../registry/workspace.registry';
import {DashboardService} from '../../services/dashboard.service';
import {InsightService} from '../../services/insight.service';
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
      subtitle: 'Your 60-second briefing — net worth, cashflow, and your next best action',
      hero: this.buildHero(briefing, loading, insights),
      status: this.buildStatus(briefing),
      metrics: this.buildMetrics(briefing),
      actions: this.buildActions(),
      tabs: [],
      widgets: this.buildWidgets(),
      insights: highPriority.length > 0 ? highPriority : insights.slice(0, 5),
      timeline: [],
      activity: [],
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
    const priorNetWorth = briefing.netWorth - briefing.netWorthChangeMonth;
    const changePercent =
      priorNetWorth > 0 ? (briefing.netWorthChangeMonth / priorNetWorth) * 100 : 0;

    return {
      greeting: briefing.greeting,
      userName: briefing.userName,
      narrative: '',
      healthScore: briefing.healthScore,
      netWorth: briefing.netWorth,
      netWorthChange: {
        direction: briefing.netWorthChangeDirection,
        amount: briefing.netWorthChangeMonth,
      },
      netWorthChangePercent: changePercent,
      arthurInsight: formatArthurInsight(topInsight, this.defaultArthurInsight(briefing)),
      story: this.buildStory(briefing, topInsight),
      loading: false,
    };
  }

  private defaultArthurInsight(briefing: DashboardBriefing): string {
    if (briefing.netWorthChangeDirection === 'up') {
      return `You saved ${briefing.savingsRate}% this month. Net worth reached ₹${this.formatCompact(briefing.netWorth)}.`;
    }
    return 'Import transactions or connect accounts to unlock your daily briefing.';
  }

  private buildStory(briefing: DashboardBriefing, topInsight?: Insight): DashboardStoryModel {
    const cashFlow = this.dashboardService.trends()?.cashFlow ?? [];
    const latest = cashFlow[cashFlow.length - 1];
    const todayValue = latest
      ? `Inflow ₹${this.formatCompact(latest.income)} · Outflow ₹${this.formatCompact(latest.expense)} · Net ₹${this.formatCompact(latest.income - latest.expense)}`
      : `Savings rate ${briefing.savingsRate}% · ₹${briefing.todaySpent.toLocaleString('en-IN')} spent today`;

    const riskValue =
      topInsight?.severity === 'warning' || topInsight?.severity === 'high'
        ? topInsight.title
        : briefing.todaySpent > briefing.remainingBudget * 0.1
          ? `Today's spend ₹${briefing.todaySpent.toLocaleString('en-IN')} — monitor budget pace`
          : 'No urgent risks detected today';

    const opportunityValue =
      briefing.highlights[0] ?? topInsight?.title ?? 'Review cashflow to protect your goals';

    return {
      today: {label: 'Today', value: todayValue},
      risk: {label: 'Risk', value: riskValue},
      opportunity: {label: 'Opportunity', value: opportunityValue},
    };
  }

  private buildStatus(briefing: DashboardBriefing | null): WorkspaceStatus {
    if (!briefing) {
      return {label: 'Loading', severity: 'neutral', summary: 'Fetching your financial snapshot…'};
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

  private buildMetrics(briefing: DashboardBriefing | null): HealthMetric[] {
    if (!briefing) return [];

    return [
      {
        key: 'savings',
        label: 'Savings Rate',
        value: `${briefing.savingsRate}%`,
        icon: 'percent',
        valueClass: 'text-emerald-400',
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
    return [];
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
