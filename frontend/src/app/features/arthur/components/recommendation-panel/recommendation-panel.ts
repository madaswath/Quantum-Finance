import {Component, input, output} from '@angular/core';
import {MatIconModule} from '@angular/material/icon';
import {Insight, InsightAction} from '../../../../core/models/insight';
import {GlassPanelComponent} from '../../../../shared/ui/glass-panel';
import {SectionHeaderComponent} from '../../../../shared/ui/section-header';

@Component({
  selector: 'pf-arthur-recommendation-panel',
  standalone: true,
  imports: [MatIconModule, GlassPanelComponent, SectionHeaderComponent],
  template: `
    <pf-glass-panel className="space-y-3">
      <pf-section-header title="Recommended Actions" subtitle="Arthur's guidance — tap to act" />
      <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
        @for (insight of recommendations(); track insight.id) {
          <button
            type="button"
            class="text-left p-3 rounded-xl bg-cyan-400/5 hover:bg-cyan-400/10 border border-cyan-400/15 transition-all cursor-pointer"
            (click)="onRecommendation(insight)"
          >
            <div class="flex items-start gap-2">
              <mat-icon class="text-cyan-400 scale-90 shrink-0">recommend</mat-icon>
              <div>
                <span class="text-xs font-bold text-white block">{{ insight.title }}</span>
                <span class="text-[10px] text-slate-400 line-clamp-2">{{ insight.summary }}</span>
              </div>
            </div>
          </button>
        } @empty {
          <p class="text-xs text-slate-500 col-span-full text-center py-4">No recommendations right now.</p>
        }
      </div>
    </pf-glass-panel>
  `,
})
export class ArthurRecommendationPanelComponent {
  readonly recommendations = input.required<Insight[]>();
  readonly actionClick = output<InsightAction>();
  readonly explainClick = output<Insight>();

  onRecommendation(insight: Insight) {
    if (insight.actions[0]) {
      this.actionClick.emit(insight.actions[0]);
    } else {
      this.explainClick.emit(insight);
    }
  }
}
