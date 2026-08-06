import {Injectable} from '@angular/core';
import {RelatedModule, WorkspaceId} from '../../experience/models/workspace-context';
import {WorkspaceDefinition} from './workspace-definition';

/**
 * PocketFi Workspace Registry — Architecture Freeze v1.0
 * All workspaces register here. Shell, nav, orchestrators, and command palette consume this.
 */
export const WORKSPACE_REGISTRY: readonly WorkspaceDefinition[] = [
  {
    id: 'dashboard',
    title: 'Overview',
    navLabel: 'Dashboard',
    icon: 'home',
    personality: 'Financial Overview',
    tagline: 'Where am I financially?',
    route: '/dashboard',
    capabilities: ['dashboard'],
    quickActions: [
      {id: 'refresh', label: 'Refresh Briefing', icon: 'refresh', command: 'refresh-briefing'},
      {id: 'review', label: 'Monthly Review', icon: 'summarize', route: '/dashboard'},
    ],
    related: ['finances', 'portfolio', 'goals', 'activity'],
    layouts: {desktop: 'sidebar-workspace', tablet: 'rail-workspace', mobile: 'hero-feed-fab'},
    showInPrimaryNav: true,
    showInMobileNav: true,
    navOrder: 10,
  },
  {
    id: 'finances',
    title: 'Financial Inbox',
    navLabel: 'Inbox',
    icon: 'inbox',
    personality: 'Financial Inbox',
    tagline: 'What requires action?',
    route: '/finances',
    capabilities: ['dashboard', 'mobile'],
    quickActions: [
      {id: 'add-expense', label: 'Add Expense', icon: 'remove_circle_outline', command: 'add-expense'},
      {id: 'import', label: 'Import CSV', icon: 'upload', command: 'import'},
      {id: 'spreadsheet', label: 'Spreadsheet View', icon: 'table_chart', command: 'spreadsheet'},
    ],
    related: ['dashboard', 'portfolio', 'activity'],
    layouts: {desktop: 'sidebar-workspace', tablet: 'rail-workspace', mobile: 'hero-feed-fab'},
    showInPrimaryNav: true,
    showInMobileNav: true,
    navOrder: 20,
  },
  {
    id: 'portfolio',
    title: 'Wealth',
    navLabel: 'Wealth',
    icon: 'account_balance',
    personality: 'Wealth Desk',
    tagline: 'How are my investments?',
    route: '/portfolio',
    capabilities: ['dashboard'],
    quickActions: [
      {id: 'add-asset', label: 'Add Asset', icon: 'add', command: 'add-asset'},
      {id: 'scenarios', label: 'Scenarios', icon: 'analytics', command: 'scenarios'},
    ],
    related: ['dashboard', 'finances', 'goals'],
    layouts: {desktop: 'sidebar-workspace', tablet: 'rail-workspace', mobile: 'hero-feed-fab'},
    showInPrimaryNav: true,
    showInMobileNav: true,
    navOrder: 30,
  },
  {
    id: 'goals',
    title: 'Future Planner',
    navLabel: 'Goals',
    icon: 'flag',
    personality: 'Future Planner',
    tagline: 'Where am I headed?',
    route: '/goals',
    capabilities: ['dashboard', 'arthur'],
    quickActions: [
      {id: 'new-goal', label: 'New Goal', icon: 'add', command: 'create-goal'},
      {id: 'sip', label: 'Adjust SIP', icon: 'trending_up', command: 'adjust-sip'},
    ],
    related: ['dashboard', 'portfolio', 'finances'],
    layouts: {desktop: 'sidebar-workspace', tablet: 'rail-workspace', mobile: 'hero-feed-fab'},
    showInPrimaryNav: true,
    showInMobileNav: false,
    navOrder: 40,
  },
  {
    id: 'reports',
    title: 'Monthly Financial Review',
    navLabel: 'Review',
    icon: 'auto_stories',
    personality: 'Monthly Financial Review',
    tagline: 'How did I do?',
    route: '/dashboard',
    capabilities: ['monthly-review'],
    quickActions: [
      {id: 'generate', label: 'Generate Review', icon: 'summarize', command: 'monthly-review'},
      {id: 'download', label: 'Download PDF', icon: 'download', command: 'export-review'},
    ],
    related: ['dashboard', 'finances', 'goals'],
    layouts: {desktop: 'sidebar-workspace', tablet: 'rail-workspace', mobile: 'hero-feed-fab'},
    showInPrimaryNav: false,
    showInMobileNav: false,
    navOrder: 50,
  },
  {
    id: 'arthur',
    title: 'Arthur',
    navLabel: 'Arthur',
    icon: 'smart_toy',
    personality: 'Financial Advisor',
    tagline: 'What should I do next?',
    route: '/arthur',
    capabilities: ['arthur'],
    quickActions: [
      {id: 'briefing', label: 'Morning Briefing', icon: 'wb_sunny', command: 'morning-briefing'},
      {id: 'chat', label: 'Ask Arthur', icon: 'chat', command: 'open-chat'},
    ],
    related: ['dashboard', 'finances', 'activity'],
    layouts: {desktop: 'sidebar-workspace', tablet: 'rail-workspace', mobile: 'hero-feed-fab'},
    showInPrimaryNav: true,
    showInMobileNav: false,
    navOrder: 60,
  },
  {
    id: 'activity',
    title: 'Financial Timeline',
    navLabel: 'Activity',
    icon: 'timeline',
    personality: 'Financial Timeline',
    tagline: 'What changed?',
    route: '/activity',
    capabilities: ['notification'],
    quickActions: [
      {id: 'mark-read', label: 'Mark All Read', icon: 'done_all', command: 'mark-all-read'},
    ],
    related: ['dashboard', 'finances', 'arthur'],
    layouts: {desktop: 'sidebar-workspace', tablet: 'rail-workspace', mobile: 'hero-feed-fab'},
    showInPrimaryNav: true,
    showInMobileNav: false,
    navOrder: 70,
  },
  {
    id: 'settings',
    title: 'Settings',
    navLabel: 'Settings',
    icon: 'settings',
    personality: 'Control Center',
    tagline: 'Manage your experience',
    route: '/settings',
    capabilities: [],
    quickActions: [],
    related: ['dashboard'],
    layouts: {desktop: 'command-center', tablet: 'rail-workspace', mobile: 'hero-feed-fab'},
    showInPrimaryNav: true,
    showInMobileNav: false,
    navOrder: 90,
  },
  {
    id: 'admin',
    title: 'Admin Console',
    navLabel: 'Admin',
    icon: 'admin_panel_settings',
    personality: 'Platform Operations',
    tagline: 'System administration',
    route: '/admin',
    capabilities: [],
    quickActions: [],
    related: ['settings'],
    layouts: {desktop: 'command-center', tablet: 'rail-workspace', mobile: 'hero-feed-fab'},
    showInPrimaryNav: true,
    showInMobileNav: false,
    navOrder: 100,
    adminOnly: true,
  },
] as const;

const byId = new Map<WorkspaceId, WorkspaceDefinition>(
  WORKSPACE_REGISTRY.map(def => [def.id, def])
);

export function getWorkspaceDefinition(id: WorkspaceId): WorkspaceDefinition | undefined {
  return byId.get(id);
}

export function getWorkspaceByRoute(route: string): WorkspaceDefinition | undefined {
  return WORKSPACE_REGISTRY.find(w => w.route === route);
}

export function getPrimaryNavWorkspaces(includeAdmin = false): WorkspaceDefinition[] {
  return WORKSPACE_REGISTRY.filter(
    w => w.showInPrimaryNav && (!w.adminOnly || includeAdmin)
  ).sort((a, b) => a.navOrder - b.navOrder);
}

export function getMobileNavWorkspaces(): WorkspaceDefinition[] {
  return WORKSPACE_REGISTRY.filter(w => w.showInMobileNav).sort((a, b) => a.navOrder - b.navOrder);
}

export function getRelatedWorkspaceDefinitions(id: WorkspaceId): WorkspaceDefinition[] {
  const def = byId.get(id);
  if (!def) return [];
  return def.related.map(rid => byId.get(rid)).filter((d): d is WorkspaceDefinition => !!d);
}

export function toRelatedModules(id: WorkspaceId): RelatedModule[] {
  return getRelatedWorkspaceDefinitions(id).map(w => ({
    id: w.id,
    label: w.personality,
    route: w.route,
    icon: w.icon,
    description: w.tagline,
  }));
}

@Injectable({providedIn: 'root'})
export class WorkspaceRegistryService {
  readonly all = WORKSPACE_REGISTRY;

  get(id: WorkspaceId): WorkspaceDefinition | undefined {
    return getWorkspaceDefinition(id);
  }

  getByRoute(route: string): WorkspaceDefinition | undefined {
    return getWorkspaceByRoute(route);
  }

  primaryNav(includeAdmin = false): WorkspaceDefinition[] {
    return getPrimaryNavWorkspaces(includeAdmin);
  }

  mobileNav(): WorkspaceDefinition[] {
    return getMobileNavWorkspaces();
  }

  related(id: WorkspaceId): WorkspaceDefinition[] {
    return getRelatedWorkspaceDefinitions(id);
  }

  relatedModules(id: WorkspaceId): RelatedModule[] {
    return toRelatedModules(id);
  }

  personalities(): Record<WorkspaceId, {personality: string; tagline: string}> {
    const map = {} as Record<WorkspaceId, {personality: string; tagline: string}>;
    for (const w of WORKSPACE_REGISTRY) {
      map[w.id] = {personality: w.personality, tagline: w.tagline};
    }
    return map;
  }
}
