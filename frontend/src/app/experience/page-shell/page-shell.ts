import {Component, inject, input, output} from '@angular/core';
import {Insight, InsightAction} from '../../core/models/insight';
import {WorkspaceContext, WorkspaceAction} from '../models/workspace-context';
import {ArthurExperienceService} from '../../services/arthur-experience.service';
import {WorkspaceHeaderComponent} from '../workspace-header/workspace-header';
import {ExecutiveHeroComponent} from '../executive-hero/executive-hero';
import {HealthStripComponent} from '../health-strip/health-strip';
import {ContextBarComponent} from '../context-bar/context-bar';
import {QuickActionBarComponent} from '../quick-action-bar/quick-action-bar';
import {WorkspaceTabsComponent} from '../workspace-tabs/workspace-tabs';
import {InsightStripComponent} from '../insight-strip/insight-strip';
import {ContextualGuidanceComponent} from '../contextual-guidance/contextual-guidance';
import {WorkspaceTimelineComponent} from '../timeline/workspace-timeline';
import {WorkspaceActivityComponent} from '../activity/workspace-activity';
import {RelatedModulesComponent} from '../related-modules/related-modules';
import {WorkspaceLoadingComponent} from '../loading/workspace-loading';
import {WorkspaceEmptyComponent} from '../empty/workspace-empty';

/**
 * Universal workspace layout — every financial workspace renders through PageShell.
 */
@Component({
  selector: 'pxf-page-shell',
  standalone: true,
  imports: [
    WorkspaceHeaderComponent,
    ExecutiveHeroComponent,
    HealthStripComponent,
    ContextBarComponent,
    QuickActionBarComponent,
    WorkspaceTabsComponent,
    InsightStripComponent,
    ContextualGuidanceComponent,
    WorkspaceTimelineComponent,
    WorkspaceActivityComponent,
    RelatedModulesComponent,
    WorkspaceLoadingComponent,
    WorkspaceEmptyComponent,
  ],
  template: `
    <div class="space-y-6 animate-fade-in pb-10">
      <pxf-workspace-header
        [identity]="context().identity"
        [title]="context().title"
        [subtitle]="context().subtitle"
        [refreshable]="refreshable()"
        (refreshClick)="refreshClick.emit()"
      >
        <ng-content select="[toolbar]" toolbar />
      </pxf-workspace-header>

      @if (showHero()) {
        <pxf-executive-hero [model]="context().hero" (arthurClick)="onArthurHeroClick()" />
      }

      @if (context().metrics.length > 0 && showHealthStrip()) {
        <pxf-health-strip [metrics]="context().metrics" />
      }

      @if (showContextBar()) {
        <pxf-context-bar [status]="context().status" />
      }

      @if (context().actions.length > 0 && showActions()) {
        <pxf-quick-action-bar [actions]="context().actions" (actionClick)="onAction($event)" />
      }

      @if (context().tabs.length > 0 && showTabs()) {
        <pxf-workspace-tabs
          [tabs]="context().tabs"
          [activeTab]="activeTab()"
          (tabChange)="tabChange.emit($event)"
        />
      }

      @if (context().loadingState.loading && showLoading()) {
        <pxf-workspace-loading [state]="context().loadingState" />
      } @else if (context().emptyState && isEmpty()) {
        <pxf-workspace-empty [empty]="context().emptyState!" />
      } @else {
        <div class="workspace-main space-y-6">
          <ng-content />
        </div>
      }

      @if (!context().loadingState.loading && showInsightStrip() && context().insights.length > 0) {
        <pxf-insight-strip
          [insights]="context().insights"
          (actionClick)="insightAction.emit($event)"
          (dismissClick)="insightDismiss.emit($event)"
          (completeClick)="insightComplete.emit($event)"
          (explainClick)="insightExplain.emit($event)"
        />
      }

      @if (!context().loadingState.loading && showGuidance() && resolvedGuidance().length > 0) {
        <pxf-contextual-guidance
          [insights]="resolvedGuidance()"
          [loading]="guidanceLoading()"
          [title]="guidanceTitle()"
          [subtitle]="guidanceSubtitle()"
          [compact]="guidanceCompact()"
          (actionClick)="guidanceAction.emit($event)"
          (dismissClick)="guidanceDismiss.emit($event)"
          (completeClick)="guidanceComplete.emit($event)"
          (explainClick)="guidanceExplain.emit($event)"
        />
      }

      @if (!context().loadingState.loading && showTimeline() && context().timeline.length > 0) {
        <pxf-workspace-timeline [entries]="context().timeline" />
      }

      @if (!context().loadingState.loading && showActivity() && context().activity.length > 0) {
        <pxf-workspace-activity [notifications]="context().activity" />
      }

      <div class="workspace-details space-y-6">
        <ng-content select="[details]" />
      </div>

      @if (!context().loadingState.loading && showRelated() && context().relatedModules.length > 0) {
        <pxf-related-modules [modules]="context().relatedModules" />
      }
    </div>
  `,
})
export class PageShellComponent {
  private readonly arthurExperience = inject(ArthurExperienceService);

  readonly context = input.required<WorkspaceContext>();
  readonly activeTab = input<string>();
  readonly refreshable = input(true);
  readonly showHero = input(true);
  readonly showHealthStrip = input(true);
  readonly showContextBar = input(false);
  readonly showActions = input(true);
  readonly showTabs = input(true);
  readonly showLoading = input(true);
  readonly showInsightStrip = input(true);
  readonly showGuidance = input(true);
  readonly showTimeline = input(true);
  readonly showActivity = input(true);
  readonly showRelated = input(true);
  readonly isEmpty = input(false);
  readonly guidanceInsights = input<Insight[]>([]);
  readonly guidanceLoading = input(false);
  readonly guidanceTitle = input('Arthur Guidance');
  readonly guidanceSubtitle = input('Contextual recommendations for this workspace');
  readonly guidanceCompact = input(false);

  readonly refreshClick = output<void>();
  readonly tabChange = output<string>();
  readonly actionClick = output<WorkspaceAction>();
  readonly insightAction = output<InsightAction>();
  readonly insightDismiss = output<string>();
  readonly insightComplete = output<string>();
  readonly insightExplain = output<Insight>();
  readonly guidanceAction = output<InsightAction>();
  readonly guidanceDismiss = output<string>();
  readonly guidanceComplete = output<string>();
  readonly guidanceExplain = output<Insight>();
  readonly arthurHeroClick = output<void>();

  resolvedGuidance(): Insight[] {
    const explicit = this.guidanceInsights();
    return explicit.length > 0 ? explicit : this.context().insights;
  }

  onAction(action: WorkspaceAction): void {
    this.actionClick.emit(action);
  }

  onArthurHeroClick(): void {
    this.arthurExperience.openFromHero(this.context());
    this.arthurHeroClick.emit();
  }
}
