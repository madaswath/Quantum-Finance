import {Component, input, output} from '@angular/core';
import {MatIconModule} from '@angular/material/icon';
import {ActivityNotification, NotificationAction} from '../../core/models/notification';
import {SeverityBadgeComponent} from './severity-badge';

@Component({
  selector: 'pf-notification-card',
  standalone: true,
  imports: [MatIconModule, SeverityBadgeComponent],
  template: `
    <div
      class="p-4 rounded-xl border border-white/10 bg-white/[0.03] flex flex-col gap-3 transition-all"
      [class.border-cyan-400/20]="!notification().isRead"
      [class.opacity-70]="notification().isRead"
    >
      <div class="flex items-start justify-between gap-3">
        <div class="flex items-start gap-3 min-w-0">
          @if (notification().isPinned) {
            <mat-icon class="text-amber-400 scale-75 shrink-0">push_pin</mat-icon>
          }
          <div class="min-w-0 space-y-1">
            <div class="flex items-center gap-2 flex-wrap">
              <span class="text-xs font-bold text-white">{{ notification().title }}</span>
              <pf-severity-badge [severity]="notification().severity" />
              <span class="text-[9px] text-slate-500 font-mono uppercase">{{ notification().category }}</span>
            </div>
            <p class="text-xs text-slate-400 leading-relaxed">{{ notification().message }}</p>
          </div>
        </div>
      </div>
      <div class="flex flex-wrap gap-2">
        @if (notification().actions[0]; as action) {
          <button
            type="button"
            class="px-3 py-1.5 bg-cyan-400/10 hover:bg-cyan-400/20 text-cyan-400 border border-cyan-400/20 rounded-xl text-[10px] font-bold font-mono cursor-pointer"
            (click)="actionClick.emit(action)"
          >
            {{ action.label }}
          </button>
        }
        @if (!notification().isRead) {
          <button type="button" class="px-2.5 py-1.5 text-[10px] font-mono text-slate-400 hover:text-white cursor-pointer border border-white/10 rounded-xl bg-white/5" (click)="readClick.emit(notification().id)">
            Mark read
          </button>
        }
        <button type="button" class="px-2.5 py-1.5 text-[10px] font-mono text-emerald-400 cursor-pointer border border-emerald-500/20 rounded-xl bg-emerald-500/10" (click)="completeClick.emit(notification().id)">
          Done
        </button>
        <button type="button" class="px-2.5 py-1.5 text-[10px] font-mono text-slate-400 cursor-pointer border border-white/10 rounded-xl" (click)="dismissClick.emit(notification().id)">
          Dismiss
        </button>
        <button type="button" class="px-2.5 py-1.5 text-[10px] font-mono text-amber-400 cursor-pointer border border-amber-500/20 rounded-xl" (click)="pinClick.emit(notification().id)">
          Pin
        </button>
      </div>
    </div>
  `,
})
export class NotificationCardComponent {
  readonly notification = input.required<ActivityNotification>();

  readonly actionClick = output<NotificationAction>();
  readonly readClick = output<string>();
  readonly dismissClick = output<string>();
  readonly completeClick = output<string>();
  readonly pinClick = output<string>();
}
