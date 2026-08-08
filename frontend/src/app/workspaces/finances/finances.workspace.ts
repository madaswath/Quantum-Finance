import {computed, inject, Injectable} from '@angular/core';
import {DashboardBriefing, DashboardSummary} from '../../core/models/dashboard';
import {Insight} from '../../core/models/insight';
import {
  ExecutiveHeroModel,
  HealthMetric,
  WorkspaceAction,
  WorkspaceContext,
  WorkspaceStatus,
  WorkspaceTab,
} from '../../experience/models/workspace-context';
import {WORKSPACE_PERSONALITIES} from '../../experience/models/workspace-personalities';
import {formatArthurInsight} from '../../experience/arthur/arthur-insight.util';
import {WorkspaceRegistryService} from '../registry/workspace.registry';
import {FinancialInboxService} from '../../features/finances/services/financial-inbox.service';
import {DashboardService} from '../../services/dashboard.service';
import {InsightService} from '../../services/insight.service';
import {LedgerService} from '../../services/ledger.service';
import {NotificationService} from '../../services/notification.service';
import {WorkspaceOrchestrator} from '../workspace.orchestrator';

const PERSONALITY = WORKSPACE_PERSONALITIES.finances;

@Injectable({providedIn: 'root'})
export class FinancesWorkspace implements WorkspaceOrchestrator {
  private readonly inbox = inject(FinancialInboxService);
  private readonly dashboardService = inject(DashboardService);
  private readonly insightService = inject(InsightService);
  private readonly ledgerService = inject(LedgerService);
  private readonly notificationService = inject(NotificationService);
  private readonly registry = inject(WorkspaceRegistryService);

  readonly context = computed<WorkspaceContext>(() => {
    const briefing = this.dashboardService.briefing();
    const summary = this.dashboardService.summary();
    const loading =
      (this.dashboardService.isLoading() && !briefing) || this.ledgerService.isLoadingTransactions();
    const financeInsights = this.insightService.forWorkspace('finances');

    return {
      identity: {
        id: 'finances',
        personality: PERSONALITY.personality,
        tagline: PERSONALITY.tagline,
      },
      title: 'Finances',
      subtitle: 'Track spend, review transactions, and act on insights',
      hero: this.buildHero(briefing, loading, financeInsights),
      status: this.buildStatus(),
      metrics: this.buildMetrics(briefing, summary),
      actions: this.buildActions(),
      tabs: this.buildTabs(),
      widgets: [],
      insights: financeInsights.slice(0, 5),
      timeline: [],
      activity: [],
      relatedModules: [],
      personalization: {
        density: 'comfortable',
        expertise: 'beginner',
        hiddenSections: [],
      },
      loadingState: {
        loading,
        skeleton: loading ? 'hero' : undefined,
        message: loading ? 'Loading your financial inbox…' : undefined,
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
    if (loading) {
      return {greeting: this.greeting(), userName: '', narrative: '', loading: true};
    }

    const mtdSpend = this.inbox.monthlyExpenses();
    const budgetLeft = briefing?.remainingBudget ?? this.inbox.budgetRemaining();
    const monthlyBudget = mtdSpend + budgetLeft;
    const budgetUsedPct = monthlyBudget > 0 ? Math.round((mtdSpend / monthlyBudget) * 100) : 0;
    const topInsight = insights[0];

    return {
      greeting: briefing?.greeting ?? this.greeting(),
      userName: briefing?.userName ?? '',
      narrative: '',
      primaryMetric: {
        label: 'Month-to-Date Spend',
        value: `₹${mtdSpend.toLocaleString('en-IN')}`,
        hint: `₹${budgetLeft.toLocaleString('en-IN')} remaining this month`,
        changeBadge: `${budgetUsedPct}% of budget`,
        changeDirection: budgetUsedPct > 85 ? 'down' : 'up',
      },
      arthurInsight: formatArthurInsight(
        topInsight,
        '3 recurring subscriptions increased. Cancel unused services to save ₹1,200/mo.'
      ),
      loading: false,
    };
  }

  private buildStatus(): WorkspaceStatus {
    const reviewCount = this.inbox.reviewCount();
    const txCount = this.inbox.transactionCount();
    const financeInsights = this.insightService.forWorkspace('finances');

    if (financeInsights.some(i => i.severity === 'high' || i.severity === 'warning')) {
      return {
        label: 'Needs Attention',
        severity: 'warning',
        summary: `${reviewCount} require review · ${txCount} transactions`,
        changedSince: 'just now',
      };
    }

    if (reviewCount > 0) {
      return {
        label: 'Review Pending',
        severity: 'warning',
        summary: `${txCount} transactions · ${reviewCount} require review`,
        changedSince: '5 min ago',
      };
    }

    return {
      label: 'Stable',
      severity: 'success',
      summary: `${txCount} transactions · inbox up to date`,
      changedSince: '5 min ago',
    };
  }

  private buildMetrics(briefing: DashboardBriefing | null, summary: DashboardSummary | null): HealthMetric[] {
    const income = summary?.monthlyIncome ?? this.inbox.monthlyIncome();
    const budgetLeft = briefing?.remainingBudget ?? this.inbox.budgetRemaining();

    return [
      {
        key: 'budget',
        label: 'Budget Left',
        value: `₹${this.formatCompact(budgetLeft)}`,
        icon: 'savings',
      },
      {
        key: 'income',
        label: 'Income',
        value: `₹${this.formatCompact(income)}`,
        icon: 'south_west',
        valueClass: 'text-emerald-400',
      },
    ];
  }

  private buildTabs(): WorkspaceTab[] {
    return [];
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

  private formatCompact(value: number): string {
    if (value >= 100000) return `${(value / 100000).toFixed(1)}L`;
    return value.toLocaleString('en-IN');
  }
}
