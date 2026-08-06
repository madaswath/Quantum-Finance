import {Component, inject, input, output} from '@angular/core';
import {CommonModule} from '@angular/common';
import {FormsModule} from '@angular/forms';
import {MatIconModule} from '@angular/material/icon';
import {Router} from '@angular/router';
import {ChatAction, ChatMessage} from '../../../../core/models/advisor';
import {AIService} from '../../../../services/ai.service';
import {NotificationService} from '../../../../services/notification.service';
import {ActivityTimelineComponent, GlassPanelComponent, SectionHeaderComponent} from '../../../../shared/ui';

@Component({
  selector: 'pf-arthur-conversation',
  standalone: true,
  imports: [CommonModule, FormsModule, MatIconModule, GlassPanelComponent, SectionHeaderComponent, ActivityTimelineComponent],
  template: `
    <pf-glass-panel className="flex flex-col overflow-hidden" padding="sm">
      <pf-section-header title="Ask Arthur" subtitle="Conversation is last — guidance comes first" />

      @if (notificationService.timeline().length > 0) {
        <div class="mb-4 border-b border-white/5 pb-3">
          <pf-activity-timeline [entries]="notificationService.timeline()" [limit]="4" />
        </div>
      }

      <div class="flex flex-col min-h-[280px] max-h-[400px] rounded-xl border border-white/10 bg-slate-950/30 overflow-hidden">
        <div class="flex-1 overflow-y-auto p-3 space-y-3 custom-scrollbar">
          @for (msg of messages(); track msg.time) {
            <div [class]="'flex flex-col ' + (msg.sender === 'user' ? 'items-end' : 'items-start')">
              <div [class]="'max-w-[85%] rounded-2xl px-3 py-2 text-xs ' + (msg.sender === 'user' ? 'bg-cyan-400/10 text-white border border-cyan-400/20' : 'bg-white/5 text-slate-200 border border-white/5')">
                {{ msg.text }}
              </div>
              @if (msg.actions?.length) {
                <div class="mt-1.5 flex flex-col gap-1 w-[85%]">
                  @for (act of msg.actions; track act.label) {
                    <button type="button" (click)="onAction(act)" class="text-left px-3 py-2 rounded-xl bg-cyan-400/10 hover:bg-cyan-400/20 text-cyan-400 border border-cyan-400/20 text-[10px] font-bold font-mono cursor-pointer">
                      {{ act.label }}
                    </button>
                  }
                </div>
              }
              <span class="text-[8px] text-slate-500 font-mono mt-1">{{ msg.time | date:'shortTime' }}</span>
            </div>
          }
          @if (aiService.isTyping()) {
            <div class="flex gap-1 text-[10px] text-slate-500 font-mono p-1">
              <div class="w-1.5 h-1.5 rounded-full bg-slate-500 animate-bounce"></div>
              <div class="w-1.5 h-1.5 rounded-full bg-slate-500 animate-bounce" style="animation-delay: 0.2s"></div>
              <div class="w-1.5 h-1.5 rounded-full bg-slate-500 animate-bounce" style="animation-delay: 0.4s"></div>
            </div>
          }
        </div>

        <div class="p-2 border-t border-white/5 flex flex-wrap gap-1.5">
          @for (chip of quickChips; track chip) {
            <button type="button" (click)="sendQuick(chip)" class="px-2 py-1 rounded-lg bg-white/5 hover:bg-white/10 text-[9px] font-mono text-slate-400 hover:text-white cursor-pointer border border-white/5">
              {{ chip }}
            </button>
          }
        </div>

        <div class="p-2 border-t border-white/5 flex gap-2">
          <input
            type="text"
            [(ngModel)]="chatInput"
            (keyup.enter)="send()"
            placeholder="Ask Arthur to explain or recommend…"
            class="flex-1 bg-[#080b11] border border-white/10 focus:border-cyan-400 rounded-xl px-3 py-2 text-xs text-white placeholder-slate-500 focus:outline-none"
          />
          <button type="button" (click)="send()" class="w-9 h-9 rounded-xl bg-cyan-400 hover:bg-cyan-300 text-slate-950 flex items-center justify-center cursor-pointer shrink-0">
            <mat-icon class="scale-75">send</mat-icon>
          </button>
        </div>
      </div>
    </pf-glass-panel>
  `,
})
export class ArthurConversationComponent {
  private readonly router = inject(Router);
  aiService = inject(AIService);
  notificationService = inject(NotificationService);

  readonly messages = input.required<ChatMessage[]>();

  chatInput = '';
  quickChips = ['Explain my risks', 'Review budget', 'Goal advice', 'What changed?'];

  send() {
    if (!this.chatInput.trim()) return;
    void this.aiService.sendMessage(this.chatInput);
    this.chatInput = '';
  }

  sendQuick(text: string) {
    void this.aiService.sendMessage(text);
  }

  onAction(act: ChatAction) {
    if (act.route) {
      this.router.navigate([act.route]);
    } else if (act.query) {
      void this.aiService.sendMessage(act.query);
    }
  }
}
