import {Injectable, inject, computed} from '@angular/core';
import {WealthService} from './wealth.service';
import {LedgerService} from './ledger.service';

export interface HealthDimension {
  key: string;
  label: string;
  score: number;
  icon: string;
  hint: string;
}

export interface ArthurInsight {
  type: 'tip' | 'warning' | 'positive';
  icon: string;
  text: string;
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

@Injectable({ providedIn: 'root' })
export class DashboardService {
  private wealth = inject(WealthService);
  private ledger = inject(LedgerService);

  greeting = computed(() => {
    const h = new Date().getHours();
    if (h < 12) return 'Good Morning';
    if (h < 17) return 'Good Afternoon';
    return 'Good Evening';
  });

  netWorthDeltaThisMonth = computed(() => {
    const txs = this.ledger.transactions();
    const now = new Date();
    const monthTxs = txs.filter(t => {
      const d = new Date(t.period || t.createdAt);
      return d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth();
    });
    const income = monthTxs.filter(t => t.flowDirection === 'Income').reduce((s, t) => s + t.amount, 0);
    const expense = monthTxs.filter(t => t.flowDirection === 'Exp.').reduce((s, t) => s + t.amount, 0);
    return income - expense;
  });

  monthlyIncome = computed(() => {
    const now = new Date();
    return this.ledger.transactions()
      .filter(t => {
        const d = new Date(t.period || t.createdAt);
        return t.flowDirection === 'Income' &&
          d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth();
      })
      .reduce((s, t) => s + t.amount, 0);
  });

  monthlyExpenses = computed(() => {
    const now = new Date();
    return this.ledger.transactions()
      .filter(t => {
        const d = new Date(t.period || t.createdAt);
        return t.flowDirection === 'Exp.' &&
          d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth();
      })
      .reduce((s, t) => s + t.amount, 0);
  });

  savingsRate = computed(() => {
    const inc = this.monthlyIncome();
    if (inc <= 0) return 0;
    return Math.max(0, ((inc - this.monthlyExpenses()) / inc) * 100);
  });

  emergencyFundMonths = computed(() => {
    const liquid = this.wealth.accounts()
      .filter(a => a.category === 'Cash' || a.category === 'Savings')
      .reduce((s, a) => s + Math.max(0, a.startingBalance), 0);
    const avgMonthlyExp = this.avgMonthlyExpense() || 1;
    return liquid / avgMonthlyExp;
  });

  avgMonthlyExpense = computed(() => {
    const txs = this.ledger.transactions().filter(t => t.flowDirection === 'Exp.');
    if (txs.length === 0) return this.monthlyExpenses() || 0;
    const byMonth = new Map<string, number>();
    for (const t of txs) {
      const d = new Date(t.period || t.createdAt);
      const key = `${d.getFullYear()}-${d.getMonth()}`;
      byMonth.set(key, (byMonth.get(key) || 0) + t.amount);
    }
    const vals = [...byMonth.values()];
    return vals.reduce((a, b) => a + b, 0) / vals.length;
  });

  healthScore = computed(() => {
    const dims = this.healthDimensions();
    if (dims.length === 0) return 0;
    return Math.round(dims.reduce((s, d) => s + d.score, 0) / dims.length);
  });

  healthDimensions = computed((): HealthDimension[] => {
    const savingsScore = Math.min(100, this.savingsRate() * 2.5);
    const debtRatio = this.wealth.totalAssetsValue() > 0
      ? (this.wealth.totalLiabilitiesValue() / this.wealth.totalAssetsValue()) * 100
      : 0;
    const debtScore = Math.max(0, 100 - debtRatio * 1.2);
    const efMonths = this.emergencyFundMonths();
    const efScore = Math.min(100, (efMonths / 6) * 100);
    const investScore = Math.min(100, (this.wealth.totalAssetsValue() > 0
      ? (this.wealth.investDomesticEquity() + this.wealth.investUsEquity() + this.wealth.investDebt()) /
        this.wealth.totalAssetsValue()
      : 0) * 120);
    const goals = this.wealth.milestones();
    const goalScore = goals.length === 0 ? 50 : Math.min(100,
      goals.reduce((s, g) => s + Math.min(100, (g.amount_available_today / Math.max(1, g.amount_required_today)) * 100), 0) / goals.length
    );
    const budgetScore = this.budgetAdherenceScore();

    return [
      { key: 'savings', label: 'Savings', score: Math.round(savingsScore), icon: 'savings', hint: `${this.savingsRate().toFixed(0)}% savings rate` },
      { key: 'invest', label: 'Investments', score: Math.round(investScore), icon: 'trending_up', hint: 'Portfolio allocation' },
      { key: 'debt', label: 'Debt', score: Math.round(debtScore), icon: 'credit_card', hint: `${debtRatio.toFixed(0)}% debt ratio` },
      { key: 'emergency', label: 'Emergency Fund', score: Math.round(efScore), icon: 'shield', hint: `${efMonths.toFixed(1)} months covered` },
      { key: 'spending', label: 'Spending', score: Math.round(budgetScore), icon: 'receipt_long', hint: 'Budget adherence' },
      { key: 'goals', label: 'Goal Progress', score: Math.round(goalScore), icon: 'flag', hint: `${goals.length} active goals` },
    ];
  });

  budgetAdherenceScore = computed(() => {
    const budgets = this.ledger.categoryBudgets();
    const txs = this.ledger.transactions().filter(t => t.flowDirection === 'Exp.');
    const now = new Date();
    const monthTxs = txs.filter(t => {
      const d = new Date(t.period || t.createdAt);
      return d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth();
    });
    const spent: Record<string, number> = {};
    for (const t of monthTxs) {
      spent[t.category] = (spent[t.category] || 0) + t.amount;
    }
    const cats = Object.keys(budgets);
    if (cats.length === 0) return 70;
    let under = 0;
    for (const cat of cats) {
      const limit = budgets[cat] || 0;
      if (limit <= 0) continue;
      if ((spent[cat] || 0) <= limit) under++;
    }
    return Math.round((under / cats.length) * 100);
  });

  arthurInsights = computed((): ArthurInsight[] => {
    const insights: ArthurInsight[] = [];
    const txs = this.ledger.transactions();
    const now = new Date();
    const thisMonth = txs.filter(t => {
      const d = new Date(t.period || t.createdAt);
      return d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth();
    });
    const lastMonth = txs.filter(t => {
      const d = new Date(t.period || t.createdAt);
      const lm = new Date(now.getFullYear(), now.getMonth() - 1, 1);
      return d.getFullYear() === lm.getFullYear() && d.getMonth() === lm.getMonth();
    });

    const foodCats = ['Food', '🍜 Food', 'food'];
    const thisFood = thisMonth.filter(t => foodCats.some(f => t.category.includes('Food') || t.category.includes('food')))
      .reduce((s, t) => s + t.amount, 0);
    const lastFood = lastMonth.filter(t => foodCats.some(f => t.category.includes('Food') || t.category.includes('food')))
      .reduce((s, t) => s + t.amount, 0);
    if (lastFood > 0 && thisFood > lastFood * 1.1) {
      const pct = Math.round(((thisFood - lastFood) / lastFood) * 100);
      insights.push({ type: 'warning', icon: 'restaurant', text: `Dining expenses are ${pct}% higher than last month.` });
    }

    const ef = this.emergencyFundMonths();
    if (ef < 6) {
      insights.push({ type: 'warning', icon: 'shield', text: `Emergency fund covers only ${ef.toFixed(1)} months of expenses.` });
    } else {
      insights.push({ type: 'positive', icon: 'verified', text: `Emergency fund covers ${ef.toFixed(1)} months — you're well protected.` });
    }

    const goals = this.wealth.milestones();
    if (goals.length > 0) {
      const avgProgress = goals.reduce((s, g) =>
        s + Math.min(100, (g.amount_available_today / Math.max(1, g.amount_required_today)) * 100), 0) / goals.length;
      insights.push({
        type: avgProgress >= 60 ? 'positive' : 'tip',
        icon: 'track_changes',
        text: `SIP completion probability: ${Math.round(Math.min(95, avgProgress + 15))}% across your goals.`
      });
    }

    const sr = this.savingsRate();
    if (sr >= 20) {
      insights.push({ type: 'positive', icon: 'savings', text: `You saved ${sr.toFixed(0)}% of income this month — excellent discipline.` });
    } else if (this.monthlyIncome() > 0) {
      insights.push({ type: 'tip', icon: 'lightbulb', text: `If you reduce discretionary spending by 15%, you'll boost savings rate to ~${Math.min(40, sr + 8).toFixed(0)}%.` });
    }

    if (txs.length === 0) {
      insights.unshift({ type: 'tip', icon: 'add_circle', text: 'Add your first expense to unlock personalized insights.' });
    }

    return insights.slice(0, 4);
  });

  netWorthTrend = computed((): NetWorthPoint[] => {
    const months = 6;
    const now = new Date();
    const current = this.wealth.netWorthValue();
    const txs = this.ledger.transactions();
    const monthlyNet: number[] = [];

    for (let i = months - 1; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const mTxs = txs.filter(t => {
        const td = new Date(t.period || t.createdAt);
        return td.getFullYear() === d.getFullYear() && td.getMonth() === d.getMonth();
      });
      const inc = mTxs.filter(t => t.flowDirection === 'Income').reduce((s, t) => s + t.amount, 0);
      const exp = mTxs.filter(t => t.flowDirection === 'Exp.').reduce((s, t) => s + t.amount, 0);
      monthlyNet.push(inc - exp);
    }

    const points: NetWorthPoint[] = [];
    let running = current;
    for (let i = months - 1; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      points.unshift({
        label: d.toLocaleString('default', { month: 'short' }),
        value: Math.max(0, running)
      });
      if (i > 0) running -= monthlyNet[i];
    }
    return points;
  });

  cashFlowTrend = computed((): CashFlowPoint[] => {
    const months = 6;
    const now = new Date();
    const data: CashFlowPoint[] = [];
    for (let i = months - 1; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const mTxs = this.ledger.transactions().filter(t => {
        const td = new Date(t.period || t.createdAt);
        return td.getFullYear() === d.getFullYear() && td.getMonth() === d.getMonth();
      });
      data.push({
        label: d.toLocaleString('default', { month: 'short' }),
        income: mTxs.filter(t => t.flowDirection === 'Income').reduce((s, t) => s + t.amount, 0),
        expense: mTxs.filter(t => t.flowDirection === 'Exp.').reduce((s, t) => s + t.amount, 0),
      });
    }
    return data;
  });

  spendingByCategory = computed(() => {
    const txs = this.ledger.transactions().filter(t => t.flowDirection === 'Exp.');
    const catMap: Record<string, number> = {};
    for (const t of txs) {
      catMap[t.category] = (catMap[t.category] || 0) + t.amount;
    }
    return Object.entries(catMap).map(([category, amount]) => ({ category, amount }));
  });

  assetAllocation = computed(() => {
    const m = this.wealth.allocationMatrix();
    return [
      { category: 'Equity (IN)', amount: m.domesticEquity },
      { category: 'Equity (US)', amount: m.usEquity },
      { category: 'Debt & Cash', amount: m.debt },
      { category: 'Real Estate', amount: m.realEstate },
      { category: 'Gold', amount: m.gold },
      { category: 'Other', amount: m.misc + m.crypto },
    ].filter(x => x.amount > 0);
  });

  goalProgress = computed(() =>
    this.wealth.milestones().map(g => ({
      name: g.target.replace(/^[^\w]+/, '').trim() || g.target,
      pct: Math.min(100, Math.round((g.amount_available_today / Math.max(1, g.amount_required_today)) * 100)),
      target: g.amount,
      saved: g.amount_available_today,
    }))
  );

  hasData = computed(() =>
    this.ledger.transactions().length > 0 || this.wealth.accounts().some(a => a.startingBalance !== 0)
  );

  formatCompactINR(value: number): string {
    if (value >= 10000000) return `₹${(value / 10000000).toFixed(1)}Cr`;
    if (value >= 100000) return `₹${(value / 100000).toFixed(1)}L`;
    if (value >= 1000) return `₹${(value / 1000).toFixed(1)}K`;
    return `₹${value.toLocaleString('en-IN', { maximumFractionDigits: 0 })}`;
  }

  /** Previous calendar month summary for Monthly Review page */
  monthlyReview = computed(() => {
    const now = new Date();
    const month = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    const monthEnd = new Date(now.getFullYear(), now.getMonth(), 0);
    const label = month.toLocaleString('default', { month: 'long', year: 'numeric' });

    const txs = this.ledger.transactions().filter(t => {
      const d = new Date(t.period || t.createdAt);
      return d >= month && d <= monthEnd;
    });

    const income = txs.filter(t => t.flowDirection === 'Income').reduce((s, t) => s + t.amount, 0);
    const expenses = txs.filter(t => t.flowDirection === 'Exp.').reduce((s, t) => s + t.amount, 0);
    const savings = income - expenses;

    const expByCat: Record<string, number> = {};
    for (const t of txs.filter(t => t.flowDirection === 'Exp.')) {
      expByCat[t.category] = (expByCat[t.category] || 0) + t.amount;
    }
    const topExpense = Object.entries(expByCat).sort((a, b) => b[1] - a[1])[0];

    const invCats = ['Invest', 'SIP', 'invest'];
    const bestCategory = Object.entries(expByCat)
      .filter(([c]) => invCats.some(i => c.toLowerCase().includes(i.toLowerCase())))
      .sort((a, b) => b[1] - a[1])[0]?.[0]
      || Object.entries(expByCat).sort((a, b) => a[1] - b[1])[0]?.[0]
      || '—';

    const prevMonth = new Date(now.getFullYear(), now.getMonth() - 2, 1);
    const prevEnd = new Date(now.getFullYear(), now.getMonth() - 1, 0);
    const prevTxs = this.ledger.transactions().filter(t => {
      const d = new Date(t.period || t.createdAt);
      return d >= prevMonth && d <= prevEnd && t.flowDirection === 'Exp.';
    });
    const prevExp = prevTxs.reduce((s, t) => s + t.amount, 0);
    const prevInc = this.ledger.transactions().filter(t => {
      const d = new Date(t.period || t.createdAt);
      return d >= prevMonth && d <= prevEnd && t.flowDirection === 'Income';
    }).reduce((s, t) => s + t.amount, 0);
    const prevRate = prevInc > 0 ? ((prevInc - prevExp) / prevInc) * 100 : 0;
    const currRate = income > 0 ? (savings / income) * 100 : 0;
    const rateDelta = currRate - prevRate;

    let aiSummary = 'Keep logging transactions to unlock your monthly AI summary.';
    if (txs.length > 0) {
      if (rateDelta >= 3) {
        aiSummary = `You improved your savings rate by ${rateDelta.toFixed(0)}%. Strong month — consider directing extra savings toward your top goal.`;
      } else if (rateDelta <= -3) {
        aiSummary = `Spending rose vs last month. Review ${topExpense?.[0] || 'discretionary'} categories to recover your savings rhythm.`;
      } else {
        aiSummary = `Steady month. You saved ${this.formatCompactINR(Math.max(0, savings))} with a ${currRate.toFixed(0)}% savings rate.`;
      }
    }

    return {
      label,
      income,
      expenses,
      savings,
      netWorthDelta: savings,
      bestCategory,
      highestExpense: topExpense ? { category: topExpense[0], amount: topExpense[1] } : null,
      savingsRate: currRate,
      aiSummary,
      transactionCount: txs.length,
    };
  });

  topBudgetGauges = computed(() => {
    const budgets = this.ledger.categoryBudgets();
    const txs = this.ledger.transactions().filter(t => t.flowDirection === 'Exp.');
    const now = new Date();
    const monthTxs = txs.filter(t => {
      const d = new Date(t.period || t.createdAt);
      return d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth();
    });
    return Object.entries(budgets).slice(0, 4).map(([category, limit]) => {
      const major = category.split(' - ')[0];
      const spent = monthTxs.filter(t => t.category.toLowerCase().includes(major.toLowerCase())).reduce((s, t) => s + t.amount, 0);
      return { category: major, limit, spent };
    });
  });
}
