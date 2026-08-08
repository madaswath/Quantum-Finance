import {Component, OnInit, computed, inject, signal} from '@angular/core';
import {FormsModule} from '@angular/forms';
import {MatIconModule} from '@angular/material/icon';
import {PageShellComponent} from '../../../experience';
import {WorkspaceAction} from '../../../experience/models/workspace-context';
import {GoalsWorkspace} from '../../../workspaces';
import {ArthurExperienceService} from '../../../services/arthur-experience.service';
import {DashboardService} from '../../../services/dashboard.service';
import {InsightService} from '../../../services/insight.service';
import {WealthService} from '../../../services/wealth.service';
import {BottomSheetComponent, GlassPanelComponent} from '../../../shared/ui';
import {GoalsComponent} from '../goals';
import {toMilestoneCards} from '../../../services/goals-analytics.util';

type GoalsPanel = 'planner' | 'milestones' | 'retirement';

@Component({
  selector: 'app-goals-page',
  standalone: true,
  imports: [
    FormsModule,
    MatIconModule,
    PageShellComponent,
    GlassPanelComponent,
    BottomSheetComponent,
    GoalsComponent,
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
      (actionClick)="onWorkspaceAction($event)"
    >
      <div class="space-y-4">
        @if (milestoneCards().length > 0) {
          <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
            @for (card of milestoneCards(); track card.index) {
              <pf-glass-panel className="p-4 space-y-3">
                <div class="flex items-start justify-between gap-3">
                  <div class="flex items-center gap-3 min-w-0">
                    <div class="w-10 h-10 rounded-xl bg-cyan-500/10 border border-cyan-500/20 flex items-center justify-center text-cyan-400 shrink-0">
                      <mat-icon class="!text-lg">{{ card.icon }}</mat-icon>
                    </div>
                    <div class="min-w-0">
                      <h3 class="text-sm font-bold text-white truncate">{{ card.title }}</h3>
                      <p class="text-[10px] text-slate-500 font-mono">{{ card.yearsLeft }} years · SIP ₹{{ card.sipRequired.toLocaleString('en-IN') }}/mo</p>
                    </div>
                  </div>
                  <span class="text-xs font-mono font-bold text-emerald-400 shrink-0">{{ card.progressPct }}%</span>
                </div>
                <div class="w-full h-1.5 bg-white/5 rounded-full overflow-hidden">
                  <div class="h-full bg-emerald-400 rounded-full transition-all" [style.width.%]="card.progressPct"></div>
                </div>
                <p class="text-[10px] text-slate-400">Future need: ₹{{ card.futureCost.toLocaleString('en-IN') }}</p>
              </pf-glass-panel>
            }
          </div>
        } @else {
          <pf-glass-panel className="text-center py-10 space-y-2">
            <mat-icon class="text-slate-500 scale-125">flag</mat-icon>
            <p class="text-sm text-white font-bold">No milestones yet</p>
            <p class="text-xs text-slate-500">Create your first goal to see emotional milestone cards here.</p>
          </pf-glass-panel>
        }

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
                  <app-goals [embeddedMode]="panel.id" />
                </div>
              }
            </pf-glass-panel>
          }
        </div>
      </div>
    </pxf-page-shell>

    <pf-bottom-sheet
      [open]="sipSheetOpen()"
      title="Increase SIP"
      subtitle="Adjust monthly contribution for your primary goal"
      (closed)="sipSheetOpen.set(false)"
    >
      <div class="space-y-4 text-xs">
        <label class="block space-y-1.5">
          <span class="text-[10px] text-slate-400 font-mono uppercase">Additional monthly SIP (₹)</span>
          <input
            type="number"
            [(ngModel)]="sipBoostAmount"
            class="w-full rounded-xl px-3 py-2 bg-[#080b11] border border-white/10 text-white"
            placeholder="2000"
          />
        </label>
        <button
          type="button"
          (click)="applySipBoost()"
          class="w-full py-2.5 rounded-xl bg-cyan-400 text-slate-950 font-bold font-mono cursor-pointer border-none"
        >
          Ask Arthur to Plan SIP
        </button>
      </div>
    </pf-bottom-sheet>
  `,
})
export class GoalsPage implements OnInit {
  workspace = inject(GoalsWorkspace);
  wealthService = inject(WealthService);
  dashboardService = inject(DashboardService);
  insightService = inject(InsightService);
  private readonly arthurExperience = inject(ArthurExperienceService);

  openPanels = signal<Set<GoalsPanel>>(new Set());
  sipSheetOpen = signal(false);
  sipBoostAmount = 2000;

  readonly panels: {id: GoalsPanel; label: string; hint: string}[] = [
    {id: 'planner', label: 'FIRE Planner', hint: 'Surplus allocation and compounding'},
    {id: 'milestones', label: 'Goal Calculator', hint: 'Add and manage milestones'},
    {id: 'retirement', label: 'Retirement Projection', hint: 'Corpus and pension estimates'},
  ];

  milestoneCards = computed(() => toMilestoneCards(this.wealthService.milestones()));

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

  togglePanel(id: GoalsPanel): void {
    const next = new Set(this.openPanels());
    if (next.has(id)) next.delete(id);
    else next.add(id);
    this.openPanels.set(next);
  }

  isOpen(id: GoalsPanel): boolean {
    return this.openPanels().has(id);
  }

  onWorkspaceAction(action: WorkspaceAction): void {
    switch (action.command) {
      case 'new-goal':
        this.openPanels.set(new Set(['milestones']));
        break;
      case 'increase-sip':
        this.sipSheetOpen.set(true);
        break;
      case 'edit-milestone':
        this.openPanels.set(new Set(['milestones']));
        break;
    }
  }

  applySipBoost(): void {
    const primary = this.wealthService.milestones()[0];
    const amount = Number(this.sipBoostAmount) || 0;
    this.sipSheetOpen.set(false);
    this.arthurExperience.openChat({
      workspaceId: 'goals',
      seedPrompt: primary
        ? `I want to increase SIP by ₹${amount}/mo for my "${primary.target}" goal. Show impact on timeline and whether I finish early.`
        : `Suggest a ₹${amount}/mo SIP plan across my goals based on my current finances.`,
    });
  }
}
