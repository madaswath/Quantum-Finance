import {Component, inject} from '@angular/core';
import {CommonModule} from '@angular/common';
import {RouterModule} from '@angular/router';
import {MatIconModule} from '@angular/material/icon';
import {DashboardService} from '../../services/dashboard.service';
import {WealthService} from '../../services/wealth.service';
import {AnimatedNumberDirective} from '../../directives/animated-number.directive';
import {AreaChartComponent} from '../charts/area-chart';

@Component({
  selector: 'app-monthly-review',
  standalone: true,
  imports: [CommonModule, RouterModule, MatIconModule, AnimatedNumberDirective, AreaChartComponent],
  template: `
    <div class="space-y-6 pb-24 md:pb-6 max-w-3xl mx-auto animate-fade-in">
      <div class="flex items-center justify-between gap-4">
        <div>
          <a routerLink="/dashboard" class="text-[10px] font-mono text-slate-500 hover:text-cyan-400 mb-2 inline-flex items-center gap-1">
            <mat-icon class="scale-75">arrow_back</mat-icon> Dashboard
          </a>
          <h1 class="text-2xl font-bold font-display text-white">Monthly Review</h1>
          <p class="text-xs text-slate-400">{{ review().label }}</p>
        </div>
        <div class="premium-card rounded-2xl px-4 py-3 text-center">
          <p class="text-[9px] font-mono text-slate-500 uppercase">Transactions</p>
          <p class="text-lg font-bold text-white">{{ review().transactionCount }}</p>
        </div>
      </div>

      @if (review().transactionCount === 0) {
        <div class="premium-card rounded-2xl p-8 text-center text-slate-400 text-sm">
          No activity last month yet. Keep using PocketFi and your review will appear here.
        </div>
      } @else {
        <div class="premium-card premium-card-accent rounded-3xl p-6 md:p-8 grid grid-cols-2 md:grid-cols-4 gap-6">
          <div>
            <p class="text-[9px] font-mono text-slate-500 uppercase mb-1">Income</p>
            <p class="text-xl font-bold text-emerald-400" [appAnimatedNumber]="review().income" animatedNumberPrefix="₹"></p>
          </div>
          <div>
            <p class="text-[9px] font-mono text-slate-500 uppercase mb-1">Expenses</p>
            <p class="text-xl font-bold text-rose-400" [appAnimatedNumber]="review().expenses" animatedNumberPrefix="₹"></p>
          </div>
          <div>
            <p class="text-[9px] font-mono text-slate-500 uppercase mb-1">Savings</p>
            <p class="text-xl font-bold text-cyan-400" [appAnimatedNumber]="review().savings" animatedNumberPrefix="₹"></p>
          </div>
          <div>
            <p class="text-[9px] font-mono text-slate-500 uppercase mb-1">Savings Rate</p>
            <p class="text-xl font-bold text-white">{{ review().savingsRate.toFixed(0) }}%</p>
          </div>
        </div>

        <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div class="premium-card rounded-2xl p-5">
            <p class="text-[9px] font-mono text-slate-500 uppercase mb-2">Best Category</p>
            <p class="text-lg font-bold text-white">{{ review().bestCategory }}</p>
          </div>
          <div class="premium-card rounded-2xl p-5">
            <p class="text-[9px] font-mono text-slate-500 uppercase mb-2">Highest Expense</p>
            @if (review().highestExpense; as top) {
              <p class="text-lg font-bold text-white">{{ top.category }}</p>
              <p class="text-sm text-rose-400 font-mono">₹{{ top.amount.toLocaleString('en-IN') }}</p>
            } @else {
              <p class="text-slate-500">—</p>
            }
          </div>
        </div>

        <div class="premium-card rounded-2xl p-5">
          <h3 class="text-xs font-bold text-white uppercase tracking-wider font-mono mb-4">Cash Flow (6 months)</h3>
          <app-area-chart [data]="dashboard.cashFlowTrend()"></app-area-chart>
        </div>

        <div class="premium-card rounded-2xl p-6 border border-violet-500/20 bg-violet-500/5">
          <div class="flex items-start gap-3">
            <mat-icon class="text-violet-400 shrink-0">auto_awesome</mat-icon>
            <div>
              <p class="text-[10px] font-mono text-violet-300 uppercase mb-2">AI Summary</p>
              <p class="text-sm text-slate-200 leading-relaxed">"{{ review().aiSummary }}"</p>
            </div>
          </div>
        </div>

        <div class="premium-card rounded-2xl p-5 flex items-center justify-between">
          <div>
            <p class="text-[9px] font-mono text-slate-500 uppercase">Net Worth Snapshot</p>
            <p class="text-2xl font-bold text-white">₹{{ wealthService.netWorthValue().toLocaleString('en-IN') }}</p>
          </div>
          @if (review().netWorthDelta >= 0) {
            <span class="text-emerald-400 text-sm font-mono">+₹{{ review().netWorthDelta.toLocaleString('en-IN') }} est.</span>
          }
        </div>
      }
    </div>
  `,
})
export class MonthlyReviewComponent {
  dashboard = inject(DashboardService);
  wealthService = inject(WealthService);
  review = this.dashboard.monthlyReview;
}
