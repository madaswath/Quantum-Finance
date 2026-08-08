import {Component, input, output} from '@angular/core';
import {MatIconModule} from '@angular/material/icon';
import {ExecutiveHeroModel} from '../models/workspace-context';
import {GlassPanelComponent, SkeletonComponent} from '../../shared/ui';

@Component({
  selector: 'pxf-executive-hero',
  standalone: true,
  imports: [GlassPanelComponent, SkeletonComponent, MatIconModule],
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
        </div>

        <!-- Tier 2: workspace primary metric -->
        <div class="flex flex-col sm:flex-row sm:items-baseline justify-between gap-4 p-4 rounded-2xl bg-cyan-500/5 border border-cyan-400/20">
          <div>
            <span class="text-xs text-slate-400 font-mono uppercase tracking-wider block mb-1">
              {{ primaryLabel() }}
            </span>
            <div class="flex flex-wrap items-baseline gap-3">
              <span class="text-3xl sm:text-4xl font-extrabold text-white font-mono tracking-tight">
                {{ primaryValue() }}
              </span>
              @if (changeBadge()) {
                <span [class]="changeBadgeClass()">{{ changeBadge() }}</span>
              }
            </div>
            @if (model().primaryMetric?.hint) {
              <p class="text-[10px] text-slate-500 font-mono mt-1">{{ model().primaryMetric!.hint }}</p>
            }
          </div>

          @if (model().healthScore !== undefined) {
            <div class="flex items-center gap-2 self-start sm:self-auto bg-white/5 border border-white/10 px-3 py-1.5 rounded-xl">
              <span class="text-[10px] text-slate-400 font-mono uppercase">Health</span>
              <span class="text-base font-bold text-cyan-400 font-display">{{ model().healthScore }}/100</span>
            </div>
          }
        </div>

        @if (model().story) {
          <div class="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
            <div class="p-3 rounded-xl bg-white/5 border border-white/10">
              <span class="text-slate-400 block mb-1 font-mono uppercase tracking-wider">Today</span>
              <span class="text-xs text-slate-200 leading-relaxed">{{ model().story!.today.value }}</span>
            </div>
            <div class="p-3 rounded-xl bg-white/5 border border-white/10">
              <span class="text-slate-400 block mb-1 font-mono uppercase tracking-wider">Risk</span>
              <span class="text-xs text-slate-200 leading-relaxed">{{ model().story!.risk.value }}</span>
            </div>
            <div class="p-3 rounded-xl bg-white/5 border border-white/10">
              <span class="text-slate-400 block mb-1 font-mono uppercase tracking-wider">Opportunity</span>
              <span class="text-xs text-slate-200 leading-relaxed">{{ model().story!.opportunity.value }}</span>
            </div>
          </div>
        }
      </pf-glass-panel>
    }
  `,
})
export class ExecutiveHeroComponent {
  readonly model = input.required<ExecutiveHeroModel>();
  readonly arthurClick = output<void>();

  primaryLabel(): string {
    const m = this.model();
    return m.primaryMetric?.label ?? 'Total Net Worth';
  }

  primaryValue(): string {
    const m = this.model();
    if (m.primaryMetric?.value) return m.primaryMetric.value;
    return `₹${this.formatFullAmount(m.netWorth ?? 0)}`;
  }

  changeBadge(): string | undefined {
    const m = this.model();
    if (m.primaryMetric?.changeBadge) return m.primaryMetric.changeBadge;
    if (!m.netWorthChange || m.netWorthChange.direction === 'flat') return undefined;
    const sign = m.netWorthChange.direction === 'up' ? '+' : '−';
    return `${sign}${this.formatPercent(m.netWorthChangePercent)}% MoM`;
  }

  changeBadgeClass(): string {
    const m = this.model();
    const direction = m.primaryMetric?.changeDirection ?? m.netWorthChange?.direction ?? 'flat';
    const base = 'text-xs font-bold font-mono px-2 py-0.5 rounded-full border ';
    if (direction === 'up') return base + 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20';
    if (direction === 'down') return base + 'bg-rose-500/10 text-rose-400 border-rose-500/20';
    return base + 'bg-white/5 text-slate-400 border-white/10';
  }

  formatFullAmount(value: number): string {
    return value.toLocaleString('en-IN');
  }

  formatPercent(value: number | undefined): string {
    if (value === undefined || Number.isNaN(value)) return '0.0';
    return Math.abs(value).toFixed(1);
  }
}
