import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatIconModule } from '@angular/material/icon';
import { Router, RouterModule } from '@angular/router';
import { AuthService } from '../../services/auth.service';
import { WealthService } from '../../services/wealth.service';
import { LedgerService } from '../../services/ledger.service';
import { AIService } from '../../services/ai.service';
import { DashboardService, ArthurInsight } from '../../services/dashboard.service';
import { DonutChartComponent } from '../../donut-chart';

@Component({
  selector: 'app-overview',
  standalone: true,
  imports: [CommonModule, FormsModule, MatIconModule, RouterModule, DonutChartComponent],
  template: `
    <div class="space-y-6 animate-fade-in pb-10">
      <div class="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h2 class="text-2xl font-bold font-display text-white">Overview</h2>
          <p class="text-xs text-slate-400 font-sans">Your daily financial briefing</p>
        </div>

        <div class="flex items-center gap-2 relative">
          <div class="flex items-center border border-white/10 rounded-xl bg-white/5 p-0.5 text-xs font-mono">
            <button (click)="selectedPeriod.set('3m')" [class]="periodBtnClass('3m')">3M</button>
            <button (click)="selectedPeriod.set('6m')" [class]="periodBtnClass('6m')">6M</button>
            <button (click)="selectedPeriod.set('12m')" [class]="periodBtnClass('12m')">1Y</button>
            <button (click)="selectedPeriod.set('ytd')" [class]="periodBtnClass('ytd')">YTD</button>
          </div>

          <button (click)="refreshBriefing()" class="p-2 border border-white/10 rounded-xl bg-white/5 hover:bg-white/10 text-white transition-all cursor-pointer flex items-center justify-center" title="Refresh briefing">
            <mat-icon class="scale-90">refresh</mat-icon>
          </button>

          <button (click)="showDashboardMenu.set(!showDashboardMenu())" class="p-2 border border-white/10 rounded-xl bg-white/5 hover:bg-white/10 text-white transition-all cursor-pointer flex items-center justify-center">
            <mat-icon class="scale-90">more_vert</mat-icon>
          </button>

          @if (showDashboardMenu()) {
            <div class="absolute right-0 top-12 w-48 rounded-xl border border-white/10 bg-[#121620] p-2 shadow-2xl z-50 text-xs font-sans space-y-1">
              <button (click)="customizeDashboard()" class="w-full text-left px-3 py-2 hover:bg-white/5 hover:text-white rounded-lg transition-all border-none bg-transparent text-slate-300 cursor-pointer font-sans">Customize Dashboard</button>
              <button (click)="downloadReport()" class="w-full text-left px-3 py-2 hover:bg-white/5 hover:text-white rounded-lg transition-all border-none bg-transparent text-slate-300 cursor-pointer">Export Dashboard</button>
            </div>
          }
        </div>
      </div>

      @if (dashboardService.isLoading() && !dashboardService.briefing()) {
        <div class="glass-card rounded-2xl p-6 border border-white/10 bg-[#121620] space-y-4">
          <div class="h-4 w-40 skeleton-shimmer"></div>
          <div class="h-6 w-full skeleton-shimmer"></div>
          <div class="h-6 w-3/4 skeleton-shimmer"></div>
          <div class="h-4 w-1/2 skeleton-shimmer"></div>
        </div>
      } @else if (dashboardService.briefing(); as briefing) {
        <div class="glass-card rounded-2xl p-6 border border-cyan-400/25 bg-gradient-to-br from-[#0e1726]/90 to-[#121620] space-y-4 briefing-enter">
          <p class="text-lg font-display text-white">
            <span class="text-slate-300">{{ briefing.greeting }},</span>
            {{ briefing.userName }}.
          </p>
          <p class="text-sm text-slate-300 leading-relaxed">
            Your net worth is <span class="text-white font-semibold">₹{{ displayNetWorth().toLocaleString('en-IN') }}</span>.
            @if (briefing.netWorthChangeDirection !== 'flat') {
              <span [class]="briefing.netWorthChangeDirection === 'up' ? 'text-emerald-400' : 'text-rose-400'">
                {{ briefing.netWorthChangeDirection === 'up' ? '↑' : '↓' }}
                ₹{{ briefing.netWorthChangeMonth.toLocaleString('en-IN') }} vs last month's cash flow.
              </span>
            }
          </p>
          @if (briefing.primaryGoalName && briefing.primaryGoalProgress !== undefined) {
            <p class="text-sm text-slate-300">
              You're <span class="text-cyan-400 font-semibold">{{ briefing.primaryGoalProgress }}%</span>
              on track for <span class="text-white">{{ briefing.primaryGoalName }}</span>.
            </p>
          }
          <p class="text-sm text-slate-300">
            Arthur found <span class="text-cyan-400 font-semibold">{{ briefing.arthurInsightCount }}</span>
            insight{{ briefing.arthurInsightCount === 1 ? '' : 's' }}
            @if (briefing.potentialMonthlySavings > 0) {
              that could save approximately
              <span class="text-emerald-400 font-semibold">₹{{ briefing.potentialMonthlySavings.toLocaleString('en-IN') }}/month</span>.
            }.
          </p>
        </div>
      }

      <div class="glass-card rounded-2xl p-5 border border-white/10 bg-[#121620] space-y-3 font-sans">
        <div class="flex items-center justify-between border-b border-white/5 pb-2">
          <span class="text-xs font-bold text-white uppercase tracking-wider font-mono">Today</span>
          <span class="text-[10px] text-slate-500 font-mono">{{ todayDateString }}</span>
        </div>
        <div class="grid grid-cols-2 md:grid-cols-4 gap-4 text-xs">
          <div class="space-y-1">
            <span class="text-slate-400 block">Spent Today</span>
            <span class="text-sm font-bold text-white font-mono">₹{{ todaySpent().toLocaleString('en-IN') }}</span>
          </div>
          <div class="space-y-1">
            <span class="text-slate-400 block">Remaining Budget</span>
            <span class="text-sm font-bold text-white font-mono">₹{{ remainingBudget().toLocaleString('en-IN') }}</span>
          </div>
          <div class="space-y-1">
            <span class="text-slate-400 block">Savings Rate</span>
            <span class="text-sm font-bold text-emerald-400 font-mono">{{ savingsRateDisplay() }}%</span>
          </div>
          <div class="space-y-1">
            <span class="text-slate-400 block">Arthur Alerts</span>
            <span class="text-sm font-bold text-cyan-400">{{ dashboardService.briefing()?.arthurInsightCount ?? 0 }} active</span>
          </div>
        </div>
      </div>

      @if (primaryInsight(); as insight) {
        <div class="glass-card rounded-2xl p-4 border border-cyan-400/20 bg-[#0e1726]/60 flex flex-col sm:flex-row sm:items-center justify-between gap-4 briefing-enter">
          <div class="flex items-start gap-3">
            <mat-icon [class]="insightIconClass(insight.severity)">smart_toy</mat-icon>
            <div class="text-xs space-y-1">
              <span class="font-bold text-white block">{{ insight.title }}</span>
              <span class="text-slate-400 leading-relaxed">{{ insight.message }}</span>
            </div>
          </div>
          <div class="flex gap-2 shrink-0">
            @if (insight.actionLabel) {
              <button (click)="onInsightAction(insight)" class="px-3 py-1.5 bg-cyan-400/10 hover:bg-cyan-400/20 text-cyan-400 border border-cyan-400/20 rounded-xl text-[10px] font-bold font-mono transition-all cursor-pointer">
                {{ insight.actionLabel }}
              </button>
            }
            <button (click)="aiService.isChatOpen.set(true)" class="px-3 py-1.5 bg-white/5 hover:bg-white/10 text-white border border-white/10 rounded-xl text-[10px] font-bold font-mono transition-all cursor-pointer">
              Ask Arthur
            </button>
          </div>
        </div>
      }

      <div>
        <h3 class="text-xs font-bold text-slate-500 uppercase tracking-widest font-mono mb-4">Key Metrics</h3>
        @if (dashboardService.isLoading() && !dashboardService.briefing()) {
          <div class="grid grid-cols-1 md:grid-cols-4 gap-6">
            @for (i of [1,2,3,4]; track i) {
              <div class="glass-card rounded-2xl p-6 border border-white/10 bg-[#121620] h-32 skeleton-shimmer"></div>
            }
          </div>
        } @else {
          <div class="grid grid-cols-1 md:grid-cols-4 gap-6">
            <div class="glass-card rounded-2xl p-6 border border-white/10 bg-[#121620] relative overflow-hidden transition-all duration-300 hover:-translate-y-1">
              <div class="flex items-center justify-between mb-4">
                <span class="text-xs font-bold text-slate-400 uppercase tracking-wider font-mono">Net Worth</span>
                <div class="h-8 w-8 rounded-lg bg-emerald-500/10 flex items-center justify-center text-emerald-400">
                  <mat-icon class="scale-90">wallet</mat-icon>
                </div>
              </div>
              <div class="space-y-1">
                <h3 class="text-2xl font-bold text-white font-display">₹{{ displayNetWorth().toLocaleString('en-IN') }}</h3>
                <p class="text-[10px] text-slate-500 font-mono">Combined Ledger Assets</p>
              </div>
            </div>

            <div class="glass-card rounded-2xl p-6 border border-white/10 bg-[#121620] relative overflow-hidden transition-all duration-300 hover:-translate-y-1">
              <div class="flex items-center justify-between mb-4">
                <span class="text-xs font-bold text-slate-400 uppercase tracking-wider font-mono">Health Score</span>
                <div class="h-8 w-8 rounded-lg bg-cyan-500/10 flex items-center justify-center text-cyan-400">
                  <mat-icon class="scale-90">favorite_border</mat-icon>
                </div>
              </div>
              <div class="space-y-1">
                <h3 class="text-2xl font-bold text-white font-display">{{ healthScore() }}%</h3>
                <p class="text-[10px] text-slate-500 font-mono">Fiduciary Advisor Audit</p>
              </div>
            </div>

            <div class="glass-card rounded-2xl p-6 border border-white/10 bg-[#121620] relative overflow-hidden transition-all duration-300 hover:-translate-y-1">
              <div class="flex items-center justify-between mb-4">
                <span class="text-xs font-bold text-slate-400 uppercase tracking-wider font-mono">Savings Rate</span>
                <div class="h-8 w-8 rounded-lg bg-teal-500/10 flex items-center justify-center text-teal-400">
                  <mat-icon class="scale-90">percent</mat-icon>
                </div>
              </div>
              <div class="space-y-1">
                <h3 class="text-2xl font-bold text-white font-display">{{ savingsRateDisplay() }}%</h3>
                <p class="text-[10px] text-slate-500 font-mono">Savings Margin This Month</p>
              </div>
            </div>

            <div class="glass-card rounded-2xl p-6 border border-white/10 bg-[#121620] relative overflow-hidden transition-all duration-300 hover:-translate-y-1">
              <div class="flex items-center justify-between mb-4">
                <span class="text-xs font-bold text-slate-400 uppercase tracking-wider font-mono">Liquidity Reserves</span>
                <div class="h-8 w-8 rounded-lg bg-amber-500/10 flex items-center justify-center text-amber-400">
                  <mat-icon class="scale-90">shield</mat-icon>
                </div>
              </div>
              <div class="space-y-2">
                <h3 class="text-2xl font-bold text-white font-display">₹{{ liquidityReserves().toLocaleString('en-IN') }}</h3>
                <div class="space-y-1">
                  <div class="flex justify-between text-[9px] text-slate-500 font-mono">
                    <span>Reserve Level:</span>
                    <span>{{ Math.round(liquidityReserveMonths() * 10) / 10 }} months expense</span>
                  </div>
                  <div class="w-full h-1 bg-white/5 rounded-full overflow-hidden">
                    <div class="h-full bg-amber-400" [style.width.%]="Math.min(100, (liquidityReserveMonths() / 6) * 100)"></div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        }
      </div>

      <div class="grid grid-cols-1 lg:grid-cols-12 gap-8">
        <div class="lg:col-span-7 space-y-6">
          <div class="glass-card rounded-2xl p-6 border border-white/10 bg-[#121620] space-y-4">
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
          </div>

          <div class="glass-card rounded-2xl p-6 border border-white/10 bg-[#121620]">
            <h3 class="text-sm font-bold text-white uppercase tracking-wider font-mono mb-4">Spending by Category</h3>
            <app-donut-chart [data]="spendingChartData()"></app-donut-chart>
          </div>

          <div class="glass-card rounded-2xl p-6 border border-white/10 bg-[#121620] flex flex-col justify-between">
            <div class="flex items-center justify-between mb-4">
              <h3 class="text-sm font-bold text-white uppercase tracking-wider font-mono">Cash Flow Trend</h3>
            </div>
            <div class="relative h-44 w-full flex items-end pt-4">
              <svg class="w-full h-full" viewBox="0 0 400 160" preserveAspectRatio="none">
                <line x1="30" y1="20" x2="390" y2="20" stroke="rgba(255,255,255,0.05)" stroke-width="1" stroke-dasharray="3"/>
                <line x1="30" y1="70" x2="390" y2="70" stroke="rgba(255,255,255,0.05)" stroke-width="1" stroke-dasharray="3"/>
                <line x1="30" y1="120" x2="390" y2="120" stroke="rgba(255,255,255,0.05)" stroke-width="1" stroke-dasharray="3"/>
                <line x1="30" y1="140" x2="390" y2="140" stroke="rgba(255,255,255,0.15)" stroke-width="1"/>
                @for (item of trendData(); track item.label; let idx = $index) {
                  <rect [attr.x]="getBarX(idx, 0)" [attr.y]="getBarY(item.income)" [attr.width]="12" [attr.height]="getBarHeight(item.income)" rx="3" fill="#10b981" class="transition-all duration-500 hover:opacity-85"/>
                  <rect [attr.x]="getBarX(idx, 1)" [attr.y]="getBarY(item.expense)" [attr.width]="12" [attr.height]="getBarHeight(item.expense)" rx="3" fill="#ef4444" class="transition-all duration-500 hover:opacity-85"/>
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
          </div>
        </div>

        <div class="lg:col-span-5 space-y-6">
          <div class="glass-card rounded-2xl p-6 border border-white/10 bg-[#121620] space-y-4">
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
                <div class="text-center py-10 space-y-2">
                  <div class="text-2xl">📋</div>
                  <p class="text-slate-500 font-sans">No recent outlays recorded.</p>
                  <a routerLink="/finances" class="text-cyan-400 text-[10px] font-bold font-mono">Add your first transaction</a>
                </div>
              }
            </div>
            <button routerLink="/finances" class="w-full py-2 bg-white/5 hover:bg-white/10 text-white rounded-xl text-xs font-bold font-mono transition-colors border border-white/10 cursor-pointer text-center">
              View All Finances
            </button>
          </div>

          <div class="glass-card rounded-2xl p-6 border border-white/10 bg-[#121620] space-y-4">
            <h3 class="text-sm font-bold text-white uppercase tracking-wider font-mono border-b border-white/5 pb-2">Arthur Insights</h3>
            <div class="space-y-3.5 text-xs text-slate-300">
              @for (insight of arthurInsights(); track insight.id) {
                <div class="flex items-start gap-2.5 p-3 bg-white/5 rounded-xl border border-white/5">
                  <mat-icon [class]="insightIconClass(insight.severity) + ' scale-90'">{{ insightSeverityIcon(insight.severity) }}</mat-icon>
                  <div class="flex-1">
                    <span class="font-bold text-white block">{{ insight.title }}</span>
                    <span class="text-slate-400 leading-relaxed">{{ insight.message }}</span>
                    @if (insight.actionLabel) {
                      <button (click)="onInsightAction(insight)" class="mt-2 px-2.5 py-1 bg-cyan-400/10 hover:bg-cyan-400/20 text-cyan-400 border border-cyan-400/20 rounded-lg text-[9px] font-bold font-mono transition-all cursor-pointer border-none">
                        {{ insight.actionLabel }}
                      </button>
                    }
                  </div>
                </div>
              } @empty {
                <div class="text-center py-6 text-slate-500">Arthur is analyzing your ledger…</div>
              }
            </div>
          </div>
        </div>
      </div>
    </div>
  `,
})
export class OverviewComponent implements OnInit {
  authService = inject(AuthService);
  wealthService = inject(WealthService);
  ledgerService = inject(LedgerService);
  aiService = inject(AIService);
  dashboardService = inject(DashboardService);
  router = inject(Router);
  Math = Math;

  todayDateString = new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'short' });
  selectedPeriod = signal<'3m' | '6m' | '12m' | 'ytd'>('3m');
  showDashboardMenu = signal<boolean>(false);
  displayNetWorth = signal(0);

  ngOnInit() {
    void this.refreshBriefing();
  }

  async refreshBriefing() {
    await this.dashboardService.loadBriefing();
    const briefing = this.dashboardService.briefing();
    const target = briefing?.netWorth ?? this.wealthService.netWorthValue();
    this.animateNetWorth(target);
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

  primaryInsight = computed(() => {
    const insights = this.dashboardService.briefing()?.insights ?? [];
    return insights.find((i) => i.id === 'category-spike') ?? insights[0] ?? null;
  });

  arthurInsights = computed(() => this.dashboardService.briefing()?.insights ?? []);

  todaySpent = computed(() => this.dashboardService.briefing()?.todaySpent ?? this.computeTodaySpent());

  remainingBudget = computed(() => this.dashboardService.briefing()?.remainingBudget ?? this.computeRemainingBudget());

  savingsRateDisplay = computed(() => {
    const fromApi = this.dashboardService.briefing()?.savingsRate;
    return fromApi !== undefined ? fromApi : this.monthlySavingsRate();
  });

  periodBtnClass(period: '3m' | '6m' | '12m' | 'ytd') {
    return (
      'px-3 py-1.5 rounded-lg transition-all border-none bg-transparent cursor-pointer ' +
      (this.selectedPeriod() === period ? 'bg-white/10 text-white font-bold' : 'text-slate-400 hover:text-white')
    );
  }

  insightIconClass(severity: ArthurInsight['severity']) {
    if (severity === 'warning') return 'text-amber-400';
    if (severity === 'success') return 'text-emerald-400';
    return 'text-cyan-400';
  }

  insightSeverityIcon(severity: ArthurInsight['severity']) {
    if (severity === 'warning') return 'warning';
    if (severity === 'success') return 'check_circle';
    return 'offline_bolt';
  }

  onInsightAction(insight: ArthurInsight) {
    if (insight.actionRoute) {
      this.router.navigate([insight.actionRoute]);
    } else {
      this.aiService.isChatOpen.set(true);
    }
  }

  customizeDashboard() {
    this.showDashboardMenu.set(false);
  }

  downloadReport() {
    this.showDashboardMenu.set(false);
  }

  monthlySavingsRate = computed(() => {
    const txs = this.ledgerService.transactions();
    const now = new Date();
    const thisMonthTxs = txs.filter((t) => {
      const d = new Date(t.createdAt);
      return d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth();
    });
    const income = thisMonthTxs.filter((t) => t.flowDirection === 'Income').reduce((sum, t) => sum + Number(t.amount), 0);
    const expense = thisMonthTxs.filter((t) => t.flowDirection === 'Exp.').reduce((sum, t) => sum + Number(t.amount), 0);
    if (income <= 0) return 0;
    return Math.max(0, Math.round(((income - expense) / income) * 100));
  });

  computeTodaySpent(): number {
    const today = new Date().toDateString();
    return this.ledgerService
      .transactions()
      .filter((t) => t.flowDirection === 'Exp.' && new Date(t.createdAt).toDateString() === today)
      .reduce((sum, t) => sum + Number(t.amount), 0);
  }

  computeRemainingBudget(): number {
    const budgets = this.ledgerService.categoryBudgets();
    const total = Object.values(budgets).reduce((sum, v) => sum + Number(v), 0);
    const now = new Date();
    const spent = this.ledgerService
      .transactions()
      .filter((t) => {
        const d = new Date(t.createdAt);
        return t.flowDirection === 'Exp.' && d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth();
      })
      .reduce((sum, t) => sum + Number(t.amount), 0);
    return Math.max(0, total - spent);
  }

  netWorthTrendPoints = computed(() => {
    const netWorth = this.displayNetWorth() || this.wealthService.netWorthValue();
    return [
      { label: 'Feb', value: Math.round(netWorth * 0.85) },
      { label: 'Mar', value: Math.round(netWorth * 0.9) },
      { label: 'Apr', value: Math.round(netWorth * 0.88) },
      { label: 'May', value: Math.round(netWorth * 0.94) },
      { label: 'Jun', value: Math.round(netWorth * 0.97) },
      { label: 'Jul', value: netWorth },
    ];
  });

  getTrendPointX(idx: number): number {
    return 30 + idx * 68;
  }

  getTrendPointY(value: number): number {
    const pts = this.netWorthTrendPoints();
    const values = pts.map((p) => p.value);
    const max = Math.max(...values, 1);
    const min = Math.min(...values, 0);
    const range = max - min || 1;
    return 100 - ((value - min) / range) * 80;
  }

  getNetWorthTrendPath(): string {
    const pts = this.netWorthTrendPoints();
    if (pts.length === 0) return '';
    return pts
      .map((pt, idx) => {
        const prefix = idx === 0 ? 'M' : 'L';
        return `${prefix}${this.getTrendPointX(idx)} ${this.getTrendPointY(pt.value)}`;
      })
      .join(' ');
  }

  healthScore = computed(() => {
    const netWorth = this.wealthService.netWorthValue();
    if (netWorth <= 0) return 45;
    const hasGoals = this.wealthService.milestones().length > 0;
    return hasGoals ? 88 : 74;
  });

  liquidityReserves = computed(() => {
    return this.wealthService
      .accounts()
      .filter((a) => a.category === 'Savings' || a.type?.toLowerCase() === 'bank' || a.type?.toLowerCase() === 'cash')
      .reduce((sum, a) => sum + Number(a.startingBalance), 0);
  });

  liquidityReserveMonths = computed(() => {
    const txs = this.ledgerService.transactions().filter((t) => t.flowDirection === 'Exp.');
    const months = new Set(txs.map((t) => new Date(t.createdAt).toISOString().slice(0, 7)));
    const totalExpense = txs.reduce((sum, t) => sum + Number(t.amount), 0);
    const divisor = months.size || 1;
    const avgExpense = totalExpense > 0 ? totalExpense / divisor : 45000;
    return this.liquidityReserves() / avgExpense;
  });

  recentTransactions = computed(() => this.ledgerService.transactions().slice(0, 5));

  spendingChartData = computed(() => {
    const txs = this.ledgerService.transactions().filter((t) => t.flowDirection === 'Exp.');
    const catMap: Record<string, number> = {};
    for (const t of txs) {
      catMap[t.category] = (catMap[t.category] || 0) + t.amount;
    }
    return Object.entries(catMap).map(([category, amount]) => ({ category, amount }));
  });

  trendData = computed(() => {
    const txs = this.ledgerService.transactions();
    const period = this.selectedPeriod();
    const now = new Date();

    let monthCount = 3;
    if (period === '6m') monthCount = 6;
    else if (period === '12m') monthCount = 12;
    else if (period === 'ytd') monthCount = now.getMonth() + 1;

    const data: { label: string; income: number; expense: number }[] = [];

    for (let i = monthCount - 1; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const label = d.toLocaleString('default', { month: 'short' });

      const monthlyTxs = txs.filter((t) => {
        const txDate = new Date(t.createdAt);
        return txDate.getFullYear() === d.getFullYear() && txDate.getMonth() === d.getMonth();
      });

      const income = monthlyTxs.filter((t) => t.flowDirection === 'Income').reduce((sum, t) => sum + Number(t.amount), 0);
      const expense = monthlyTxs.filter((t) => t.flowDirection === 'Exp.').reduce((sum, t) => sum + Number(t.amount), 0);

      data.push({ label, income, expense });
    }

    return data;
  });

  getBarX(idx: number, barType: number): number {
    const count = this.trendData().length;
    const spacing = 360 / Math.max(1, count);
    return 30 + idx * spacing + barType * 15;
  }

  getBarY(value: number): number {
    const max = this.getMaxTrendValue() || 1;
    const height = (value / max) * 110;
    return 140 - height;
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
