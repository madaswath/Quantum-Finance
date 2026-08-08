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
  readonly pageSize = signal<number>(10);
  readonly currentPage = signal<number>(1);
  readonly dateViewMode = signal<'all' | 'monthly' | 'weekly'>('all');
  readonly selectedDateOffset = signal<number>(0);

  readonly dateFilteredTransactions = computed(() => {
    const mode = this.dateViewMode();
    const offset = this.selectedDateOffset();
    const list = this.ledger.transactions();
    if (mode === 'all') return list;

    const now = new Date();
    if (mode === 'monthly') {
      const targetDate = new Date(now.getFullYear(), now.getMonth() + offset, 1);
      const targetMonth = targetDate.getMonth();
      const targetYear = targetDate.getFullYear();
      return list.filter(tx => {
        const d = new Date(tx.createdAt);
        return d.getMonth() === targetMonth && d.getFullYear() === targetYear;
      });
    }

    // weekly mode
    const startOfWeek = new Date(now);
    startOfWeek.setDate(now.getDate() - now.getDay() + offset * 7);
    startOfWeek.setHours(0, 0, 0, 0);

    const endOfWeek = new Date(startOfWeek);
    endOfWeek.setDate(startOfWeek.getDate() + 6);
    endOfWeek.setHours(23, 59, 59, 999);

    return list.filter(tx => {
      const d = new Date(tx.createdAt);
      return d >= startOfWeek && d <= endOfWeek;
    });
  });

  readonly filteredTransactions = computed(() => {
    const filter = this.activeFilter();
    const query = this.searchQuery().trim().toLowerCase();
    let list = this.dateFilteredTransactions();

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

  readonly filteredSubtotal = computed(() => {
    return this.filteredTransactions().reduce((sum, tx) => sum + Number(tx.amount || 0), 0);
  });

  readonly totalFilteredCount = computed(() => this.filteredTransactions().length);

  readonly totalPages = computed(() =>
    Math.max(1, Math.ceil(this.totalFilteredCount() / this.pageSize()))
  );

  readonly paginatedTransactions = computed(() => {
    const page = Math.min(this.currentPage(), this.totalPages());
    const size = this.pageSize();
    const start = (page - 1) * size;
    return this.filteredTransactions().slice(start, start + size);
  });

  readonly feedGroups = computed<FeedGroup[]>(() => groupTransactions(this.paginatedTransactions()));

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
    this.activeFilter.set(filter);
    this.currentPage.set(1);
    this.telemetry.track('inbox_filter_applied', {filter_id: filter}, 'finances');
  }

  setPageSize(size: number): void {
    this.pageSize.set(size);
    this.currentPage.set(1);
  }

  setPage(page: number): void {
    if (page >= 1 && page <= this.totalPages()) {
      this.currentPage.set(page);
    }
  }

  setDateViewMode(mode: 'all' | 'monthly' | 'weekly'): void {
    this.dateViewMode.set(mode);
    this.selectedDateOffset.set(0);
    this.currentPage.set(1);
  }

  shiftDateOffset(delta: number): void {
    this.selectedDateOffset.update(v => v + delta);
    this.currentPage.set(1);
  }

  notifySpreadsheetOpened(): void {
    this.telemetry.track('spreadsheet_mode_toggled', {}, 'finances');
  }
}
