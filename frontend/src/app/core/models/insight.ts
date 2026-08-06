export type InsightCategory =
  | 'Budget'
  | 'Goal'
  | 'Portfolio'
  | 'Subscription'
  | 'Cashflow'
  | 'Arthur';

export type InsightSeverity =
  | 'low'
  | 'medium'
  | 'high'
  | 'info'
  | 'warning'
  | 'success';

export type InsightStatus = 'active' | 'dismissed' | 'completed';

export type InsightSource = 'analytics' | 'arthur' | 'system';

export type InsightCapability =
  | 'dashboard'
  | 'arthur'
  | 'notification'
  | 'monthly-review'
  | 'mobile';

export type InsightType =
  | 'BudgetWarning'
  | 'BudgetRecovered'
  | 'BudgetOpportunity'
  | 'GoalRisk'
  | 'GoalMilestone'
  | 'GoalCompleted'
  | 'CashflowTrend'
  | 'IncomeIncrease'
  | 'ExpenseSpike'
  | 'AllocationDrift'
  | 'Diversification'
  | 'InvestmentReminder'
  | 'UnusedSubscription'
  | 'RenewalUpcoming'
  | 'DuplicateSubscription'
  | 'Welcome';

export interface InsightAction {
  label: string;
  route?: string;
  command?: string;
}

export interface Insight {
  id: string;
  type: InsightType;
  category: InsightCategory;
  severity: InsightSeverity;
  title: string;
  description: string;
  summary: string;
  score: number;
  confidence: number;
  actions: InsightAction[];
  tags: string[];
  capabilities: InsightCapability[];
  source: InsightSource;
  status: InsightStatus;
  createdAt: string;
  expiresAt?: string;
}

export interface InsightList {
  insights: Insight[];
  total: number;
}

export interface InsightActionResult {
  success: boolean;
  insightId: string;
  status: InsightStatus;
}
