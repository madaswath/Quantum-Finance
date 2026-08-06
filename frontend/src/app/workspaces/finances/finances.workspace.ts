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
      title: 'Financial Inbox',
      subtitle: 'Review → Understand → Act → Archive',
      hero: this.buildHero(briefing, loading, financeInsights),
      status: this.buildStatus(),
      metrics: this.buildMetrics(briefing, summary),
      actions: this.buildActions(),
      tabs: this.buildTabs(),
      widgets: [],
      insights: financeInsights.slice(0, 5),
      timeline: this.notificationService.timeline().slice(0, 5),
      activity: this.notificationService.notifications().slice(0, 4),
      relatedModules: this.registry.relatedModules('finances'),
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

    const todaySpent = briefing?.todaySpent ?? this.inbox.todaySpent();
    const budgetLeft = briefing?.remainingBudget ?? this.inbox.budgetRemaining();
    const savingsRate = briefing?.savingsRate ?? this.inbox.savingsRate();
    const topInsight = insights[0];

    const narrative = topInsight
      ? topInsight.summary || topInsight.description
      : `You've spent ₹${todaySpent.toLocaleString('en-IN')} today. ₹${budgetLeft.toLocaleString('en-IN')} remains in this month's budget.`;

    return {
      greeting: briefing?.greeting ?? this.greeting(),
      userName: briefing?.userName ?? '',
      narrative,
      savingsRate,
      focus: {
        label: 'Spent Today',
        value: `₹${todaySpent.toLocaleString('en-IN')}`,
      },
      recommendation: topInsight
        ? {label: 'Arthur', description: topInsight.title}
        : undefined,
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
    const expenses = summary?.monthlyExpenses ?? this.inbox.monthlyExpenses();
    const budgetLeft = briefing?.remainingBudget ?? this.inbox.budgetRemaining();
    const savings = summary?.monthlySavings ?? Math.max(0, income - expenses);

    return [
      {
        key: 'income',
        label: 'Income',
        value: `₹${this.formatCompact(income)}`,
        icon: 'south_west',
        valueClass: 'text-emerald-400',
      },
      {
        key: 'expenses',
        label: 'Expenses',
        value: `₹${this.formatCompact(expenses)}`,
        icon: 'north_east',
        valueClass: 'text-rose-400',
      },
      {
        key: 'budget',
        label: 'Budget Left',
        value: `₹${this.formatCompact(budgetLeft)}`,
        icon: 'savings',
      },
      {
        key: 'savings',
        label: 'Savings',
        value: `₹${this.formatCompact(savings)}`,
        icon: 'account_balance',
        valueClass: 'text-cyan-400',
      },
    ];
  }

  private buildTabs(): WorkspaceTab[] {
    return [
      {id: 'inbox', label: 'Inbox', icon: 'inbox'},
      {id: 'budget', label: 'Budget', icon: 'pie_chart'},
      {id: 'analytics', label: 'Analytics', icon: 'bar_chart'},
      {id: 'calendar', label: 'Calendar', icon: 'calendar_month'},
    ];
  }

  private buildActions(): WorkspaceAction[] {
    return [
      {id: 'add', label: 'Add Expense', icon: 'add', variant: 'primary', command: 'add-expense'},
      {id: 'import', label: 'Import', icon: 'upload', command: 'import'},
      {id: 'spreadsheet', label: 'Spreadsheet', icon: 'table_chart', command: 'spreadsheet'},
      {id: 'ask-arthur', label: 'Ask Arthur', icon: 'smart_toy', route: '/arthur'},
    ];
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
