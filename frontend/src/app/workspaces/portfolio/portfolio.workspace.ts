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
import {WorkspaceRegistryService} from '../registry/workspace.registry';
import {DashboardService} from '../../services/dashboard.service';
import {InsightService} from '../../services/insight.service';
import {WealthService} from '../../services/wealth.service';
import {WorkspaceOrchestrator} from '../workspace.orchestrator';

const PERSONALITY = WORKSPACE_PERSONALITIES.portfolio;

@Injectable({providedIn: 'root'})
export class PortfolioWorkspace implements WorkspaceOrchestrator {
  private readonly wealthService = inject(WealthService);
  private readonly dashboardService = inject(DashboardService);
  private readonly insightService = inject(InsightService);
  private readonly registry = inject(WorkspaceRegistryService);

  readonly context = computed<WorkspaceContext>(() => {
    const briefing = this.dashboardService.briefing();
    const loading = this.dashboardService.isLoading() && !briefing;
    const insights = this.insightService.forWorkspace('portfolio');

    return {
      identity: {
        id: 'portfolio',
        personality: PERSONALITY.personality,
        tagline: PERSONALITY.tagline,
      },
      title: 'Portfolio',
      subtitle: 'Growth, allocation, and rebalance guidance',
      hero: this.buildHero(briefing?.userName ?? '', loading, insights),
      status: this.buildStatus(),
      metrics: this.buildMetrics(),
      actions: this.buildActions(),
      tabs: [],
      widgets: [],
      insights: insights.slice(0, 3),
      timeline: [],
      activity: [],
      relatedModules: this.registry.relatedModules('portfolio'),
      personalization: {density: 'comfortable', expertise: 'beginner', hiddenSections: []},
      loadingState: {
        loading,
        skeleton: loading ? 'hero' : undefined,
        message: loading ? 'Loading portfolio…' : undefined,
      },
      permissions: {canEdit: true, canExport: true, canAutomate: false},
    };
  });

  private buildHero(userName: string, loading: boolean, insights: Insight[]): ExecutiveHeroModel {
    if (loading) {
      return {greeting: this.greeting(), userName: '', narrative: '', loading: true};
    }

    const invested = this.wealthService.totalInvestedNetWorth();
    const matrix = this.wealthService.allocationMatrix();
    const total = invested || 1;
    const equityPct = Math.round(((matrix.domesticEquity + matrix.usEquity) / total) * 100);
    const topInsight = insights[0];

    return {
      greeting: this.greeting(),
      userName,
      narrative: '',
      primaryMetric: {
        label: 'Invested Wealth',
        value: `₹${invested.toLocaleString('en-IN')}`,
        hint: `${equityPct}% equities · ${this.wealthService.assetsList().length} accounts`,
        changeBadge: equityPct > 70 ? 'High equity' : 'Balanced',
        changeDirection: equityPct > 75 ? 'down' : 'up',
      },
      arthurInsight: formatArthurInsight(
        topInsight,
        'Your equity allocation drifted 5% above target. Rebalance ₹25,000 to Debt.'
      ),
      loading: false,
    };
  }

  private buildStatus(): WorkspaceStatus {
    return {
      label: 'Active',
      severity: 'success',
      summary: `${this.wealthService.assetsList().length} assets tracked`,
      changedSince: 'this week',
    };
  }

  private buildMetrics(): HealthMetric[] {
    const matrix = this.wealthService.allocationMatrix();
    const total = this.wealthService.totalInvestedNetWorth() || 1;
    const equity = matrix.domesticEquity + matrix.usEquity;
    const debt = matrix.debt;

    return [
      {
        key: 'equity',
        label: 'Equities',
        value: `${Math.round((equity / total) * 100)}%`,
        icon: 'trending_up',
        valueClass: 'text-emerald-400',
      },
      {
        key: 'debt',
        label: 'Debt & Cash',
        value: `${Math.round((debt / total) * 100)}%`,
        icon: 'savings',
        valueClass: 'text-amber-400',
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
