import {Injectable, inject} from '@angular/core';
import {
  ArthurExecutiveSummary,
  ArthurQuickAction,
  ArthurRecentChange,
  ArthurSnapshot,
  ArthurStatusLabel,
  ArthurTimelineEntry,
  ArthurUpcomingEvent,
  ArthurWorkspace,
} from '../core/models/arthur-workspace';
import {Insight} from '../core/models/insight';
import {DashboardBriefing} from '../core/models/dashboard';
import {ArthurStore} from '../store/arthur.store';
import {ArthurWorkspaceStore} from '../store/arthur-workspace.store';
import {AuthStore} from '../store/auth.store';
import {DashboardService} from './dashboard.service';
import {InsightService} from './insight.service';
import {WealthService} from './wealth.service';

@Injectable({providedIn: 'root'})
export class ArthurWorkspaceService {
  private readonly store = inject(ArthurWorkspaceStore);
  private readonly arthurStore = inject(ArthurStore);
  private readonly dashboardService = inject(DashboardService);
  private readonly insightService = inject(InsightService);
  private readonly wealthService = inject(WealthService);
  private readonly authStore = inject(AuthStore);

  readonly workspace = this.store.workspace;
  readonly isLoading = this.store.isLoading;
  readonly error = this.store.error;

  async load(): Promise<void> {
    this.store.isLoading.set(true);
    this.store.error.set(null);
    try {
      await Promise.all([
        this.dashboardService.loadBriefing(),
        this.dashboardService.loadHealth(),
        this.insightService.prefetchDashboard(),
      ]);
      this.store.workspace.set(this.assembleWorkspace());
    } catch {
      this.store.error.set('Unable to load Arthur workspace right now.');
    } finally {
      this.store.isLoading.set(false);
    }
  }

  async refresh(): Promise<void> {
    await this.load();
  }

  snapshot(): ArthurSnapshot | null {
    const ws = this.store.workspace();
    if (!ws) return null;
    return {
      healthScore: ws.executiveSummary.healthScore,
      recommendationCount: ws.recommendations.length,
      riskCount: ws.highPriority.length,
      upcomingCount: ws.upcoming.length,
      statusLabel: ws.executiveSummary.statusLabel,
    };
  }

  clear(): void {
    this.store.workspace.set(null);
    this.store.error.set(null);
  }

  private assembleWorkspace(): ArthurWorkspace {
    const briefing = this.dashboardService.briefing();
    const health = this.dashboardService.health();
    const insights = this.insightService.insights();
    const highPriority = this.insightService.highPriority();
    const healthScore = briefing?.healthScore ?? health?.score ?? 0;

    const executiveSummary = this.buildExecutiveSummary(briefing, healthScore);
    const recentChanges = this.buildRecentChanges(briefing, insights);
    const recommendations = this.buildRecommendations(insights);
    const upcoming = this.buildUpcoming(insights);
    const quickActions = this.buildQuickActions(recommendations, insights);
    const timeline = this.buildTimeline(insights, upcoming, recentChanges);

    return {
      executiveSummary,
      highPriority: highPriority.length > 0 ? highPriority : this.insightService.criticalInsights().slice(0, 5),
      recentChanges,
      recommendations,
      upcoming,
      quickActions,
      timeline,
      conversation: this.arthurStore.messages(),
    };
  }

  private buildExecutiveSummary(briefing: DashboardBriefing | null, healthScore: number): ArthurExecutiveSummary {
    const userName =
      briefing?.userName ??
      this.wealthService.profileName() ??
      this.authStore.user()?.email?.split('@')[0] ??
      'there';

    return {
      greeting: briefing?.greeting ?? this.greetingForHour(),
      userName,
      healthScore,
      savingsRate: briefing?.savingsRate ?? 0,
      statusLabel: this.statusLabel(healthScore, this.insightService.unreadCount()),
      netWorth: briefing?.netWorth ?? 0,
    };
  }

  private buildRecentChanges(briefing: DashboardBriefing | null, insights: Insight[]): ArthurRecentChange[] {
    const changes: ArthurRecentChange[] = [];

    if (briefing) {
      if (briefing.netWorthChangeDirection !== 'flat' && briefing.netWorthChangeMonth > 0) {
        const dir = briefing.netWorthChangeDirection;
        changes.push({
          id: 'net-worth-change',
          label: dir === 'up' ? 'Net worth increased' : 'Net worth decreased',
          detail: `₹${briefing.netWorthChangeMonth.toLocaleString('en-IN')} vs last month cash flow`,
          direction: dir,
          icon: dir === 'up' ? 'trending_up' : 'trending_down',
        });
      }
      if (briefing.savingsRate > 0) {
        changes.push({
          id: 'savings-rate',
          label: `Savings rate ${briefing.savingsRate}%`,
          detail: briefing.savingsRate >= 20 ? 'Strong savings momentum' : 'Room to improve savings',
          direction: briefing.savingsRate >= 20 ? 'up' : 'flat',
          icon: 'percent',
        });
      }
    }

    const debtInsight = insights.find(i => i.id.includes('portfolio-high-debt') || i.tags.includes('debt'));
    if (debtInsight) {
      changes.push({
        id: debtInsight.id,
        label: 'Debt needs attention',
        detail: debtInsight.summary,
        direction: 'down',
        icon: 'credit_card',
      });
    } else if (briefing && briefing.savingsRate >= 15) {
      changes.push({
        id: 'debt-stable',
        label: 'Debt stable',
        detail: 'No elevated debt warnings from analytics',
        direction: 'up',
        icon: 'check_circle',
      });
    }

    return changes.slice(0, 4);
  }

  private buildRecommendations(insights: Insight[]): Insight[] {
    return insights
      .filter(i => i.actions.length > 0 && i.severity !== 'low')
      .slice(0, 6);
  }

  private buildUpcoming(insights: Insight[]): ArthurUpcomingEvent[] {
    const events: ArthurUpcomingEvent[] = [];

    for (const insight of insights) {
      if (insight.type === 'RenewalUpcoming' || insight.type === 'UnusedSubscription') {
        events.push({
          id: `upcoming-${insight.id}`,
          label: insight.title,
          category: 'renewal',
          dueLabel: 'This month',
          route: insight.actions[0]?.route ?? '/finances',
        });
      }
      if (insight.type === 'GoalRisk') {
        events.push({
          id: `goal-${insight.id}`,
          label: insight.title,
          category: 'goal',
          dueLabel: 'Needs action',
          route: '/goals',
        });
      }
    }

    for (const goal of this.wealthService.milestones().slice(0, 3)) {
      events.push({
        id: `milestone-${goal.target}`,
        label: goal.target,
        category: 'goal',
        dueLabel: goal.timeline || (goal.years_left ? `${goal.years_left} years` : 'Active goal'),
        route: '/goals',
      });
    }

    return events.slice(0, 6);
  }

  private buildQuickActions(recommendations: Insight[], insights: Insight[]): ArthurQuickAction[] {
    const actions: ArthurQuickAction[] = [];
    const seen = new Set<string>();

    const add = (action: ArthurQuickAction) => {
      if (seen.has(action.id)) return;
      seen.add(action.id);
      actions.push(action);
    };

    for (const insight of [...recommendations, ...insights]) {
      for (const a of insight.actions) {
        add({
          id: `insight-${insight.id}-${a.label}`,
          label: a.label,
          route: a.route,
          command: a.command,
          icon: this.iconForCategory(insight.category),
        });
      }
    }

    add({id: 'increase-sip', label: 'Increase SIP', route: '/goals', icon: 'savings'});
    add({id: 'review-budget', label: 'Review Budget', route: '/finances', icon: 'account_balance_wallet'});
    add({id: 'review-subscriptions', label: 'Review Subscriptions', route: '/finances', icon: 'subscriptions'});
    add({id: 'move-idle-cash', label: 'Move Idle Cash', route: '/portfolio', icon: 'swap_horiz'});

    return actions.slice(0, 8);
  }

  private buildTimeline(
    insights: Insight[],
    upcoming: ArthurUpcomingEvent[],
    recentChanges: ArthurRecentChange[],
  ): ArthurTimelineEntry[] {
    const entries: ArthurTimelineEntry[] = [];

    for (const change of recentChanges.slice(0, 2)) {
      entries.push({
        id: `timeline-${change.id}`,
        label: change.label,
        detail: change.detail,
        when: 'today',
        dueLabel: 'Today',
        icon: change.icon,
      });
    }

    for (const insight of insights.filter(i => i.severity === 'high' || i.severity === 'medium').slice(0, 3)) {
      entries.push({
        id: `timeline-insight-${insight.id}`,
        label: insight.title,
        detail: insight.summary,
        when: 'today',
        dueLabel: 'Active',
        icon: 'insights',
      });
    }

    for (const event of upcoming.slice(0, 4)) {
      entries.push({
        id: `timeline-${event.id}`,
        label: event.label,
        detail: event.dueLabel,
        when: 'upcoming',
        dueLabel: event.dueLabel,
        icon: this.iconForUpcoming(event.category),
      });
    }

    return entries.slice(0, 8);
  }

  private statusLabel(healthScore: number, alertCount: number): ArthurStatusLabel {
    if (healthScore >= 75 && alertCount <= 2) return 'Stable';
    if (healthScore >= 50 || alertCount <= 4) return 'Caution';
    return 'At Risk';
  }

  private greetingForHour(): string {
    const hour = new Date().getHours();
    if (hour < 12) return 'Good morning';
    if (hour < 17) return 'Good afternoon';
    return 'Good evening';
  }

  private iconForCategory(category: Insight['category']): string {
    const map: Record<Insight['category'], string> = {
      Budget: 'account_balance_wallet',
      Goal: 'flag',
      Portfolio: 'pie_chart',
      Subscription: 'subscriptions',
      Cashflow: 'trending_up',
      Arthur: 'smart_toy',
    };
    return map[category] ?? 'bolt';
  }

  private iconForUpcoming(category: ArthurUpcomingEvent['category']): string {
    const map: Record<ArthurUpcomingEvent['category'], string> = {
      bill: 'receipt_long',
      goal: 'flag',
      renewal: 'event_repeat',
      emi: 'payments',
      salary: 'account_balance',
    };
    return map[category];
  }
}
