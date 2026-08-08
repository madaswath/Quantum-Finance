import {Component, OnInit, computed, inject, signal} from '@angular/core';
import {CommonModule} from '@angular/common';
import {MatIconModule} from '@angular/material/icon';
import {RouterModule} from '@angular/router';
import {WealthService} from '../../services/wealth.service';
import {LedgerService} from '../../services/ledger.service';
import {DashboardService} from '../../services/dashboard.service';
import {DonutChartComponent} from '../../shared/charts/donut-chart';
import {GlassPanelComponent} from '../../shared/ui';
import {PageShellComponent} from '../../experience';
import {DashboardWorkspace} from '../../workspaces';

import {registerDashboardWidgets} from './widgets/register';

type DetailPanel = 'trends' | 'spending' | 'cashflow' | 'transactions';

@Component({
  selector: 'app-overview',
  standalone: true,
  imports: [
    CommonModule,
    MatIconModule,
    RouterModule,
    DonutChartComponent,
    GlassPanelComponent,
    PageShellComponent,
  ],
  template: `
    <pxf-page-shell
      [context]="workspace.context()"
      [showInsightStrip]="false"
      [showGuidance]="false"
      [showTimeline]="false"
      [showActivity]="false"
      [showRelated]="false"
      [showContextBar]="false"
      [showActions]="false"
      (refreshClick)="refresh()"
    >
      <div class="space-y-3">
        @for (panel of detailPanels; track panel.id) {
          <pf-glass-panel className="overflow-hidden">
            <button
              type="button"
              (click)="togglePanel(panel.id)"
              class="w-full flex items-center justify-between gap-3 text-left border-none bg-transparent cursor-pointer p-0"
            >
              <div>
                <h3 class="text-sm font-bold text-white font-mono uppercase tracking-wider">{{ panel.label }}</h3>
                <p class="text-[10px] text-slate-500 mt-0.5">{{ panel.hint }}</p>
              </div>
              <mat-icon class="text-slate-400 !text-lg">{{ isPanelOpen(panel.id) ? 'expand_less' : 'expand_more' }}</mat-icon>
            </button>

            @if (isPanelOpen(panel.id)) {
              <div class="pt-4 mt-4 border-t border-white/5 space-y-4">
                @switch (panel.id) {
                  @case ('trends') {
                    <div class="flex items-center justify-end gap-1 border border-white/10 rounded-xl bg-white/5 p-0.5 text-xs font-mono w-fit ml-auto">
                      <button (click)="setPeriod('3m')" [class]="periodBtnClass('3m')">3M</button>
                      <button (click)="setPeriod('6m')" [class]="periodBtnClass('6m')">6M</button>
                      <button (click)="setPeriod('12m')" [class]="periodBtnClass('12m')">1Y</button>
                      <button (click)="setPeriod('ytd')" [class]="periodBtnClass('ytd')">YTD</button>
                    </div>
                    <div class="relative h-32 w-full pt-2">
                      <svg class="w-full h-full" viewBox="0 0 400 120" preserveAspectRatio="none">
                        <path [attr.d]="getNetWorthTrendPath()" fill="none" stroke="#22d3ee" stroke-width="3" stroke-linecap="round" />
                      </svg>
                    </div>
                  }
                  @case ('spending') {
                    <app-donut-chart [data]="spendingChartData()"></app-donut-chart>
                  }
                  @case ('cashflow') {
                    <div class="relative h-44 w-full flex items-end pt-4">
                      <svg class="w-full h-full" viewBox="0 0 400 160" preserveAspectRatio="none">
                        @for (item of trendData(); track item.label; let idx = $index) {
                          <rect [attr.x]="getBarX(idx, 0)" [attr.y]="getBarY(item.income)" [attr.width]="12" [attr.height]="getBarHeight(item.income)" rx="3" fill="#10b981"/>
                          <rect [attr.x]="getBarX(idx, 1)" [attr.y]="getBarY(item.expense)" [attr.width]="12" [attr.height]="getBarHeight(item.expense)" rx="3" fill="#ef4444"/>
                        }
                      </svg>
                    </div>
                  }
                  @case ('transactions') {
                    <div class="space-y-3 max-h-[300px] overflow-y-auto text-xs">
                      @for (tx of recentTransactions(); track tx.id) {
                        <div class="p-3 bg-white/[0.02] border border-white/5 rounded-xl flex justify-between items-center">
                          <div>
                            <div class="font-bold text-white">{{ tx.note || 'Transaction' }}</div>
                            <div class="text-[9px] text-slate-500 font-mono uppercase">{{ tx.category }}</div>
                          </div>
                          <div [class]="'font-bold font-mono ' + (tx.flowDirection === 'Exp.' ? 'text-rose-400' : 'text-emerald-400')">
                            {{ tx.flowDirection === 'Exp.' ? '−' : '+' }}₹{{ tx.amount.toLocaleString('en-IN') }}
                          </div>
                        </div>
                      } @empty {
                        <p class="text-center py-6 text-slate-500">No recent transactions.</p>
                      }
                    </div>
                    <button routerLink="/finances" class="w-full py-2 bg-white/5 hover:bg-white/10 text-white rounded-xl text-xs font-bold font-mono border border-white/10 cursor-pointer">
                      View All Finances
                    </button>
                  }
                }
              </div>
            }
          </pf-glass-panel>
        }
      </div>
    </pxf-page-shell>
  `,
})
export class OverviewComponent implements OnInit {
  wealthService = inject(WealthService);
  ledgerService = inject(LedgerService);
  dashboardService = inject(DashboardService);
  workspace = inject(DashboardWorkspace);

  selectedPeriod = signal<'3m' | '6m' | '12m' | 'ytd'>('6m');
  openPanels = signal<Set<DetailPanel>>(new Set());

  readonly detailPanels: {id: DetailPanel; label: string; hint: string}[] = [
    {id: 'trends', label: 'Net Worth Trend', hint: 'Historical trajectory'},
    {id: 'spending', label: 'Spending by Category', hint: 'Where money went'},
    {id: 'cashflow', label: 'Cash Flow', hint: 'Income vs expense'},
    {id: 'transactions', label: 'Recent Transactions', hint: 'Latest outlays'},
  ];

  ngOnInit() {
    registerDashboardWidgets();
    void this.refresh();
  }

  async refresh() {
    await this.dashboardService.loadOverviewBundle(this.periodToMonths());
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

  togglePanel(id: DetailPanel) {
    const next = new Set(this.openPanels());
    if (next.has(id)) {
      next.delete(id);
    } else {
      next.add(id);
    }
    this.openPanels.set(next);
  }

  isPanelOpen(id: DetailPanel): boolean {
    return this.openPanels().has(id);
  }

  netWorthTrendPoints = computed(() => {
    const trends = this.dashboardService.trends()?.netWorth ?? [];
    if (trends.length > 0) {
      return trends.map(p => ({label: p.label, value: p.value}));
    }
    const netWorth = this.dashboardService.briefing()?.netWorth ?? this.wealthService.netWorthValue();
    return [{label: 'Now', value: netWorth}];
  });

  trendData = computed(() => {
    const cashFlow = this.dashboardService.trends()?.cashFlow ?? [];
    return cashFlow.map(p => ({label: p.label, income: p.income, expense: p.expense}));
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

  periodBtnClass(period: '3m' | '6m' | '12m' | 'ytd') {
    return (
      'px-3 py-1.5 rounded-lg transition-all border-none bg-transparent cursor-pointer ' +
      (this.selectedPeriod() === period ? 'bg-white/10 text-white font-bold' : 'text-slate-400 hover:text-white')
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
