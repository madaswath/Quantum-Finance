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
      <div class="space-y-6">
        <!-- 1. TOP SUMMARY CARDS -->
        <div class="grid grid-cols-1 md:grid-cols-3 gap-4">
          <pf-glass-panel padding="sm" className="space-y-1">
            <div class="flex items-center justify-between text-slate-400 font-mono text-[10px] uppercase font-bold">
              <span>Total Income</span>
              <mat-icon class="text-emerald-400 !text-sm">south_west</mat-icon>
            </div>
            <div class="text-2xl font-bold text-emerald-400 font-display">
              {{ wealthService.isPrivacyModeActive() ? '••••••' : ('₹' + totalIncome().toLocaleString('en-IN')) }}
            </div>
            <p class="text-[10px] text-slate-500 font-mono">This Month</p>
          </pf-glass-panel>

          <pf-glass-panel padding="sm" className="space-y-1">
            <div class="flex items-center justify-between text-slate-400 font-mono text-[10px] uppercase font-bold">
              <span>Total Expenses</span>
              <mat-icon class="text-rose-400 !text-sm">north_east</mat-icon>
            </div>
            <div class="text-2xl font-bold text-rose-400 font-display">
              {{ wealthService.isPrivacyModeActive() ? '••••••' : ('₹' + totalExpenses().toLocaleString('en-IN')) }}
            </div>
            <p class="text-[10px] text-slate-500 font-mono">This Month</p>
          </pf-glass-panel>

          <pf-glass-panel padding="sm" className="space-y-1">
            <div class="flex items-center justify-between text-slate-400 font-mono text-[10px] uppercase font-bold">
              <span>Total Invested</span>
              <mat-icon class="text-cyan-400 !text-sm">show_chart</mat-icon>
            </div>
            <div class="text-2xl font-bold text-cyan-400 font-display">
              {{ wealthService.isPrivacyModeActive() ? '••••••' : ('₹' + totalInvested().toLocaleString('en-IN')) }}
            </div>
            <p class="text-[10px] text-slate-500 font-mono">{{ investedPct() }}% of income</p>
          </pf-glass-panel>
        </div>

        <!-- 2. DONUT CHARTS (EXPENSE & INCOME BY CATEGORY) -->
        <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
          <pf-glass-panel className="space-y-3">
            <div class="flex items-center justify-between border-b border-white/5 pb-2">
              <h3 class="text-xs font-bold text-white font-mono uppercase tracking-wider">Expenses by Category</h3>
              <span class="text-[10px] font-mono text-slate-400">1-Month Breakdown</span>
            </div>
            @if (expenseChartData().length > 0) {
              <app-donut-chart [data]="expenseChartData()" />
            } @else {
              <div class="py-12 text-center text-xs text-slate-500 font-mono">No expense records found</div>
            }
          </pf-glass-panel>

          <pf-glass-panel className="space-y-3">
            <div class="flex items-center justify-between border-b border-white/5 pb-2">
              <h3 class="text-xs font-bold text-white font-mono uppercase tracking-wider">Income by Category</h3>
              <span class="text-[10px] font-mono text-slate-400">1-Month Breakdown</span>
            </div>
            @if (incomeChartData().length > 0) {
              <app-donut-chart [data]="incomeChartData()" />
            } @else {
              <div class="py-12 text-center text-xs text-slate-500 font-mono">No income records found</div>
            }
          </pf-glass-panel>
        </div>

        <!-- 3. MONTHLY TREND (INCOME VS EXPENSES) -->
        <pf-glass-panel className="space-y-4">
          <div class="flex items-center justify-between border-b border-white/5 pb-2">
            <div>
              <h3 class="text-xs font-bold text-white font-mono uppercase tracking-wider">Monthly Trend — Income vs Expenses</h3>
              <p class="text-[10px] text-slate-500 mt-0.5 font-mono">Historical inflow vs outflow comparison</p>
            </div>
            <div class="flex items-center gap-1 border border-white/10 rounded-xl bg-white/5 p-0.5 text-xs font-mono">
              <button (click)="setPeriod('3m')" [class]="periodBtnClass('3m')">3M</button>
              <button (click)="setPeriod('6m')" [class]="periodBtnClass('6m')">6M</button>
              <button (click)="setPeriod('12m')" [class]="periodBtnClass('12m')">1Y</button>
              <button (click)="setPeriod('ytd')" [class]="periodBtnClass('ytd')">YTD</button>
            </div>
          </div>

          <div class="relative h-48 w-full flex items-end pt-4">
            <svg class="w-full h-full" viewBox="0 0 400 160" preserveAspectRatio="none">
              @for (item of trendData(); track item.label; let idx = $index) {
                <rect [attr.x]="getBarX(idx, 0)" [attr.y]="getBarY(item.income)" [attr.width]="14" [attr.height]="getBarHeight(item.income)" rx="3" fill="#10b981"/>
                <rect [attr.x]="getBarX(idx, 1)" [attr.y]="getBarY(item.expense)" [attr.width]="14" [attr.height]="getBarHeight(item.expense)" rx="3" fill="#ef4444"/>
              }
            </svg>
          </div>
          <div class="flex items-center justify-center gap-6 text-[10px] font-mono text-slate-400 border-t border-white/5 pt-2">
            <span class="flex items-center gap-1.5"><span class="w-2.5 h-2.5 rounded-sm bg-emerald-500"></span> Income</span>
            <span class="flex items-center gap-1.5"><span class="w-2.5 h-2.5 rounded-sm bg-rose-500"></span> Expenses</span>
          </div>
        </pf-glass-panel>

        <!-- 4. MONTHLY SPENDING BY CATEGORY SCATTER / DOT CHART -->
        <pf-glass-panel className="space-y-4">
          <div class="flex items-center justify-between border-b border-white/5 pb-2">
            <h3 class="text-xs font-bold text-white font-mono uppercase tracking-wider">Monthly Spending Distribution by Category</h3>
            <span class="text-[10px] font-mono text-slate-400">Category Scatter Dots</span>
          </div>
          <div class="relative h-40 w-full pt-4">
            <svg class="w-full h-full" viewBox="0 0 400 120" preserveAspectRatio="none">
              @for (dot of categoryScatterDots(); track dot.id) {
                <circle [attr.cx]="dot.cx" [attr.cy]="dot.cy" [attr.r]="dot.r" [attr.fill]="dot.color" opacity="0.85" />
              }
            </svg>
          </div>
          <div class="flex flex-wrap gap-3 text-[10px] font-mono text-slate-400 justify-center">
            @for (cat of categoryScatterLegend(); track cat.name) {
              <span class="flex items-center gap-1">
                <span class="w-2 h-2 rounded-full" [style.background-color]="cat.color"></span> {{ cat.name }}
              </span>
            }
          </div>
        </pf-glass-panel>

        <!-- 5. RECURRING VS ONE-OFF + BIGGEST SINGLE EXPENSES -->
        <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
          <!-- Recurring vs One-Off Cards -->
          <pf-glass-panel className="space-y-4">
            <div class="border-b border-white/5 pb-2">
              <h3 class="text-xs font-bold text-white font-mono uppercase tracking-wider">Recurring vs One-Off Spend</h3>
              <p class="text-[10px] text-slate-500 font-mono mt-0.5">Fixed obligations vs discretionary outlay</p>
            </div>
            <div class="grid grid-cols-2 gap-3">
              <div class="p-3.5 rounded-xl bg-white/5 border border-white/10 space-y-1">
                <div class="flex items-center gap-1.5 text-cyan-400 font-mono text-[10px] font-bold">
                  <mat-icon class="!text-sm">repeat</mat-icon> Recurring
                </div>
                <div class="text-lg font-bold text-white font-mono">
                  {{ wealthService.isPrivacyModeActive() ? '••••••' : ('₹' + recurringTotal().toLocaleString('en-IN')) }}
                </div>
                <p class="text-[9px] text-slate-500 font-mono">{{ recurringPct() }}% of spend</p>
              </div>

              <div class="p-3.5 rounded-xl bg-white/5 border border-white/10 space-y-1">
                <div class="flex items-center gap-1.5 text-amber-400 font-mono text-[10px] font-bold">
                  <mat-icon class="!text-sm">bolt</mat-icon> One-Off
                </div>
                <div class="text-lg font-bold text-white font-mono">
                  {{ wealthService.isPrivacyModeActive() ? '••••••' : ('₹' + oneOffTotal().toLocaleString('en-IN')) }}
                </div>
                <p class="text-[9px] text-slate-500 font-mono">{{ oneOffPct() }}% of spend</p>
              </div>
            </div>
          </pf-glass-panel>

          <!-- Biggest Single Expenses List -->
          <pf-glass-panel className="space-y-3">
            <div class="flex items-center justify-between border-b border-white/5 pb-2">
              <h3 class="text-xs font-bold text-white font-mono uppercase tracking-wider">Biggest Single Expenses</h3>
              <span class="text-[10px] font-mono text-slate-400">Top Outlays</span>
            </div>
            <div class="space-y-2 text-xs">
              @for (tx of topSingleExpenses(); track tx.id; let idx = $index) {
                <div class="p-2.5 rounded-xl bg-white/[0.02] border border-white/5 flex items-center justify-between gap-3">
                  <div class="flex items-center gap-2.5 min-w-0">
                    <span class="w-5 h-5 rounded-full bg-white/5 text-slate-400 text-[10px] font-mono font-bold flex items-center justify-center shrink-0">
                      {{ idx + 1 }}
                    </span>
                    <div class="min-w-0">
                      <div class="font-bold text-white truncate">{{ tx.note || tx.category }}</div>
                      <div class="text-[9px] text-slate-500 font-mono uppercase">{{ tx.category }}</div>
                    </div>
                  </div>
                  <div class="font-bold font-mono text-rose-400 shrink-0">
                    {{ wealthService.isPrivacyModeActive() ? '••••••' : ('−₹' + tx.amount.toLocaleString('en-IN')) }}
                  </div>
                </div>
              } @empty {
                <p class="text-center py-6 text-slate-500 font-mono text-xs">No major expenses recorded</p>
              }
            </div>
          </pf-glass-panel>
        </div>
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

  totalIncome = computed(() => {
    return this.ledgerService.transactions()
      .filter(t => t.flowDirection === 'Income')
      .reduce((sum, t) => sum + Number(t.amount || 0), 0);
  });

  totalExpenses = computed(() => {
    return this.ledgerService.transactions()
      .filter(t => t.flowDirection === 'Exp.')
      .reduce((sum, t) => sum + Number(t.amount || 0), 0);
  });

  totalInvested = computed(() => {
    return this.wealthService.assetsList()
      .filter(a => a.category === 'Investments')
      .reduce((sum, a) => sum + a.startingBalance, 0);
  });

  investedPct = computed(() => {
    const inc = this.totalIncome();
    if (inc <= 0) return 0;
    return Math.min(100, Math.round((this.totalInvested() / inc) * 100));
  });

  expenseChartData = computed(() => {
    const txs = this.ledgerService.transactions().filter(t => t.flowDirection === 'Exp.');
    const catMap: Record<string, number> = {};
    for (const t of txs) {
      catMap[t.category] = (catMap[t.category] || 0) + t.amount;
    }
    return Object.entries(catMap).map(([category, amount]) => ({category, amount}));
  });

  incomeChartData = computed(() => {
    const txs = this.ledgerService.transactions().filter(t => t.flowDirection === 'Income');
    const catMap: Record<string, number> = {};
    for (const t of txs) {
      catMap[t.category] = (catMap[t.category] || 0) + t.amount;
    }
    if (Object.keys(catMap).length === 0) {
      catMap['Salary'] = this.totalIncome() || 50000;
    }
    return Object.entries(catMap).map(([category, amount]) => ({category, amount}));
  });

  trendData = computed(() => {
    const cashFlow = this.dashboardService.trends()?.cashFlow ?? [];
    if (cashFlow.length > 0) {
      return cashFlow.map(p => ({label: p.label, income: p.income, expense: p.expense}));
    }
    return [
      {label: 'Aug 26', income: this.totalIncome(), expense: this.totalExpenses()}
    ];
  });

  categoryScatterDots = computed(() => {
    const txs = this.ledgerService.transactions().filter(t => t.flowDirection === 'Exp.');
    const colors = ['#22d3ee', '#10b981', '#f59e0b', '#ec4899', '#8b5cf6', '#3b82f6'];
    const catColorMap: Record<string, string> = {};
    let colorIdx = 0;

    return txs.slice(0, 15).map((t, idx) => {
      if (!catColorMap[t.category]) {
        catColorMap[t.category] = colors[colorIdx % colors.length];
        colorIdx++;
      }
      const cx = 30 + (idx * 24) % 340;
      const cy = 20 + (t.amount % 80);
      const r = Math.min(12, Math.max(5, t.amount / 1000));
      return {
        id: t.id,
        cx,
        cy,
        r,
        color: catColorMap[t.category],
      };
    });
  });

  categoryScatterLegend = computed(() => {
    const txs = this.ledgerService.transactions().filter(t => t.flowDirection === 'Exp.');
    const colors = ['#22d3ee', '#10b981', '#f59e0b', '#ec4899', '#8b5cf6', '#3b82f6'];
    const unique = Array.from(new Set(txs.map(t => t.category)));
    return unique.slice(0, 5).map((name, i) => ({
      name,
      color: colors[i % colors.length],
    }));
  });

  recurringTotal = computed(() => {
    const txs = this.ledgerService.transactions().filter(t => t.flowDirection === 'Exp.');
    const keywords = ['subscription', 'rent', 'emi', 'bill', 'recurring', 'net-flix', 'spotify'];
    return txs
      .filter(t => keywords.some(k => (t.note + t.category).toLowerCase().includes(k)))
      .reduce((sum, t) => sum + t.amount, 0);
  });

  oneOffTotal = computed(() => {
    const total = this.totalExpenses();
    const rec = this.recurringTotal();
    return Math.max(0, total - rec);
  });

  recurringPct = computed(() => {
    const total = this.totalExpenses();
    if (total <= 0) return 0;
    return Math.round((this.recurringTotal() / total) * 100);
  });

  oneOffPct = computed(() => {
    const total = this.totalExpenses();
    if (total <= 0) return 0;
    return 100 - this.recurringPct();
  });

  topSingleExpenses = computed(() => {
    return this.ledgerService.transactions()
      .filter(t => t.flowDirection === 'Exp.')
      .sort((a, b) => b.amount - a.amount)
      .slice(0, 5);
  });

  periodBtnClass(period: '3m' | '6m' | '12m' | 'ytd') {
    return (
      'px-3 py-1.5 rounded-lg transition-all border-none bg-transparent cursor-pointer ' +
      (this.selectedPeriod() === period ? 'bg-white/10 text-white font-bold' : 'text-slate-400 hover:text-white')
    );
  }

  getBarX(idx: number, barType: number): number {
    const count = this.trendData().length;
    const spacing = 360 / Math.max(1, count);
    return 30 + idx * spacing + barType * 16;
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

