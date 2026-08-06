import {Component, input} from '@angular/core';
import {ExecutiveHeroModel} from '../models/workspace-context';
import {GlassPanelComponent, SkeletonComponent} from '../../shared/ui';

@Component({
  selector: 'pxf-executive-hero',
  standalone: true,
  imports: [GlassPanelComponent, SkeletonComponent],
  template: `
    @if (model().loading) {
      <pf-glass-panel [highlighted]="true">
        <div class="space-y-3">
          <pf-skeleton height="1.25rem" width="40%" />
          <pf-skeleton height="1rem" />
          <pf-skeleton height="1rem" width="75%" />
        </div>
      </pf-glass-panel>
    } @else {
      <pf-glass-panel [highlighted]="true" className="briefing-enter space-y-5">
        <div>
          <p class="text-lg font-display text-white">
            <span class="text-slate-300">{{ model().greeting }},</span>
            {{ model().userName }}.
          </p>
          @if (model().narrative) {
            <p class="text-sm text-slate-300 leading-relaxed mt-2">{{ model().narrative }}</p>
          }
        </div>

        <div class="grid grid-cols-2 md:grid-cols-4 gap-3 text-xs">
          @if (model().healthScore !== undefined) {
            <div class="p-3 rounded-xl bg-white/5 border border-white/10">
              <span class="text-slate-400 block mb-1 font-mono uppercase tracking-wider">Financial Health</span>
              <span class="text-2xl font-bold text-cyan-400 font-display">{{ model().healthScore }}</span>
            </div>
          }
          @if (model().netWorth !== undefined) {
            <div class="p-3 rounded-xl bg-white/5 border border-white/10">
              <span class="text-slate-400 block mb-1 font-mono uppercase tracking-wider">Net Worth</span>
              <span class="text-lg font-bold text-white font-mono">₹{{ formatAmount(model().netWorth!) }}</span>
              @if (model().netWorthChange && model().netWorthChange!.direction !== 'flat') {
                <span
                  [class]="
                    'block text-[10px] font-mono mt-0.5 ' +
                    (model().netWorthChange!.direction === 'up' ? 'text-emerald-400' : 'text-rose-400')
                  "
                >
                  {{ model().netWorthChange!.direction === 'up' ? '↑' : '↓' }}
                  ₹{{ formatAmount(model().netWorthChange!.amount) }}
                </span>
              }
            </div>
          }
          @if (model().savingsRate !== undefined) {
            <div class="p-3 rounded-xl bg-white/5 border border-white/10">
              <span class="text-slate-400 block mb-1 font-mono uppercase tracking-wider">Savings Rate</span>
              <span class="text-2xl font-bold text-emerald-400 font-display">{{ model().savingsRate }}%</span>
            </div>
          }
          @if (model().focus) {
            <div class="p-3 rounded-xl bg-white/5 border border-white/10">
              <span class="text-slate-400 block mb-1 font-mono uppercase tracking-wider">Today's Focus</span>
              <span class="text-sm font-bold text-white block">{{ model().focus!.label }}</span>
              <span class="text-cyan-400 font-bold font-mono">{{ model().focus!.value }}</span>
            </div>
          }
        </div>

        @if (model().recommendation) {
          <div class="p-4 rounded-xl bg-cyan-500/5 border border-cyan-400/20">
            <span class="text-[10px] font-mono uppercase tracking-wider text-cyan-400 block mb-1">
              {{ model().recommendation!.label }}
            </span>
            <p class="text-sm text-slate-200">{{ model().recommendation!.description }}</p>
          </div>
        }
      </pf-glass-panel>
    }
  `,
})
export class ExecutiveHeroComponent {
  readonly model = input.required<ExecutiveHeroModel>();

  formatAmount(value: number): string {
    if (value >= 100000) {
      return `${(value / 100000).toFixed(1)}L`;
    }
    return value.toLocaleString('en-IN');
  }
}
