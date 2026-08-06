import {Injectable, inject} from '@angular/core';
import {ApiClient} from './api-client';

export interface FeedbackTicket {
  id: string;
  subject: string;
  category: string;
  message: string;
  status: string;
  created_at: string;
}

@Injectable({providedIn: 'root'})
export class FeedbackApi {
  private readonly api = inject(ApiClient);

  submit(subject: string, category: string, message: string): Promise<void> {
    return this.api.post<void>('/api/feedback', {subject, category, message});
  }

  listTickets(): Promise<FeedbackTicket[]> {
    return this.api.get<FeedbackTicket[]>('/api/feedback/tickets');
  }
}
