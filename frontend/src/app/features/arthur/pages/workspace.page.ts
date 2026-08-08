import {Component, OnInit, inject} from '@angular/core';
import {CommonModule} from '@angular/common';
import {Router} from '@angular/router';
import {MatIconModule} from '@angular/material/icon';
import {ArthurWorkspaceService} from '../../../services/arthur-workspace.service';
import {InsightService} from '../../../services/insight.service';
import {NotificationService} from '../../../services/notification.service';
import {ArthurExperienceService} from '../../../services/arthur-experience.service';
import {AIService} from '../../../services/ai.service';
import {Insight, InsightAction} from '../../../core/models/insight';
import {ArthurQuickAction} from '../../../core/models/arthur-workspace';
import {SkeletonComponent} from '../../../shared/ui/skeleton';
import {ArthurExecutiveSummaryComponent} from '../components/executive-summary/executive-summary';
import {ArthurNeedsAttentionComponent} from '../components/needs-attention/needs-attention';
import {ArthurRecentChangesComponent} from '../components/recent-changes/recent-changes';
import {ArthurRecommendationPanelComponent} from '../components/recommendation-panel/recommendation-panel';
import {ArthurUpcomingEventsComponent} from '../components/upcoming-events/upcoming-events';
import {ArthurActionCenterComponent} from '../components/action-center/action-center';
import {ArthurConversationComponent} from '../components/conversation/conversation';

@Component({
  selector: 'pf-arthur-workspace',
  standalone: true,
  imports: [
    CommonModule,
    MatIconModule,
    SkeletonComponent,
    ArthurExecutiveSummaryComponent,
    ArthurNeedsAttentionComponent,
    ArthurRecentChangesComponent,
    ArthurRecommendationPanelComponent,
    ArthurUpcomingEventsComponent,
    ArthurActionCenterComponent,
    ArthurConversationComponent,
  ],
  template: `
    <div class="space-y-6 animate-fade-in pb-10 max-w-5xl mx-auto">
      <div class="flex items-center justify-between">
        <div>
          <h2 class="text-2xl font-bold font-display text-white">Arthur Workspace</h2>
          <p class="text-xs text-slate-400 font-sans mt-0.5">Your financial command center — guidance before conversation</p>
        </div>
        <button
          type="button"
          (click)="refresh()"
          class="p-2 border border-white/10 rounded-xl bg-white/5 hover:bg-white/10 text-white cursor-pointer"
          title="Refresh workspace"
        >
          <mat-icon class="scale-90">refresh</mat-icon>
        </button>
      </div>

      @if (workspaceService.isLoading() && !workspaceService.workspace()) {
        <div class="space-y-4">
          <pf-skeleton height="10rem" />
          <pf-skeleton height="8rem" />
          <pf-skeleton height="8rem" />
        </div>
      } @else if (workspaceService.workspace(); as ws) {
        <pf-arthur-executive-summary [summary]="ws.executiveSummary" />

        <pf-arthur-needs-attention
          [insights]="ws.highPriority"
          (actionClick)="onInsightAction($event)"
          (dismissClick)="onDismiss($event)"
          (completeClick)="onComplete($event)"
          (explainClick)="onExplain($event)"
        />

        <div class="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <pf-arthur-recent-changes [changes]="ws.recentChanges" />
          <pf-arthur-recommendation-panel
            [recommendations]="ws.recommendations"
            (actionClick)="onInsightAction($event)"
            (explainClick)="onExplain($event)"
          />
        </div>

        <div class="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <pf-arthur-upcoming-events [events]="ws.upcoming" />
          <pf-arthur-action-center [actions]="ws.quickActions" (actionClick)="onQuickAction($event)" />
        </div>

        <pf-arthur-conversation [messages]="aiService.messages()" />
      } @else if (workspaceService.error()) {
        <p class="text-sm text-rose-400 text-center py-8">{{ workspaceService.error() }}</p>
      }
    </div>
  `,
})
export class ArthurWorkspacePage implements OnInit {
  workspaceService = inject(ArthurWorkspaceService);
  insightService = inject(InsightService);
  notificationService = inject(NotificationService);
  arthurExperience = inject(ArthurExperienceService);
  aiService = inject(AIService);
  private router = inject(Router);

  ngOnInit() {
    void this.workspaceService.load();
    void this.notificationService.load();
  }

  refresh() {
    void this.workspaceService.refresh();
  }

  onInsightAction(action: InsightAction) {
    if (action.route) {
      this.router.navigate([action.route]);
    } else {
      this.arthurExperience.openChat();
    }
  }

  async onDismiss(id: string) {
    await this.insightService.dismiss(id);
    await this.workspaceService.refresh();
  }

  async onComplete(id: string) {
    await this.insightService.complete(id);
    await this.workspaceService.refresh();
  }

  onExplain(insight: Insight) {
    this.arthurExperience.openFromInsight(insight);
  }

  onQuickAction(action: ArthurQuickAction) {
    if (action.route) {
      this.router.navigate([action.route]);
    } else if (action.query) {
      void this.aiService.sendMessage(action.query);
    }
  }
}
