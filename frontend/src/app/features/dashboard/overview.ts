import {Component, OnInit, computed, inject, signal} from '@angular/core';
import {CommonModule} from '@angular/common';
import {FormsModule} from '@angular/forms';
import {MatIconModule} from '@angular/material/icon';
import {Router, RouterModule} from '@angular/router';
import {AuthService} from '../../services/auth.service';
import {WealthService} from '../../services/wealth.service';
import {LedgerService} from '../../services/ledger.service';
import {AIService} from '../../services/ai.service';
import {DashboardService} from '../../services/dashboard.service';
import {InsightService} from '../../services/insight.service';
import {ArthurWorkspaceService} from '../../services/arthur-workspace.service';
import {Insight, InsightAction} from '../../core/models/insight';
import {DonutChartComponent} from '../../shared/charts/donut-chart';
import {
  GlassPanelComponent,
  InsightFeedComponent,
} from '../../shared/ui';
import {NotificationService} from '../../services/notification.service';
import {ArthurSnapshotComponent} from '../arthur/components/arthur-snapshot/arthur-snapshot';
import {PageShellComponent} from '../../experience';
import {DashboardWorkspace} from '../../workspaces';
import {WorkspaceAction} from '../../experience/models/workspace-context';

import {registerDashboardWidgets} from './widgets/register';

@Component({
  selector: 'app-overview',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    MatIconModule,
    RouterModule,
    DonutChartComponent,
    GlassPanelComponent,
    InsightFeedComponent,
    ArthurSnapshotComponent,
    PageShellComponent,
  ],
  template: `
    <pxf-page-shell
      [context]="workspace.context()"
      [guidanceInsights]="insightService.forWorkspace('dashboard')"
      [guidanceLoading]="insightService.isLoading()"
      [showInsightStrip]="false"
      [showTimeline]="false"
      [showActivity]="false"
      guidanceTitle="Insight Feed"
      guidanceSubtitle="Personalized guidance from your transactions, goals, and budgets"
      (refreshClick)="refresh()"
      (actionClick)="onWorkspaceAction($event)"
      (guidanceAction)="onInsightAction($event)"
      (guidanceDismiss)="onDismiss($event)"
      (guidanceComplete)="onComplete($event)"
      (guidanceExplain)="onExplain($event)"
    >
      <div toolbar class="flex items-center gap-2">
        <div class="flex items-center border border-white/10 rounded-xl bg-white/5 p-0.5 text-xs font-mono">
          <button (click)="setPeriod('3m')" [class]="periodBtnClass('3m')">3M</button>
          <button (click)="setPeriod('6m')" [class]="periodBtnClass('6m')">6M</button>
          <button (click)="setPeriod('12m')" [class]="periodBtnClass('12m')">1Y</button>
          <button (click)="setPeriod('ytd')" [class]="periodBtnClass('ytd')">YTD</button>
        </div>
      </div>

      <!-- Arthur Snapshot -->
      @if (arthurSnapshot(); as snap) {
        <pf-arthur-snapshot [snapshot]="snap" />
      }

      <!-- Charts + Sidebar -->
      <div class="grid grid-cols-1 lg:grid-cols-12 gap-8">
        <div class="lg:col-span-7 space-y-6">
          <pf-glass-panel className="space-y-4">
            <h3 class="text-sm font-bold text-white uppercase tracking-wider font-mono">Net Worth Trend</h3>
            <div class="relative h-32 w-full pt-2">
              <svg class="w-full h-full" viewBox="0 0 400 120" preserveAspectRatio="none">
                <line x1="30" y1="20" x2="390" y2="20" stroke="rgba(255,255,255,0.03)" stroke-width="1" stroke-dasharray="3"/>
                <line x1="30" y1="60" x2="390" y2="60" stroke="rgba(255,255,255,0.03)" stroke-width="1" stroke-dasharray="3"/>
                <line x1="30" y1="100" x2="390" y2="100" stroke="rgba(255,255,255,0.03)" stroke-width="1" stroke-dasharray="3"/>
                <line x1="30" y1="110" x2="390" y2="110" stroke="rgba(255,255,255,0.15)" stroke-width="1"/>
                <path [attr.d]="getNetWorthTrendPath()" fill="none" stroke="#22d3ee" stroke-width="3" stroke-linecap="round" />
                @for (pt of netWorthTrendPoints(); track pt.label; let idx = $index) {
                  <circle [attr.cx]="getTrendPointX(idx)" [attr.cy]="getTrendPointY(pt.value)" r="4" fill="#22d3ee" stroke="#121620" stroke-width="1.5" />
                }
              </svg>
            </div>
            <div class="flex justify-between items-center text-[9px] font-mono text-slate-500 pt-2 border-t border-white/5">
              @for (pt of netWorthTrendPoints(); track pt.label) {
                <span>{{ pt.label }}</span>
              }
            </div>
          </pf-glass-panel>

          <pf-glass-panel>
            <h3 class="text-sm font-bold text-white uppercase tracking-wider font-mono mb-4">Spending by Category</h3>
            <app-donut-chart [data]="spendingChartData()"></app-donut-chart>
          </pf-glass-panel>

          <pf-glass-panel className="flex flex-col justify-between">
            <h3 class="text-sm font-bold text-white uppercase tracking-wider font-mono mb-4">Cash Flow Trend</h3>
            <div class="relative h-44 w-full flex items-end pt-4">
              <svg class="w-full h-full" viewBox="0 0 400 160" preserveAspectRatio="none">
                <line x1="30" y1="20" x2="390" y2="20" stroke="rgba(255,255,255,0.05)" stroke-width="1" stroke-dasharray="3"/>
                <line x1="30" y1="70" x2="390" y2="70" stroke="rgba(255,255,255,0.05)" stroke-width="1" stroke-dasharray="3"/>
                <line x1="30" y1="120" x2="390" y2="120" stroke="rgba(255,255,255,0.05)" stroke-width="1" stroke-dasharray="3"/>
                <line x1="30" y1="140" x2="390" y2="140" stroke="rgba(255,255,255,0.15)" stroke-width="1"/>
                @for (item of trendData(); track item.label; let idx = $index) {
                  <rect [attr.x]="getBarX(idx, 0)" [attr.y]="getBarY(item.income)" [attr.width]="12" [attr.height]="getBarHeight(item.income)" rx="3" fill="#10b981"/>
                  <rect [attr.x]="getBarX(idx, 1)" [attr.y]="getBarY(item.expense)" [attr.width]="12" [attr.height]="getBarHeight(item.expense)" rx="3" fill="#ef4444"/>
                }
              </svg>
            </div>
            <div class="flex justify-between items-center text-[10px] font-mono border-t border-white/5 pt-3 mt-2">
              <div class="flex items-center gap-3">
                <span class="flex items-center gap-1.5"><span class="w-2.5 h-2.5 rounded bg-emerald-500"></span> Income</span>
                <span class="flex items-center gap-1.5"><span class="w-2.5 h-2.5 rounded bg-rose-500"></span> Expense</span>
              </div>
              <div class="flex gap-2">
                @for (item of trendData(); track item.label) {
                  <span class="text-slate-400">{{ item.label }}</span>
                }
              </div>
            </div>
          </pf-glass-panel>
        </div>

        <div class="lg:col-span-5 space-y-6">
          <pf-glass-panel className="space-y-4">
            <h3 class="text-sm font-bold text-white uppercase tracking-wider font-mono border-b border-white/5 pb-2">Recent Outlays</h3>
            <div class="space-y-3 max-h-[350px] overflow-y-auto pr-1 custom-scrollbar text-xs font-sans">
              @for (tx of recentTransactions(); track tx.id) {
                <div class="p-3 bg-white/[0.02] border border-white/5 rounded-xl flex justify-between items-center">
                  <div>
                    <div class="font-bold text-white">{{ tx.note || 'Transaction' }}</div>
                    <div class="text-[9px] text-slate-500 font-mono uppercase">{{ tx.category }} • {{ tx.createdAt | date:'shortDate' }}</div>
                  </div>
                  <div [class]="'font-bold font-mono ' + (tx.flowDirection === 'Exp.' ? 'text-rose-400' : 'text-emerald-400')">
                    {{ tx.flowDirection === 'Exp.' ? '-' : '+' }}₹{{ tx.amount.toLocaleString('en-IN') }}
                  </div>
                </div>
              } @empty {
                <p class="text-center py-10 text-slate-500">No recent outlays recorded.</p>
              }
            </div>
            <button routerLink="/finances" class="w-full py-2 bg-white/5 hover:bg-white/10 text-white rounded-xl text-xs font-bold font-mono border border-white/10 cursor-pointer">
              View All Finances
            </button>
          </pf-glass-panel>

          <pf-insight-feed
            [insights]="insightService.arthurInsights().slice(0, 4)"
            [loading]="insightService.isLoading()"
            title="Arthur Insights"
            subtitle="Explainable guidance — Arthur consumes insights, not raw data"
            [compact]="true"
            (actionClick)="onInsightAction($event)"
            (explainClick)="onExplain($event)"
          />
        </div>
      </div>
    </pxf-page-shell>
  `,
})
export class OverviewComponent implements OnInit {
  authService = inject(AuthService);
  wealthService = inject(WealthService);
  ledgerService = inject(LedgerService);
  aiService = inject(AIService);
  dashboardService = inject(DashboardService);
  insightService = inject(InsightService);
  arthurWorkspaceService = inject(ArthurWorkspaceService);
  notificationService = inject(NotificationService);
  workspace = inject(DashboardWorkspace);
  router = inject(Router);
  Math = Math;
  selectedPeriod = signal<'3m' | '6m' | '12m' | 'ytd'>('6m');
  displayNetWorth = signal(0);

  ngOnInit() {
    registerDashboardWidgets();
    void this.refresh();
  }

  arthurSnapshot = computed(() => this.arthurWorkspaceService.snapshot());

  async refresh() {
    await this.dashboardService.loadOverviewBundle(this.periodToMonths());
    await this.arthurWorkspaceService.load();
    await this.notificationService.load();
    const briefing = this.dashboardService.briefing();
    const target = briefing?.netWorth ?? this.wealthService.netWorthValue();
    this.animateNetWorth(target);
  }

  async setPeriod(period: '3m' | '6m' | '12m' | 'ytd') {
    this.selectedPeriod.set(period);
    await this.dashboardService.loadTrends(this.periodToMonths());
  }

  periodToMonths(): number {
    const period = this.selectedPeriod();
    if (period === '3m') return 3;
    if (period === '12m') return 12;
    if (period === 'ytd') return new Date().getMonth() + 1;
    return 6;
  }

  isMobileLayout(): boolean {
    return typeof window !== 'undefined' && window.innerWidth < 768;
  }

  animateNetWorth(target: number) {
    const start = this.displayNetWorth();
    const duration = 280;
    const startTime = performance.now();
    const step = (now: number) => {
      const progress = Math.min(1, (now - startTime) / duration);
      this.displayNetWorth.set(Math.round(start + (target - start) * progress));
      if (progress < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }

  savingsRateDisplay = computed(() => {
    const fromBriefing = this.dashboardService.briefing()?.savingsRate;
    return fromBriefing !== undefined ? fromBriefing : 0;
  });

  healthScore = computed(() => {
    const fromBriefing = this.dashboardService.briefing()?.healthScore;
    if (fromBriefing !== undefined) return fromBriefing;
    return this.dashboardService.health()?.score ?? 0;
  });

  netWorthTrendPoints = computed(() => {
    const trends = this.dashboardService.trends()?.netWorth ?? [];
    if (trends.length > 0) {
      return trends.map(p => ({label: p.label, value: p.value}));
    }
    const netWorth = this.displayNetWorth() || this.wealthService.netWorthValue();
    return [{label: 'Now', value: netWorth}];
  });

  trendData = computed(() => {
    const cashFlow = this.dashboardService.trends()?.cashFlow ?? [];
    if (cashFlow.length > 0) {
      return cashFlow.map(p => ({label: p.label, income: p.income, expense: p.expense}));
    }
    return [];
  });

  liquidityReserves = computed(() =>
    this.wealthService
      .accounts()
      .filter(a => a.category === 'Savings' || a.type?.toLowerCase() === 'bank' || a.type?.toLowerCase() === 'cash')
      .reduce((sum, a) => sum + Number(a.startingBalance), 0)
  );

  liquidityReserveMonths = computed(() => {
    const expense = this.dashboardService.briefing()?.todaySpent
      ? this.trendData().reduce((sum, t) => sum + t.expense, 0) / Math.max(1, this.trendData().length)
      : 45000;
    return this.liquidityReserves() / (expense || 45000);
  });

  recentTransactions = computed(() => this.ledgerService.transactions().slice(0, 5));

  spendingChartData = computed(() => {
    const txs = this.ledgerService.transactions().filter(t => t.flowDirection === 'Exp.');
    const catMap: Record<string, number> = {};
    for (const t of txs) {
      catMap[t.category] = (catMap[t.category] || 0) + t.amount;
    }
    return Object.entries(catMap).map(([category, amount]) => ({category, amount}));
  });

  liquidityReserveHint(): string {
    return `${Math.round(this.liquidityReserveMonths() * 10) / 10} months expense`;
  }

  periodBtnClass(period: '3m' | '6m' | '12m' | 'ytd') {
    return (
      'px-3 py-1.5 rounded-lg transition-all border-none bg-transparent cursor-pointer ' +
      (this.selectedPeriod() === period ? 'bg-white/10 text-white font-bold' : 'text-slate-400 hover:text-white')
    );
  }

  onWorkspaceAction(action: WorkspaceAction) {
    if (action.route) {
      this.router.navigate([action.route]);
    } else if (action.command === 'ask-arthur') {
      this.router.navigate(['/arthur']);
    }
  }

  onInsightAction(action: InsightAction) {
    if (action.route) {
      this.router.navigate([action.route]);
    } else {
      this.aiService.isChatOpen.set(true);
    }
  }

  async onDismiss(insightId: string) {
    await this.insightService.dismiss(insightId);
  }

  async onComplete(insightId: string) {
    await this.insightService.complete(insightId);
  }

  onExplain(insight: Insight) {
    this.aiService.isChatOpen.set(true);
    void this.aiService.sendMessage(
      `Explain this insight and what I should do: "${insight.title}" — ${insight.description}`
    );
  }

  getTrendPointX(idx: number): number {
    const count = this.netWorthTrendPoints().length;
    if (count <= 1) return 200;
    return 30 + idx * (360 / (count - 1));
  }

  getTrendPointY(value: number): number {
    const pts = this.netWorthTrendPoints();
    const values = pts.map(p => p.value);
    const max = Math.max(...values, 1);
    const min = Math.min(...values, 0);
    const range = max - min || 1;
    return 100 - ((value - min) / range) * 80;
  }

  getNetWorthTrendPath(): string {
    const pts = this.netWorthTrendPoints();
    if (pts.length === 0) return '';
    return pts
      .map((pt, idx) => `${idx === 0 ? 'M' : 'L'}${this.getTrendPointX(idx)} ${this.getTrendPointY(pt.value)}`)
      .join(' ');
  }

  getBarX(idx: number, barType: number): number {
    const count = this.trendData().length;
    const spacing = 360 / Math.max(1, count);
    return 30 + idx * spacing + barType * 15;
  }

  getBarY(value: number): number {
    const max = this.getMaxTrendValue() || 1;
    return 140 - (value / max) * 110;
  }

  getBarHeight(value: number): number {
    const max = this.getMaxTrendValue() || 1;
    return (value / max) * 110;
  }

  getMaxTrendValue(): number {
    let max = 1000;
    for (const item of this.trendData()) {
      if (item.income > max) max = item.income;
      if (item.expense > max) max = item.expense;
    }
    return max;
  }
}
