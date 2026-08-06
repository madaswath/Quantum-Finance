import {Injectable, inject} from '@angular/core';
import {AdvisorApi} from '../core/api/advisor.api';
import {ChatAction} from '../core/models/advisor';
import {AuthStore} from '../store/auth.store';
import {ArthurStore} from '../store/arthur.store';

export type {ChatAction, ChatMessage, PendingRecommendation} from '../core/models/advisor';

@Injectable({providedIn: 'root'})
export class AIService {
  private readonly store = inject(ArthurStore);
  private readonly advisorApi = inject(AdvisorApi);
  private readonly authStore = inject(AuthStore);

  readonly isChatOpen = this.store.isChatOpen;
  readonly pendingRecommendation = this.store.pendingRecommendation;
  readonly messages = this.store.messages;
  readonly isTyping = this.store.isTyping;
  readonly chatOpenRequest = this.store.chatOpenRequest;

  requestChatOpen(): void {
    this.store.requestChatOpen();
  }

  async sendMessage(messageText: string): Promise<void> {
    if (!messageText.trim()) return;

    this.messages.update(msgs => [
      ...msgs,
      {sender: 'user', text: messageText, time: new Date()},
    ]);

    if (!this.authStore.token()) {
      this.messages.update(msgs => [
        ...msgs,
        {sender: 'assistant', text: 'Error: Please log in to consult your fiduciary AI advisor.', time: new Date()},
      ]);
      return;
    }

    this.isTyping.set(true);

    try {
      const data = await this.advisorApi.chat(messageText);
      const text = data.response || 'No response returned.';
      const actionRegex = /\[ACTION:\s*([^\]]+)\]/g;
      const actions: ChatAction[] = [];
      let cleanText = text;
      let match: RegExpExecArray | null;

      while ((match = actionRegex.exec(text)) !== null) {
        const rawContent = match[1];
        cleanText = cleanText.replace(match[0], '');

        if (rawContent.includes('|')) {
          const [label, route] = rawContent.split('|').map(s => s.trim());
          actions.push({label, route});
        } else {
          actions.push({label: rawContent.trim(), query: rawContent.trim()});
        }
      }

      this.messages.update(msgs => [
        ...msgs,
        {
          sender: 'assistant',
          text: cleanText.trim(),
          time: new Date(),
          actions: actions.length > 0 ? actions : undefined,
        },
      ]);
    } catch (e) {
      const message = e instanceof Error ? e.message : String(e);
      this.messages.update(msgs => [
        ...msgs,
        {sender: 'assistant', text: `Connection error: ${message}`, time: new Date()},
      ]);
    } finally {
      this.isTyping.set(false);
    }
  }
}
