import {Signal} from '@angular/core';
import {WorkspaceContext} from '../experience/models/workspace-context';

/**
 * Contract for workspace orchestrators.
 * Workspaces own journey composition — features own business capabilities.
 */
export interface WorkspaceOrchestrator {
  readonly context: Signal<WorkspaceContext>;
  load?(): Promise<void>;
  refresh?(): Promise<void>;
}
