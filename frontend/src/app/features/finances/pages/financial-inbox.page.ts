import {Component, OnInit, computed, inject, output, signal} from '@angular/core';
import {MatIconModule} from '@angular/material/icon';
import {Router} from '@angular/router';
import {Insight, InsightAction} from '../../../core/models/insight';
import {Transaction} from '../../../core/models/transaction';
import {PageShellComponent} from '../../../experience';
import {WorkspaceAction} from '../../../experience/models/workspace-context';
import {FinancesWorkspace} from '../../../workspaces';
import {ArthurExperienceService} from '../../../services/arthur-experience.service';
import {DashboardService} from '../../../services/dashboard.service';
import {InsightService} from '../../../services/insight.service';
import {LedgerService} from '../../../services/ledger.service';
import {WealthService} from '../../../services/wealth.service';
import {NotificationService} from '../../../services/notification.service';
import {FinancialInboxService} from '../services/financial-inbox.service';
import {SmartFilterChipsComponent} from '../components/smart-filter-chips/smart-filter-chips';
import {FinancialFeedComponent} from '../components/financial-feed/financial-feed';
import {BudgetOverviewComponent} from '../components/budget-overview/budget-overview';
import {DonutChartComponent} from '../../../shared/charts/donut-chart';
import {GlassPanelComponent, SectionHeaderComponent, BottomSheetComponent} from '../../../shared/ui';
import {InboxFilterId} from '../utils/inbox.utils';

type FinancesPanel = 'budget' | 'analytics' | 'calendar';

@Component({
  selector: 'app-financial-inbox',
  standalone: true,
  imports: [
    MatIconModule,
    PageShellComponent,
    SmartFilterChipsComponent,
    FinancialFeedComponent,
    BudgetOverviewComponent,
    DonutChartComponent,
    GlassPanelComponent,
    SectionHeaderComponent,
  ],
  template: `
    <pxf-page-shell
      [context]="workspace.context()"
      [showGuidance]="false"
      [showInsightStrip]="false"
      [showTimeline]="false"
      [showActivity]="false"
      [showRelated]="false"
      (refreshClick)="refresh()"
    >
      <div toolbar class="flex items-center gap-2">
        <div class="relative hidden sm:block">
          <mat-icon class="absolute left-2.5 top-2 text-slate-500 scale-75">search</mat-icon>
          <input
            type="text"
            [value]="inbox.searchQuery()"
            (input)="onSearch($event)"
            placeholder="Search inbox…"
            class="bg-[#0b0e14] border border-white/10 rounded-lg pl-8 pr-4 py-1.5 text-xs text-white focus:outline-none focus:border-cyan-500 w-40 font-sans"
          />
        </div>
      </div>

      <!-- Monthly / Weekly Date Navigation Bar -->
      <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white/5 border border-white/10 p-3 rounded-2xl">
        <div class="flex items-center gap-1 bg-black/40 p-1 rounded-xl border border-white/10 text-xs font-mono">
          <button
            type="button"
            (click)="inbox.setDateViewMode('all')"
            [class]="'px-3 py-1 rounded-lg transition-all border-none cursor-pointer ' + (inbox.dateViewMode() === 'all' ? 'bg-cyan-500/20 text-cyan-300 font-bold' : 'text-slate-400 hover:text-white')"
          >
            All Time
          </button>
          <button
            type="button"
            (click)="inbox.setDateViewMode('monthly')"
            [class]="'px-3 py-1 rounded-lg transition-all border-none cursor-pointer ' + (inbox.dateViewMode() === 'monthly' ? 'bg-cyan-500/20 text-cyan-300 font-bold' : 'text-slate-400 hover:text-white')"
          >
            Monthly
          </button>
          <button
            type="button"
            (click)="inbox.setDateViewMode('weekly')"
            [class]="'px-3 py-1 rounded-lg transition-all border-none cursor-pointer ' + (inbox.dateViewMode() === 'weekly' ? 'bg-cyan-500/20 text-cyan-300 font-bold' : 'text-slate-400 hover:text-white')"
          >
            Weekly
          </button>
        </div>

        @if (inbox.dateViewMode() !== 'all') {
          <div class="flex items-center gap-2 text-xs font-mono">
            <button
              type="button"
              (click)="inbox.shiftDateOffset(-1)"
              class="p-1 rounded-lg bg-white/5 border border-white/10 text-slate-300 hover:text-white cursor-pointer"
            >
              <mat-icon class="!text-sm">chevron_left</mat-icon>
            </button>
            <span class="text-white font-bold px-2">
              {{ dateViewLabel() }}
            </span>
            <button
              type="button"
              (click)="inbox.shiftDateOffset(1)"
              class="p-1 rounded-lg bg-white/5 border border-white/10 text-slate-300 hover:text-white cursor-pointer"
            >
              <mat-icon class="!text-sm">chevron_right</mat-icon>
            </button>
          </div>
        }
      </div>

      <pf-smart-filter-chips
        [activeFilter]="inbox.activeFilter()"
        [reviewCount]="inbox.reviewCount()"
        (filterChange)="onFilter($event)"
      />

      <!-- Filter Subtotal Summary Card -->
      <div class="flex items-center justify-between bg-white/[0.03] border border-white/10 px-4 py-2.5 rounded-xl text-xs font-mono">
        <div class="flex items-center gap-2">
          <span class="text-slate-400 font-bold uppercase">{{ activeFilterName() }} Subtotal:</span>
          <span class="text-slate-500 font-normal">({{ inbox.totalFilteredCount() }} items)</span>
        </div>
        <div class="text-sm font-bold text-cyan-400 font-display">
          {{ wealthService.isPrivacyModeActive() ? '••••••' : ('₹' + inbox.filteredSubtotal().toLocaleString('en-IN')) }}
        </div>
      </div>

      <pf-financial-feed
        [groups]="inbox.feedGroups()"
        [hints]="transactionHints()"
        (categorizeClick)="onCategorize($event)"
        (explainClick)="onExplainTx($event)"
        (allocateClick)="onAllocate($event)"
        (ignoreClick)="onArchive($event)"
      />

      <!-- Pagination & Records Per Page Bar -->
      <div class="flex flex-col sm:flex-row items-center justify-between gap-3 bg-white/5 border border-white/10 px-4 py-3 rounded-2xl text-xs font-mono text-slate-300">
        <div class="flex items-center gap-2">
          <span>Records per page:</span>
          <select
            [value]="inbox.pageSize()"
            (change)="onPageSizeChange($event)"
            class="bg-[#0b0e14] border border-white/15 rounded-lg px-2.5 py-1 text-xs text-white focus:outline-none focus:border-cyan-400 font-mono cursor-pointer"
          >
            <option [value]="10" class="bg-slate-900">10</option>
            <option [value]="25" class="bg-slate-900">25</option>
            <option [value]="50" class="bg-slate-900">50</option>
          </select>
          <span class="text-slate-500">({{ inbox.totalFilteredCount() }} total)</span>
        </div>

        <div class="flex items-center gap-3">
          <span>Page {{ inbox.currentPage() }} of {{ inbox.totalPages() }}</span>
          <div class="flex items-center gap-1">
            <button
              type="button"
              [disabled]="inbox.currentPage() <= 1"
              (click)="inbox.setPage(inbox.currentPage() - 1)"
              class="p-1.5 rounded-lg border border-white/10 bg-white/5 disabled:opacity-30 disabled:cursor-not-allowed hover:bg-white/10 cursor-pointer"
            >
              <mat-icon class="!text-sm">chevron_left</mat-icon>
            </button>
            <button
              type="button"
              [disabled]="inbox.currentPage() >= inbox.totalPages()"
              (click)="inbox.setPage(inbox.currentPage() + 1)"
              class="p-1.5 rounded-lg border border-white/10 bg-white/5 disabled:opacity-30 disabled:cursor-not-allowed hover:bg-white/10 cursor-pointer"
            >
              <mat-icon class="!text-sm">chevron_right</mat-icon>
            </button>
          </div>
        </div>
      </div>

      <div class="space-y-3 mt-6">
        @for (panel of detailPanels; track panel.id) {
          <pf-glass-panel className="overflow-hidden">
            <button
              type="button"
              (click)="togglePanel(panel.id)"
              class="w-full flex items-center justify-between gap-3 text-left border-none bg-transparent cursor-pointer p-0"
            >
              <div>
                <h3 class="text-sm font-bold text-white font-mono uppercase tracking-wider">{{ panel.label }}</h3>
                <p class="text-[10px] text-slate-500 mt-0.5">{{ panel.hint }}</p>
              </div>
              <mat-icon class="text-slate-400 !text-lg">{{ isPanelOpen(panel.id) ? 'expand_less' : 'expand_more' }}</mat-icon>
            </button>

            @if (isPanelOpen(panel.id)) {
              <div class="pt-4 mt-4 border-t border-white/5">
                @switch (panel.id) {
                  @case ('budget') {
                    <pf-budget-overview
                      [items]="inbox.budgetItems()"
                      (categoryClick)="onBudgetCategory($event)"
                    />
                  }
                  @case ('analytics') {
                    <pf-section-header title="Spending Analytics" subtitle="Category breakdown from your ledger" />
                    <app-donut-chart [data]="inbox.spendingByCategory()" />
                  }
                  @case ('calendar') {
                    <div class="text-center py-8 space-y-2">
                      <mat-icon class="text-slate-500 scale-125">calendar_month</mat-icon>
                      <p class="text-sm text-white font-bold">Financial Calendar</p>
                      <p class="text-xs text-slate-500 max-w-sm mx-auto">
                        Salary, bills, EMIs, subscriptions, goals, and Arthur reminders — unified in one timeline. Coming in S2.1.
                      </p>
                    </div>
                  }
                }
              </div>
            }
          </pf-glass-panel>
        }
      </div>
    </pxf-page-shell>
  `,
})
export class FinancialInboxPage implements OnInit {
  workspace = inject(FinancesWorkspace);
  inbox = inject(FinancialInboxService);
  ledgerService = inject(LedgerService);
  wealthService = inject(WealthService);
  dashboardService = inject(DashboardService);
  insightService = inject(InsightService);
  notificationService = inject(NotificationService);
  private readonly arthurExperience = inject(ArthurExperienceService);
  router = inject(Router);

  readonly spreadsheetMode = output<void>();
  readonly toolsOpen = signal(false);
  openPanels = signal<Set<FinancesPanel>>(new Set());

  readonly detailPanels: {id: FinancesPanel; label: string; hint: string}[] = [
    {id: 'budget', label: 'Budget Overview', hint: 'Category limits and spend pace'},
    {id: 'analytics', label: 'Spending Analytics', hint: 'Category breakdown charts'},
    {id: 'calendar', label: 'Financial Calendar', hint: 'Bills, salary, and reminders'},
  ];

  financeInsights = computed(() => this.insightService.forWorkspace('finances'));

  transactionHints = computed(() => {
    const hints: Record<string, string> = {};
    const insights = this.financeInsights();
    for (const tx of this.ledgerService.transactions()) {
      const match = insights.find(
        i =>
          i.category === 'Budget' &&
          (i.tags.some(t => tx.category.toLowerCase().includes(t.toLowerCase())) ||
            i.title.toLowerCase().includes(tx.category.toLowerCase()))
      );
      if (match) hints[tx.id] = match.summary || match.description;
    }
    return hints;
  });

  activeFilterName = computed(() => {
    const filter = this.inbox.activeFilter();
    const map: Record<string, string> = {
      all: 'All Transactions',
      expense: 'Expense',
      income: 'Income',
      transfers: 'Transfer',
      recurring: 'Recurring',
      subscriptions: 'Subscriptions',
      needs_review: 'Needs Review',
      large: 'Large Expenses',
      today: 'Today',
      yesterday: 'Yesterday',
      cash: 'Cash',
      credit_card: 'Credit Card',
      upi: 'UPI',
    };
    return map[filter] || filter;
  });

  dateViewLabel = computed(() => {
    const mode = this.inbox.dateViewMode();
    const offset = this.inbox.selectedDateOffset();
    const now = new Date();

    if (mode === 'monthly') {
      const d = new Date(now.getFullYear(), now.getMonth() + offset, 1);
      return d.toLocaleDateString('en-US', {month: 'short', year: 'numeric'});
    }

    const startOfWeek = new Date(now);
    startOfWeek.setDate(now.getDate() - now.getDay() + offset * 7);
    const endOfWeek = new Date(startOfWeek);
    endOfWeek.setDate(startOfWeek.getDate() + 6);

    const startStr = startOfWeek.toLocaleDateString('en-US', {month: 'short', day: 'numeric'});
    const endStr = endOfWeek.toLocaleDateString('en-US', {month: 'short', day: 'numeric'});
    return `${startStr} – ${endStr}`;
  });

  onPageSizeChange(event: Event): void {
    const size = Number((event.target as HTMLSelectElement).value);
    this.inbox.setPageSize(size);
  }

  ngOnInit(): void {
    void this.refresh();
  }

  async refresh(): Promise<void> {
    await Promise.all([
      this.ledgerService.loadTransactions(),
      this.dashboardService.loadBriefing(),
      this.dashboardService.loadSummary(),
      this.insightService.refresh(),
      this.notificationService.load(),
    ]);
  }

  togglePanel(id: FinancesPanel): void {
    const next = new Set(this.openPanels());
    if (next.has(id)) next.delete(id);
    else next.add(id);
    this.openPanels.set(next);
  }

  isPanelOpen(id: FinancesPanel): boolean {
    return this.openPanels().has(id);
  }

  onFilter(filter: InboxFilterId): void {
    this.inbox.setFilter(filter);
  }

  onSearch(event: Event): void {
    const value = (event.target as HTMLInputElement).value;
    this.inbox.searchQuery.set(value);
  }

  onWorkspaceAction(action: WorkspaceAction): void {
    if (action.route) {
      this.router.navigate([action.route]);
      return;
    }
    switch (action.command) {
      case 'add-expense':
        this.onAddExpense();
        break;
      case 'review':
        this.inbox.setFilter('needs_review');
        break;
      case 'tools':
        this.toolsOpen.set(true);
        break;
      case 'import':
        this.openImport();
        break;
      case 'spreadsheet':
        this.openSpreadsheet();
        break;
    }
  }

  openSpreadsheet(): void {
    this.toolsOpen.set(false);
    this.inbox.notifySpreadsheetOpened();
    this.spreadsheetMode.emit();
  }

  openImport(): void {
    this.toolsOpen.set(false);
    this.spreadsheetMode.emit();
    void this.router.navigate(['/finances'], {queryParams: {quick_action: 'import'}});
  }

  onAddExpense(): void {
    this.spreadsheetMode.emit();
  }

  onCategorize(tx: Transaction): void {
    this.spreadsheetMode.emit();
    void tx;
  }

  onExplainTx(tx: Transaction): void {
    this.arthurExperience.openChat({
      seedPrompt: `Explain this transaction and whether I should recategorize it: "${tx.note || tx.category}" — ₹${tx.amount} (${tx.category}).`,
    });
  }

  onAllocate(tx: Transaction): void {
    this.arthurExperience.openChat({
      seedPrompt: `Help me allocate this income: "${tx.note || 'Income'}" — ₹${tx.amount}. Suggest budget and goal allocations.`,
    });
  }

  onArchive(tx: Transaction): void {
    void tx;
  }

  onBudgetCategory(category: string): void {
    this.inbox.searchQuery.set(category);
    this.openPanels.set(new Set());
  }

  onInsightAction(action: InsightAction): void {
    if (action.route) this.router.navigate([action.route]);
  }

  async onDismiss(id: string): Promise<void> {
    await this.insightService.dismiss(id);
  }

  async onComplete(id: string): Promise<void> {
    await this.insightService.complete(id);
  }

  onExplain(insight: Insight): void {
    this.arthurExperience.openFromInsight(insight);
  }
}
