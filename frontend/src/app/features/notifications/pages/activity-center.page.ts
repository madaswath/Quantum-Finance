import {Component, OnInit, inject} from '@angular/core';
import {CommonModule} from '@angular/common';
import {Router} from '@angular/router';
import {MatIconModule} from '@angular/material/icon';
import {NotificationService} from '../../../services/notification.service';
import {ActivityNotification, NotificationAction, NotificationCategory} from '../../../core/models/notification';
import {
  ActivityTimelineComponent,
  GlassPanelComponent,
  NotificationCardComponent,
  SectionHeaderComponent,
  SkeletonComponent,
} from '../../../shared/ui';

const CATEGORIES: Array<NotificationCategory | 'all'> = [
  'all',
  'Financial',
  'Arthur',
  'Goals',
  'Budget',
  'Portfolio',
  'Subscription',
  'Bills',
  'System',
];

@Component({
  selector: 'pf-activity-center',
  standalone: true,
  imports: [
    CommonModule,
    MatIconModule,
    ActivityTimelineComponent,
    GlassPanelComponent,
    NotificationCardComponent,
    SectionHeaderComponent,
    SkeletonComponent,
  ],
  template: `
    <div class="space-y-6 animate-fade-in pb-10 max-w-3xl mx-auto">
      <div class="flex items-center justify-between">
        <div>
          <h2 class="text-2xl font-bold font-display text-white">Activity Center</h2>
          <p class="text-xs text-slate-400 font-sans mt-0.5">Unified financial activity — insights, Arthur, goals, and system</p>
        </div>
        <button type="button" (click)="refresh()" class="p-2 border border-white/10 rounded-xl bg-white/5 hover:bg-white/10 text-white cursor-pointer">
          <mat-icon class="scale-90">refresh</mat-icon>
        </button>
      </div>

      <div class="flex flex-wrap gap-2">
        @for (cat of categories; track cat) {
          <button
            type="button"
            (click)="notificationService.setCategory(cat)"
            [class]="filterBtnClass(cat)"
          >
            {{ cat === 'all' ? 'All' : cat }}
          </button>
        }
      </div>

      @if (notificationService.isLoading() && notificationService.notifications().length === 0) {
        <div class="space-y-3">
          @for (i of [1,2,3]; track i) { <pf-skeleton height="5rem" /> }
        </div>
      } @else {
        <pf-glass-panel className="space-y-3">
          <pf-section-header title="Needs Attention" [subtitle]="notificationService.criticalCount() + ' critical'" />
          @for (n of notificationService.needsAttention(); track n.id) {
            <pf-notification-card
              [notification]="n"
              (actionClick)="onAction($event, n)"
              (readClick)="onRead($event)"
              (dismissClick)="onDismiss($event)"
              (completeClick)="onComplete($event)"
              (pinClick)="onPin($event)"
            />
          } @empty {
            <p class="text-xs text-slate-500 text-center py-4">Nothing urgent right now.</p>
          }
        </pf-glass-panel>

        <pf-glass-panel className="space-y-3">
          <pf-section-header title="Financial Timeline" subtitle="Shared across Arthur and Activity" />
          <pf-activity-timeline [entries]="notificationService.timeline()" />
        </pf-glass-panel>

        <pf-glass-panel className="space-y-3">
          <pf-section-header title="Arthur Messages" />
          @for (n of notificationService.arthurMessages().slice(0, 4); track n.id) {
            <pf-notification-card
              [notification]="n"
              (actionClick)="onAction($event, n)"
              (readClick)="onRead($event)"
              (dismissClick)="onDismiss($event)"
              (completeClick)="onComplete($event)"
              (pinClick)="onPin($event)"
            />
          } @empty {
            <p class="text-xs text-slate-500 text-center py-4">No Arthur messages.</p>
          }
        </pf-glass-panel>

        <pf-glass-panel className="space-y-3">
          <pf-section-header title="Upcoming" />
          @for (n of notificationService.upcomingEvents().slice(0, 4); track n.id) {
            <pf-notification-card
              [notification]="n"
              (actionClick)="onAction($event, n)"
              (readClick)="onRead($event)"
              (completeClick)="onComplete($event)"
            />
          } @empty {
            <p class="text-xs text-slate-500 text-center py-4">No upcoming items.</p>
          }
        </pf-glass-panel>

        <pf-glass-panel className="space-y-3">
          <pf-section-header title="All Notifications" [subtitle]="notificationService.filteredNotifications().length + ' items'" />
          @for (n of notificationService.filteredNotifications(); track n.id) {
            <pf-notification-card
              [notification]="n"
              (actionClick)="onAction($event, n)"
              (readClick)="onRead($event)"
              (dismissClick)="onDismiss($event)"
              (completeClick)="onComplete($event)"
              (pinClick)="onPin($event)"
            />
          }
        </pf-glass-panel>
      }
    </div>
  `,
})
export class ActivityCenterPage implements OnInit {
  notificationService = inject(NotificationService);
  private router = inject(Router);

  categories = CATEGORIES;

  ngOnInit() {
    void this.notificationService.load();
  }

  refresh() {
    void this.notificationService.refresh();
  }

  filterBtnClass(cat: NotificationCategory | 'all') {
    const active = this.notificationService.activeCategory() === cat;
    return (
      'px-3 py-1.5 rounded-lg text-[10px] font-bold font-mono border cursor-pointer transition-all ' +
      (active ? 'bg-cyan-400/15 text-cyan-400 border-cyan-400/30' : 'bg-white/5 text-slate-400 border-white/10 hover:text-white')
    );
  }

  onAction(action: NotificationAction, notification: ActivityNotification) {
    if (action.route) {
      this.router.navigate([action.route]);
      void this.notificationService.markRead(notification.id);
    } else {
      void this.notificationService.executeAction(notification, action);
    }
  }

  onRead(id: string) {
    void this.notificationService.markRead(id);
  }

  onDismiss(id: string) {
    void this.notificationService.dismiss(id);
  }

  onComplete(id: string) {
    void this.notificationService.complete(id);
  }

  onPin(id: string) {
    void this.notificationService.pin(id);
  }
}
