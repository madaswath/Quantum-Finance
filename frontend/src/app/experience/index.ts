export type {
  WorkspaceId,
  WorkspaceIdentity,
  WorkspaceContext,
  WorkspaceStatus,
  ExecutiveHeroModel,
  HealthMetric,
  WorkspaceAction,
  WorkspaceTab,
  WorkspaceWidget,
  RelatedModule,
  WorkspaceEmptyState,
  WorkspaceLoadingState,
  WorkspacePermissions,
  WorkspacePersonalization,
} from './models/workspace-context';

export {workspaceId} from './models/workspace-context';
export {WORKSPACE_PERSONALITIES} from './models/workspace-personalities';
export type {WorkspacePersonality} from './models/workspace-personalities';
export {WORKSPACE_INSIGHT_CONFIG, rankInsights} from './models/workspace-insight-config';
export type {WorkspaceInsightFilter} from './models/workspace-insight-config';

export {PageShellComponent} from './page-shell/page-shell';
export {ExecutiveHeroComponent} from './executive-hero/executive-hero';
export {HealthStripComponent} from './health-strip/health-strip';
export {ContextBarComponent} from './context-bar/context-bar';
export {WorkspaceHeaderComponent} from './workspace-header/workspace-header';
export {WorkspaceTabsComponent} from './workspace-tabs/workspace-tabs';
export {QuickActionBarComponent} from './quick-action-bar/quick-action-bar';
export {InsightStripComponent} from './insight-strip/insight-strip';
export {ContextualGuidanceComponent} from './contextual-guidance/contextual-guidance';
export {WorkspaceTimelineComponent} from './timeline/workspace-timeline';
export {WorkspaceActivityComponent} from './activity/workspace-activity';
export {RelatedModulesComponent} from './related-modules/related-modules';
export {WorkspaceLoadingComponent} from './loading/workspace-loading';
export {WorkspaceEmptyComponent} from './empty/workspace-empty';
export {DesktopLayoutComponent} from './layouts/desktop-layout';
export {MobileLayoutComponent} from './layouts/mobile-layout';
