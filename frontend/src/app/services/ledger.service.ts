import {Injectable, signal, inject} from '@angular/core';
import {AuthService} from './auth.service';
import {Transaction} from '../app';

export interface CategorizationRule {
  id?: string;
  keyword: string;
  category: string;
}

@Injectable({
  providedIn: 'root'
})
export class LedgerService {
  private authService = inject(AuthService);

  transactions = signal<Transaction[]>([]);
  isLoadingTransactions = signal<boolean>(false);
  
  categoryBudgets = signal<Record<string, number>>({
    '🍜 Food': 15000,
    '🪑 Household': 30000,
    '🧘🏼 Health': 10000,
    '🚗 Transport': 8000,
    '🎉 Entertainment': 12000,
    '📈 Investment': 50000,
    '🎓 Education': 20000,
    '🎁 Gift': 5000,
  });

  rules = signal<CategorizationRule[]>([]);
  isSavingRule = signal<boolean>(false);
  newRuleKeyword = signal<string>('');
  newRuleCategory = signal<string>('🍜 Food');

  async loadTransactions() {
    const token = this.authService.token();
    if (!token) return;
    this.isLoadingTransactions.set(true);
    try {
      const res = await fetch(this.authService.getApiUrl('/api/transactions'), {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (res.ok) {
        const list = await res.json() as Transaction[];
        this.transactions.set(list);
      } else if (res.status === 401 || res.status === 403) {
        this.authService.logout();
      }
      await this.loadCategorizationRules();
    } catch (e) {
      console.error('Failed to load transactions', e);
    } finally {
      this.isLoadingTransactions.set(false);
    }
  }

  async loadCategorizationRules() {
    const token = this.authService.token();
    if (!token) return;
    try {
      const res = await fetch(this.authService.getApiUrl('/api/categorization-rules'), {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (res.ok) {
        const list = await res.json() as CategorizationRule[];
        this.rules.set(list);
      }
    } catch (e) {
      console.error('Failed to load rules', e);
    }
  }

  async addCategorizationRule() {
    const token = this.authService.token();
    if (!token) return;
    const kw = this.newRuleKeyword().trim();
    const cat = this.newRuleCategory().trim();
    if (!kw || !cat) return;
    this.isSavingRule.set(true);
    try {
      const res = await fetch(this.authService.getApiUrl('/api/categorization-rules'), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ keyword: kw, category: cat })
      });
      if (res.ok) {
        this.newRuleKeyword.set('');
        await this.loadCategorizationRules();
      }
    } catch (e) {
      console.error('Failed to add rule', e);
    } finally {
      this.isSavingRule.set(false);
    }
  }

  async deleteCategorizationRule(id: string) {
    const token = this.authService.token();
    if (!token) return;
    try {
      const res = await fetch(this.authService.getApiUrl(`/api/categorization-rules/${id}`), {
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (res.ok) {
        await this.loadCategorizationRules();
      }
    } catch (e) {
      console.error('Failed to delete rule', e);
    }
  }

  async addTransaction(tx: Partial<Transaction>) {
    const token = this.authService.token();
    if (!token) return false;
    try {
      const res = await fetch(this.authService.getApiUrl('/api/transactions'), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify(tx)
      });
      if (res.ok) {
        await this.loadTransactions();
        return true;
      }
    } catch (e) {
      console.error('Failed to add transaction', e);
    }
    return false;
  }

  async addTransactionsBatch(txs: Partial<Transaction>[]) {
    const token = this.authService.token();
    if (!token) return false;
    try {
      const res = await fetch(this.authService.getApiUrl('/api/transactions/batch'), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ transactions: txs })
      });
      if (res.ok) {
        await this.loadTransactions();
        return true;
      }
    } catch (e) {
      console.error('Failed to batch add transactions', e);
    }
    return false;
  }

  async deleteTransaction(id: string) {
    const token = this.authService.token();
    if (!token) return;
    try {
      const res = await fetch(this.authService.getApiUrl(`/api/transactions/${id}`), {
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (res.ok) {
        await this.loadTransactions();
      }
    } catch (e) {
      console.error('Failed to delete transaction', e);
    }
  }

  async updateTransaction(id: string, tx: any) {
    const token = this.authService.token();
    if (!token) return false;
    try {
      const res = await fetch(this.authService.getApiUrl(`/api/transactions/${id}`), {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify(tx)
      });
      if (res.ok) {
        await this.loadTransactions();
        return true;
      }
    } catch (e) {
      console.error('Failed to update transaction', e);
    }
    return false;
  }

  async deleteTransactionsBatch(ids: string[]) {
    const token = this.authService.token();
    if (!token) return false;
    try {
      const res = await fetch(this.authService.getApiUrl('/api/transactions/batch-delete'), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ ids })
      });
      if (res.ok) {
        await this.loadTransactions();
        return true;
      }
    } catch (e) {
      console.error('Failed to batch delete transactions', e);
    }
    return false;
  }

  async updateTransactionsBatch(ids: string[], updates: any) {
    const token = this.authService.token();
    if (!token) return false;
    try {
      const res = await fetch(this.authService.getApiUrl('/api/transactions/batch-update'), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ ids, ...updates })
      });
      if (res.ok) {
        await this.loadTransactions();
        return true;
      }
    } catch (e) {
      console.error('Failed to batch update transactions', e);
    }
    return false;
  }
}
