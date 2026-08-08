import {Component, effect, inject} from '@angular/core';
import {CommonModule} from '@angular/common';
import {FormsModule} from '@angular/forms';
import {MatIconModule} from '@angular/material/icon';
import {AIService} from '../../services/ai.service';
import {ArthurExperienceService} from '../../services/arthur-experience.service';

@Component({
  selector: 'pxf-arthur-chat-drawer',
  standalone: true,
  imports: [CommonModule, FormsModule, MatIconModule],
  template: `
    @if (ai.isChatOpen()) {
      <div
        class="w-80 sm:w-96 h-[min(480px,70vh)] rounded-2xl border border-white/10 bg-[#121620] shadow-2xl flex flex-col overflow-hidden animate-fade-in text-slate-100"
        role="dialog"
        aria-label="Arthur chat"
      >
        <div class="p-4 border-b border-white/10 bg-white/[0.02] flex items-center justify-between shrink-0">
          <div class="flex items-center gap-2">
            <div class="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></div>
            <div>
              <h4 class="text-xs font-bold text-white leading-none">Arthur</h4>
              <span class="text-[9px] text-slate-500 font-mono">Fiduciary OS · Ask anything</span>
            </div>
          </div>
          <button
            type="button"
            (click)="close()"
            class="text-slate-400 hover:text-white transition-colors cursor-pointer border-none bg-transparent"
            aria-label="Close chat"
          >
            <mat-icon class="scale-75">close</mat-icon>
          </button>
        </div>

        <div class="flex-1 overflow-y-auto p-4 space-y-3.5 custom-scrollbar bg-[#0b0e14]/50">
          @for (msg of ai.messages(); track msg.time) {
            <div [class]="'flex flex-col ' + (msg.sender === 'user' ? 'items-end' : 'items-start')">
              <div
                [class]="
                  'max-w-[85%] rounded-2xl px-3.5 py-2.5 text-xs ' +
                  (msg.sender === 'user'
                    ? 'bg-cyan-400/10 text-white border border-cyan-400/20'
                    : 'bg-white/[0.04] text-slate-200 border border-white/10')
                "
              >
                {{ msg.text }}
              </div>
              @if (msg.actions?.length) {
                <div class="mt-1.5 flex flex-col gap-1.5 w-[85%] items-start">
                  @for (act of msg.actions!; track act.label) {
                    <button
                      type="button"
                      (click)="arthur.handleChatAction(act)"
                      class="w-full text-left px-3 py-2 rounded-xl bg-cyan-400/10 hover:bg-cyan-400/20 text-cyan-300 border border-cyan-400/20 text-[11px] font-bold font-mono transition-all cursor-pointer flex items-center justify-between"
                    >
                      <span>{{ act.label }}</span>
                      <mat-icon class="scale-75">chevron_right</mat-icon>
                    </button>
                  }
                </div>
              }
              <span class="text-[8px] text-slate-500 font-mono mt-1">{{ msg.time | date: 'shortTime' }}</span>
            </div>
          }
          @if (ai.isTyping()) {
            <div class="flex items-center gap-1 text-[10px] text-slate-500 font-mono p-1">
              <div class="w-1.5 h-1.5 rounded-full bg-slate-500 animate-bounce"></div>
              <div class="w-1.5 h-1.5 rounded-full bg-slate-500 animate-bounce" style="animation-delay: 0.2s"></div>
              <div class="w-1.5 h-1.5 rounded-full bg-slate-500 animate-bounce" style="animation-delay: 0.4s"></div>
            </div>
          }
        </div>

        <div class="p-2 border-t border-white/10 bg-white/[0.02] flex flex-wrap gap-1.5 text-[9px] font-mono shrink-0">
          @for (chip of quickChips; track chip) {
            <button
              type="button"
              (click)="sendQuick(chip)"
              class="px-2 py-1 rounded bg-white/[0.04] hover:bg-white/[0.08] text-slate-400 hover:text-white transition-colors cursor-pointer border-none"
            >
              {{ chip.label }}
            </button>
          }
        </div>

        <div class="p-3 border-t border-white/10 flex items-center gap-2 shrink-0">
          <input
            type="text"
            [(ngModel)]="chatInput"
            (keyup.enter)="send()"
            placeholder="Ask Arthur…"
            class="flex-1 bg-[#0b0e14] border border-white/10 focus:border-cyan-400 rounded-xl px-3 py-2 text-xs text-white placeholder-slate-500 focus:outline-none"
          />
          <button
            type="button"
            (click)="send()"
            class="w-8 h-8 rounded-xl bg-cyan-400 text-slate-950 flex items-center justify-center cursor-pointer hover:opacity-90 transition-colors shrink-0 border-none"
            aria-label="Send message"
          >
            <mat-icon class="scale-75">send</mat-icon>
          </button>
        </div>
      </div>
    }
  `,
})
export class ArthurChatDrawerComponent {
  readonly ai = inject(AIService);
  readonly arthur = inject(ArthurExperienceService);

  chatInput = '';

  readonly quickChips = [
    {label: 'Quick Analyze', prompt: 'Quick Analyze my current finances'},
    {label: 'Spending', prompt: 'Give me Spending Insights for this month'},
    {label: 'Budget', prompt: 'Run a Budget Review'},
  ];

  close(): void {
    this.ai.isChatOpen.set(false);
  }

  send(): void {
    if (!this.chatInput.trim()) return;
    const msg = this.chatInput;
    this.chatInput = '';
    void this.ai.sendMessage(msg);
  }

  sendQuick(chip: {label: string; prompt: string}): void {
    void this.ai.sendMessage(chip.prompt);
  }
}
