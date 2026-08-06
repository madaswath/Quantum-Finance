import {Component, input, output} from '@angular/core';
import {BudgetItem} from '../../utils/inbox.utils';
import {GlassPanelComponent, SectionHeaderComponent} from '../../../../shared/ui';

@Component({
  selector: 'pf-budget-overview',
  standalone: true,
  imports: [GlassPanelComponent, SectionHeaderComponent],
  template: `
    <div class="space-y-4">
      <pf-section-header
        title="Budget Summary"
        subtitle="Monthly category limits and spend"
      />
      @if (items().length === 0) {
        <pf-glass-panel>
          <p class="text-sm text-slate-500 text-center py-6">No budget limits configured yet.</p>
        </pf-glass-panel>
      } @else {
        <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
          @for (item of items(); track item.category) {
            <pf-glass-panel padding="sm" className="space-y-2 cursor-pointer hover:border-cyan-400/20 transition-all" (click)="categoryClick.emit(item.category)">
              <div class="flex items-center justify-between text-xs">
                <span class="font-bold text-white">{{ item.category }}</span>
                <span [class]="percentClass(item.percent)">{{ item.percent }}%</span>
              </div>
              <div class="h-2 rounded-full bg-white/5 overflow-hidden">
                <div
                  class="h-full rounded-full transition-all"
                  [class]="barClass(item.percent)"
                  [style.width.%]="Math.min(item.percent, 100)"
                ></div>
              </div>
              <div class="flex justify-between text-[10px] font-mono text-slate-500">
                <span>₹{{ item.spent.toLocaleString('en-IN') }} spent</span>
                <span>₹{{ item.remaining.toLocaleString('en-IN') }} left</span>
              </div>
            </pf-glass-panel>
          }
        </div>
      }
    </div>
  `,
})
export class BudgetOverviewComponent {
  readonly items = input.required<BudgetItem[]>();

  readonly categoryClick = output<string>();
  readonly Math = Math;

  percentClass(percent: number): string {
    if (percent >= 100) return 'text-rose-400 font-bold';
    if (percent >= 80) return 'text-amber-400 font-bold';
    return 'text-emerald-400 font-bold';
  }

  barClass(percent: number): string {
    if (percent >= 100) return 'bg-rose-500';
    if (percent >= 80) return 'bg-amber-500';
    return 'bg-emerald-500';
  }
}
