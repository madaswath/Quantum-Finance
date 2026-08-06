import {Component, input, output} from '@angular/core';
import {MatIconModule} from '@angular/material/icon';
import {RouterModule} from '@angular/router';
import {ArthurUpcomingEvent} from '../../../../core/models/arthur-workspace';
import {GlassPanelComponent} from '../../../../shared/ui/glass-panel';
import {SectionHeaderComponent} from '../../../../shared/ui/section-header';

@Component({
  selector: 'pf-arthur-upcoming-events',
  standalone: true,
  imports: [MatIconModule, RouterModule, GlassPanelComponent, SectionHeaderComponent],
  template: `
    <pf-glass-panel className="space-y-3">
      <pf-section-header title="Upcoming" subtitle="Bills, goals, renewals, and EMIs" />
      <div class="space-y-2">
        @for (event of events(); track event.id) {
          <a
            [routerLink]="event.route || '/finances'"
            class="flex items-center justify-between p-3 rounded-xl bg-white/[0.03] border border-white/5 hover:border-white/15 transition-all no-underline"
          >
            <div class="flex items-center gap-3 min-w-0">
              <mat-icon class="text-slate-400 scale-90 shrink-0">{{ categoryIcon(event.category) }}</mat-icon>
              <div class="min-w-0">
                <span class="text-xs font-bold text-white block truncate">{{ event.label }}</span>
                <span class="text-[10px] text-slate-500 font-mono uppercase">{{ event.category }}</span>
              </div>
            </div>
            <span class="text-[10px] text-cyan-400 font-mono shrink-0">{{ event.dueLabel }}</span>
          </a>
        } @empty {
          <p class="text-xs text-slate-500 text-center py-4">Nothing upcoming on the radar.</p>
        }
      </div>
    </pf-glass-panel>
  `,
})
export class ArthurUpcomingEventsComponent {
  readonly events = input.required<ArthurUpcomingEvent[]>();

  categoryIcon(category: ArthurUpcomingEvent['category']) {
    const map: Record<ArthurUpcomingEvent['category'], string> = {
      bill: 'receipt_long',
      goal: 'flag',
      renewal: 'event_repeat',
      emi: 'payments',
      salary: 'account_balance',
    };
    return map[category];
  }
}
