import {Injectable, inject} from '@angular/core';
import {Router} from '@angular/router';
import {TelemetryService} from '../core/telemetry/telemetry.service';
import {ChatAction} from '../core/models/advisor';
import {WorkspaceContext, WorkspaceId} from '../experience/models/workspace-context';
import {formatArthurInsight} from '../experience/arthur/arthur-insight.util';
import {Insight} from '../core/models/insight';
import {InsightService} from './insight.service';
import {AIService} from './ai.service';

export interface ArthurChatContext {
  workspaceId?: WorkspaceId;
  arthurInsight?: string;
  insightTitle?: string;
  seedPrompt?: string;
}

@Injectable({providedIn: 'root'})
export class ArthurExperienceService {
  private readonly ai = inject(AIService);
  private readonly insightService = inject(InsightService);
  private readonly router = inject(Router);
  private readonly telemetry = inject(TelemetryService);

  openChat(context: ArthurChatContext = {}): void {
    this.ai.isChatOpen.set(true);
    this.telemetry.track(
      'arthur_conversation_started',
      {trigger: context.seedPrompt ? 'seed_prompt' : context.workspaceId ?? 'manual'},
      context.workspaceId
    );

    if (context.seedPrompt?.trim()) {
      void this.ai.sendMessage(context.seedPrompt.trim());
      return;
    }

    const insight =
      context.insightTitle ??
      context.arthurInsight ??
      (context.workspaceId ? this.insightService.forWorkspace(context.workspaceId)[0]?.title : undefined);

    if (insight) {
      void this.ai.sendMessage(`Help me act on this: "${insight}"`);
    }
  }

  openFromHero(context: WorkspaceContext): void {
    this.openChat({
      workspaceId: context.identity.id,
      arthurInsight: context.hero.arthurInsight,
    });
  }

  openFromInsight(insight: Insight): void {
    this.openChat({
      insightTitle: insight.title,
      seedPrompt: `Explain this insight and what I should do: "${insight.title}" — ${insight.description}`,
    });
  }

  buildInsight(insights: Insight[], fallback: string): string {
    return formatArthurInsight(insights[0], fallback);
  }

  handleChatAction(action: ChatAction): void {
    if (action.route) {
      const parts = action.route.split('?');
      const routePath = parts[0];

      if (parts[1]) {
        const queryParams: Record<string, string> = {};
        parts[1].split('&').forEach(p => {
          const [k, v] = p.split('=');
          if (k && v) queryParams[k] = decodeURIComponent(v);
        });

        if (queryParams['field']) {
          this.ai.pendingRecommendation.set({
            type: queryParams['field'] as 'income' | 'age' | 'name' | 'budget' | 'goal',
            field: queryParams['field'],
            category: queryParams['category'],
            value: queryParams['value'],
            label: action.label,
          });
        }
      }

      void this.router.navigate([routePath]);
      this.ai.isChatOpen.set(false);
      return;
    }

    if (action.query) {
      void this.ai.sendMessage(action.query);
    }
  }
}
