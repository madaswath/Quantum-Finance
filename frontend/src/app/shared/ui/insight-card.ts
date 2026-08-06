import {Component, input, output} from '@angular/core';
import {MatIconModule} from '@angular/material/icon';
import {Insight} from '../../core/models/insight';
import {SeverityBadgeComponent} from './severity-badge';

@Component({
  selector: 'pf-insight-card',
  standalone: true,
  imports: [MatIconModule, SeverityBadgeComponent],
  template: `
    <div
      class="p-4 rounded-xl border border-white/10 bg-white/[0.03] flex flex-col gap-3 transition-all hover:border-white/15"
      [class.border-cyan-400/20]="compact()"
    >
      <div class="flex items-start justify-between gap-3">
        <div class="flex items-start gap-3 min-w-0">
          <mat-icon [class]="iconClass() + ' shrink-0 scale-90'">{{ categoryIcon() }}</mat-icon>
          <div class="min-w-0 space-y-1">
            <div class="flex items-center gap-2 flex-wrap">
              <span class="font-bold text-white text-xs block">{{ insight().title }}</span>
              <pf-severity-badge [severity]="insight().severity" />
            </div>
            <p class="text-slate-400 text-xs leading-relaxed">{{ insight().description }}</p>
            @if (!compact()) {
              <p class="text-[10px] text-slate-500 font-mono">{{ insight().summary }}</p>
            }
          </div>
        </div>
      </div>

      <div class="flex flex-wrap gap-2 items-center">
        @if (insight().actions[0]; as action) {
          <button
            type="button"
            class="px-3 py-1.5 bg-cyan-400/10 hover:bg-cyan-400/20 text-cyan-400 border border-cyan-400/20 rounded-xl text-[10px] font-bold font-mono transition-all cursor-pointer"
            (click)="actionClick.emit(action)"
          >
            {{ action.label }}
          </button>
        }
        @if (showActions()) {
          <button
            type="button"
            class="px-2.5 py-1.5 bg-white/5 hover:bg-white/10 text-slate-300 border border-white/10 rounded-xl text-[10px] font-bold font-mono cursor-pointer"
            (click)="explainClick.emit(insight())"
          >
            Explain
          </button>
          <button
            type="button"
            class="px-2.5 py-1.5 bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-400 border border-emerald-500/20 rounded-xl text-[10px] font-bold font-mono cursor-pointer"
            (click)="completeClick.emit(insight().id)"
          >
            Done
          </button>
          <button
            type="button"
            class="px-2.5 py-1.5 bg-white/5 hover:bg-white/10 text-slate-400 border border-white/10 rounded-xl text-[10px] font-bold font-mono cursor-pointer"
            (click)="dismissClick.emit(insight().id)"
          >
            Dismiss
          </button>
        }
      </div>
    </div>
  `,
})
export class InsightCardComponent {
  readonly insight = input.required<Insight>();
  readonly compact = input(false);
  readonly showActions = input(true);

  readonly actionClick = output<Insight['actions'][0]>();
  readonly dismissClick = output<string>();
  readonly completeClick = output<string>();
  readonly explainClick = output<Insight>();

  categoryIcon() {
    const map: Record<string, string> = {
      Budget: 'account_balance_wallet',
      Goal: 'flag',
      Portfolio: 'pie_chart',
      Subscription: 'subscriptions',
      Cashflow: 'trending_up',
      Arthur: 'smart_toy',
    };
    return map[this.insight().category] ?? 'insights';
  }

  iconClass() {
    const severity = this.insight().severity;
    if (severity === 'high' || severity === 'warning') return 'text-amber-400';
    if (severity === 'success') return 'text-emerald-400';
    if (severity === 'medium') return 'text-amber-400';
    return 'text-cyan-400';
  }
}
