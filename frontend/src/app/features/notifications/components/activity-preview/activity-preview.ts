import {Component, input} from '@angular/core';
import {RouterModule} from '@angular/router';
import {MatIconModule} from '@angular/material/icon';
import {NotificationSummary} from '../../../../core/models/notification';
import {GlassPanelComponent} from '../../../../shared/ui/glass-panel';

@Component({
  selector: 'pf-activity-preview',
  standalone: true,
  imports: [RouterModule, MatIconModule, GlassPanelComponent],
  template: `
    @if (summary(); as s) {
      <pf-glass-panel padding="sm" className="space-y-3">
        <div class="flex items-center justify-between">
          <div class="flex items-center gap-2">
            <mat-icon class="text-cyan-400 scale-90">notifications</mat-icon>
            <span class="text-sm font-bold text-white font-display">Activity</span>
          </div>
          @if (s.totalNew > 0) {
            <span class="text-[10px] font-bold font-mono bg-cyan-400/15 text-cyan-400 px-2 py-0.5 rounded-full">{{ s.totalNew }} new</span>
          }
        </div>
        <div class="grid grid-cols-2 gap-3 text-xs">
          <div>
            <span class="text-slate-500 font-mono block">Unread</span>
            <span class="text-lg font-bold text-white">{{ s.unreadCount }}</span>
          </div>
          <div>
            <span class="text-slate-500 font-mono block">Critical</span>
            <span class="text-lg font-bold text-amber-400">{{ s.criticalCount }}</span>
          </div>
        </div>
        <a routerLink="/activity" class="flex items-center justify-center gap-2 w-full py-2 rounded-xl bg-white/5 hover:bg-white/10 text-slate-300 border border-white/10 text-xs font-bold font-mono no-underline transition-all">
          View Activity Center
          <mat-icon class="scale-75">arrow_forward</mat-icon>
        </a>
      </pf-glass-panel>
    }
  `,
})
export class ActivityPreviewComponent {
  readonly summary = input.required<NotificationSummary | null>();
}
