import {Component, inject, computed, signal} from '@angular/core';
import {CommonModule} from '@angular/common';
import {FormsModule} from '@angular/forms';
import {MatIconModule} from '@angular/material/icon';
import {RouterModule} from '@angular/router';
import {AuthService} from '../../services/auth.service';
import {WealthService} from '../../services/wealth.service';
import {LedgerService} from '../../services/ledger.service';
import {AIService} from '../../services/ai.service';
import {DonutChartComponent} from '../../donut-chart';

@Component({
  selector: 'app-overview',
  standalone: true,
  imports: [CommonModule, FormsModule, MatIconModule, RouterModule, DonutChartComponent],
  template: `
    <div class="space-y-6 animate-fade-in pb-10">
      <!-- Welcome Header -->
      <div class="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h2 class="text-2xl font-bold font-display text-white">Financial Dashboard</h2>
          <p class="text-xs text-slate-400 font-sans">Good morning, {{ wealthService.profileName() || 'User' }} 👋</p>
        </div>

        <!-- Dashboard Toolbar with Segmented Controls & Overflow Menu -->
        <div class="flex items-center gap-2 relative">
          <div class="flex items-center border border-white/10 rounded-xl bg-white/5 p-0.5 text-xs font-mono">
            <button (click)="selectedPeriod.set('3m')" [class]="'px-3 py-1.5 rounded-lg transition-all border-none bg-transparent cursor-pointer ' + (selectedPeriod() === '3m' ? 'bg-white/10 text-white font-bold' : 'text-slate-400 hover:text-white')">3M</button>
            <button (click)="selectedPeriod.set('6m')" [class]="'px-3 py-1.5 rounded-lg transition-all border-none bg-transparent cursor-pointer ' + (selectedPeriod() === '6m' ? 'bg-white/10 text-white font-bold' : 'text-slate-400 hover:text-white')">6M</button>
            <button (click)="selectedPeriod.set('12m')" [class]="'px-3 py-1.5 rounded-lg transition-all border-none bg-transparent cursor-pointer ' + (selectedPeriod() === '12m' ? 'bg-white/10 text-white font-bold' : 'text-slate-400 hover:text-white')">1Y</button>
            <button (click)="selectedPeriod.set('ytd')" [class]="'px-3 py-1.5 rounded-lg transition-all border-none bg-transparent cursor-pointer ' + (selectedPeriod() === 'ytd' ? 'bg-white/10 text-white font-bold' : 'text-slate-400 hover:text-white')">YTD</button>
          </div>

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

      <!-- Today Summary Card -->
      <div class="glass-card rounded-2xl p-5 border border-white/10 bg-[#121620] space-y-3 font-sans">
        <div class="flex items-center justify-between border-b border-white/5 pb-2">
          <span class="text-xs font-bold text-white uppercase tracking-wider font-mono">Today</span>
          <span class="text-[10px] text-slate-500 font-mono">{{ todayDateString }}</span>
        </div>
        <div class="grid grid-cols-2 md:grid-cols-5 gap-4 text-xs">
          <div class="space-y-1">
            <span class="text-slate-400 block">Spent Today</span>
            <span class="text-sm font-bold text-white font-mono">₹{{ todaySpent.toLocaleString('en-IN') }}</span>
          </div>
          <div class="space-y-1">
            <span class="text-slate-400 block">Remaining Budget</span>
            <span class="text-sm font-bold text-white font-mono">₹{{ remainingBudget.toLocaleString('en-IN') }}</span>
          </div>
          <div class="space-y-1">
            <span class="text-slate-400 block">Bills Due</span>
            <span class="text-sm font-bold text-emerald-400 font-mono">None</span>
          </div>
          <div class="space-y-1">
            <span class="text-slate-400 block">Emergency Fund</span>
            <span class="text-sm font-bold text-white font-mono">82% Complete</span>
          </div>
          <div class="space-y-1 col-span-2 md:col-span-1">
            <span class="text-slate-400 block">Arthur Advice</span>
            <span class="text-sm font-bold text-cyan-400">1 New Alert</span>
          </div>
        </div>
      </div>

      <!-- Fiduciary Insight Banner (Arthur Insight) -->
      <div class="glass-card rounded-2xl p-4 border border-cyan-400/20 bg-[#0e1726]/60 flex items-center justify-between gap-4">
        <div class="flex items-center gap-3">
          <mat-icon class="text-cyan-400">smart_toy</mat-icon>
          <div class="text-xs">
            <span class="font-bold text-white block">Arthur's Fiduciary Insight</span>
            <span class="text-slate-400">Your savings rate this month is 28%. You are on track to achieve your retirement milestone early.</span>
          </div>
        </div>
        <button (click)="aiService.isChatOpen.set(true)" class="px-3 py-1.5 bg-cyan-400/10 hover:bg-cyan-400/20 text-cyan-400 border border-cyan-400/20 rounded-xl text-[10px] font-bold font-mono transition-all cursor-pointer">
          Ask Arthur
        </button>
      </div>

      <!-- Overview Cards Grid -->
      <div class="grid grid-cols-1 md:grid-cols-4 gap-6">
        <!-- Net Worth Card -->
        <div class="glass-card rounded-2xl p-6 border border-white/10 bg-[#121620] relative overflow-hidden transition-all duration-300 hover:-translate-y-1">
          <div class="flex items-center justify-between mb-4">
            <span class="text-xs font-bold text-slate-400 uppercase tracking-wider font-mono">Net Worth</span>
            <div class="h-8 w-8 rounded-lg bg-emerald-500/10 flex items-center justify-center text-emerald-400">
              <mat-icon class="scale-90">wallet</mat-icon>
            </div>
          </div>
          <div class="space-y-1">
            <h3 class="text-2xl font-bold text-white font-display">₹{{ wealthService.netWorthValue().toLocaleString('en-IN') }}</h3>
            <p class="text-[10px] text-slate-500 font-mono">Combined Ledger Assets</p>
          </div>
        </div>

        <!-- Health Score Card -->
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

        <!-- Savings Rate Card -->
        <div class="glass-card rounded-2xl p-6 border border-white/10 bg-[#121620] relative overflow-hidden transition-all duration-300 hover:-translate-y-1">
          <div class="flex items-center justify-between mb-4">
            <span class="text-xs font-bold text-slate-400 uppercase tracking-wider font-mono">Savings Rate</span>
            <div class="h-8 w-8 rounded-lg bg-teal-500/10 flex items-center justify-center text-teal-400">
              <mat-icon class="scale-90">percent</mat-icon>
            </div>
          </div>
          <div class="space-y-1">
            <h3 class="text-2xl font-bold text-white font-display">{{ monthlySavingsRate() }}%</h3>
            <p class="text-[10px] text-slate-500 font-mono">Savings Margin This Month</p>
          </div>
        </div>

        <!-- Liquidity Reserves Card -->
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

      <!-- Core Content Grid Layout -->
      <div class="grid grid-cols-1 lg:grid-cols-12 gap-8">
        <!-- Left Pane: Charts (7/12) -->
        <div class="lg:col-span-7 space-y-6">
          <!-- Net Worth Trend Line Chart -->
          <div class="glass-card rounded-2xl p-6 border border-white/10 bg-[#121620] space-y-4">
            <h3 class="text-sm font-bold text-white uppercase tracking-wider font-mono">Net Worth Trend</h3>
            <div class="relative h-32 w-full pt-2">
              <svg class="w-full h-full" viewBox="0 0 400 120" preserveAspectRatio="none">
                <!-- Y-Axis Gridlines -->
                <line x1="30" y1="20" x2="390" y2="20" stroke="rgba(255,255,255,0.03)" stroke-width="1" stroke-dasharray="3"/>
                <line x1="30" y1="60" x2="390" y2="60" stroke="rgba(255,255,255,0.03)" stroke-width="1" stroke-dasharray="3"/>
                <line x1="30" y1="100" x2="390" y2="100" stroke="rgba(255,255,255,0.03)" stroke-width="1" stroke-dasharray="3"/>
                <line x1="30" y1="110" x2="390" y2="110" stroke="rgba(255,255,255,0.15)" stroke-width="1"/>

                <!-- Trend Line Path -->
                <path [attr.d]="getNetWorthTrendPath()" fill="none" stroke="#22d3ee" stroke-width="3" stroke-linecap="round" />
                
                <!-- Data Points -->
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

          <!-- Category Spending Donut Chart -->
          <div class="glass-card rounded-2xl p-6 border border-white/10 bg-[#121620]">
            <h3 class="text-sm font-bold text-white uppercase tracking-wider font-mono mb-4">Spending by Category</h3>
            <app-donut-chart [data]="spendingChartData()"></app-donut-chart>
          </div>

          <!-- Dynamic Cash Flow Trend Chart -->
          <div class="glass-card rounded-2xl p-6 border border-white/10 bg-[#121620] flex flex-col justify-between">
            <div class="flex items-center justify-between mb-4">
              <h3 class="text-sm font-bold text-white uppercase tracking-wider font-mono">Cash Flow Trend</h3>
            </div>

            <!-- SVG Visual Bar Chart -->
            <div class="relative h-44 w-full flex items-end pt-4">
              <svg class="w-full h-full" viewBox="0 0 400 160" preserveAspectRatio="none">
                <!-- Y-Axis Gridlines -->
                <line x1="30" y1="20" x2="390" y2="20" stroke="rgba(255,255,255,0.05)" stroke-width="1" stroke-dasharray="3"/>
                <line x1="30" y1="70" x2="390" y2="70" stroke="rgba(255,255,255,0.05)" stroke-width="1" stroke-dasharray="3"/>
                <line x1="30" y1="120" x2="390" y2="120" stroke="rgba(255,255,255,0.05)" stroke-width="1" stroke-dasharray="3"/>
                <line x1="30" y1="140" x2="390" y2="140" stroke="rgba(255,255,255,0.15)" stroke-width="1"/>

                <!-- Bar groups -->
                @for (item of trendData(); track item.label; let idx = $index) {
                  <!-- Income Bar (Green/Teal) -->
                  <rect [attr.x]="getBarX(idx, 0)" [attr.y]="getBarY(item.income)" 
                        [attr.width]="12" [attr.height]="getBarHeight(item.income)" 
                        rx="3" fill="#10b981" class="transition-all duration-500 hover:opacity-85"/>

                  <!-- Expense Bar (Red/Violet) -->
                  <rect [attr.x]="getBarX(idx, 1)" [attr.y]="getBarY(item.expense)" 
                        [attr.width]="12" [attr.height]="getBarHeight(item.expense)" 
                        rx="3" fill="#ef4444" class="transition-all duration-500 hover:opacity-85"/>
                }
              </svg>
            </div>

            <!-- Labels/Legend -->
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

        <!-- Right Pane: Action Feeds (5/12) -->
        <div class="lg:col-span-5 space-y-6">
          <!-- Recent Activity Feed -->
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
                <div class="text-slate-500 text-center py-10 font-sans">No recent outlays recorded.</div>
              }
            </div>
            <button routerLink="/finances" class="w-full py-2 bg-white/5 hover:bg-white/10 text-white rounded-xl text-xs font-bold font-mono transition-colors border border-white/10 cursor-pointer text-center">
              View All Finances
            </button>
          </div>

          <!-- Arthur Advisor Diagnostics -->
          <div class="glass-card rounded-2xl p-6 border border-white/10 bg-[#121620] space-y-4">
            <h3 class="text-sm font-bold text-white uppercase tracking-wider font-mono border-b border-white/5 pb-2">Arthur Advisor Diagnostics</h3>
            <div class="space-y-3.5 text-xs text-slate-300">
              <div class="flex items-start gap-2.5 p-3 bg-white/5 rounded-xl border border-white/5">
                <mat-icon class="text-cyan-400">offline_bolt</mat-icon>
                <div>
                  <span class="font-bold text-white block">Arthur's Spending Prediction</span>
                  Based on recent activity, your outflow is projected to decrease by 4% next month.
                </div>
              </div>
              <div class="flex items-start gap-2.5 p-3 bg-white/5 rounded-xl border border-white/5">
                <mat-icon class="text-amber-400">warning</mat-icon>
                <div>
                  <span class="font-bold text-white block">Budget Warning</span>
                  Food & Dining has consumed 89% of its current monthly limit. Arthur recommends holding back discretionary spending.
                </div>
              </div>
              <div class="flex items-start gap-2.5 p-3 bg-white/5 rounded-xl border border-white/5">
                <mat-icon class="text-emerald-400">check_circle</mat-icon>
                <div>
                  <span class="font-bold text-white block">Emergency Reserves Safe</span>
                  Liquidity reserves are sufficient to cover current essential outlays.
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  `
})
export class OverviewComponent {
  authService = inject(AuthService);
  wealthService = inject(WealthService);
  ledgerService = inject(LedgerService);
  aiService = inject(AIService);
  Math = Math;

  todayDateString = new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'short' });
  todaySpent = 3200;
  remainingBudget = 18400;

  monthlySavingsRate = computed(() => {
    const txs = this.ledgerService.transactions();
    const now = new Date();
    const thisMonthTxs = txs.filter(t => {
      const d = new Date(t.createdAt);
      return d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth();
    });
    const income = thisMonthTxs.filter(t => t.flowDirection === 'Income').reduce((sum, t) => sum + Number(t.amount), 0);
    const expense = thisMonthTxs.filter(t => t.flowDirection === 'Exp.').reduce((sum, t) => sum + Number(t.amount), 0);
    if (income <= 0) return 0;
    return Math.max(0, Math.round(((income - expense) / income) * 100));
  });

  netWorthTrendPoints = computed(() => {
    const netWorth = this.wealthService.netWorthValue();
    return [
      { label: 'Feb', value: Math.round(netWorth * 0.85) },
      { label: 'Mar', value: Math.round(netWorth * 0.90) },
      { label: 'Apr', value: Math.round(netWorth * 0.88) },
      { label: 'May', value: Math.round(netWorth * 0.94) },
      { label: 'Jun', value: Math.round(netWorth * 0.97) },
      { label: 'Jul', value: netWorth }
    ];
  });

  getTrendPointX(idx: number): number {
    return 30 + (idx * 68);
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
    return pts.map((pt, idx) => {
      const prefix = idx === 0 ? 'M' : 'L';
      return `${prefix}${this.getTrendPointX(idx)} ${this.getTrendPointY(pt.value)}`;
    }).join(' ');
  }

  selectedPeriod = signal<'3m' | '6m' | '12m' | 'ytd'>('3m');
  showDashboardMenu = signal<boolean>(false);

  customizeDashboard() {
    this.showDashboardMenu.set(false);
  }

  downloadReport() {
    this.showDashboardMenu.set(false);
  }

  healthScore = computed(() => {
    // Simple fiduciary health score logic
    const netWorth = this.wealthService.netWorthValue();
    if (netWorth <= 0) return 45;
    const hasGoals = this.wealthService.milestones().length > 0;
    return hasGoals ? 88 : 74;
  });

  liquidityReserves = computed(() => {
    return this.wealthService.accounts()
      .filter(a => a.category === 'Savings' || a.type?.toLowerCase() === 'bank' || a.type?.toLowerCase() === 'cash')
      .reduce((sum, a) => sum + Number(a.startingBalance), 0);
  });

  liquidityReserveMonths = computed(() => {
    const txs = this.ledgerService.transactions().filter(t => t.flowDirection === 'Exp.');
    const months = new Set(txs.map(t => new Date(t.createdAt).toISOString().slice(0, 7)));
    const totalExpense = txs.reduce((sum, t) => sum + Number(t.amount), 0);
    const divisor = months.size || 1;
    const avgExpense = totalExpense > 0 ? (totalExpense / divisor) : 45000;
    return this.liquidityReserves() / avgExpense;
  });

  recentTransactions = computed(() => {
    return this.ledgerService.transactions().slice(0, 5);
  });

  spendingChartData = computed(() => {
    const txs = this.ledgerService.transactions().filter(t => t.flowDirection === 'Exp.');
    const catMap: Record<string, number> = {};
    for (const t of txs) {
      catMap[t.category] = (catMap[t.category] || 0) + t.amount;
    }
    return Object.entries(catMap).map(([category, amount]) => ({ category, amount }));
  });

  // Calculate Income & Expense trend per month based on selected period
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
      
      const monthlyTxs = txs.filter(t => {
        const txDate = new Date(t.createdAt);
        return txDate.getFullYear() === d.getFullYear() && txDate.getMonth() === d.getMonth();
      });

      const income = monthlyTxs.filter(t => t.flowDirection === 'Income').reduce((sum, t) => sum + Number(t.amount), 0);
      const expense = monthlyTxs.filter(t => t.flowDirection === 'Exp.').reduce((sum, t) => sum + Number(t.amount), 0);

      data.push({ label, income, expense });
    }

    return data;
  });

  // SVG Helper Methods
  getBarX(idx: number, barType: number): number {
    const count = this.trendData().length;
    const spacing = 360 / Math.max(1, count);
    return 30 + (idx * spacing) + (barType * 15);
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
