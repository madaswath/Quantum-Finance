import {Component, inject, signal} from '@angular/core';
import {CommonModule} from '@angular/common';
import {FormsModule} from '@angular/forms';
import {MatIconModule} from '@angular/material/icon';
import {AIService} from '../../services/ai.service';
import {WealthService} from '../../services/wealth.service';

@Component({
  selector: 'app-arthur',
  standalone: true,
  imports: [CommonModule, FormsModule, MatIconModule],
  template: `
    <div class="space-y-6 animate-fade-in">
      <div class="flex items-center justify-between">
        <div>
          <h2 class="text-2xl font-bold font-display text-white">Arthur</h2>
          <p class="text-xs text-slate-400 font-sans mt-0.5">Your fiduciary AI advisor and diagnostics suite</p>
        </div>
      </div>

      <div class="grid grid-cols-1 lg:grid-cols-12 gap-8">
        <!-- Left: Chat Panel (Sized 7/12) -->
        <div class="lg:col-span-7 flex flex-col h-[550px] glass-card rounded-2xl border border-white/10 bg-[#121620] overflow-hidden shadow-2xl">
          <!-- Chat Header -->
          <div class="p-4 border-b border-white/5 bg-white/5 flex items-center justify-between">
            <div class="flex items-center gap-2">
              <div class="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse"></div>
              <div>
                <h4 class="text-xs font-bold text-white leading-none">Arthur Workspace Chat</h4>
                <span class="text-[9px] text-slate-400 font-mono">llama-3.3-70b-versatile</span>
              </div>
            </div>
          </div>

          <!-- Messages Area -->
          <div class="flex-1 overflow-y-auto p-4 space-y-3.5 custom-scrollbar bg-slate-950/20">
            @for (msg of aiService.messages(); track msg.time) {
              <div [class]="'flex flex-col ' + (msg.sender === 'user' ? 'items-end' : 'items-start')">
                <div [class]="'max-w-[80%] rounded-2xl px-3.5 py-2.5 text-xs ' + (msg.sender === 'user' ? 'bg-cyan-400/10 text-white border border-cyan-400/20' : 'bg-white/5 text-slate-200 border border-white/5')">
                  {{ msg.text }}
                </div>
                @if (msg.actions && msg.actions.length > 0) {
                  <div class="mt-1.5 flex flex-col gap-1.5 w-[80%] items-start animate-fade-in">
                    @for (act of msg.actions; track act.label) {
                      <button (click)="onActionClick(act)" class="w-full text-left px-3 py-2 rounded-xl bg-cyan-400/10 hover:bg-cyan-400/20 text-cyan-400 border border-cyan-400/20 text-[10px] font-bold font-mono transition-all cursor-pointer flex items-center justify-between">
                        <span>{{ act.label }}</span>
                        <mat-icon class="scale-75">chevron_right</mat-icon>
                      </button>
                    }
                  </div>
                }
                <span class="text-[8px] text-slate-500 font-mono mt-1">{{ msg.time | date:'shortTime' }}</span>
              </div>
            }
            @if (aiService.isTyping()) {
              <div class="flex items-center gap-1 text-[10px] text-slate-500 font-mono p-1">
                <div class="w-1.5 h-1.5 rounded-full bg-slate-500 animate-bounce"></div>
                <div class="w-1.5 h-1.5 rounded-full bg-slate-500 animate-bounce" style="animation-delay: 0.2s"></div>
                <div class="w-1.5 h-1.5 rounded-full bg-slate-500 animate-bounce" style="animation-delay: 0.4s"></div>
              </div>
            }
          </div>

          <!-- Suggestions -->
          <div class="p-2.5 border-t border-white/5 bg-white/[0.02] flex flex-wrap gap-1.5 text-[9px] font-mono">
            <button (click)="onQuickActionClick('How do I add a new asset?')" class="px-2.5 py-1 rounded bg-white/5 hover:bg-white/10 text-slate-400 hover:text-white transition-colors cursor-pointer border border-white/5">💡 App Navigation</button>
            <button (click)="onQuickActionClick('How can I achieve my house milestone goal?')" class="px-2.5 py-1 rounded bg-white/5 hover:bg-white/10 text-slate-400 hover:text-white transition-colors cursor-pointer border border-white/5">🎯 Goal Suggestion</button>
            <button (click)="onQuickActionClick('Explain Net Worth vs Allocation')" class="px-2.5 py-1 rounded bg-white/5 hover:bg-white/10 text-slate-400 hover:text-white transition-colors cursor-pointer border border-white/5">📚 Term Explanation</button>
          </div>

          <!-- Footer Input -->
          <div class="p-3 border-t border-white/5 bg-white/5 flex items-center gap-2">
            <input type="text" [(ngModel)]="chatInput" (keyup.enter)="onSendChatMessage()" placeholder="Ask Arthur..." class="flex-1 bg-[#080b11] border border-white/10 focus:border-cyan-400 rounded-xl px-4 py-2 text-xs text-white placeholder-slate-500 focus:outline-none" />
            <button (click)="onSendChatMessage()" class="w-8 h-8 rounded-xl bg-cyan-400 hover:bg-cyan-300 text-slate-950 flex items-center justify-center cursor-pointer transition-colors shrink-0">
              <mat-icon class="scale-75">send</mat-icon>
            </button>
          </div>
        </div>

        <!-- Right: AI Diagnostics & Analytics (Sized 5/12) -->
        <div class="lg:col-span-5 space-y-6">
          <!-- Health Score Diagnostics -->
          <div class="glass-card rounded-2xl p-6 border border-white/10 bg-[#121620] space-y-4">
            <h3 class="text-sm font-bold text-white uppercase tracking-wider font-mono border-b border-white/5 pb-2">Arthur Advisor Diagnostics</h3>
            <div class="space-y-3.5 text-xs text-slate-300">
              <div class="flex items-start gap-2.5 p-3 bg-white/5 rounded-xl border border-white/5">
                <mat-icon class="text-cyan-400">offline_bolt</mat-icon>
                <div>
                  <span class="font-bold text-white block">Arthur's Spending Prediction</span>
                  Based on recent activity, your outflow is projected to decrease by 4% next month.
                </div>
              </div>
              <div class="flex items-start gap-2.5 p-3 bg-white/5 rounded-xl border border-white/5">
                <mat-icon class="text-amber-400">warning</mat-icon>
                <div>
                  <span class="font-bold text-white block">Budget Warning</span>
                  Food & Dining has consumed 89% of its current monthly limit. Arthur recommends holding back discretionary spending.
                </div>
              </div>
              <div class="flex items-start gap-2.5 p-3 bg-white/5 rounded-xl border border-white/5">
                <mat-icon class="text-emerald-400">check_circle</mat-icon>
                <div>
                  <span class="font-bold text-white block">Emergency Reserves Safe</span>
                  Liquidity reserves are sufficient to cover current essential outlays.
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  `,
  styleUrls: []
})
export class ArthurComponent {
  aiService = inject(AIService);
  wealthService = inject(WealthService);

  chatInput = '';

  onSendChatMessage() {
    if (!this.chatInput.trim()) return;
    this.aiService.sendMessage(this.chatInput);
    this.chatInput = '';
  }

  onQuickActionClick(txt: string) {
    this.chatInput = txt;
    this.onSendChatMessage();
  }

  onActionClick(act: any) {
    // Action clicks
  }
}
