import {Injectable, inject} from '@angular/core';
import {ApiClient} from './api-client';
import {AdvisorChatResponse} from '../models/advisor';

@Injectable({providedIn: 'root'})
export class AdvisorApi {
  private readonly api = inject(ApiClient);

  chat(message: string): Promise<AdvisorChatResponse> {
    return this.api.post<AdvisorChatResponse>('/api/advisor/chat', {message});
  }
}
