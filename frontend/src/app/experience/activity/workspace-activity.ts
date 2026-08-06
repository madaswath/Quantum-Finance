import {Component, input} from '@angular/core';
import {ActivityNotification} from '../../core/models/notification';
import {NotificationCardComponent, SectionHeaderComponent} from '../../shared/ui';

@Component({
  selector: 'pxf-workspace-activity',
  standalone: true,
  imports: [NotificationCardComponent, SectionHeaderComponent],
  template: `
    @if (notifications().length > 0) {
      <div class="space-y-3">
        <pf-section-header
          [title]="title()"
          [subtitle]="subtitle()"
        />
        <div class="space-y-2">
          @for (notification of notifications(); track notification.id) {
            <pf-notification-card [notification]="notification" />
          }
        </div>
      </div>
    }
  `,
})
export class WorkspaceActivityComponent {
  readonly notifications = input.required<ActivityNotification[]>();
  readonly title = input('Recent Activity');
  readonly subtitle = input('Latest financial events');
}
