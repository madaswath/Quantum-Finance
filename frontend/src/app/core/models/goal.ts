export interface Milestone {
  target: string;
  amount: number;
  timeline: string;
  priority: number;
  years_left: number;
  amount_required_today: number;
  amount_available_today: number;
  inflation: number;
  step_up: number;
  sip_required: number;
}

export interface MilestoneViability {
  target: string;
  isViable: boolean;
  inflationAdjustedCost: number;
  shortfall: number;
  advice: string;
}

export interface ProjectionYear {
  year: number;
  estimatedAssets: number;
  estimatedLiabilities: number;
  netWorth: number;
}

export interface Recommendation {
  title: string;
  impact: 'High' | 'Medium' | 'Low';
  financialBenefits: string;
  actionPlan: string;
}
