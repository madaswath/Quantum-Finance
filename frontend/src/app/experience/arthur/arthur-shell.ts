import {Component, effect, inject} from '@angular/core';
import {MatIconModule} from '@angular/material/icon';
import {AIService} from '../../services/ai.service';
import {ArthurChatDrawerComponent} from './arthur-chat-drawer';

/**
 * Global Arthur shell — floating FAB + slide-over chat drawer on every authenticated route.
 */
@Component({
  selector: 'pxf-arthur-shell',
  standalone: true,
  imports: [MatIconModule, ArthurChatDrawerComponent],
  template: `
    <div class="fixed bottom-6 right-6 z-50 flex flex-col items-end gap-3 font-sans pointer-events-none">
      <div class="pointer-events-auto">
        <pxf-arthur-chat-drawer />
      </div>
      <button
        type="button"
        (click)="toggle()"
        class="pointer-events-auto w-12 h-12 rounded-full bg-cyan-400 text-slate-950 flex items-center justify-center cursor-pointer transition-all shadow-lg shadow-cyan-400/25 border border-cyan-400/30 hover:scale-105 active:scale-95"
        aria-label="Open Arthur chat"
      >
        <mat-icon class="scale-110">{{ ai.isChatOpen() ? 'chat_bubble_outline' : 'smart_toy' }}</mat-icon>
      </button>
    </div>
  `,
})
export class ArthurShellComponent {
  readonly ai = inject(AIService);

  constructor() {
    effect(() => {
      if (this.ai.chatOpenRequest() > 0) {
        this.ai.isChatOpen.set(true);
      }
    });
  }

  toggle(): void {
    this.ai.isChatOpen.update(open => !open);
  }
}
