import {Component, input, output} from '@angular/core';
import {MatIconModule} from '@angular/material/icon';
import {WorkspaceIdentity} from '../models/workspace-context';

@Component({
  selector: 'pxf-workspace-header',
  standalone: true,
  imports: [MatIconModule],
  template: `
    <div class="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
      <div>
        @if (identity(); as id) {
          <span class="text-[10px] font-mono uppercase tracking-wider text-cyan-400/80 block mb-1">
            {{ id.personality }}
          </span>
        }
        <h2 class="text-2xl font-bold font-display text-white">{{ title() }}</h2>
        @if (subtitle()) {
          <p class="text-xs text-slate-400 font-sans mt-0.5">{{ subtitle() }}</p>
        }
      </div>
      @if (showToolbar()) {
        <div class="flex items-center gap-2">
          <ng-content select="[toolbar]" />
          @if (refreshable()) {
            <button
              type="button"
              (click)="refreshClick.emit()"
              class="p-2 border border-white/10 rounded-xl bg-white/5 hover:bg-white/10 text-white transition-all cursor-pointer"
              title="Refresh"
            >
              <mat-icon class="scale-90">refresh</mat-icon>
            </button>
          }
        </div>
      }
    </div>
  `,
})
export class WorkspaceHeaderComponent {
  readonly identity = input<WorkspaceIdentity>();
  readonly title = input.required<string>();
  readonly subtitle = input<string>();
  readonly refreshable = input(true);
  readonly showToolbar = input(true);

  readonly refreshClick = output<void>();
}
