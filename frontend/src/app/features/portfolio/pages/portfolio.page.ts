import {Component, OnInit, inject, signal} from '@angular/core';
import {MatIconModule} from '@angular/material/icon';
import {PageShellComponent} from '../../../experience';
import {WorkspaceAction} from '../../../experience/models/workspace-context';
import {PortfolioWorkspace} from '../../../workspaces';
import {ArthurExperienceService} from '../../../services/arthur-experience.service';
import {DashboardService} from '../../../services/dashboard.service';
import {InsightService} from '../../../services/insight.service';
import {WealthService} from '../../../services/wealth.service';
import {GlassPanelComponent} from '../../../shared/ui';
import {PortfolioComponent} from '../portfolio';

type PortfolioPanel = 'allocation' | 'accounts' | 'scenarios';

@Component({
  selector: 'app-portfolio-page',
  standalone: true,
  imports: [MatIconModule, PageShellComponent, GlassPanelComponent, PortfolioComponent],
  template: `
    <pxf-page-shell
      [context]="workspace.context()"
      [showGuidance]="false"
      [showInsightStrip]="false"
      [showTimeline]="false"
      [showActivity]="false"
      [showRelated]="false"
      (refreshClick)="refresh()"
      (actionClick)="onWorkspaceAction($event)"
    >
      <div class="space-y-3">
        @for (panel of panels; track panel.id) {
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
              <mat-icon class="text-slate-400 !text-lg">{{ isOpen(panel.id) ? 'expand_less' : 'expand_more' }}</mat-icon>
            </button>

            @if (isOpen(panel.id)) {
              <div class="pt-4 mt-4 border-t border-white/5">
                @switch (panel.id) {
                  @case ('allocation') {
                    <div class="space-y-3 text-xs">
                      @for (row of allocationRows(); track row.label) {
                        <div class="space-y-1">
                          <div class="flex justify-between text-slate-300">
                            <span class="font-bold">{{ row.label }}</span>
                            <span class="font-mono text-slate-400">{{ row.pct }}%</span>
                          </div>
                          <div class="w-full h-1.5 bg-white/5 rounded-full overflow-hidden">
                            <div class="h-full rounded-full" [class]="row.color" [style.width.%]="row.pct"></div>
                          </div>
                        </div>
                      }
                    </div>
                  }
                  @case ('accounts') {
                    <app-portfolio embeddedMode="accounts" />
                  }
                  @case ('scenarios') {
                    <app-portfolio embeddedMode="performance" />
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
export class PortfolioPage implements OnInit {
  workspace = inject(PortfolioWorkspace);
  wealthService = inject(WealthService);
  dashboardService = inject(DashboardService);
  insightService = inject(InsightService);
  private readonly arthurExperience = inject(ArthurExperienceService);

  openPanels = signal<Set<PortfolioPanel>>(new Set());

  readonly panels: {id: PortfolioPanel; label: string; hint: string}[] = [
    {id: 'allocation', label: 'Asset Allocation', hint: 'Equity vs debt mix'},
    {id: 'accounts', label: 'Accounts & Holdings', hint: 'Manage assets and liabilities'},
    {id: 'scenarios', label: 'Scenario Analysis', hint: 'Projection tools'},
  ];

  ngOnInit(): void {
    void this.refresh();
  }

  async refresh(): Promise<void> {
    await Promise.all([
      this.dashboardService.loadBriefing(),
      this.insightService.refresh(),
      this.wealthService.loadUserProfile(),
    ]);
  }

  allocationRows() {
    const matrix = this.wealthService.allocationMatrix();
    const total = this.wealthService.totalInvestedNetWorth() || 1;
    const pct = (v: number) => Math.round((v / total) * 100);
    return [
      {label: 'Domestic Equity', pct: pct(matrix.domesticEquity), color: 'bg-emerald-400'},
      {label: 'US Equity', pct: pct(matrix.usEquity), color: 'bg-blue-400'},
      {label: 'Debt & Cash', pct: pct(matrix.debt), color: 'bg-amber-400'},
      {label: 'Real Estate', pct: pct(matrix.realEstate), color: 'bg-cyan-400'},
      {label: 'Crypto', pct: pct(matrix.crypto), color: 'bg-violet-400'},
    ].filter(r => r.pct > 0);
  }

  togglePanel(id: PortfolioPanel): void {
    const next = new Set(this.openPanels());
    if (next.has(id)) next.delete(id);
    else next.add(id);
    this.openPanels.set(next);
  }

  isOpen(id: PortfolioPanel): boolean {
    return this.openPanels().has(id);
  }

  onWorkspaceAction(action: WorkspaceAction): void {
    switch (action.command) {
      case 'add-asset':
        this.openPanels.set(new Set(['accounts']));
        break;
      case 'view-allocation':
        this.openPanels.set(new Set(['allocation']));
        break;
      case 'rebalance': {
        const insight = this.insightService.forWorkspace('portfolio')[0];
        this.arthurExperience.openChat({
          seedPrompt: insight
            ? `Help me rebalance: ${insight.title} — ${insight.description}`
            : 'Review my portfolio allocation and suggest a rebalance plan with amounts.',
        });
        break;
      }
    }
  }
}
