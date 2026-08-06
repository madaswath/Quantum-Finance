import {WorkspaceId} from './workspace-context';
import {WORKSPACE_REGISTRY} from '../../workspaces/registry/workspace.registry';

export interface WorkspacePersonality {
  personality: string;
  tagline: string;
}

/** @deprecated Prefer WorkspaceRegistryService — kept for transitional imports */
export const WORKSPACE_PERSONALITIES: Record<WorkspaceId, WorkspacePersonality> = Object.fromEntries(
  WORKSPACE_REGISTRY.map(w => [w.id, {personality: w.personality, tagline: w.tagline}])
) as Record<WorkspaceId, WorkspacePersonality>;
