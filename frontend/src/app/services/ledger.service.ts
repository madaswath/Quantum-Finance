import {Injectable, inject} from '@angular/core';
import {TransactionApi} from '../core/api/transaction.api';
import {CategorizationRule, Transaction} from '../core/models/transaction';
import {AuthStore} from '../store/auth.store';
import {LedgerStore} from '../store/ledger.store';

export type {CategorizationRule};

@Injectable({providedIn: 'root'})
export class LedgerService {
  private readonly store = inject(LedgerStore);
  private readonly transactionApi = inject(TransactionApi);
  private readonly authStore = inject(AuthStore);

  readonly transactions = this.store.transactions;
  readonly isLoadingTransactions = this.store.isLoadingTransactions;
  readonly categoryBudgets = this.store.categoryBudgets;
  readonly rules = this.store.rules;
  readonly isSavingRule = this.store.isSavingRule;
  readonly newRuleKeyword = this.store.newRuleKeyword;
  readonly newRuleCategory = this.store.newRuleCategory;
  readonly selectedTransactionIds = this.store.selectedTransactionIds;

  async loadTransactions(): Promise<void> {
    if (!this.authStore.token()) return;
    this.isLoadingTransactions.set(true);
    try {
      const list = await this.transactionApi.list();
      this.transactions.set(list);
      await this.loadCategorizationRules();
    } catch (e) {
      console.error('Failed to load transactions', e);
    } finally {
      this.isLoadingTransactions.set(false);
    }
  }

  async loadCategorizationRules(): Promise<void> {
    try {
      const list = await this.transactionApi.listRules();
      this.rules.set(list);
    } catch (e) {
      console.error('Failed to load rules', e);
    }
  }

  async addCategorizationRule(): Promise<void> {
    const kw = this.newRuleKeyword().trim();
    const cat = this.newRuleCategory().trim();
    if (!kw || !cat) return;
    this.isSavingRule.set(true);
    try {
      await this.transactionApi.createRule(kw, cat);
      this.newRuleKeyword.set('');
      await this.loadCategorizationRules();
    } catch (e) {
      console.error('Failed to add rule', e);
    } finally {
      this.isSavingRule.set(false);
    }
  }

  async deleteCategorizationRule(id: string): Promise<void> {
    try {
      await this.transactionApi.deleteRule(id);
      await this.loadCategorizationRules();
    } catch (e) {
      console.error('Failed to delete rule', e);
    }
  }

  async addTransaction(tx: Partial<Transaction>): Promise<boolean> {
    try {
      await this.transactionApi.create(tx);
      await this.loadTransactions();
      return true;
    } catch (e) {
      console.error('Failed to add transaction', e);
      return false;
    }
  }

  async addTransactionsBatch(txs: Partial<Transaction>[]): Promise<boolean> {
    try {
      await this.transactionApi.createBatch(txs);
      await this.loadTransactions();
      return true;
    } catch (e) {
      console.error('Failed to batch add transactions', e);
      return false;
    }
  }

  async deleteTransaction(id: string): Promise<void> {
    try {
      await this.transactionApi.delete(id);
      await this.loadTransactions();
    } catch (e) {
      console.error('Failed to delete transaction', e);
    }
  }

  async updateTransaction(id: string, tx: Record<string, unknown>): Promise<boolean> {
    try {
      await this.transactionApi.update(id, tx);
      await this.loadTransactions();
      return true;
    } catch (e) {
      console.error('Failed to update transaction', e);
      return false;
    }
  }

  async deleteTransactionsBatch(ids: string[]): Promise<boolean> {
    try {
      await this.transactionApi.deleteBatch(ids);
      await this.loadTransactions();
      return true;
    } catch (e) {
      console.error('Failed to batch delete transactions', e);
      return false;
    }
  }

  async updateTransactionsBatch(ids: string[], updates: Record<string, unknown>): Promise<boolean> {
    try {
      await this.transactionApi.updateBatch(ids, updates);
      await this.loadTransactions();
      return true;
    } catch (e) {
      console.error('Failed to batch update transactions', e);
      return false;
    }
  }
}
