export interface DashboardRecommendation {
  id: string;
  title: string;
  message: string;
  severity: 'info' | 'warning' | 'success';
  actionLabel?: string;
  actionRoute?: string;
}

export type ArthurInsight = DashboardRecommendation;

export interface DashboardBriefing {
  greeting: string;
  userName: string;
  healthScore: number;
  netWorth: number;
  netWorthChangeMonth: number;
  netWorthChangeDirection: 'up' | 'down' | 'flat';
  savingsRate: number;
  highlights: string[];
  recommendations: DashboardRecommendation[];
  insights: ArthurInsight[];
  todaySpent: number;
  remainingBudget: number;
  primaryGoalName?: string;
  primaryGoalProgress?: number;
  potentialMonthlySavings: number;
  arthurInsightCount: number;
}

export interface HealthDimension {
  key: string;
  label: string;
  score: number;
  icon: string;
  hint: string;
}

export interface FinancialHealth {
  score: number;
  dimensions: HealthDimension[];
}

export interface DashboardSummary {
  netWorth: number;
  totalAssets: number;
  totalLiabilities: number;
  monthlyIncome: number;
  monthlyExpenses: number;
  monthlySavings: number;
  savingsRate: number;
  transactionCount: number;
  goalCount: number;
}

export interface NetWorthPoint {
  label: string;
  value: number;
}

export interface CashFlowPoint {
  label: string;
  income: number;
  expense: number;
}

export interface DashboardTrends {
  netWorth: NetWorthPoint[];
  cashFlow: CashFlowPoint[];
  months: number;
}

export interface GoalSummary {
  name: string;
  targetAmount: number;
  savedAmount: number;
  progressPct: number;
  timeline?: string;
}

export interface MonthlySnapshot {
  label: string;
  income: number;
  expenses: number;
  savings: number;
  savingsRate: number;
  transactionCount: number;
  topExpenseCategory?: string;
  topExpenseAmount?: number;
  aiSummary: string;
}

export interface DashboardWidget {
  id: string;
  type: 'metric' | 'chart' | 'arthur' | 'health' | 'goals' | 'portfolio' | 'budget';
  title: string;
  enabled: boolean;
  order: number;
  config: Record<string, unknown>;
}

export interface DashboardWidgetsResponse {
  widgets: DashboardWidget[];
}
