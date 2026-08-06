import {Component, OnInit, computed, inject, output} from '@angular/core';
import {MatIconModule} from '@angular/material/icon';
import {Router} from '@angular/router';
import {Insight, InsightAction} from '../../../core/models/insight';
import {Transaction} from '../../../core/models/transaction';
import {PageShellComponent} from '../../../experience';
import {WorkspaceAction} from '../../../experience/models/workspace-context';
import {FinancesWorkspace} from '../../../workspaces';
import {AIService} from '../../../services/ai.service';
import {DashboardService} from '../../../services/dashboard.service';
import {InsightService} from '../../../services/insight.service';
import {LedgerService} from '../../../services/ledger.service';
import {NotificationService} from '../../../services/notification.service';
import {FinancialInboxService} from '../services/financial-inbox.service';
import {SmartFilterChipsComponent} from '../components/smart-filter-chips/smart-filter-chips';
import {FinancialFeedComponent} from '../components/financial-feed/financial-feed';
import {BudgetOverviewComponent} from '../components/budget-overview/budget-overview';
import {DonutChartComponent} from '../../../shared/charts/donut-chart';
import {GlassPanelComponent, SectionHeaderComponent} from '../../../shared/ui';
import {InboxFilterId} from '../utils/inbox.utils';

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
      [activeTab]="inbox.activeTab()"
      [guidanceInsights]="financeInsights()"
      [guidanceLoading]="insightService.isLoading()"
      [showInsightStrip]="false"
      [showTimeline]="inbox.activeTab() === 'inbox'"
      [showActivity]="inbox.activeTab() === 'inbox'"
      guidanceTitle="Arthur Guidance"
      guidanceSubtitle="Finance-specific insights — budget, subscriptions, and spending patterns"
      (refreshClick)="refresh()"
      (tabChange)="onTabChange($event)"
      (actionClick)="onWorkspaceAction($event)"
      (guidanceAction)="onInsightAction($event)"
      (guidanceDismiss)="onDismiss($event)"
      (guidanceComplete)="onComplete($event)"
      (guidanceExplain)="onExplain($event)"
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
        <button
          type="button"
          (click)="spreadsheetMode.emit()"
          class="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-[10px] font-bold font-mono border border-white/10 bg-white/5 text-slate-300 hover:text-white cursor-pointer"
        >
          <mat-icon class="!text-sm">table_chart</mat-icon>
          Spreadsheet
        </button>
      </div>

      @switch (inbox.activeTab()) {
        @case ('inbox') {
          <pf-smart-filter-chips
            [activeFilter]="inbox.activeFilter()"
            [reviewCount]="inbox.reviewCount()"
            (filterChange)="onFilter($event)"
          />
          <pf-financial-feed
            [groups]="inbox.feedGroups()"
            [hints]="transactionHints()"
            (categorizeClick)="onCategorize($event)"
            (explainClick)="onExplainTx($event)"
            (allocateClick)="onAllocate($event)"
            (ignoreClick)="onArchive($event)"
          />
        }
        @case ('budget') {
          <pf-budget-overview
            [items]="inbox.budgetItems()"
            (categoryClick)="onBudgetCategory($event)"
          />
        }
        @case ('analytics') {
          <pf-section-header title="Spending Analytics" subtitle="Category breakdown from your ledger" />
          <pf-glass-panel>
            <app-donut-chart [data]="inbox.spendingByCategory()" />
          </pf-glass-panel>
        }
        @case ('calendar') {
          <pf-glass-panel className="text-center py-12 space-y-2">
            <mat-icon class="text-slate-500 scale-125">calendar_month</mat-icon>
            <p class="text-sm text-white font-bold">Financial Calendar</p>
            <p class="text-xs text-slate-500 max-w-sm mx-auto">
              Salary, bills, EMIs, subscriptions, goals, and Arthur reminders — unified in one timeline. Coming in S2.1.
            </p>
          </pf-glass-panel>
        }
      }
    </pxf-page-shell>

    <!-- Mobile FAB -->
    <button
      type="button"
      class="md:hidden fixed bottom-6 right-6 z-50 h-14 w-14 rounded-full bg-cyan-500 text-slate-950 shadow-lg shadow-cyan-500/30 flex items-center justify-center cursor-pointer border-none"
      (click)="onAddExpense()"
      aria-label="Add expense"
    >
      <mat-icon>add</mat-icon>
    </button>
  `,
})
export class FinancialInboxPage implements OnInit {
  workspace = inject(FinancesWorkspace);
  inbox = inject(FinancialInboxService);
  ledgerService = inject(LedgerService);
  dashboardService = inject(DashboardService);
  insightService = inject(InsightService);
  notificationService = inject(NotificationService);
  aiService = inject(AIService);
  router = inject(Router);

  readonly spreadsheetMode = output<void>();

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

  onTabChange(tabId: string): void {
    const tab = tabId as 'inbox' | 'budget' | 'analytics' | 'calendar';
    this.inbox.setTab(tab);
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
      case 'import':
      case 'spreadsheet':
        this.spreadsheetMode.emit();
        break;
    }
  }

  onAddExpense(): void {
    this.spreadsheetMode.emit();
  }

  onCategorize(tx: Transaction): void {
    this.spreadsheetMode.emit();
    void tx;
  }

  onExplainTx(tx: Transaction): void {
    this.aiService.isChatOpen.set(true);
    void this.aiService.sendMessage(
      `Explain this transaction and whether I should recategorize it: "${tx.note || tx.category}" — ₹${tx.amount} (${tx.category}).`
    );
  }

  onAllocate(tx: Transaction): void {
    this.aiService.isChatOpen.set(true);
    void this.aiService.sendMessage(
      `Help me allocate this income: "${tx.note || 'Income'}" — ₹${tx.amount}. Suggest budget and goal allocations.`
    );
  }

  onArchive(tx: Transaction): void {
    void tx;
  }

  onBudgetCategory(category: string): void {
    this.inbox.setTab('inbox');
    this.inbox.searchQuery.set(category);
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
    this.aiService.isChatOpen.set(true);
    void this.aiService.sendMessage(
      `Explain this finance insight: "${insight.title}" — ${insight.description}`
    );
  }
}
