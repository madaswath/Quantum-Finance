import {Injectable, signal} from '@angular/core';
import {CategorizationRule, Transaction} from '../core/models/transaction';

export const DEFAULT_CATEGORY_BUDGETS: Record<string, number> = {
  '🍜 Food': 15000,
  '🪑 Household': 30000,
  '🧘🏼 Health': 10000,
  '🚗 Transport': 8000,
  '🎉 Entertainment': 12000,
  '📈 Investment': 50000,
  '🎓 Education': 20000,
  '🎁 Gift': 5000,
};

@Injectable({providedIn: 'root'})
export class LedgerStore {
  readonly transactions = signal<Transaction[]>([]);
  readonly isLoadingTransactions = signal(false);
  readonly categoryBudgets = signal<Record<string, number>>({...DEFAULT_CATEGORY_BUDGETS});
  readonly rules = signal<CategorizationRule[]>([]);
  readonly isSavingRule = signal(false);
  readonly newRuleKeyword = signal('');
  readonly newRuleCategory = signal('🍜 Food');
  readonly selectedTransactionIds = signal<Set<string>>(new Set());
}
