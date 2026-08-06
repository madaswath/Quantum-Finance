export type {
  WorkspaceDefinition,
  WorkspaceLayoutProfile,
  WorkspaceLayoutMode,
  WorkspaceActionDefinition,
} from './workspace-definition';

export {
  WORKSPACE_REGISTRY,
  WorkspaceRegistryService,
  getWorkspaceDefinition,
  getWorkspaceByRoute,
  getPrimaryNavWorkspaces,
  getMobileNavWorkspaces,
  getRelatedWorkspaceDefinitions,
  toRelatedModules,
} from './workspace.registry';
