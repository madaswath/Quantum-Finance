import {Component, input, output} from '@angular/core';
import {MatIconModule} from '@angular/material/icon';

/**
 * Tier 3 — embedded Arthur fiduciary voice (tap opens chat drawer).
 */
@Component({
  selector: 'pxf-arthur-voice',
  standalone: true,
  imports: [MatIconModule],
  template: `
    @if (insight()) {
      <button
        type="button"
        (click)="voiceClick.emit()"
        class="w-full text-left p-3 rounded-xl bg-violet-500/5 border border-violet-400/20 hover:bg-violet-500/10 transition-colors cursor-pointer"
      >
        <div class="flex items-start gap-2">
          <mat-icon class="!text-base text-violet-400 shrink-0 mt-0.5">smart_toy</mat-icon>
          <div class="min-w-0">
            @if (label()) {
              <span class="text-[10px] font-mono uppercase tracking-wider text-violet-300/80 block mb-0.5">{{ label() }}</span>
            }
            <p class="text-sm text-slate-200 leading-relaxed">{{ insight() }}</p>
          </div>
        </div>
      </button>
    }
  `,
})
export class ArthurVoiceComponent {
  readonly insight = input<string | undefined>();
  readonly label = input('Arthur');
  readonly voiceClick = output<void>();
}
