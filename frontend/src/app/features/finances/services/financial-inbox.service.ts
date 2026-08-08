import {computed, inject, Injectable, signal} from '@angular/core';
import {TelemetryService} from '../../../core/telemetry/telemetry.service';
import {Transaction} from '../../../core/models/transaction';
import {LedgerService} from '../../../services/ledger.service';
import {
  computeBudgetItems,
  FeedGroup,
  groupTransactions,
  InboxFilterId,
  matchesInboxFilter,
  monthIncome,
  monthSpend,
  needsReview,
  todaySpend,
  BudgetItem,
} from '../utils/inbox.utils';

@Injectable({providedIn: 'root'})
export class FinancialInboxService {
  private readonly ledger = inject(LedgerService);
  private readonly telemetry = inject(TelemetryService);

  readonly activeFilter = signal<InboxFilterId>('all');
  readonly activeTab = signal<'inbox' | 'budget' | 'analytics' | 'calendar'>('inbox');
  readonly searchQuery = signal('');

  readonly filteredTransactions = computed(() => {
    const filter = this.activeFilter();
    const query = this.searchQuery().trim().toLowerCase();
    let list = this.ledger.transactions();

    if (filter !== 'all') {
      list = list.filter(tx => matchesInboxFilter(tx, filter));
    }

    if (query) {
      list = list.filter(
        tx =>
          tx.note?.toLowerCase().includes(query) ||
          tx.category?.toLowerCase().includes(query) ||
          tx.accountSource?.toLowerCase().includes(query)
      );
    }

    return list;
  });

  readonly feedGroups = computed<FeedGroup[]>(() => groupTransactions(this.filteredTransactions()));

  readonly reviewCount = computed(
    () => this.ledger.transactions().filter(needsReview).length
  );

  readonly transactionCount = computed(() => this.ledger.transactions().length);

  readonly budgetItems = computed<BudgetItem[]>(() =>
    computeBudgetItems(this.ledger.categoryBudgets(), this.ledger.transactions())
  );

  readonly todaySpent = computed(() => todaySpend(this.ledger.transactions()));
  readonly monthlyExpenses = computed(() => monthSpend(this.ledger.transactions()));
  readonly monthlyIncome = computed(() => monthIncome(this.ledger.transactions()));

  readonly totalBudget = computed(() =>
    this.budgetItems().reduce((sum, i) => sum + i.limit, 0)
  );

  readonly budgetRemaining = computed(() => {
    const total = this.totalBudget();
    if (total <= 0) return 0;
    return Math.max(0, total - this.monthlyExpenses());
  });

  readonly savingsRate = computed(() => {
    const income = this.monthlyIncome();
    if (income <= 0) return 0;
    return Math.round(((income - this.monthlyExpenses()) / income) * 100);
  });

  readonly spendingByCategory = computed(() => {
    const txs = this.ledger.transactions().filter(t => t.flowDirection === 'Exp.');
    const map: Record<string, number> = {};
    for (const t of txs) {
      map[t.category] = (map[t.category] || 0) + t.amount;
    }
    return Object.entries(map).map(([category, amount]) => ({category, amount}));
  });

  setFilter(filter: InboxFilterId): void {
    this.activeFilter.update(current => (current === filter ? 'all' : filter));
    this.telemetry.track('inbox_filter_applied', {filter_id: filter}, 'finances');
  }

  notifySpreadsheetOpened(): void {
    this.telemetry.track('spreadsheet_mode_toggled', {}, 'finances');
  }
}
