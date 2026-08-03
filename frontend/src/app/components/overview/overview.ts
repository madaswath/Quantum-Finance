import {Component, inject, computed, signal} from '@angular/core';
import {CommonModule} from '@angular/common';
import {FormsModule} from '@angular/forms';
import {MatIconModule} from '@angular/material/icon';
import {RouterModule} from '@angular/router';
import {AuthService} from '../../services/auth.service';
import {WealthService} from '../../services/wealth.service';
import {LedgerService} from '../../services/ledger.service';
import {DonutChartComponent} from '../../donut-chart';

@Component({
  selector: 'app-overview',
  standalone: true,
  imports: [CommonModule, FormsModule, MatIconModule, RouterModule, DonutChartComponent],
  template: `
    <div class="space-y-6">
      <!-- Welcome Header -->
      <div class="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h2 class="text-2xl font-bold font-display text-white">Financial Overview</h2>
          <p class="text-xs text-slate-400 font-sans">Good morning, {{ wealthService.profileName() || 'User' }} 👋</p>
        </div>
      </div>

      <!-- Overview Cards -->
      <div class="grid grid-cols-1 md:grid-cols-3 gap-6">
        <!-- Net Worth -->
        <div class="glass-card rounded-2xl p-6 relative overflow-hidden transition-all duration-300 hover:-translate-y-1">
          <div class="flex items-center justify-between mb-4">
            <span class="text-xs font-bold text-slate-400 uppercase tracking-wider font-mono">Net Worth</span>
            <div class="h-10 w-10 rounded-xl bg-emerald-500/10 flex items-center justify-center text-emerald-400">
              <mat-icon>wallet</mat-icon>
            </div>
          </div>
          <div class="space-y-1">
            <h3 class="text-3xl font-bold text-white font-display">₹{{ wealthService.netWorthValue().toLocaleString('en-IN') }}</h3>
            <p class="text-[10px] text-slate-500 font-mono">Combined Ledger Assets</p>
          </div>
        </div>

        <!-- Total Assets -->
        <div class="glass-card rounded-2xl p-6 relative overflow-hidden transition-all duration-300 hover:-translate-y-1">
          <div class="flex items-center justify-between mb-4">
            <span class="text-xs font-bold text-slate-400 uppercase tracking-wider font-mono">Total Assets</span>
            <div class="h-10 w-10 rounded-xl bg-cyan-500/10 flex items-center justify-center text-cyan-400">
              <mat-icon>savings</mat-icon>
            </div>
          </div>
          <div class="space-y-1">
            <h3 class="text-3xl font-bold text-white font-display">₹{{ wealthService.totalAssetsValue().toLocaleString('en-IN') }}</h3>
            <p class="text-[10px] text-slate-500 font-mono">Savings, FD & Investments</p>
          </div>
        </div>

        <!-- Liabilities -->
        <div class="glass-card rounded-2xl p-6 relative overflow-hidden transition-all duration-300 hover:-translate-y-1">
          <div class="flex items-center justify-between mb-4">
            <span class="text-xs font-bold text-slate-400 uppercase tracking-wider font-mono">Liabilities</span>
            <div class="h-10 w-10 rounded-xl bg-rose-500/10 flex items-center justify-center text-rose-400">
              <mat-icon>credit_card</mat-icon>
            </div>
          </div>
          <div class="space-y-1">
            <h3 class="text-3xl font-bold text-white font-display">₹{{ wealthService.totalLiabilitiesValue().toLocaleString('en-IN') }}</h3>
            <p class="text-[10px] text-slate-500 font-mono">Outstanding Loans & Debts</p>
          </div>
        </div>
      </div>

      <!-- Charts View -->
      <div class="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <!-- Category Spending Donut Chart -->
        <div class="glass-card rounded-2xl p-6">
          <h3 class="text-sm font-bold text-white uppercase tracking-wider font-mono mb-4">Spending by Category</h3>
          <app-donut-chart [data]="spendingChartData()"></app-donut-chart>
        </div>

        <!-- Dynamic Cash Flow Trend Chart -->
        <div class="glass-card rounded-2xl p-6 flex flex-col justify-between">
          <div class="flex items-center justify-between mb-4">
            <h3 class="text-sm font-bold text-white uppercase tracking-wider font-mono">Cash Flow Trend</h3>
            
            <div class="flex items-center gap-1.5 bg-white/5 border border-white/10 rounded-lg p-0.5 text-[10px] font-mono">
              <button (click)="selectedPeriod.set('3m')" [class]="'px-2 py-1 rounded cursor-pointer transition-colors ' + (selectedPeriod() === '3m' ? 'bg-cyan-400 text-slate-950 font-bold' : 'text-slate-400 hover:text-white')">3M</button>
              <button (click)="selectedPeriod.set('6m')" [class]="'px-2 py-1 rounded cursor-pointer transition-colors ' + (selectedPeriod() === '6m' ? 'bg-cyan-400 text-slate-950 font-bold' : 'text-slate-400 hover:text-white')">6M</button>
              <button (click)="selectedPeriod.set('12m')" [class]="'px-2 py-1 rounded cursor-pointer transition-colors ' + (selectedPeriod() === '12m' ? 'bg-cyan-400 text-slate-950 font-bold' : 'text-slate-400 hover:text-white')">1Y</button>
              <button (click)="selectedPeriod.set('ytd')" [class]="'px-2 py-1 rounded cursor-pointer transition-colors ' + (selectedPeriod() === 'ytd' ? 'bg-cyan-400 text-slate-950 font-bold' : 'text-slate-400 hover:text-white')">YTD</button>
            </div>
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
    </div>
  `
})
export class OverviewComponent {
  authService = inject(AuthService);
  wealthService = inject(WealthService);
  ledgerService = inject(LedgerService);

  selectedPeriod = signal<'3m' | '6m' | '12m' | 'ytd'>('3m');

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

      const income = monthlyTxs.filter(t => t.flowDirection === 'Income').reduce((sum, t) => sum + t.amount, 0);
      const expense = monthlyTxs.filter(t => t.flowDirection === 'Exp.').reduce((sum, t) => sum + t.amount, 0);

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
