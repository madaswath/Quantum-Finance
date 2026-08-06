import {Component, input} from '@angular/core';
import {MatIconModule} from '@angular/material/icon';
import {RouterModule} from '@angular/router';
import {ActivityTimelineEntry} from '../../core/models/notification';

@Component({
  selector: 'pf-activity-timeline',
  standalone: true,
  imports: [MatIconModule, RouterModule],
  template: `
    <div class="space-y-4">
      @for (group of groupedEntries(); track group.label) {
        <div>
          <p class="text-[10px] font-mono text-slate-500 uppercase tracking-wider mb-2">{{ group.label }}</p>
          <div class="space-y-2">
            @for (entry of group.entries; track entry.id) {
              <a
                [routerLink]="entry.deepLink || '/activity'"
                class="flex items-start gap-3 p-3 rounded-xl bg-white/[0.03] border border-white/5 hover:border-white/15 transition-all no-underline"
              >
                <mat-icon class="text-slate-400 scale-90 shrink-0">{{ entry.icon }}</mat-icon>
                <div class="min-w-0">
                  <span class="text-xs font-bold text-white block">{{ entry.label }}</span>
                  <span class="text-[10px] text-slate-400 line-clamp-2">{{ entry.detail }}</span>
                </div>
              </a>
            }
          </div>
        </div>
      } @empty {
        <p class="text-xs text-slate-500 text-center py-4">No activity yet.</p>
      }
    </div>
  `,
})
export class ActivityTimelineComponent {
  readonly entries = input.required<ActivityTimelineEntry[]>();
  readonly limit = input<number | undefined>(undefined);

  groupedEntries() {
    const entries = this.limit()
      ? this.entries().slice(0, this.limit()!)
      : this.entries();

    const order: ActivityTimelineEntry['when'][] = ['today', 'yesterday', 'last_week', 'older'];
    const labels: Record<string, string> = {};

    for (const e of entries) {
      labels[e.when] = e.whenLabel;
    }

    return order
      .map(when => ({
        label: labels[when] || when,
        entries: entries.filter(e => e.when === when),
      }))
      .filter(g => g.entries.length > 0);
  }
}
