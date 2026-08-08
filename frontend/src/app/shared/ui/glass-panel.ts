import {Component, input} from '@angular/core';
import {CommonModule} from '@angular/common';

@Component({
  selector: 'pf-glass-panel',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div
      [class]="'glass-card rounded-2xl border border-white/10 bg-[#121620] ' + (paddingClass()) + ' ' + (className() || '')"
      [class.border-cyan-400/25]="highlighted()"
      [class.bg-gradient-to-br]="highlighted()"
      [class.from-[#0e1726]/90]="highlighted()"
      [class.to-[#121620]]="highlighted()"
    >
      <ng-content />
    </div>
  `,
})
export class GlassPanelComponent {
  readonly className = input<string>('');
  readonly highlighted = input(false);
  readonly padding = input<'sm' | 'md' | 'lg'>('md');

  paddingClass() {
    const map = {sm: 'p-4', md: 'p-6', lg: 'p-8'};
    return map[this.padding()];
  }
}
