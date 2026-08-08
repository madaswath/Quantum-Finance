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
