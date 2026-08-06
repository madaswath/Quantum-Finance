import {Component, input} from '@angular/core';
import {MatIconModule} from '@angular/material/icon';
import {GlassPanelComponent} from './glass-panel';

@Component({
  selector: 'pf-metric-card',
  standalone: true,
  imports: [MatIconModule, GlassPanelComponent],
  template: `
    <pf-glass-panel [className]="'relative overflow-hidden transition-all duration-300 hover:-translate-y-1 ' + (className() || '')">
      <div class="flex items-center justify-between mb-4">
        <span class="text-xs font-bold text-slate-400 uppercase tracking-wider font-mono">{{ label() }}</span>
        @if (icon()) {
          <div [class]="'h-8 w-8 rounded-lg flex items-center justify-center ' + iconBgClass()">
            <mat-icon [class]="iconClass() + ' scale-90'">{{ icon() }}</mat-icon>
          </div>
        }
      </div>
      <div class="space-y-1">
        <h3 [class]="'text-2xl font-bold font-display ' + valueClass()">{{ value() }}</h3>
        @if (hint()) {
          <p class="text-[10px] text-slate-500 font-mono">{{ hint() }}</p>
        }
      </div>
      <ng-content />
    </pf-glass-panel>
  `,
})
export class MetricCardComponent {
  readonly label = input.required<string>();
  readonly value = input.required<string>();
  readonly hint = input<string>();
  readonly icon = input<string>();
  readonly iconBgClass = input('bg-emerald-500/10');
  readonly iconClass = input('text-emerald-400');
  readonly valueClass = input('text-white');
  readonly className = input<string>('');
}
