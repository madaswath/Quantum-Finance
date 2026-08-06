import {Component, input} from '@angular/core';
import {MatIconModule} from '@angular/material/icon';
import {WorkspaceStatus} from '../models/workspace-context';

@Component({
  selector: 'pxf-context-bar',
  standalone: true,
  imports: [MatIconModule],
  template: `
    <div
      [class]="
        'flex items-center justify-between gap-3 px-4 py-2.5 rounded-xl border text-xs ' + severityClass()
      "
    >
      <div class="flex items-center gap-2 min-w-0">
        <mat-icon class="!text-base shrink-0">{{ severityIcon() }}</mat-icon>
        <span class="font-bold font-mono uppercase tracking-wider shrink-0">{{ status().label }}</span>
        <span class="text-slate-400 truncate hidden sm:inline">— {{ status().summary }}</span>
      </div>
      @if (status().changedSince) {
        <span class="text-[10px] font-mono text-slate-500 shrink-0">{{ status().changedSince }}</span>
      }
    </div>
  `,
})
export class ContextBarComponent {
  readonly status = input.required<WorkspaceStatus>();

  severityClass(): string {
    const map: Record<WorkspaceStatus['severity'], string> = {
      success: 'bg-emerald-500/10 border-emerald-400/20 text-emerald-300',
      warning: 'bg-amber-500/10 border-amber-400/20 text-amber-300',
      danger: 'bg-rose-500/10 border-rose-400/20 text-rose-300',
      neutral: 'bg-white/5 border-white/10 text-slate-300',
    };
    return map[this.status().severity];
  }

  severityIcon(): string {
    const map: Record<WorkspaceStatus['severity'], string> = {
      success: 'check_circle',
      warning: 'warning',
      danger: 'error',
      neutral: 'info',
    };
    return map[this.status().severity];
  }
}
