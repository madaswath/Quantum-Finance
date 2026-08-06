import {Component, input, output} from '@angular/core';
import {MatIconModule} from '@angular/material/icon';
import {WorkspaceAction} from '../models/workspace-context';

@Component({
  selector: 'pxf-quick-action-bar',
  standalone: true,
  imports: [MatIconModule],
  template: `
    <div class="flex gap-2 overflow-x-auto pb-1 -mx-1 px-1 snap-x snap-mandatory">
      @for (action of actions(); track action.id) {
        <button
          type="button"
          (click)="actionClick.emit(action)"
          [class]="buttonClass(action)"
        >
          @if (action.icon) {
            <mat-icon class="!text-base !w-4 !h-4">{{ action.icon }}</mat-icon>
          }
          <span>{{ action.label }}</span>
        </button>
      }
    </div>
  `,
})
export class QuickActionBarComponent {
  readonly actions = input.required<WorkspaceAction[]>();

  readonly actionClick = output<WorkspaceAction>();

  buttonClass(action: WorkspaceAction): string {
    const base =
      'flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold font-mono border transition-all cursor-pointer shrink-0 snap-start ';
    const variant = action.variant ?? 'secondary';
    if (variant === 'primary') {
      return base + 'bg-cyan-500/20 border-cyan-400/30 text-cyan-300 hover:bg-cyan-500/30';
    }
    if (variant === 'ghost') {
      return base + 'bg-transparent border-transparent text-slate-400 hover:text-white hover:bg-white/5';
    }
    return base + 'bg-white/5 border-white/10 text-white hover:bg-white/10';
  }
}
