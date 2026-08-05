import {Injectable, inject, signal} from '@angular/core';
import {AuthService} from './auth.service';

export interface ChatAction {
  label: string;
  route?: string;
  query?: string;
}

export interface ChatMessage {
  sender: 'user' | 'assistant';
  text: string;
  time: Date;
  actions?: ChatAction[];
}

@Injectable({
  providedIn: 'root'
})
export class AIService {
  private authService = inject(AuthService);
  isChatOpen = signal<boolean>(false);

  pendingRecommendation = signal<{
    type: 'income' | 'age' | 'name' | 'budget' | 'goal';
    field: string;
    category?: string;
    value: any;
    label: string;
  } | null>(null);

  messages = signal<ChatMessage[]>([
    {
      sender: 'assistant',
      text: 'Hello! I am Arthur, your fiduciary wealth advisor. How can I help you analyze your budget, navigate the app, or track your goals today?',
      time: new Date()
    }
  ]);
  isTyping = signal<boolean>(false);
  /** Increment to request the shell to open the chat panel */
  chatOpenRequest = signal(0);

  requestChatOpen() {
    this.chatOpenRequest.update(n => n + 1);
  }

  async sendMessage(messageText: string) {
    if (!messageText.trim()) return;

    // Append user message
    this.messages.update(msgs => [
      ...msgs,
      { sender: 'user', text: messageText, time: new Date() }
    ]);

    const token = this.authService.token();
    if (!token) {
      this.messages.update(msgs => [
        ...msgs,
        { sender: 'assistant', text: 'Error: Please log in to consult your fiduciary AI advisor.', time: new Date() }
      ]);
      return;
    }

    this.isTyping.set(true);

    try {
      const res = await fetch(this.authService.getApiUrl('/api/advisor/chat'), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ message: messageText })
      });

      if (res.ok) {
        const data = await res.json();
        const text = data.response || 'No response returned.';
        
        // Parse [ACTION: Label | Route] or [ACTION: Question]
        const actionRegex = /\[ACTION:\s*([^\]]+)\]/g;
        const actions: ChatAction[] = [];
        let cleanText = text;
        let match;
        
        while ((match = actionRegex.exec(text)) !== null) {
          const rawContent = match[1];
          cleanText = cleanText.replace(match[0], ''); // remove from text
          
          if (rawContent.includes('|')) {
            const [label, route] = rawContent.split('|').map(s => s.trim());
            actions.push({ label, route });
          } else {
            actions.push({ label: rawContent.trim(), query: rawContent.trim() });
          }
        }

        this.messages.update(msgs => [
          ...msgs,
          { 
            sender: 'assistant', 
            text: cleanText.trim(), 
            time: new Date(), 
            actions: actions.length > 0 ? actions : undefined 
          }
        ]);
      } else {
        const err = await res.text();
        this.messages.update(msgs => [
          ...msgs,
          { sender: 'assistant', text: `Failed to consult advisor: ${err || res.statusText}`, time: new Date() }
        ]);
      }
    } catch (e: any) {
      this.messages.update(msgs => [
        ...msgs,
        { sender: 'assistant', text: `Connection error: ${e.message || e}`, time: new Date() }
      ]);
    } finally {
      this.isTyping.set(false);
    }
  }
}
