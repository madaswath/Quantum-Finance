import {Component, input, output} from '@angular/core';
import {Insight, InsightAction} from '../../core/models/insight';
import {InsightCardComponent} from './insight-card';
import {SectionHeaderComponent} from './section-header';
import {SkeletonComponent} from './skeleton';
import {EmptyStateComponent} from './empty-state';

@Component({
  selector: 'pf-insight-feed',
  standalone: true,
  imports: [InsightCardComponent, SectionHeaderComponent, SkeletonComponent, EmptyStateComponent],
  template: `
  <div class="space-y-4">
    <pf-section-header [title]="title()" [subtitle]="subtitle()" />

    @if (loading() && insights().length === 0) {
      <div class="space-y-3">
        @for (i of [1, 2, 3]; track i) {
          <pf-skeleton height="5rem" />
        }
      </div>
    } @else if (insights().length === 0) {
      <pf-empty-state message="No active insights — you're in great shape." emoji="✨" />
    } @else {
      <div [class]="layoutClass()">
        @for (insight of insights(); track insight.id) {
          <pf-insight-card
            [insight]="insight"
            [compact]="compact()"
            [showActions]="showActions()"
            (actionClick)="actionClick.emit($event)"
            (dismissClick)="dismissClick.emit($event)"
            (completeClick)="completeClick.emit($event)"
            (explainClick)="explainClick.emit($event)"
          />
        }
      </div>
    }
  </div>
  `,
})
export class InsightFeedComponent {
  readonly insights = input.required<Insight[]>();
  readonly loading = input(false);
  readonly title = input('Insights');
  readonly subtitle = input<string>();
  readonly compact = input(false);
  readonly showActions = input(true);
  readonly horizontal = input(false);

  readonly actionClick = output<InsightAction>();
  readonly dismissClick = output<string>();
  readonly completeClick = output<string>();
  readonly explainClick = output<Insight>();

  layoutClass() {
    if (this.horizontal()) {
      return 'flex gap-3 overflow-x-auto pb-2 snap-x snap-mandatory -mx-1 px-1';
    }
    return 'space-y-3';
  }
}
