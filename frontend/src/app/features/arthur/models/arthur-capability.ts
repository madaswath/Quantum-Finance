export type ArthurCapabilityType = 
  | 'Conversation' 
  | 'Analysis' 
  | 'Planning' 
  | 'Recommendations' 
  | 'Automation' 
  | 'Memory' 
  | 'Execution';

export interface ArthurActionWorkflow {
  id: string;
  capability: ArthurCapabilityType;
  title: string;
  description: string;
  commandType: string;
  payload: any;
  requiresConfirmation: boolean;
}
