import {Component, input, output} from '@angular/core';
import {Insight, InsightAction} from '../../core/models/insight';
import {InsightFeedComponent} from '../../shared/ui';

@Component({
  selector: 'pxf-contextual-guidance',
  standalone: true,
  imports: [InsightFeedComponent],
  template: `
    <pf-insight-feed
      [insights]="insights()"
      [loading]="loading()"
      [title]="title()"
      [subtitle]="subtitle()"
      [compact]="compact()"
      (actionClick)="actionClick.emit($event)"
      (dismissClick)="dismissClick.emit($event)"
      (completeClick)="completeClick.emit($event)"
      (explainClick)="explainClick.emit($event)"
    />
  `,
})
export class ContextualGuidanceComponent {
  readonly insights = input.required<Insight[]>();
  readonly loading = input(false);
  readonly title = input('Arthur Guidance');
  readonly subtitle = input('Contextual recommendations for this workspace');
  readonly compact = input(false);

  readonly actionClick = output<InsightAction>();
  readonly dismissClick = output<string>();
  readonly completeClick = output<string>();
  readonly explainClick = output<Insight>();
}
