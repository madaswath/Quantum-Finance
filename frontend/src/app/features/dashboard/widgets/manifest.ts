import { Type } from '@angular/core';

export interface DashboardWidgetManifest {
  id: string;
  version: string;
  title: string;
  category: 'analytics' | 'summary' | 'advisor' | 'planning';
  permissions: string[];
  refreshPolicy: 'realtime' | 'on_demand' | 'interval';
  refreshIntervalMs?: number;
  minWidth: number;
  minHeight: number;
  priority: number;
  component?: Type<any>;
}

export class WidgetRegistry {
  private static manifests = new Map<string, DashboardWidgetManifest>();

  static register(manifest: DashboardWidgetManifest): void {
    this.manifests.set(manifest.id, manifest);
  }

  static get(id: string): DashboardWidgetManifest | undefined {
    return this.manifests.get(id);
  }

  static getAll(): DashboardWidgetManifest[] {
    return Array.from(this.manifests.values()).sort((a, b) => a.priority - b.priority);
  }
}
