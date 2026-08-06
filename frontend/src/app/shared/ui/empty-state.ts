import {Component, input, output} from '@angular/core';
import {MatIconModule} from '@angular/material/icon';

@Component({
  selector: 'pf-empty-state',
  standalone: true,
  imports: [MatIconModule],
  template: `
    <div class="text-center py-10 space-y-2">
      @if (icon()) {
        <mat-icon class="text-slate-500 scale-125">{{ icon() }}</mat-icon>
      } @else {
        <div class="text-2xl">{{ emoji() }}</div>
      }
      <p class="text-slate-500 font-sans text-sm">{{ message() }}</p>
      @if (actionLabel()) {
        <button
          type="button"
          class="text-cyan-400 text-[10px] font-bold font-mono border-none bg-transparent cursor-pointer"
          (click)="actionClick.emit()"
        >
          {{ actionLabel() }}
        </button>
      }
    </div>
  `,
})
export class EmptyStateComponent {
  readonly message = input.required<string>();
  readonly icon = input<string>();
  readonly emoji = input('📋');
  readonly actionLabel = input<string>();

  readonly actionClick = output<void>();
}
