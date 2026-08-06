import {Injectable, signal} from '@angular/core';
import {ChatMessage, PendingRecommendation} from '../core/models/advisor';

@Injectable({providedIn: 'root'})
export class ArthurStore {
  readonly isChatOpen = signal(false);
  readonly chatOpenRequest = signal(0);
  readonly isTyping = signal(false);
  readonly pendingRecommendation = signal<PendingRecommendation | null>(null);
  readonly messages = signal<ChatMessage[]>([
    {
      sender: 'assistant',
      text: 'Hello! I am Arthur, your fiduciary wealth advisor. How can I help you analyze your budget, navigate the app, or track your goals today?',
      time: new Date(),
    },
  ]);

  requestChatOpen(): void {
    this.chatOpenRequest.update(n => n + 1);
  }
}
