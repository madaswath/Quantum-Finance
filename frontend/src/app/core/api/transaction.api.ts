import {Injectable, inject} from '@angular/core';
import {ApiClient} from './api-client';
import {CategorizationRule, Transaction} from '../models/transaction';

@Injectable({providedIn: 'root'})
export class TransactionApi {
  private readonly api = inject(ApiClient);

  list(): Promise<Transaction[]> {
    return this.api.get<Transaction[]>('/api/transactions');
  }

  create(tx: Partial<Transaction>): Promise<Transaction> {
    return this.api.post<Transaction>('/api/transactions', tx);
  }

  createBatch(transactions: Partial<Transaction>[]): Promise<void> {
    return this.api.post<void>('/api/transactions/batch', {transactions});
  }

  update(id: string, tx: Partial<Transaction>): Promise<Transaction> {
    return this.api.put<Transaction>(`/api/transactions/${id}`, tx);
  }

  delete(id: string): Promise<void> {
    return this.api.delete<void>(`/api/transactions/${id}`);
  }

  deleteBatch(ids: string[]): Promise<void> {
    return this.api.post<void>('/api/transactions/batch-delete', {ids});
  }

  updateBatch(ids: string[], updates: Record<string, unknown>): Promise<void> {
    return this.api.post<void>('/api/transactions/batch-update', {ids, ...updates});
  }

  listRules(): Promise<CategorizationRule[]> {
    return this.api.get<CategorizationRule[]>('/api/categorization-rules');
  }

  createRule(keyword: string, category: string): Promise<CategorizationRule> {
    return this.api.post<CategorizationRule>('/api/categorization-rules', {keyword, category});
  }

  deleteRule(id: string): Promise<void> {
    return this.api.delete<void>(`/api/categorization-rules/${id}`);
  }
}
