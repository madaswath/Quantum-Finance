import {Component, input} from '@angular/core';
import {ActivityTimelineEntry} from '../../core/models/notification';
import {ActivityTimelineComponent, SectionHeaderComponent} from '../../shared/ui';

@Component({
  selector: 'pxf-workspace-timeline',
  standalone: true,
  imports: [ActivityTimelineComponent, SectionHeaderComponent],
  template: `
    @if (entries().length > 0) {
      <div class="space-y-3">
        <pf-section-header
          [title]="title()"
          [subtitle]="subtitle()"
        />
        <pf-activity-timeline [entries]="entries()" [limit]="limit()" />
      </div>
    }
  `,
})
export class WorkspaceTimelineComponent {
  readonly entries = input.required<ActivityTimelineEntry[]>();
  readonly title = input('Financial Timeline');
  readonly subtitle = input('What changed recently');
  readonly limit = input<number | undefined>(5);
}
