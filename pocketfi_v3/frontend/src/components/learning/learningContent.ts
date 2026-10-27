import type { LessonDetail, LessonSummary } from '../../services/engagementApi'

export function learningDifficultyClass(difficulty: string): string {
  const level = difficulty.toLowerCase()
  if (level.includes('beginner')) return 'pf-learning-chip pf-learning-chip--beginner'
  if (level.includes('intermediate')) return 'pf-learning-chip pf-learning-chip--intermediate'
  if (level.includes('advanced')) return 'pf-learning-chip pf-learning-chip--advanced'
  return 'pf-learning-chip pf-learning-chip--category'
}

export const FALLBACK_LESSONS: LessonSummary[] = [
  {
    slug: '50-30-20-rule',
    title: '50/30/20 Cash Framework',
    category: 'Budgeting',
    difficulty: 'Beginner',
    summary: 'Master the foundation of modern cash-flow architecture.',
    xp_reward: 40,
    order_index: 1,
    completed: false,
    quiz_score: 0,
  },
  {
    slug: 'monte-carlo-fire',
    title: 'Monte Carlo & FIRE',
    category: 'FIRE & Investing',
    difficulty: 'Intermediate',
    summary: 'Why deterministic 4% rules fail under sequence-of-returns risk.',
    xp_reward: 50,
    order_index: 2,
    completed: false,
    quiz_score: 0,
  },
  {
    slug: 'index-funds-india',
    title: 'Index Investing',
    category: 'Investing',
    difficulty: 'Beginner',
    summary: 'Evaluating Total Expense Ratio (TER) and tracking error.',
    xp_reward: 40,
    order_index: 3,
    completed: false,
    quiz_score: 0,
  },
]

export const FALLBACK_DETAILS_MAP: Record<string, LessonDetail> = {
  '50-30-20-rule': {
    slug: '50-30-20-rule',
    title: 'The 50/30/20 Cash Allocation Framework',
    category: 'Budgeting',
    difficulty: 'Beginner',
    summary: 'Master the foundation of modern cash-flow architecture.',
    xp_reward: 40,
    order_index: 1,
    completed: false,
    quiz_score: 0,
    content_md: `
• 50% Needs: Housing, utilities, groceries, insurance, and minimum contractual debt obligations.
• 30% Wants: Dining, subscriptions, recreation, and discretionary lifestyle choices.
• 20% Savings & Debt Acceleration: Liquid emergency fund, index investments, and FIRE corpus.

Key Takeaway: Never classify discretionary luxury spending as a "Need" to keep cash-flow ratios honest.
    `,
    disclaimer: 'Educational purposes only. Not SEBI-registered investment advice.',
    questions: [
      {
        id: 'q1',
        question_text: 'According to the 50/30/20 rule, which bucket do minimum debt obligations belong to?',
        options: ['Wants (30%)', 'Needs (50%)', 'Savings (20%)', 'Discretionary Surplus'],
        correct_option_index: 1,
        explanation:
          'Minimum contractual debt obligations are essential obligations and fall under Needs (50%). Extra prepayments belong in the 20% Savings & Debt bucket.',
      },
      {
        id: 'q2',
        question_text: 'What should be prioritized first in the 20% Savings bucket before aggressive equity investing?',
        options: ['Speculative derivatives', '3–6 Months Liquid Emergency Fund', 'Luxury real estate', 'Individual stock picking'],
        correct_option_index: 1,
        explanation:
          'An emergency fund in high-liquidity accounts protects against sequence-of-returns risk before locking capital into volatile equity markets.',
      },
    ],
  },
  'monte-carlo-fire': {
    slug: 'monte-carlo-fire',
    title: 'Monte Carlo Simulations in FIRE Planning',
    category: 'FIRE & Investing',
    difficulty: 'Intermediate',
    summary: 'Why deterministic 4% rules fail under sequence-of-returns risk.',
    xp_reward: 50,
    order_index: 2,
    completed: false,
    quiz_score: 0,
    content_md: `
• Deterministic models assume a constant static return (e.g. 10% every year), masking severe market drawdowns.
• Sequence of Returns Risk (SRR): Suffering market crashes in the first 3–5 years of retirement can prematurely deplete your portfolio.
• Monte Carlo generates 1,000 randomized return paths incorporating market volatility, inflation, and historical fat-tail distributions to calculate realistic probability percentiles (10th, 50th, 90th).
    `,
    disclaimer: 'Educational purposes only. Not SEBI-registered investment advice.',
    questions: [
      {
        id: 'q1',
        question_text: 'Why are Monte Carlo simulations superior to simple static compound interest calculators?',
        options: [
          'They guarantee 100% investment returns',
          'They model stochastic return volatility and sequence-of-returns risk across 1,000 paths',
          'They eliminate inflation entirely',
          'They only work for fixed deposits',
        ],
        correct_option_index: 1,
        explanation:
          'Monte Carlo simulation models real-world randomness, inflation shocks, and sequence-of-returns risk rather than assuming steady linear growth.',
      },
      {
        id: 'q2',
        question_text: 'What is the benchmark probability of success typically targeted for a robust FIRE plan?',
        options: ['50%', '65%', '85% to 95%', '100% Guaranteed'],
        correct_option_index: 2,
        explanation:
          'Fintech and retirement research targets an 85%–95% confidence interval, balancing safety against unnecessary over-saving.',
      },
    ],
  },
  'index-funds-india': {
    slug: 'index-funds-india',
    title: 'Low-Cost Index Funds in Emerging Markets',
    category: 'Investing',
    difficulty: 'Beginner',
    summary: 'Evaluating Total Expense Ratio (TER) and tracking error.',
    xp_reward: 40,
    order_index: 3,
    completed: false,
    quiz_score: 0,
    content_md: `
• Total Expense Ratio (TER): Direct index funds typically charge <0.20% TER compared to 1.5%–2.5% for active mutual funds.
• Tracking Error: Measures how closely the fund matches the underlying benchmark (Nifty 50 / S&P BSE Sensex).
• Over 15–20 year horizons, 85%+ of active fund managers underperform their benchmark index due to fee compounding.
    `,
    disclaimer: 'Educational purposes only. Not SEBI-registered investment advice.',
    questions: [
      {
        id: 'q1',
        question_text: 'What is the key metric that measures how accurately an index fund mirrors its benchmark?',
        options: ['Beta index', 'Tracking Error', 'Standard Deviation', 'Alpha premium'],
        correct_option_index: 1,
        explanation:
          'Tracking error measures the annualized standard deviation of excess returns between the index fund and the benchmark index.',
      },
      {
        id: 'q2',
        question_text: 'Which type of mutual fund plan eliminates distributor commissions to maximize compounding returns?',
        options: ['Regular Plan', 'Direct Plan', 'Dividend Payout Plan', 'Closed-Ended Scheme'],
        correct_option_index: 1,
        explanation:
          'Direct plans have significantly lower Expense Ratios because they do not pay ongoing intermediary/broker commissions.',
      },
    ],
  },
}
