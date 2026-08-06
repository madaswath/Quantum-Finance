import {Component, input, output} from '@angular/core';
import {MatIconModule} from '@angular/material/icon';
import {Insight, InsightAction} from '../../../../core/models/insight';
import {GlassPanelComponent} from '../../../../shared/ui/glass-panel';
import {SectionHeaderComponent} from '../../../../shared/ui/section-header';
import {InsightCardComponent} from '../../../../shared/ui/insight-card';

@Component({
  selector: 'pf-arthur-needs-attention',
  standalone: true,
  imports: [MatIconModule, GlassPanelComponent, SectionHeaderComponent, InsightCardComponent],
  template: `
    <pf-glass-panel className="space-y-3">
      <pf-section-header title="Needs Attention" subtitle="Items that need your attention now" />
      @if (insights().length === 0) {
        <p class="text-xs text-slate-500 text-center py-4">No urgent items — you're in good shape.</p>
      } @else {
        <div class="space-y-3">
          @for (insight of insights(); track insight.id) {
            <pf-insight-card
              [insight]="insight"
              [compact]="true"
              (actionClick)="actionClick.emit($event)"
              (dismissClick)="dismissClick.emit($event)"
              (completeClick)="completeClick.emit($event)"
              (explainClick)="explainClick.emit($event)"
            />
          }
        </div>
      }
    </pf-glass-panel>
  `,
})
export class ArthurNeedsAttentionComponent {
  readonly insights = input.required<Insight[]>();
  readonly actionClick = output<InsightAction>();
  readonly dismissClick = output<string>();
  readonly completeClick = output<string>();
  readonly explainClick = output<Insight>();
}
