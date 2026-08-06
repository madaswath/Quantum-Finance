import {Component, input} from '@angular/core';
import {MatIconModule} from '@angular/material/icon';
import {HealthMetric} from '../models/workspace-context';

@Component({
  selector: 'pxf-health-strip',
  standalone: true,
  imports: [MatIconModule],
  template: `
    <div
      class="sticky top-0 z-10 -mx-1 px-1 py-2 backdrop-blur-md bg-[#080b11]/80 border-y border-white/5"
    >
      <div
        class="grid gap-3"
        [style.grid-template-columns]="'repeat(' + Math.min(metrics().length, 4) + ', minmax(0, 1fr))'"
      >
        @for (metric of metrics(); track metric.key) {
          <div class="p-3 rounded-xl bg-white/[0.03] border border-white/10 min-w-0">
            <div class="flex items-center gap-1.5 mb-1">
              @if (metric.icon) {
                <mat-icon class="!text-sm !w-4 !h-4 text-slate-500">{{ metric.icon }}</mat-icon>
              }
              <span class="text-[10px] font-mono uppercase tracking-wider text-slate-400 truncate">
                {{ metric.label }}
              </span>
            </div>
            <div class="flex items-baseline gap-2 min-w-0">
              <span [class]="'text-base font-bold font-mono truncate ' + (metric.valueClass || 'text-white')">
                {{ metric.value }}
              </span>
              @if (metric.trend && metric.trend !== 'flat' && metric.trendLabel) {
                <span
                  [class]="
                    'text-[10px] font-mono shrink-0 ' + (metric.trend === 'up' ? 'text-emerald-400' : 'text-rose-400')
                  "
                >
                  {{ metric.trend === 'up' ? '↑' : '↓' }}{{ metric.trendLabel }}
                </span>
              }
            </div>
            @if (metric.hint) {
              <p class="text-[9px] text-slate-500 font-mono mt-0.5 truncate">{{ metric.hint }}</p>
            }
          </div>
        }
      </div>
    </div>
  `,
})
export class HealthStripComponent {
  readonly metrics = input.required<HealthMetric[]>();
  readonly Math = Math;
}
