import {Component, inject} from '@angular/core';
import {Router, RouterModule} from '@angular/router';
import {MatIconModule} from '@angular/material/icon';
import {ActivityDrawerService} from '../../services/activity-drawer.service';
import {NotificationService} from '../../services/notification.service';
import {NotificationAction, ActivityNotification} from '../../core/models/notification';
import {ActivityTimelineComponent, NotificationCardComponent, SectionHeaderComponent} from '../../shared/ui';

@Component({
  selector: 'pxf-activity-drawer',
  standalone: true,
  imports: [
    MatIconModule,
    RouterModule,
    ActivityTimelineComponent,
    NotificationCardComponent,
    SectionHeaderComponent,
  ],
  template: `
    @if (drawer.isOpen()) {
      <div class="fixed inset-0 z-[60] flex justify-end" role="dialog" aria-modal="true" aria-label="Activity drawer">
        <button
          type="button"
          class="absolute inset-0 bg-slate-950/70 backdrop-blur-sm border-none cursor-default"
          aria-label="Close activity drawer"
          (click)="drawer.close()"
        ></button>

        <aside
          class="relative h-full w-full max-w-md border-l border-white/10 bg-[var(--card-bg,#121620)] shadow-2xl flex flex-col animate-fade-in"
          (click)="$event.stopPropagation()"
        >
          <div class="flex items-start justify-between gap-3 px-5 py-4 border-b border-white/10 shrink-0">
            <div>
              <h2 class="text-sm font-bold text-white font-display">Activity</h2>
              <p class="text-[10px] text-slate-400 font-mono mt-0.5">
                {{ notificationService.unreadCount() }} unread · {{ notificationService.criticalCount() }} critical
              </p>
            </div>
            <button
              type="button"
              class="p-1.5 rounded-lg border border-white/10 bg-white/5 text-slate-400 hover:text-white cursor-pointer"
              aria-label="Close"
              (click)="drawer.close()"
            >
              <mat-icon class="!text-base !w-4 !h-4">close</mat-icon>
            </button>
          </div>

          <div class="flex-1 overflow-y-auto custom-scrollbar px-5 py-4 space-y-4">
            <div class="space-y-2">
              <pf-section-header title="Needs Attention" [subtitle]="notificationService.criticalCount() + ' critical'" />
              @for (n of notificationService.needsAttention(); track n.id) {
                <pf-notification-card
                  [notification]="n"
                  (actionClick)="onAction($event, n)"
                  (readClick)="onRead($event)"
                  (dismissClick)="onDismiss($event)"
                  (completeClick)="onComplete($event)"
                />
              } @empty {
                <p class="text-xs text-slate-500 text-center py-3">Nothing urgent right now.</p>
              }
            </div>

            <div class="space-y-2">
              <pf-section-header title="Timeline" subtitle="Recent financial events" />
              <pf-activity-timeline [entries]="notificationService.timeline().slice(0, 8)" />
            </div>
          </div>

          <div class="px-5 py-4 border-t border-white/10 shrink-0">
            <a
              routerLink="/activity"
              (click)="drawer.close()"
              class="flex items-center justify-center gap-2 w-full py-2.5 rounded-xl text-xs font-bold font-mono border border-white/10 bg-white/5 text-slate-200 hover:text-white hover:bg-white/10 transition-colors"
            >
              <mat-icon class="!text-sm">open_in_new</mat-icon>
              Open Full Activity Center
            </a>
          </div>
        </aside>
      </div>
    }
  `,
})
export class ActivityDrawerComponent {
  readonly drawer = inject(ActivityDrawerService);
  readonly notificationService = inject(NotificationService);
  private readonly router = inject(Router);

  onAction(action: NotificationAction, notification: ActivityNotification): void {
    if (action.route) {
      void this.router.navigate([action.route]);
      void this.notificationService.markRead(notification.id);
      this.drawer.close();
    } else {
      void this.notificationService.executeAction(notification, action);
    }
  }

  onRead(id: string): void {
    void this.notificationService.markRead(id);
  }

  onDismiss(id: string): void {
    void this.notificationService.dismiss(id);
  }

  onComplete(id: string): void {
    void this.notificationService.complete(id);
  }
}
