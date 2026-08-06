import {Component, input, output} from '@angular/core';
import {MatIconModule} from '@angular/material/icon';
import {WorkspaceTab} from '../models/workspace-context';

@Component({
  selector: 'pxf-workspace-tabs',
  standalone: true,
  imports: [MatIconModule],
  template: `
    <div class="flex gap-1 overflow-x-auto pb-1 border-b border-white/10 -mx-1 px-1">
      @for (tab of tabs(); track tab.id) {
        <button
          type="button"
          (click)="tabChange.emit(tab.id)"
          [class]="tabClass(tab.id)"
        >
          @if (tab.icon) {
            <mat-icon class="!text-base !w-4 !h-4">{{ tab.icon }}</mat-icon>
          }
          <span>{{ tab.label }}</span>
          @if (tab.badge) {
            <span class="ml-1 px-1.5 py-0.5 rounded-full bg-cyan-500/20 text-cyan-300 text-[9px] font-mono">
              {{ tab.badge }}
            </span>
          }
        </button>
      }
    </div>
  `,
})
export class WorkspaceTabsComponent {
  readonly tabs = input.required<WorkspaceTab[]>();
  readonly activeTab = input<string>();

  readonly tabChange = output<string>();

  tabClass(tabId: string): string {
    const base =
      'flex items-center gap-1.5 px-4 py-2.5 text-xs font-bold font-mono rounded-t-xl transition-all cursor-pointer shrink-0 border-b-2 ';
    const active = this.activeTab() === tabId;
    return (
      base +
      (active
        ? 'text-white border-cyan-400 bg-white/5'
        : 'text-slate-400 border-transparent hover:text-white hover:bg-white/[0.03]')
    );
  }
}
