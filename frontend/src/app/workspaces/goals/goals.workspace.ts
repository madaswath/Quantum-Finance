import {computed, inject, Injectable} from '@angular/core';
import {Insight} from '../../core/models/insight';
import {
  ExecutiveHeroModel,
  HealthMetric,
  WorkspaceAction,
  WorkspaceContext,
  WorkspaceStatus,
} from '../../experience/models/workspace-context';
import {WORKSPACE_PERSONALITIES} from '../../experience/models/workspace-personalities';
import {formatArthurInsight} from '../../experience/arthur/arthur-insight.util';
import {summarizeGoals} from '../../services/goals-analytics.util';
import {WorkspaceRegistryService} from '../registry/workspace.registry';
import {DashboardService} from '../../services/dashboard.service';
import {InsightService} from '../../services/insight.service';
import {WealthService} from '../../services/wealth.service';
import {WorkspaceOrchestrator} from '../workspace.orchestrator';

const PERSONALITY = WORKSPACE_PERSONALITIES.goals;

@Injectable({providedIn: 'root'})
export class GoalsWorkspace implements WorkspaceOrchestrator {
  private readonly wealthService = inject(WealthService);
  private readonly dashboardService = inject(DashboardService);
  private readonly insightService = inject(InsightService);
  private readonly registry = inject(WorkspaceRegistryService);

  readonly context = computed<WorkspaceContext>(() => {
    const briefing = this.dashboardService.briefing();
    const loading = this.dashboardService.isLoading() && !briefing;
    const insights = this.insightService.forWorkspace('goals');
    const summary = summarizeGoals(this.wealthService.milestones());

    return {
      identity: {
        id: 'goals',
        personality: PERSONALITY.personality,
        tagline: PERSONALITY.tagline,
      },
      title: 'Goals',
      subtitle: 'Milestones, SIP pace, and retirement outlook',
      hero: this.buildHero(briefing?.userName ?? '', loading, insights, summary),
      status: this.buildStatus(summary),
      metrics: this.buildMetrics(summary),
      actions: this.buildActions(),
      tabs: [],
      widgets: [],
      insights: insights.slice(0, 3),
      timeline: [],
      activity: [],
      relatedModules: this.registry.relatedModules('goals'),
      personalization: {density: 'comfortable', expertise: 'beginner', hiddenSections: []},
      loadingState: {
        loading,
        skeleton: loading ? 'hero' : undefined,
        message: loading ? 'Loading your goals…' : undefined,
      },
      permissions: {canEdit: true, canExport: false, canAutomate: true},
    };
  });

  private buildHero(
    userName: string,
    loading: boolean,
    insights: Insight[],
    summary: ReturnType<typeof summarizeGoals>
  ): ExecutiveHeroModel {
    if (loading) {
      return {greeting: this.greeting(), userName: '', narrative: '', loading: true};
    }

    const topInsight = insights[0];
    const completedLabel =
      summary.totalCount > 0
        ? `${summary.completedCount} of ${summary.totalCount} completed`
        : 'No goals yet';

    return {
      greeting: this.greeting(),
      userName,
      narrative: '',
      primaryMetric: {
        label: 'Overall Goal Progress',
        value: `${summary.overallProgressPct}%`,
        hint: completedLabel,
        changeBadge: summary.primaryMilestone,
        changeDirection: summary.overallProgressPct >= 70 ? 'up' : 'down',
      },
      arthurInsight: formatArthurInsight(
        topInsight,
        'Retirement goal is 8 months ahead. A ₹2,000/mo SIP boost finishes it early.'
      ),
      loading: false,
    };
  }

  private buildStatus(summary: ReturnType<typeof summarizeGoals>): WorkspaceStatus {
    if (summary.totalCount === 0) {
      return {
        label: 'Get Started',
        severity: 'neutral',
        summary: 'Add your first milestone to track future progress',
        changedSince: 'today',
      };
    }
    return {
      label: 'Active',
      severity: 'success',
      summary: `${summary.totalCount} milestones tracked`,
      changedSince: 'this week',
    };
  }

  private buildMetrics(summary: ReturnType<typeof summarizeGoals>): HealthMetric[] {
    return [
      {
        key: 'active',
        label: 'Active Goals',
        value: `${summary.totalCount}`,
        icon: 'flag',
      },
      {
        key: 'completed',
        label: 'Completed',
        value: `${summary.completedCount}`,
        icon: 'check_circle',
        valueClass: 'text-emerald-400',
      },
    ];
  }

  private buildActions(): WorkspaceAction[] {
    return [];
  }

  private greeting(): string {
    const hour = new Date().getHours();
    if (hour < 12) return 'Good Morning';
    if (hour < 17) return 'Good Afternoon';
    return 'Good Evening';
  }
}
