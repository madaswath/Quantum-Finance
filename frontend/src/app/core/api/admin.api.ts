import {Injectable, inject} from '@angular/core';
import {ApiClient} from './api-client';

@Injectable({providedIn: 'root'})
export class AdminApi {
  private readonly api = inject(ApiClient);

  getMetrics(): Promise<Record<string, unknown>> {
    return this.api.get<Record<string, unknown>>('/api/admin/metrics');
  }

  getUsers(): Promise<unknown[]> {
    return this.api.get<unknown[]>('/api/admin/users');
  }

  getTickets(): Promise<unknown[]> {
    return this.api.get<unknown[]>('/api/admin/tickets');
  }

  updateUser(id: string, payload: Record<string, unknown>): Promise<void> {
    return this.api.put<void>(`/api/admin/users/${id}`, payload);
  }

  updateTicket(id: string, payload: Record<string, unknown>): Promise<void> {
    return this.api.put<void>(`/api/admin/tickets/${id}`, payload);
  }

  getPlatformEconomics(): Promise<Record<string, unknown>> {
    return this.api.get<Record<string, unknown>>('/api/admin/platform-economics');
  }

  resetLedger(userId?: string): Promise<{status: string; message: string; user_email: string}> {
    const path = userId
      ? `/api/admin/operations/reset-ledger/${userId}`
      : '/api/admin/operations/reset-ledger';
    return this.api.post<{status: string; message: string; user_email: string}>(path, {});
  }
}
