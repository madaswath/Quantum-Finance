import {Insight} from './insight';
import {ChatMessage} from './advisor';

export type ArthurStatusLabel = 'Stable' | 'Caution' | 'At Risk';
export type ArthurUpcomingCategory = 'bill' | 'goal' | 'renewal' | 'emi' | 'salary';

export interface ArthurExecutiveSummary {
  greeting: string;
  userName: string;
  healthScore: number;
  savingsRate: number;
  statusLabel: ArthurStatusLabel;
  netWorth: number;
}

export interface ArthurRecentChange {
  id: string;
  label: string;
  detail: string;
  direction: 'up' | 'down' | 'flat';
  icon: string;
}

export interface ArthurQuickAction {
  id: string;
  label: string;
  route?: string;
  command?: string;
  query?: string;
  icon: string;
}

export interface ArthurUpcomingEvent {
  id: string;
  label: string;
  category: ArthurUpcomingCategory;
  dueLabel: string;
  amount?: number;
  route?: string;
}

export interface ArthurTimelineEntry {
  id: string;
  label: string;
  detail: string;
  when: 'past' | 'today' | 'upcoming';
  dueLabel: string;
  icon: string;
}

export interface ArthurWorkspace {
  executiveSummary: ArthurExecutiveSummary;
  highPriority: Insight[];
  recentChanges: ArthurRecentChange[];
  recommendations: Insight[];
  upcoming: ArthurUpcomingEvent[];
  quickActions: ArthurQuickAction[];
  timeline: ArthurTimelineEntry[];
  conversation: ChatMessage[];
}

export interface ArthurSnapshot {
  healthScore: number;
  recommendationCount: number;
  riskCount: number;
  upcomingCount: number;
  statusLabel: ArthurStatusLabel;
}
