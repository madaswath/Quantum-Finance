import {Component, Input} from '@angular/core';
import {CommonModule} from '@angular/common';

@Component({
  selector: 'app-radial-gauge',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div class="flex flex-col items-center gap-2">
      <div class="relative" [style.width.px]="size" [style.height.px]="size">
        <svg class="w-full h-full -rotate-90" viewBox="0 0 36 36">
          <circle cx="18" cy="18" [attr.r]="radius" fill="none" stroke="rgba(255,255,255,0.06)" stroke-width="3"/>
          <circle cx="18" cy="18" [attr.r]="radius" fill="none"
            [attr.stroke]="gaugeColor"
            stroke-width="3"
            [attr.stroke-dasharray]="circumference"
            [attr.stroke-dashoffset]="dashOffset"
            stroke-linecap="round"
            class="transition-all duration-500"/>
        </svg>
        <div class="absolute inset-0 flex flex-col items-center justify-center">
          <span class="text-sm font-bold font-display text-white">{{ percent }}%</span>
        </div>
      </div>
      <div class="text-center">
        <p class="text-[10px] font-mono text-slate-400 uppercase tracking-wider truncate max-w-[80px]">{{ label }}</p>
        @if (subLabel) {
          <p class="text-[9px] text-slate-600 font-mono mt-0.5">{{ subLabel }}</p>
        }
      </div>
    </div>
  `,
})
export class RadialGaugeComponent {
  @Input() label = '';
  @Input() subLabel = '';
  @Input() spent = 0;
  @Input() limit = 1;
  @Input() size = 72;
  @Input() gaugeColor = '#22d3ee';

  radius = 15.5;
  circumference = 2 * Math.PI * 15.5;

  get percent(): number {
    if (this.limit <= 0) return 0;
    return Math.min(100, Math.round((this.spent / this.limit) * 100));
  }

  get dashOffset(): number {
    return this.circumference * (1 - this.percent / 100);
  }
}
