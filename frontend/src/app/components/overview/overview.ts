import {Component, inject, computed} from '@angular/core';
import {CommonModule} from '@angular/common';
import {Router, RouterModule} from '@angular/router';
import {MatIconModule} from '@angular/material/icon';
import {WealthService} from '../../services/wealth.service';
import {LedgerService} from '../../services/ledger.service';
import {DashboardService} from '../../services/dashboard.service';
import {AIService} from '../../services/ai.service';
import {DonutChartComponent} from '../../donut-chart';
import {LineChartComponent} from '../charts/line-chart';
import {AreaChartComponent} from '../charts/area-chart';
import {RadialGaugeComponent} from '../charts/radial-gauge';
import {AnimatedNumberDirective} from '../../directives/animated-number.directive';

@Component({
  selector: 'app-overview',
  standalone: true,
  imports: [
    CommonModule, RouterModule, MatIconModule,
    DonutChartComponent, LineChartComponent, AreaChartComponent, RadialGaugeComponent, AnimatedNumberDirective
  ],
  template: `
    @if (ledgerService.isLoadingTransactions() && !dashboard.hasData()) {
      <div class="space-y-4 animate-pulse">
        <div class="premium-card h-40 skeleton"></div>
        <div class="grid grid-cols-2 lg:grid-cols-4 gap-4">
          @for (i of [1,2,3,4]; track i) { <div class="premium-card h-24 skeleton"></div> }
        </div>
        <div class="premium-card h-64 skeleton"></div>
      </div>
    } @else if (!dashboard.hasData()) {
      <!-- Empty state -->
      <div class="premium-card rounded-3xl p-10 text-center max-w-lg mx-auto mt-8 space-y-6">
        <div class="w-16 h-16 rounded-2xl bg-cyan-500/10 border border-cyan-500/20 flex items-center justify-center mx-auto text-cyan-400">
          <mat-icon class="scale-125">account_balance_wallet</mat-icon>
        </div>
        <div class="space-y-2">
          <h2 class="text-xl font-bold font-display text-white">Welcome to PocketFi</h2>
          <p class="text-sm text-slate-400">Your dashboard comes alive once you add transactions or import a statement.</p>
        </div>
        <div class="flex flex-col sm:flex-row gap-3 justify-center">
          <a routerLink="/finances" [queryParams]="{quick_action: 'expense'}" class="px-5 py-3 rounded-xl bg-cyan-400 text-slate-950 font-bold text-sm">Add first expense</a>
          <a routerLink="/finances" [queryParams]="{quick_action: 'import'}" class="px-5 py-3 rounded-xl border border-white/10 text-white text-sm hover:bg-white/5">Import CSV</a>
          <a routerLink="/goals" class="px-5 py-3 rounded-xl border border-white/10 text-white text-sm hover:bg-white/5">Create a goal</a>
        </div>
      </div>
    } @else {
      <div class="grid grid-cols-1 xl:grid-cols-12 gap-6 pb-24 md:pb-6">
        <!-- Main column -->
        <div class="xl:col-span-8 space-y-6">

          <!-- Hero: greeting + net worth + health -->
          <div class="premium-card premium-card-accent rounded-3xl p-6 md:p-8 relative overflow-hidden">
            <div class="absolute top-0 right-0 w-64 h-64 bg-gradient-to-bl from-cyan-500/10 to-violet-500/5 rounded-full blur-3xl pointer-events-none"></div>
            <div class="relative z-10 flex flex-col lg:flex-row lg:items-end lg:justify-between gap-6">
              <div class="space-y-3">
                <p class="text-sm text-slate-400 font-sans">
                  👋 {{ dashboard.greeting() }}, <span class="text-white font-semibold">{{ wealthService.profileName() || 'there' }}</span>
                </p>
                <div>
                  <p class="text-[10px] uppercase tracking-widest text-slate-500 font-mono font-bold mb-1">Net Worth</p>
                  <h1 class="text-4xl md:text-5xl font-bold font-display text-white count-animate">
                    <span [appAnimatedNumber]="wealthService.netWorthValue()" animatedNumberPrefix="₹"></span>
                  </h1>
                  @if (dashboard.netWorthDeltaThisMonth() !== 0) {
                    <p [class]="'text-sm font-mono mt-2 flex items-center gap-1 ' + (dashboard.netWorthDeltaThisMonth() >= 0 ? 'text-emerald-400' : 'text-rose-400')">
                      <mat-icon class="scale-75">{{ dashboard.netWorthDeltaThisMonth() >= 0 ? 'arrow_upward' : 'arrow_downward' }}</mat-icon>
                      {{ dashboard.netWorthDeltaThisMonth() >= 0 ? '↑' : '↓' }}
                      ₹{{ Math.abs(dashboard.netWorthDeltaThisMonth()).toLocaleString('en-IN') }} this month
                    </p>
                  }
                </div>
              </div>
              <div class="flex items-center gap-4">
                <div class="text-center">
                  <div class="relative w-20 h-20">
                    <svg class="w-full h-full -rotate-90" viewBox="0 0 36 36">
                      <circle cx="18" cy="18" r="15.5" fill="none" stroke="rgba(255,255,255,0.08)" stroke-width="3"/>
                      <circle cx="18" cy="18" r="15.5" fill="none" stroke="url(#healthGrad)" stroke-width="3"
                        [attr.stroke-dasharray]="healthCircumference"
                        [attr.stroke-dashoffset]="healthOffset()"
                        stroke-linecap="round" class="transition-all duration-500"/>
                      <defs>
                        <linearGradient id="healthGrad" x1="0%" y1="0%" x2="100%" y2="0%">
                          <stop offset="0%" stop-color="#22d3ee"/>
                          <stop offset="100%" stop-color="#a78bfa"/>
                        </linearGradient>
                      </defs>
                    </svg>
                    <span class="absolute inset-0 flex items-center justify-center text-lg font-bold font-display text-white">{{ dashboard.healthScore() }}</span>
                  </div>
                  <p class="text-[9px] uppercase tracking-wider text-slate-500 font-mono mt-1">Health</p>
                </div>
              </div>
            </div>
          </div>

          <!-- Quick actions -->
          <div class="flex gap-2 overflow-x-auto pb-1 scrollbar-hide snap-x">
            @for (action of quickActions; track action.label) {
              <button (click)="onQuickAction(action)" class="snap-start shrink-0 flex items-center gap-2 px-4 py-3 rounded-2xl premium-card hover:border-cyan-400/30 transition-all duration-300 cursor-pointer min-w-[120px]">
                <div [class]="'w-9 h-9 rounded-xl flex items-center justify-center ' + action.bg">
                  <mat-icon class="scale-75">{{ action.icon }}</mat-icon>
                </div>
                <span class="text-xs font-semibold text-white whitespace-nowrap">{{ action.label }}</span>
              </button>
            }
            <a routerLink="/review" class="snap-start shrink-0 flex items-center gap-2 px-4 py-3 rounded-2xl premium-card border-violet-500/20 hover:border-violet-400/40 transition-all min-w-[120px]">
              <div class="w-9 h-9 rounded-xl flex items-center justify-center bg-violet-500/15 text-violet-400">
                <mat-icon class="scale-75">calendar_month</mat-icon>
              </div>
              <span class="text-xs font-semibold text-white whitespace-nowrap">Review</span>
            </a>
          </div>

          @if (dashboard.topBudgetGauges().length > 0) {
            <div class="premium-card rounded-2xl p-5">
              <h3 class="text-xs font-bold text-white uppercase tracking-wider font-mono mb-4">Budget Usage</h3>
              <div class="flex flex-wrap justify-around gap-4">
                @for (g of dashboard.topBudgetGauges(); track g.category) {
                  <app-radial-gauge
                    [label]="g.category"
                    [subLabel]="'₹' + g.spent.toLocaleString('en-IN') + ' / ₹' + g.limit.toLocaleString('en-IN')"
                    [spent]="g.spent"
                    [limit]="g.limit"
                    [gaugeColor]="g.spent > g.limit ? '#f43f5e' : g.spent / g.limit > 0.85 ? '#fbbf24' : '#22d3ee'" />
                }
              </div>
            </div>
          }

          <!-- KPI mini cards -->
          <div class="grid grid-cols-2 lg:grid-cols-4 gap-4">
            @for (kpi of kpiCards(); track kpi.label) {
              <div class="premium-card rounded-2xl p-4 transition-all duration-300 hover:-translate-y-0.5">
                <div class="flex items-center justify-between mb-2">
                  <span class="text-[9px] uppercase tracking-wider text-slate-500 font-mono font-bold">{{ kpi.label }}</span>
                  <mat-icon [class]="'scale-75 ' + kpi.iconColor">{{ kpi.icon }}</mat-icon>
                </div>
                <p class="text-xl font-bold font-display text-white">{{ kpi.value }}</p>
                @if (kpi.delta) {
                  <p [class]="'text-[10px] font-mono mt-1 ' + kpi.deltaClass">{{ kpi.delta }}</p>
                }
              </div>
            }
          </div>

          <!-- Charts row 1 -->
          <div class="grid grid-cols-1 lg:grid-cols-2 gap-6">
            @defer (on viewport) {
            <div class="premium-card rounded-2xl p-5">
              <h3 class="text-xs font-bold text-white uppercase tracking-wider font-mono mb-4 flex items-center gap-2">
                <mat-icon class="scale-75 text-cyan-400">show_chart</mat-icon> Net Worth Trend
              </h3>
              <app-line-chart [data]="dashboard.netWorthTrend()" color="#22d3ee"></app-line-chart>
            </div>
            } @placeholder {
              <div class="premium-card rounded-2xl p-5 h-56 skeleton"></div>
            }
            @defer (on viewport) {
            <div class="premium-card rounded-2xl p-5">
              <h3 class="text-xs font-bold text-white uppercase tracking-wider font-mono mb-4 flex items-center gap-2">
                <mat-icon class="scale-75 text-emerald-400">stacked_line_chart</mat-icon> Income vs Expenses
              </h3>
              <app-area-chart [data]="dashboard.cashFlowTrend()"></app-area-chart>
              <div class="flex gap-4 text-[10px] font-mono mt-2 pt-2 border-t border-white/5">
                <span class="flex items-center gap-1"><span class="w-2 h-2 rounded bg-emerald-500"></span> Income</span>
                <span class="flex items-center gap-1"><span class="w-2 h-2 rounded bg-rose-500"></span> Expense</span>
              </div>
            </div>
            } @placeholder {
              <div class="premium-card rounded-2xl p-5 h-56 skeleton"></div>
            }
          </div>

          <!-- Charts row 2 -->
          <div class="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div class="premium-card rounded-2xl p-5">
              <h3 class="text-xs font-bold text-white uppercase tracking-wider font-mono mb-2">Spending Categories</h3>
              <app-donut-chart [data]="dashboard.spendingByCategory()"></app-donut-chart>
            </div>
            <div class="premium-card rounded-2xl p-5">
              <h3 class="text-xs font-bold text-white uppercase tracking-wider font-mono mb-2">Asset Allocation</h3>
              <app-donut-chart [data]="dashboard.assetAllocation()"></app-donut-chart>
            </div>
          </div>

          <!-- Goal progress -->
          @if (dashboard.goalProgress().length > 0) {
            <div class="premium-card rounded-2xl p-5 space-y-4">
              <h3 class="text-xs font-bold text-white uppercase tracking-wider font-mono">Goal Progress</h3>
              @for (goal of dashboard.goalProgress(); track goal.name) {
                <div class="space-y-1.5">
                  <div class="flex justify-between text-xs">
                    <span class="text-slate-300 font-medium truncate pr-2">{{ goal.name }}</span>
                    <span class="text-cyan-400 font-mono font-bold shrink-0">{{ goal.pct }}%</span>
                  </div>
                  <div class="h-2 rounded-full bg-white/5 overflow-hidden">
                    <div class="h-full rounded-full bg-gradient-to-r from-cyan-400 to-violet-500 transition-all duration-500"
                      [style.width.%]="goal.pct"></div>
                  </div>
                </div>
              }
            </div>
          }

          <!-- Financial health breakdown -->
          <div class="premium-card rounded-2xl p-5">
            <h3 class="text-xs font-bold text-white uppercase tracking-wider font-mono mb-4">Financial Health Breakdown</h3>
            <div class="grid grid-cols-2 md:grid-cols-3 gap-4">
              @for (dim of dashboard.healthDimensions(); track dim.key) {
                <div class="rounded-xl bg-white/[0.02] border border-white/5 p-3 space-y-2">
                  <div class="flex items-center gap-2">
                    <mat-icon class="scale-75 text-slate-400">{{ dim.icon }}</mat-icon>
                    <span class="text-[10px] font-mono text-slate-400 uppercase">{{ dim.label }}</span>
                  </div>
                  <div class="flex items-end gap-2">
                    <span class="text-2xl font-bold font-display text-white">{{ dim.score }}</span>
                    <span class="text-[10px] text-slate-500 pb-1">/100</span>
                  </div>
                  <div class="h-1 rounded-full bg-white/5 overflow-hidden">
                    <div class="h-full rounded-full transition-all duration-500"
                      [style.width.%]="dim.score"
                      [class]="dim.score >= 70 ? 'bg-emerald-500' : dim.score >= 40 ? 'bg-amber-500' : 'bg-rose-500'"></div>
                  </div>
                  <p class="text-[9px] text-slate-500 font-mono">{{ dim.hint }}</p>
                </div>
              }
            </div>
          </div>

          <!-- Arthur insights (mobile/tablet) -->
          <div class="xl:hidden premium-card rounded-2xl p-5 space-y-3">
            <h3 class="text-xs font-bold text-white uppercase tracking-wider font-mono flex items-center gap-2">
              <span class="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span> Arthur Insights
            </h3>
            @for (insight of dashboard.arthurInsights(); track insight.text) {
              <div [class]="'rounded-xl p-3 border text-xs ' + insightClass(insight.type)">
                <div class="flex gap-2">
                  <mat-icon class="scale-75 shrink-0">{{ insight.icon }}</mat-icon>
                  <span>{{ insight.text }}</span>
                </div>
              </div>
            }
            <button (click)="aiService.requestChatOpen()" class="w-full py-2.5 rounded-xl bg-cyan-400/10 text-cyan-400 text-xs font-bold border border-cyan-400/20 cursor-pointer">Ask Arthur</button>
          </div>
        </div>

        <!-- Right column: Arthur (desktop) -->
        <aside class="hidden xl:block xl:col-span-4 space-y-4">
          <div class="premium-card rounded-2xl p-5 sticky top-20 space-y-4">
            <div class="flex items-center justify-between">
              <h3 class="text-xs font-bold text-white uppercase tracking-wider font-mono flex items-center gap-2">
                <span class="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span> Arthur Insights
              </h3>
              <button (click)="aiService.requestChatOpen()" class="text-[10px] font-mono text-cyan-400 hover:text-cyan-300 cursor-pointer">Ask Arthur →</button>
            </div>
            @for (insight of dashboard.arthurInsights(); track insight.text) {
              <div [class]="'rounded-xl p-3 border text-xs leading-relaxed ' + insightClass(insight.type)">
                <div class="flex gap-2">
                  <mat-icon class="scale-75 shrink-0 mt-0.5">{{ insight.icon }}</mat-icon>
                  <span>{{ insight.text }}</span>
                </div>
              </div>
            }
            <div class="rounded-xl bg-gradient-to-br from-violet-500/10 to-cyan-500/10 border border-white/10 p-4 space-y-2">
              <p class="text-[10px] uppercase font-mono text-slate-500">Daily tip</p>
              <p class="text-xs text-slate-300">Review subscriptions monthly — unused services often drain 5–8% of discretionary spend.</p>
              <button (click)="aiService.requestChatOpen()" class="w-full py-2 rounded-lg bg-white/5 hover:bg-white/10 text-cyan-400 text-[10px] font-mono font-bold border border-white/10 cursor-pointer transition-colors">
                Chat with Arthur
              </button>
            </div>
          </div>
        </aside>
      </div>
    }
  `
})
export class OverviewComponent {
  wealthService = inject(WealthService);
  ledgerService = inject(LedgerService);
  dashboard = inject(DashboardService);
  aiService = inject(AIService);
  private router = inject(Router);

  Math = Math;
  healthCircumference = 2 * Math.PI * 15.5;

  healthOffset = computed(() => {
    const score = this.dashboard.healthScore();
    return this.healthCircumference * (1 - score / 100);
  });

  quickActions = [
    { label: '+ Expense', icon: 'remove_circle_outline', bg: 'bg-rose-500/15 text-rose-400', route: '/finances', action: 'expense' },
    { label: '+ Income', icon: 'add_circle_outline', bg: 'bg-emerald-500/15 text-emerald-400', route: '/finances', action: 'income' },
    { label: 'Transfer', icon: 'swap_horiz', bg: 'bg-cyan-500/15 text-cyan-400', route: '/finances', action: 'transfer' },
    { label: 'Scan SMS', icon: 'sms', bg: 'bg-violet-500/15 text-violet-400', route: '/finances', action: 'sms' },
    { label: 'Import CSV', icon: 'upload_file', bg: 'bg-amber-500/15 text-amber-400', route: '/finances', action: 'import' },
  ];

  kpiCards = computed(() => [
    {
      label: 'Assets',
      value: `₹${this.wealthService.totalAssetsValue().toLocaleString('en-IN')}`,
      icon: 'savings',
      iconColor: 'text-emerald-400',
      delta: null,
      deltaClass: ''
    },
    {
      label: 'Liabilities',
      value: `₹${this.wealthService.totalLiabilitiesValue().toLocaleString('en-IN')}`,
      icon: 'credit_card',
      iconColor: 'text-rose-400',
      delta: null,
      deltaClass: ''
    },
    {
      label: 'Monthly Savings',
      value: this.dashboard.formatCompactINR(Math.max(0, this.dashboard.monthlyIncome() - this.dashboard.monthlyExpenses())),
      icon: 'account_balance',
      iconColor: 'text-cyan-400',
      delta: `${this.dashboard.savingsRate().toFixed(0)}% rate`,
      deltaClass: 'text-emerald-400'
    },
    {
      label: 'This Month',
      value: this.dashboard.formatCompactINR(this.dashboard.monthlyExpenses()),
      icon: 'receipt',
      iconColor: 'text-amber-400',
      delta: `Income ${this.dashboard.formatCompactINR(this.dashboard.monthlyIncome())}`,
      deltaClass: 'text-slate-500'
    },
  ]);

  insightClass(type: string): string {
    switch (type) {
      case 'warning': return 'bg-rose-500/10 border-rose-500/20 text-rose-200';
      case 'positive': return 'bg-emerald-500/10 border-emerald-500/20 text-emerald-200';
      default: return 'bg-cyan-500/10 border-cyan-500/20 text-cyan-100';
    }
  }

  onQuickAction(action: { route: string; action: string }) {
    this.router.navigate([action.route], { queryParams: { quick_action: action.action } });
  }
}
