import {InsightCapability} from '../../core/models/insight';
import {WorkspaceId} from '../../experience/models/workspace-context';

/** Layout profiles for adaptive workspace rendering (desktop / tablet / mobile). */
export type WorkspaceLayoutMode =
  | 'sidebar-workspace'
  | 'rail-workspace'
  | 'hero-feed-fab'
  | 'command-center'
  | 'dual-pane';

export interface WorkspaceLayoutProfile {
  desktop: WorkspaceLayoutMode;
  tablet: WorkspaceLayoutMode;
  mobile: WorkspaceLayoutMode;
}

export interface WorkspaceActionDefinition {
  id: string;
  label: string;
  icon?: string;
  route?: string;
  command?: string;
}

/**
 * Declarative workspace registration — single source for personalities, routes, nav, and layout.
 * Architecture Freeze v1.0: extend this registry instead of inventing per-page navigation.
 */
export interface WorkspaceDefinition {
  id: WorkspaceId;
  /** Workspace page title */
  title: string;
  /** Shorter label for sidebar / bottom nav */
  navLabel: string;
  icon: string;
  personality: string;
  tagline: string;
  route: string;
  capabilities: InsightCapability[];
  quickActions: WorkspaceActionDefinition[];
  related: WorkspaceId[];
  layouts: WorkspaceLayoutProfile;
  showInPrimaryNav: boolean;
  showInMobileNav: boolean;
  navOrder: number;
  adminOnly?: boolean;
}
