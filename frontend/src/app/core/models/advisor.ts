export interface ChatAction {
  label: string;
  route?: string;
  query?: string;
}

export interface ChatMessage {
  sender: 'user' | 'assistant';
  text: string;
  time: Date;
  actions?: ChatAction[];
}

export interface AdvisorChatResponse {
  response: string;
}

export interface PendingRecommendation {
  type: 'income' | 'age' | 'name' | 'budget' | 'goal';
  field: string;
  category?: string;
  value: unknown;
  label: string;
}
