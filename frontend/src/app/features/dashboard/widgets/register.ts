import {WidgetRegistry} from './manifest';

/** Register dashboard widget manifests — WidgetHost reads from registry in Phase 2B */
export function registerDashboardWidgets(): void {
  const manifests = [
    {
      id: 'executive-briefing',
      version: '1.0.0',
      title: 'Executive Briefing',
      category: 'advisor' as const,
      permissions: [],
      refreshPolicy: 'on_demand' as const,
      minWidth: 2,
      minHeight: 1,
      priority: 0,
    },
    {
      id: 'insight-feed',
      version: '1.0.0',
      title: 'Insight Feed',
      category: 'advisor' as const,
      permissions: [],
      refreshPolicy: 'on_demand' as const,
      minWidth: 2,
      minHeight: 2,
      priority: 1,
    },
    {
      id: 'health-score',
      version: '1.0.0',
      title: 'Health Score',
      category: 'analytics' as const,
      permissions: [],
      refreshPolicy: 'on_demand' as const,
      minWidth: 1,
      minHeight: 1,
      priority: 2,
    },
    {
      id: 'monthly-review',
      version: '1.0.0',
      title: 'Monthly Review',
      category: 'summary' as const,
      permissions: [],
      refreshPolicy: 'on_demand' as const,
      minWidth: 2,
      minHeight: 1,
      priority: 3,
    },
    {
      id: 'upcoming-bills',
      version: '1.0.0',
      title: 'Upcoming Bills',
      category: 'planning' as const,
      permissions: [],
      refreshPolicy: 'interval' as const,
      refreshIntervalMs: 3600000,
      minWidth: 1,
      minHeight: 1,
      priority: 4,
    },
    {
      id: 'arthur-workspace',
      version: '1.0.0',
      title: 'Arthur Workspace',
      category: 'advisor' as const,
      permissions: [],
      refreshPolicy: 'on_demand' as const,
      minWidth: 2,
      minHeight: 2,
      priority: 5,
    },
  ];

  for (const manifest of manifests) {
    if (!WidgetRegistry.get(manifest.id)) {
      WidgetRegistry.register(manifest);
    }
  }
}
