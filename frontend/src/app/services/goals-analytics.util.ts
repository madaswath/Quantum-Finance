import {Milestone} from '../core/models/goal';

export interface MilestoneCardModel {
  index: number;
  title: string;
  yearsLeft: number;
  progressPct: number;
  futureCost: number;
  sipRequired: number;
  icon: string;
}

export function getGoalType(years: number): 'Short Term' | 'Medium Term' | 'Long Term' {
  if (years < 3) return 'Short Term';
  if (years <= 6) return 'Medium Term';
  return 'Long Term';
}

export function getExpectedReturn(years: number): number {
  const type = getGoalType(years);
  if (type === 'Short Term') return 0.07;
  if (type === 'Medium Term') return 0.09;
  return 0.12;
}

export function calculateFutureCost(goal: Milestone): number {
  const rate = getExpectedReturn(goal.years_left);
  const amount = goal.amount || 0;
  const futureReq = amount * Math.pow(1 + goal.inflation, goal.years_left);
  const amountAvailable = goal.amount_available_today || 0;
  const futureAvail = amountAvailable * Math.pow(1 + rate, goal.years_left);
  return Math.max(0, Math.round(futureReq - futureAvail));
}

export function goalProgressPct(goal: Milestone): number {
  const target = goal.amount * Math.pow(1 + goal.inflation, goal.years_left);
  if (target <= 0) return 0;
  const saved = goal.amount_available_today || 0;
  return Math.min(100, Math.round((saved / target) * 100));
}

export function estimateMonthlySip(futureCost: number, yearsLeft: number): number {
  const months = Math.max(1, yearsLeft * 12);
  return Math.round(futureCost / (months * 1.5));
}

export function summarizeGoals(milestones: Milestone[]): {
  overallProgressPct: number;
  completedCount: number;
  totalCount: number;
  primaryMilestone: string;
} {
  const totalCount = milestones.length;
  if (totalCount === 0) {
    return {overallProgressPct: 0, completedCount: 0, totalCount: 0, primaryMilestone: 'Add your first goal'};
  }

  const progressList = milestones.map(goalProgressPct);
  const completedCount = progressList.filter(p => p >= 100).length;
  const overallProgressPct = Math.round(progressList.reduce((a, b) => a + b, 0) / totalCount);

  const sorted = [...milestones].sort((a, b) => goalProgressPct(b) - goalProgressPct(a));
  const primaryMilestone = sorted[0]?.target ?? 'Your next milestone';

  return {overallProgressPct, completedCount, totalCount, primaryMilestone};
}

export function toMilestoneCards(milestones: Milestone[]): MilestoneCardModel[] {
  const icons = ['home', 'beach_access', 'school', 'directions_car', 'savings'];
  return milestones.slice(0, 4).map((goal, index) => {
    const futureCost = calculateFutureCost(goal);
    return {
      index,
      title: goal.target,
      yearsLeft: goal.years_left,
      progressPct: goalProgressPct(goal),
      futureCost,
      sipRequired: estimateMonthlySip(futureCost, goal.years_left),
      icon: icons[index % icons.length],
    };
  });
}
