import {Component, input, output} from '@angular/core';
import {MatIconModule} from '@angular/material/icon';
import {ArthurQuickAction} from '../../../../core/models/arthur-workspace';
import {GlassPanelComponent} from '../../../../shared/ui/glass-panel';
import {SectionHeaderComponent} from '../../../../shared/ui/section-header';

@Component({
  selector: 'pf-arthur-action-center',
  standalone: true,
  imports: [MatIconModule, GlassPanelComponent, SectionHeaderComponent],
  template: `
    <pf-glass-panel className="space-y-3">
      <pf-section-header title="Quick Actions" subtitle="Do something — not just read something" />
      <div class="flex flex-wrap gap-2">
        @for (action of actions(); track action.id) {
          <button
            type="button"
            class="flex items-center gap-2 px-3 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-bold font-mono text-slate-200 transition-all cursor-pointer"
            (click)="actionClick.emit(action)"
          >
            <mat-icon class="scale-75 text-cyan-400">{{ action.icon }}</mat-icon>
            {{ action.label }}
          </button>
        }
      </div>
    </pf-glass-panel>
  `,
})
export class ArthurActionCenterComponent {
  readonly actions = input.required<ArthurQuickAction[]>();
  readonly actionClick = output<ArthurQuickAction>();
}
