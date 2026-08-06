import {Component, input} from '@angular/core';
import {MatIconModule} from '@angular/material/icon';
import {ArthurRecentChange} from '../../../../core/models/arthur-workspace';
import {GlassPanelComponent} from '../../../../shared/ui/glass-panel';
import {SectionHeaderComponent} from '../../../../shared/ui/section-header';

@Component({
  selector: 'pf-arthur-recent-changes',
  standalone: true,
  imports: [MatIconModule, GlassPanelComponent, SectionHeaderComponent],
  template: `
    <pf-glass-panel className="space-y-3">
      <pf-section-header title="Recent Changes" subtitle="What shifted in your finances recently" />
      <div class="space-y-2">
        @for (change of changes(); track change.id) {
          <div class="flex items-start gap-3 p-3 rounded-xl bg-white/[0.03] border border-white/5">
            <mat-icon [class]="directionClass(change.direction) + ' scale-90 shrink-0'">{{ change.icon }}</mat-icon>
            <div class="min-w-0">
              <span class="text-xs font-bold text-white block">{{ change.label }}</span>
              <span class="text-[10px] text-slate-400">{{ change.detail }}</span>
            </div>
          </div>
        } @empty {
          <p class="text-xs text-slate-500 text-center py-4">No recent changes detected yet.</p>
        }
      </div>
    </pf-glass-panel>
  `,
})
export class ArthurRecentChangesComponent {
  readonly changes = input.required<ArthurRecentChange[]>();

  directionClass(direction: ArthurRecentChange['direction']) {
    if (direction === 'up') return 'text-emerald-400';
    if (direction === 'down') return 'text-rose-400';
    return 'text-cyan-400';
  }
}
