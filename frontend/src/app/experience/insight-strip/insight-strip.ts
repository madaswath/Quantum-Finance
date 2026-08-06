import {Component, input, output} from '@angular/core';
import {Insight, InsightAction} from '../../core/models/insight';
import {InsightCardComponent} from '../../shared/ui/insight-card';
import {SectionHeaderComponent} from '../../shared/ui/section-header';

@Component({
  selector: 'pxf-insight-strip',
  standalone: true,
  imports: [InsightCardComponent, SectionHeaderComponent],
  template: `
    @if (insights().length > 0) {
      <div class="space-y-3">
        <pf-section-header
          [title]="title()"
          [subtitle]="subtitle()"
        />
        <div class="flex gap-3 overflow-x-auto pb-2 snap-x snap-mandatory -mx-1 px-1">
          @for (insight of insights(); track insight.id) {
            <div class="min-w-[280px] max-w-[320px] shrink-0 snap-start">
              <pf-insight-card
                [insight]="insight"
                [compact]="true"
                (actionClick)="actionClick.emit($event)"
                (dismissClick)="dismissClick.emit($event)"
                (completeClick)="completeClick.emit($event)"
                (explainClick)="explainClick.emit($event)"
              />
            </div>
          }
        </div>
      </div>
    }
  `,
})
export class InsightStripComponent {
  readonly insights = input.required<Insight[]>();
  readonly title = input('Needs Attention');
  readonly subtitle = input('What requires action right now');

  readonly actionClick = output<InsightAction>();
  readonly dismissClick = output<string>();
  readonly completeClick = output<string>();
  readonly explainClick = output<Insight>();
}
