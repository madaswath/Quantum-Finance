import {Component, input} from '@angular/core';

@Component({
  selector: 'pf-section-header',
  standalone: true,
  template: `
    <div class="flex items-center justify-between mb-4">
      <div>
        <h3 class="text-xs font-bold text-slate-500 uppercase tracking-widest font-mono">{{ title() }}</h3>
        @if (subtitle()) {
          <p class="text-[10px] text-slate-500 mt-1 font-sans">{{ subtitle() }}</p>
        }
      </div>
      <ng-content select="[actions]" />
    </div>
  `,
})
export class SectionHeaderComponent {
  readonly title = input.required<string>();
  readonly subtitle = input<string>();
}
