import {ChangeDetectionStrategy, Component, signal, computed, OnInit} from '@angular/core';
import {CommonModule} from '@angular/common';
import {FormsModule} from '@angular/forms';
import {MatIconModule} from '@angular/material/icon';
import {DonutChartComponent} from './donut-chart';
import {Capacitor} from '@capacitor/core';

export type AccountCategory = 'Savings' | 'Cash' | 'Card' | 'Investments' | 'Liabilities';

export interface Account {
  id: string;
  name: string;
  category: AccountCategory;
  type: string;
  startingBalance: number;
}

export interface Transaction {
  id: string;
  userId: string;
  period: string;
  accountSource: string;
  category: string;
  subcategory: string;
  note: string;
  amount: number;
  flowDirection: 'Income' | 'Exp.' | 'Transfer';
  transferTo?: 'Cash' | 'HDFC Card' | 'ICICI';
  receiptImage?: string;
  createdAt: string;
  transactionType?: 'Income' | 'Bills' | 'Expenses' | 'Savings' | 'Investments' | 'Debt Payoff';
}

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

export interface Recommendation {
  title: string;
  impact: 'High' | 'Medium' | 'Low';
  financialBenefits: string;
  actionPlan: string;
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

export interface DiagnosticResponse {
  projectionYears: ProjectionYear[];
  milestoneViability: MilestoneViability[];
  recommendations: Recommendation[];
  inflationImpactNote: string;
}

export interface AuthResponse {
  id: string;
  email: string;
  token: string;
  error?: string;
}

export interface ParsedSMSTransaction {
  account_source: 'Cash' | 'HDFC Card' | 'ICICI';
  category: string;
  subcategory: string;
  note: string;
  amount: number;
  flow_direction: 'Income' | 'Exp.' | 'Transfer';
  transfer_to?: 'Cash' | 'HDFC Card' | 'ICICI';
}

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-root',
  imports: [CommonModule, FormsModule, MatIconModule, DonutChartComponent],
  templateUrl: './app.html',
  styleUrl: './app.css',
})
export class App implements OnInit {
  getApiUrl(path: string): string {
    const base = Capacitor.isNativePlatform() ? 'http://10.0.2.2:8000' : '';
    return `${base}${path}`;
  }
  // Session State
  user = signal<{ id: string; email: string } | null>(null);
  token = signal<string | null>(null);
  authMode = signal<'login' | 'register'>('login');
  emailInput = signal<string>('');
  passwordInput = signal<string>('');
  authError = signal<string>('');
  isLoadingAuth = signal<boolean>(false);

  // Financial Ledger State
  transactions = signal<Transaction[]>([]);
  isLoadingTransactions = signal<boolean>(false);
  filterAccount = signal<string>('All');
  filterCategory = signal<string>('All');

  // Manual Transaction Input Fields
  txDate = signal<string>(new Date().toISOString().substring(0, 10));
  txAccount = signal<string>('HDFC Card');
  txCategory = signal<string>('🍜 Food');
  txSubcategory = signal<string>('');
  txNote = signal<string>('');
  txAmount = signal<number | null>(null);
  txFlow = signal<'Income' | 'Exp.' | 'Transfer'>('Exp.');
  txTransferTo = signal<string>('Cash');
  txReceiptImage = signal<string>('');
  receiptPreviewModal = signal<string | null>(null);
  ledgerError = signal<string>('');

  // Easy Content Access - Sub-tabs: Daily, Weekly, Monthly, Summary
  ledgerSubTab = signal<'daily' | 'weekly' | 'monthly' | 'summary'>('daily');

  // Customizable Category Budgets
  categoryBudgets = signal<Record<string, number>>({
    '🍜 Food': 15000,
    '🪑 Household': 30000,
    '🧘🏼 Health': 10000,
    '🚗 Transport': 8000,
    '🎉 Entertainment': 12000,
    '📈 Investment': 50000,
    '🎓 Education': 20000,
    '🎁 Gift': 5000,
  });

  // Customizable Starting Account Balances (Legacy)
  startingBalances = signal<Record<string, number>>({
    'Cash': 15000,
    'HDFC Card': -8500,
    'ICICI': 125000
  });

  // Dynamic Accounts
  accounts = signal<Account[]>([
    { id: '1', name: 'Cash', category: 'Cash', type: 'Cash', startingBalance: 15000 },
    { id: '2', name: 'ICICI', category: 'Savings', type: 'Savings', startingBalance: 125000 },
    { id: '3', name: 'HDFC Card', category: 'Card', type: 'Credit', startingBalance: -8500 }
  ]);

  // Bulk SMS Parser State
  smsText = signal<string>('');
  isParsingSMS = signal<boolean>(false);
  smsError = signal<string>('');

  // Pre-configured SMS Presets for easy user testing
  smsPresets = [
    {
      label: '🍜 Chai Kings Debited (HDFC)',
      text: 'Dear HDFC Customer, transaction of Rs. 180 spent successfully at Chai Kings tea shop.'
    },
    {
      label: '🧘🏼 Pharmacy Apollo (HDFC)',
      text: 'Debited from HDFC Card for Rs. 2200.00 at Apollo Pharmacy info: Appa BP machine.'
    },
    {
      label: '🚗 Uber Office Ride (ICICI)',
      text: 'Thank you for using ICICI Bank Card for Rs. 620.00 at UBER INDIA.'
    },
    {
      label: '💼 Monthly Salary Credit',
      text: 'Dear ICICI Customer, your account has been credited with Salary of Rs. 180000.00'
    }
  ];

  // Milestone Goals
  milestones = signal<Milestone[]>([
    { 
      target: '🏠 House Down Payment', 
      amount: 2500000, 
      timeline: 'Dec 2028',
      priority: 5.0,
      years_left: 5.0,
      amount_required_today: 2500000,
      amount_available_today: 250000,
      inflation: 0.07,
      step_up: 0.1,
      sip_required: 15000
    },
    { 
      target: '📈 Wealth Compound Goal', 
      amount: 5000000, 
      timeline: 'June 2030',
      priority: 6.0,
      years_left: 20.0,
      amount_required_today: 5000000,
      amount_available_today: 450000,
      inflation: 0.05,
      step_up: 0.1,
      sip_required: 10000
    }
  ]);
  newMilestoneTarget = signal<string>('');
  newMilestoneAmount = signal<number | null>(null);
  newMilestoneTimeline = signal<string>('');
  newMilestonePriority = signal<number>(1.0);
  newMilestoneYears = signal<number>(1.0);
  newMilestoneRequiredToday = signal<number | null>(null);
  newMilestoneAvailableToday = signal<number | null>(null);
  newMilestoneInflation = signal<number>(0.05);
  newMilestoneStepUp = signal<number>(0.05);
  newMilestoneSip = signal<number | null>(null);

  subscriptionTier = signal<'Free' | 'Plus' | 'Pro'>('Free');
  isPremium = computed(() => this.subscriptionTier() !== 'Free');
  currentTheme = signal<'cyberpunk-slate' | 'fiduciary-emerald' | 'aurora-purple' | 'nordic-light'>('cyberpunk-slate');
  layoutDensity = signal<'cozy' | 'compact'>('cozy');
  currentLanguage = signal<'en' | 'hi' | 'es' | 'de'>('en');
  showCheckoutModal = signal<boolean>(false);

  selectedDate = signal<Date>(new Date(2026, 5, 1)); // Default June 2026

  prevMonth() {
    this.selectedDate.update(d => {
      const nd = new Date(d);
      nd.setMonth(nd.getMonth() - 1);
      return nd;
    });
  }

  nextMonth() {
    this.selectedDate.update(d => {
      const nd = new Date(d);
      nd.setMonth(nd.getMonth() + 1);
      return nd;
    });
  }

  getSelectedMonthYearString() {
    const months = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
    const d = this.selectedDate();
    return `${months[d.getMonth()]} ${d.getFullYear()}`;
  }
  
  activeAccountTab = signal<'All' | AccountCategory>('All');

  // FIRE Simulator Inputs
  retirementAge = signal<number>(55);
  lifeExpectancy = signal<number>(85);
  postRetirementMonthlyExp = signal<number>(80000);
  expectedInflationRate = signal<number>(0.06);
  postRetirementReturnRate = signal<number>(0.08);

  // Tax regime inputs
  taxRegime = signal<'New' | 'Old'>('New');
  investment80C = signal<number>(150000);
  npsContribution = signal<number>(50000);
  healthInsurance80D = signal<number>(25000);
  
  txType = signal<'Income' | 'Bills' | 'Expenses' | 'Savings' | 'Investments' | 'Debt Payoff'>('Expenses');

  categoriesByType: Record<string, string[]> = {
    'Bills': ['Rent', 'Electricity', 'Internet', 'Gas Cylinder', 'Insurance', 'Subscriptions', 'Water Bill', 'Phone'],
    'Expenses': ['Groceries', 'Transportation', 'Dairy Products', 'Petrol', 'Shopping', 'Home Repairs', 'Car/Bike Maintenance', 'Healthcare', 'Entertainment', 'Gym Membership', 'Household Items'],
    'Savings': ['House', 'Emergency Fund', 'Travel'],
    'Investments': ['Real Estate', 'Gold', 'FD', 'Stock Market', 'Mutual Funds'],
    'Debt Payoff': ['Home Loan', 'Credit Card', 'EMI'],
    'Income': ['Salary', 'Rent Income', 'Business Income', 'Freelance Income', 'FD Interest', 'Side Hustle']
  };

  // Active View Tab
  activeTab = signal<'ledger' | 'cashflow' | 'goals' | 'diagnostics' | 'preferences' | 'settings'>('ledger');

  // User Profile fields
  profileName = signal<string>('');
  profileAge = signal<number | null>(null);
  profileIncome = signal<number | null>(null);
  isSavingProfile = signal<boolean>(false);
  saveProfileStatus = signal<string>('');

  // Custom Categorization Rules
  rules = signal<{ id: string; keyword: string; category: string }[]>([]);
  newRuleKeyword = signal<string>('');
  newRuleCategory = signal<string>('🍜 Food');
  isSavingRule = signal<boolean>(false);

  // Fiduciary AI Advisor State
  isAnalyzing = signal<boolean>(false);
  analysisError = signal<string>('');
  analysisResult = signal<DiagnosticResponse | null>(null);

  // Prepopulated starting assets/liabilities to create a beautiful advisor output
  startingSavingsPool = signal<number>(6500000);
  startingLiabilityPool = signal<number>(350000);

  // Computed Financial Metrics
  accountBalances = computed(() => {
    const accs = this.accounts();
    const txs = this.transactions();
    
    return accs.map(acc => {
      const incomes = txs
        .filter(t => t.flowDirection === 'Income' && t.accountSource === acc.name)
        .reduce((sum, t) => sum + t.amount, 0);
      const expenses = txs
        .filter(t => t.flowDirection === 'Exp.' && t.accountSource === acc.name)
        .reduce((sum, t) => sum + t.amount, 0);
      const transfersTo = txs
        .filter(t => t.flowDirection === 'Transfer' && t.transferTo === acc.name)
        .reduce((sum, t) => sum + t.amount, 0);
      const transfersFrom = txs
        .filter(t => t.flowDirection === 'Transfer' && t.accountSource === acc.name)
        .reduce((sum, t) => sum + t.amount, 0);
        
      return {
        ...acc,
        currentBalance: acc.startingBalance + incomes - expenses + transfersTo - transfersFrom
      };
    });
  });

  filteredAccountBalances = computed(() => {
    const list = this.accountBalances();
    const tab = this.activeAccountTab();
    if (tab === 'All') return list;
    return list.filter(a => a.category === tab);
  });

  fireTargetCorpus = computed(() => {
    const currentAge = this.profileAge() || 30;
    const retAge = this.retirementAge();
    const lifeExp = this.lifeExpectancy();
    const monthlyExp = this.postRetirementMonthlyExp();
    const inflation = this.expectedInflationRate();
    const returnRate = this.postRetirementReturnRate();

    const yearsToRetirement = Math.max(0, retAge - currentAge);
    const retirementDuration = Math.max(0, lifeExp - retAge);

    const inflationAdjustedMonthlyExp = monthlyExp * Math.pow(1 + inflation, yearsToRetirement);
    const annualExpAtRetirement = inflationAdjustedMonthlyExp * 12;

    const realReturnRate = ((1 + returnRate) / (1 + inflation)) - 1;

    let targetCorpus = 0;
    if (realReturnRate === 0) {
      targetCorpus = annualExpAtRetirement * retirementDuration;
    } else {
      targetCorpus = annualExpAtRetirement * ((1 - Math.pow(1 + realReturnRate, -retirementDuration)) / realReturnRate);
    }

    return {
      yearsToRetirement,
      retirementDuration,
      adjustedMonthlyExpense: inflationAdjustedMonthlyExp,
      targetCorpus: Math.max(0, targetCorpus)
    };
  });

  taxCalculation = computed(() => {
    const income = (this.profileIncome() || 0) * 12;
    // taxRegime is read but handled implicitly by the returns below
    const ded80C = Math.min(150000, this.investment80C());
    const dedNPS = Math.min(50000, this.npsContribution());
    const ded80D = Math.min(25000, this.healthInsurance80D());

    const stdDeductionOld = 50000;
    const taxableIncomeOld = Math.max(0, income - stdDeductionOld - ded80C - dedNPS - ded80D);
    
    let taxOld = 0;
    if (taxableIncomeOld > 1000000) {
      taxOld += (taxableIncomeOld - 1000000) * 0.30;
      taxOld += 500000 * 0.20;
      taxOld += 250000 * 0.05;
    } else if (taxableIncomeOld > 500000) {
      taxOld += (taxableIncomeOld - 500000) * 0.20;
      taxOld += 250000 * 0.05;
    } else if (taxableIncomeOld > 250000) {
      taxOld += (taxableIncomeOld - 250000) * 0.05;
    }
    if (taxableIncomeOld <= 500000) {
      taxOld = 0;
    }
    const cessOld = taxOld * 0.04;
    const totalTaxOld = taxOld + cessOld;

    const stdDeductionNew = 75000;
    const taxableIncomeNew = Math.max(0, income - stdDeductionNew);
    
    let taxNew = 0;
    if (taxableIncomeNew > 1500000) {
      taxNew += (taxableIncomeNew - 1500000) * 0.30;
      taxNew += 300000 * 0.20;
      taxNew += 200000 * 0.15;
      taxNew += 300000 * 0.10;
      taxNew += 400000 * 0.05;
    } else if (taxableIncomeNew > 1200000) {
      taxNew += (taxableIncomeNew - 1200000) * 0.20;
      taxNew += 200000 * 0.15;
      taxNew += 300000 * 0.10;
      taxNew += 400000 * 0.05;
    } else if (taxableIncomeNew > 1000000) {
      taxNew += (taxableIncomeNew - 1000000) * 0.15;
      taxNew += 300000 * 0.10;
      taxNew += 400000 * 0.05;
    } else if (taxableIncomeNew > 700000) {
      taxNew += (taxableIncomeNew - 700000) * 0.10;
      taxNew += 400000 * 0.05;
    } else if (taxableIncomeNew > 300000) {
      taxNew += (taxableIncomeNew - 300000) * 0.05;
    }
    if (taxableIncomeNew <= 700000) {
      taxNew = 0;
    }
    const cessNew = taxNew * 0.04;
    const totalTaxNew = taxNew + cessNew;

    const difference = Math.abs(totalTaxOld - totalTaxNew);
    const recommendedRegime = totalTaxNew < totalTaxOld ? 'New Regime' : 'Old Regime';
    
    return {
      annualIncome: income,
      taxableIncomeOld,
      taxableIncomeNew,
      totalTaxOld,
      totalTaxNew,
      difference,
      recommendedRegime
    };
  });

  totalIncomes = computed(() => {
    return this.transactions()
      .filter(t => t.flowDirection === 'Income')
      .reduce((sum, t) => sum + t.amount, 0);
  });

  totalExpenses = computed(() => {
    return this.transactions()
      .filter(t => t.flowDirection === 'Exp.')
      .reduce((sum, t) => sum + t.amount, 0);
  });

  calculatedSavingsPool = computed(() => {
    // Add all balances from non-liability and non-credit accounts to active assets
    const activeAssets = this.accountBalances()
      .filter(a => a.category !== 'Liabilities' && !(a.category === 'Card' && a.type === 'Credit'))
      .reduce((sum, a) => sum + Math.max(0, a.currentBalance), 0);
    return this.startingSavingsPool() + activeAssets;
  });

  calculatedLiabilityPool = computed(() => {
    // Collect all negative balances in all accounts, plus balances of Liabilities accounts
    const cardDebts = this.accountBalances()
      .filter(a => a.category === 'Card' && a.type === 'Credit')
      .reduce((sum, a) => sum + (a.currentBalance < 0 ? -a.currentBalance : 0), 0);
      
    const liabilities = this.accountBalances()
      .filter(a => a.category === 'Liabilities')
      .reduce((sum, a) => sum + Math.max(0, a.currentBalance), 0); // Assuming liabilities are entered as positive amounts

    return this.startingLiabilityPool() + cardDebts + liabilities;
  });

  calculatedNetWorth = computed(() => {
    return this.calculatedSavingsPool() - this.calculatedLiabilityPool();
  });

  savingsRate = computed(() => {
    const inc = this.totalIncomes() || 1;
    return ((inc - this.totalExpenses()) / inc) * 100;
  });

  debtToIncome = computed(() => {
    const inc = this.totalIncomes() || 1;
    return (this.calculatedLiabilityPool() / inc) * 100;
  });

  liquidToNetWorthRatio = computed(() => {
    const nw = this.calculatedNetWorth() || 1;
    return (this.calculatedSavingsPool() / nw) * 100;
  });

  // Filtered ledger view
  filteredTransactions = computed(() => {
    let list = this.transactions();
    if (this.filterAccount() !== 'All') {
      list = list.filter(t => t.accountSource === this.filterAccount() || (t.flowDirection === 'Transfer' && t.transferTo === this.filterAccount()));
    }
    if (this.filterCategory() !== 'All') {
      list = list.filter(t => t.category === this.filterCategory());
    }
    
    // Calendar month filter
    const d = this.selectedDate();
    const targetYr = d.getFullYear();
    const targetMo = d.getMonth();
    list = list.filter(t => {
      if (!t.period) return false;
      const tDate = new Date(t.period);
      return tDate.getFullYear() === targetYr && tDate.getMonth() === targetMo;
    });
    
    return list;
  });

  // Grouped Daily view
  groupedDailyTransactions = computed(() => {
    const groups: Record<string, { date: string; income: number; expense: number; txs: Transaction[] }> = {};
    for (const t of this.filteredTransactions()) {
      const dateStr = t.period.substring(0, 10);
      if (!groups[dateStr]) {
        groups[dateStr] = { date: dateStr, income: 0, expense: 0, txs: [] };
      }
      if (t.flowDirection === 'Income') {
        groups[dateStr].income += t.amount;
      } else if (t.flowDirection === 'Exp.') {
        groups[dateStr].expense += t.amount;
      }
      groups[dateStr].txs.push(t);
    }
    return Object.values(groups).sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
  });

  // Grouped Weekly view
  groupedWeeklyTransactions = computed(() => {
    const groups: Record<string, { weekLabel: string; income: number; expense: number; txs: Transaction[] }> = {};
    for (const t of this.filteredTransactions()) {
      const d = new Date(t.period);
      const year = d.getFullYear();
      const oneJan = new Date(year, 0, 1);
      const numberOfDays = Math.floor((d.getTime() - oneJan.getTime()) / (24 * 60 * 60 * 1000));
      const weekNum = Math.ceil((d.getDay() + 1 + numberOfDays) / 7);
      const weekKey = `${year}-W${weekNum}`;
      
      if (!groups[weekKey]) {
        const monthName = d.toLocaleString('default', { month: 'long' });
        groups[weekKey] = { weekLabel: `Week ${weekNum} (${monthName} ${year})`, income: 0, expense: 0, txs: [] };
      }
      if (t.flowDirection === 'Income') {
        groups[weekKey].income += t.amount;
      } else if (t.flowDirection === 'Exp.') {
        groups[weekKey].expense += t.amount;
      }
      groups[weekKey].txs.push(t);
    }
    return Object.values(groups).sort((a, b) => b.weekLabel.localeCompare(a.weekLabel));
  });

  // Grouped Monthly view
  groupedMonthlyTransactions = computed(() => {
    const groups: Record<string, { monthLabel: string; income: number; expense: number; txs: Transaction[] }> = {};
    for (const t of this.filteredTransactions()) {
      const d = new Date(t.period);
      const monthLabel = d.toLocaleString('default', { month: 'long', year: 'numeric' });
      if (!groups[monthLabel]) {
        groups[monthLabel] = { monthLabel, income: 0, expense: 0, txs: [] };
      }
      if (t.flowDirection === 'Income') {
        groups[monthLabel].income += t.amount;
      } else if (t.flowDirection === 'Exp.') {
        groups[monthLabel].expense += t.amount;
      }
      groups[monthLabel].txs.push(t);
    }
    return Object.values(groups).sort((a, b) => {
      const partsA = a.monthLabel.split(' ');
      const partsB = b.monthLabel.split(' ');
      if (partsA[1] !== partsB[1]) return parseInt(partsB[1]) - parseInt(partsA[1]);
      const months = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
      return months.indexOf(partsB[0]) - months.indexOf(partsA[0]);
    });
  });

  // Summary Metrics (Aesthetically Improved Charts)
  summaryMetrics = computed(() => {
    const totalExp = this.totalExpenses();
    const budgets = this.categoryBudgets();
    const categorySums: Record<string, number> = {};
    
    for (const t of this.transactions().filter(tx => tx.flowDirection === 'Exp.')) {
      categorySums[t.category] = (categorySums[t.category] || 0) + t.amount;
    }
    
    return Object.entries(categorySums).map(([cat, sum]) => {
      const budget = budgets[cat] || 0;
      const pctOfTotal = totalExp > 0 ? (sum / totalExp) * 100 : 0;
      const budgetUtil = budget > 0 ? (sum / budget) * 100 : 0;
      return {
        category: cat,
        amount: sum,
        budget,
        pctOfTotal,
        budgetUtil
      };
    }).sort((a, b) => b.amount - a.amount);
  });

  // Grouped monthly expenses for analytical diagnostics
  categoryBurnRates = computed(() => {
    const groups: Record<string, number> = {};
    for (const t of this.transactions()) {
      if (t.flowDirection === 'Exp.') {
        groups[t.category] = (groups[t.category] || 0) + t.amount;
      }
    }
    return Object.entries(groups).map(([category, amount]) => ({
      category,
      amount
    }));
  });

  totalSIPAllocations = computed(() => {
    let domestic = 0;
    let us = 0;
    let debt = 0;
    let gold = 0;
    let crypto = 0;
    let re = 0;
    let totalSip = 0;
    
    for (const goal of this.milestones()) {
      const alloc = this.getSIPAllocations(goal);
      domestic += alloc.domesticEquity;
      us += alloc.usEquity;
      debt += alloc.debt;
      gold += alloc.gold;
      crypto += alloc.crypto;
      re += alloc.realEstate;
      totalSip += goal.sip_required || 0;
    }
    
    return {
      domestic,
      us,
      debt,
      gold,
      crypto,
      re,
      totalSip
    };
  });

  selectTxType(type: 'Income' | 'Bills' | 'Expenses' | 'Savings' | 'Investments' | 'Debt Payoff') {
    this.txType.set(type);
    if (type === 'Income') {
      this.txFlow.set('Income');
    } else {
      this.txFlow.set('Exp.');
    }
    const cats = this.categoriesByType[type];
    if (cats && cats.length > 0) {
      this.txCategory.set(cats[0]);
    }
  }

  getGoalType(years: number): 'Short Term' | 'Medium Term' | 'Long Term' {
    if (years < 3) return 'Short Term';
    if (years <= 6) return 'Medium Term';
    return 'Long Term';
  }

  getExpectedReturn(years: number): number {
    const type = this.getGoalType(years);
    if (type === 'Short Term') return 0.07;
    if (type === 'Medium Term') return 0.09;
    return 0.12;
  }

  calculateFutureCost(goal: Milestone): number {
    const rate = this.getExpectedReturn(goal.years_left);
    const futureReq = (goal.amount_required_today || 0) * Math.pow(1 + (goal.inflation || 0.05), goal.years_left || 1);
    const futureAvail = (goal.amount_available_today || 0) * Math.pow(1 + rate, goal.years_left || 1);
    return Math.max(0, futureReq - futureAvail);
  }

  getSIPAllocations(goal: Milestone) {
    const type = this.getGoalType(goal.years_left);
    const sip = goal.sip_required || 0;
    if (type === 'Short Term') {
      return {
        domesticEquity: sip * 0.1,
        usEquity: sip * 0.0,
        debt: sip * 0.7,
        gold: sip * 0.1,
        crypto: sip * 0.0,
        realEstate: sip * 0.1
      };
    } else if (type === 'Medium Term') {
      return {
        domesticEquity: sip * 0.4,
        usEquity: sip * 0.1,
        debt: sip * 0.4,
        gold: sip * 0.05,
        crypto: sip * 0.0,
        realEstate: sip * 0.05
      };
    } else { // Long Term
      return {
        domesticEquity: sip * 0.5,
        usEquity: sip * 0.15,
        debt: sip * 0.2,
        gold: sip * 0.05,
        crypto: sip * 0.05,
        realEstate: sip * 0.05
      };
    }
  }

  togglePremiumMembership() {
    this.subscriptionTier.update(val => val === 'Free' ? 'Pro' : 'Free');
    this.saveUserProfile();
  }

  setSubscriptionTier(tier: 'Free' | 'Plus' | 'Pro') {
    if (tier !== 'Free') {
      this.purchaseSubscription(tier);
    } else {
      this.subscriptionTier.set('Free');
      this.saveUserProfile();
    }
  }

  setTheme(theme: 'cyberpunk-slate' | 'fiduciary-emerald' | 'aurora-purple' | 'nordic-light') {
    this.currentTheme.set(theme);
    this.saveUserProfile();
  }

  setDensity(density: 'cozy' | 'compact') {
    this.layoutDensity.set(density);
    this.saveUserProfile();
  }

  setLanguage(lang: 'en' | 'hi' | 'es' | 'de') {
    this.currentLanguage.set(lang);
    this.saveUserProfile();
  }

  openCheckout() {
    this.showCheckoutModal.set(true);
  }

  closeCheckout() {
    this.showCheckoutModal.set(false);
  }

  confirmPremiumUpgrade() {
    this.purchaseSubscription('Pro');
    this.showCheckoutModal.set(false);
  }

  // Wallet and Administrative methods
  walletBalance = signal<number>(0);
  walletCreditAmount = signal<number | null>(null);
  isProcessingWallet = signal<boolean>(false);
  walletError = signal<string>('');
  walletSuccess = signal<string>('');

  async addWalletCredit() {
    const userToken = this.token();
    if (!userToken) return;
    const amount = this.walletCreditAmount();
    if (!amount || amount <= 0) {
      this.walletError.set('Please provide a valid positive credit amount.');
      return;
    }
    this.isProcessingWallet.set(true);
    this.walletError.set('');
    this.walletSuccess.set('');
    try {
      const res = await fetch(this.getApiUrl('/api/wallet/credit'), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${userToken}`
        },
        body: JSON.stringify({ amount })
      });
      const data = await res.json();
      if (res.ok) {
        this.walletBalance.set(Number(data.wallet_balance) || 0);
        this.walletCreditAmount.set(null);
        this.walletSuccess.set(`Successfully credited ₹${amount} to wallet!`);
        setTimeout(() => this.walletSuccess.set(''), 4000);
      } else {
        this.walletError.set(data.error || 'Failed to add credit.');
      }
    } catch (e) {
      console.error(e);
      this.walletError.set('Network error adding credit.');
    } finally {
      this.isProcessingWallet.set(false);
    }
  }

  async purchaseSubscription(tier: 'Plus' | 'Pro') {
    const userToken = this.token();
    if (!userToken) return;
    this.isProcessingWallet.set(true);
    this.walletError.set('');
    this.walletSuccess.set('');
    try {
      const res = await fetch(this.getApiUrl('/api/wallet/purchase-subscription'), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${userToken}`
        },
        body: JSON.stringify({ tier })
      });
      const data = await res.json();
      if (res.ok) {
        this.walletBalance.set(Number(data.wallet_balance) || 0);
        this.subscriptionTier.set(data.subscription_tier || 'Free');
        this.walletSuccess.set(`Successfully subscribed to ${tier} tier!`);
        this.loadTransactions(); // refresh data
        setTimeout(() => this.walletSuccess.set(''), 4000);
      } else {
        this.walletError.set(data.error || 'Failed to purchase subscription.');
      }
    } catch (e) {
      console.error(e);
      this.walletError.set('Network error purchasing subscription.');
    } finally {
      this.isProcessingWallet.set(false);
    }
  }

  adminFinanceReport = signal<{
    total_revenue: number;
    total_wallet_balance: number;
    total_llm_cost: number;
    total_tokens_used: number;
    users: {
      email: string;
      subscription_tier: string;
      wallet_balance: number;
      total_tokens: number;
      total_llm_cost: number;
    }[];
  } | null>(null);
  isLoadingAdminReport = signal<boolean>(false);
  adminReportError = signal<string>('');

  async loadAdminFinanceReport() {
    const userToken = this.token();
    if (!userToken) return;
    this.isLoadingAdminReport.set(true);
    this.adminReportError.set('');
    try {
      const res = await fetch(this.getApiUrl('/api/admin/company-finance'), {
        headers: { 'Authorization': `Bearer ${userToken}` }
      });
      if (res.ok) {
        const data = await res.json();
        this.adminFinanceReport.set(data);
      } else {
        const data = await res.json();
        this.adminReportError.set(data.error || 'Failed to load administrative report.');
      }
    } catch (e) {
      console.error(e);
      this.adminReportError.set('Network error loading reports.');
    } finally {
      this.isLoadingAdminReport.set(false);
    }
  }

  selectTab(tab: 'ledger' | 'cashflow' | 'goals' | 'diagnostics' | 'preferences' | 'settings') {
    this.activeTab.set(tab);
    if (tab === 'settings') {
      this.loadAdminFinanceReport();
    }
  }

  ngOnInit() {
    this.autoSignInDemo();
  }

  // Handle Automatic Login for demo purposes
  async autoSignInDemo() {
    this.isLoadingAuth.set(true);
    try {
      const res = await fetch(this.getApiUrl('/api/auth/login'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: 'madaswath@gmail.com',
          password: 'seeded_password_hash_for_demo'
        })
      });
      const data = await res.json() as AuthResponse;
      if (res.ok) {
        this.user.set({ id: data.id, email: data.email });
        this.token.set(data.token);
        this.loadTransactions();
      } else {
        this.authError.set(data.error || 'Autologin failed');
      }
    } catch (e: unknown) {
      const err = e as Error;
      this.authError.set(err.message || 'Network error on autologin');
    } finally {
      this.isLoadingAuth.set(false);
    }
  }

  // Handle Manual Traditional Login
  async handleLogin() {
    if (!this.emailInput() || !this.passwordInput()) {
      this.authError.set('Please fill out all credentials.');
      return;
    }
    this.isLoadingAuth.set(true);
    this.authError.set('');
    try {
      const res = await fetch(this.getApiUrl('/api/auth/login'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: this.emailInput(),
          password: this.passwordInput()
        })
      });
      const data = await res.json() as AuthResponse;
      if (res.ok) {
        this.user.set({ id: data.id, email: data.email });
        this.token.set(data.token);
        this.loadTransactions();
      } else {
        this.authError.set(data.error || 'Authentication failed');
      }
    } catch (e: unknown) {
      const err = e as Error;
      this.authError.set(err.message || 'Server connection error');
    } finally {
      this.isLoadingAuth.set(false);
    }
  }

  // Handle Manual Traditional Registration
  async handleRegister() {
    if (!this.emailInput() || !this.passwordInput()) {
      this.authError.set('Please fill out all credentials.');
      return;
    }
    this.isLoadingAuth.set(true);
    this.authError.set('');
    try {
      const res = await fetch(this.getApiUrl('/api/auth/register'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: this.emailInput(),
          password: this.passwordInput()
        })
      });
      const data = await res.json() as AuthResponse;
      if (res.ok) {
        this.handleLogin();
      } else {
        this.authError.set(data.error || 'Registration failed');
        this.isLoadingAuth.set(false);
      }
    } catch (e: unknown) {
      const err = e as Error;
      this.authError.set(err.message || 'Server connection error');
      this.isLoadingAuth.set(false);
    }
  }

  // Handle Logout
  async handleLogout() {
    try {
      await fetch(this.getApiUrl('/api/auth/logout'), { method: 'POST' });
    } catch (e) {
      console.error('Logout error on backend:', e);
    }
    this.user.set(null);
    this.token.set(null);
    this.transactions.set([]);
    this.analysisResult.set(null);
    this.emailInput.set('');
    this.passwordInput.set('');
  }

  // Toggle Auth Modes
  toggleAuthMode() {
    this.authMode.set(this.authMode() === 'login' ? 'register' : 'login');
    this.authError.set('');
  }

  // Load Transactions
  async loadTransactions() {
    const userToken = this.token();
    if (!userToken) return;
    this.isLoadingTransactions.set(true);
    try {
      const res = await fetch(this.getApiUrl('/api/transactions'), {
        headers: { 'Authorization': `Bearer ${userToken}` }
      });
      if (res.ok) {
        const list = await res.json() as Transaction[];
        this.transactions.set(list);
      }
      // Also load profile and categorization rules
      this.loadUserProfile();
      this.loadCategorizationRules();
    } catch (e) {
      console.error('Failed to load transactions', e);
    } finally {
      this.isLoadingTransactions.set(false);
    }
  }

  // Load User Profile
  async loadUserProfile() {
    const userToken = this.token();
    if (!userToken) return;
    try {
      const res = await fetch(this.getApiUrl('/api/user-profile'), {
        headers: { 'Authorization': `Bearer ${userToken}` }
      });
      if (res.ok) {
        const data = await res.json();
        this.profileName.set(data.name || '');
        this.profileAge.set(data.age || null);
        this.profileIncome.set(data.income || null);
        this.walletBalance.set(Number(data.wallet_balance) || 0);
        
        const tier = data.subscriptionTier || (data.isPremium ? 'Pro' : 'Free');
        this.subscriptionTier.set(tier);
        if (data.currentTheme) this.currentTheme.set(data.currentTheme);
        if (data.layoutDensity) this.layoutDensity.set(data.layoutDensity);
        if (data.currentLanguage) this.currentLanguage.set(data.currentLanguage);
        
        // If profile has goals, load them to milestones signal
        if (data.goals && Array.isArray(data.goals) && data.goals.length > 0) {
          this.milestones.set(data.goals);
        }
        if (data.categoryBudgets) {
          this.categoryBudgets.set(data.categoryBudgets);
        }
        if (data.startingBalances) {
          this.startingBalances.set(data.startingBalances);
        }
        if (data.accounts) {
          this.accounts.set(data.accounts);
        } else if (data.startingBalances) {
          // Migrate legacy startingBalances to accounts
          const mappedAccounts = Object.entries(data.startingBalances).map(([name, bal], i) => ({
            id: `legacy-${i}`,
            name,
            category: 'Cash' as AccountCategory, // default fallback
            type: 'Legacy',
            startingBalance: Number(bal)
          }));
          this.accounts.set(mappedAccounts);
        }
      }
    } catch (e) {
      console.error('Failed to load user profile', e);
    }
  }

  // Save User Profile
  async saveUserProfile() {
    const userToken = this.token();
    if (!userToken) return;
    this.isSavingProfile.set(true);
    this.saveProfileStatus.set('');
    try {
      const res = await fetch(this.getApiUrl('/api/user-profile'), {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${userToken}`
        },
        body: JSON.stringify({
          name: this.profileName(),
          age: this.profileAge(),
          income: this.profileIncome(),
          goals: this.milestones(), // keep milestones in sync
          categoryBudgets: this.categoryBudgets(),
          startingBalances: this.startingBalances(),
          accounts: this.accounts(),
          subscriptionTier: this.subscriptionTier(),
          isPremium: this.subscriptionTier() !== 'Free',
          currentTheme: this.currentTheme(),
          layoutDensity: this.layoutDensity(),
          currentLanguage: this.currentLanguage()
        })
      });
      if (res.ok) {
        this.saveProfileStatus.set('Profile and goals updated successfully.');
        setTimeout(() => this.saveProfileStatus.set(''), 4000);
      } else {
        this.saveProfileStatus.set('Failed to save profile.');
      }
    } catch (e) {
      console.error('Failed to save user profile', e);
      this.saveProfileStatus.set('Network error while saving profile.');
    } finally {
      this.isSavingProfile.set(false);
    }
  }

  // Load Categorization Rules
  async loadCategorizationRules() {
    const userToken = this.token();
    if (!userToken) return;
    try {
      const res = await fetch(this.getApiUrl('/api/categorization-rules'), {
        headers: { 'Authorization': `Bearer ${userToken}` }
      });
      if (res.ok) {
        const list = await res.json();
        this.rules.set(list);
      }
    } catch (e) {
      console.error('Failed to load rules', e);
    }
  }

  // Add Categorization Rule
  async addCategorizationRule() {
    const userToken = this.token();
    if (!userToken) return;
    const kw = this.newRuleKeyword().trim();
    const cat = this.newRuleCategory().trim();
    if (!kw || !cat) return;
    this.isSavingRule.set(true);
    try {
      const res = await fetch(this.getApiUrl('/api/categorization-rules'), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${userToken}`
        },
        body: JSON.stringify({ keyword: kw, category: cat })
      });
      if (res.ok) {
        this.newRuleKeyword.set('');
        this.loadCategorizationRules();
      }
    } catch (e) {
      console.error('Failed to add rule', e);
    } finally {
      this.isSavingRule.set(false);
    }
  }

  // Delete Categorization Rule
  async deleteCategorizationRule(id: string) {
    const userToken = this.token();
    if (!userToken) return;
    try {
      const res = await fetch(this.getApiUrl(`/api/categorization-rules/${id}`), {
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${userToken}` }
      });
      if (res.ok) {
        this.loadCategorizationRules();
      }
    } catch (e) {
      console.error('Failed to delete rule', e);
    }
  }

  // Create Manual Transaction
  async addManualTransaction() {
    const userToken = this.token();
    if (!userToken) return;
    const amount = this.txAmount();
    if (!amount || amount <= 0) {
      this.ledgerError.set('Please provide a valid numeric amount.');
      return;
    }
    this.ledgerError.set('');
    try {
      const isTransfer = this.txFlow() === 'Transfer';
      const categoryVal = isTransfer ? '🔄 Transfer' : this.txCategory();
      const subcategoryVal = isTransfer ? `Transfer to ${this.txTransferTo()}` : (this.txSubcategory() || 'General');
      const noteVal = this.txNote() || (isTransfer ? `Transferred ₹${amount} from ${this.txAccount()} to ${this.txTransferTo()}` : `${categoryVal} transaction`);

      const res = await fetch(this.getApiUrl('/api/transactions'), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${userToken}`
        },
        body: JSON.stringify({
          period: new Date(this.txDate()).toISOString(),
          accountSource: this.txAccount(),
          category: categoryVal,
          subcategory: subcategoryVal,
          note: noteVal,
          amount: amount,
          flowDirection: this.txFlow(),
          transferTo: isTransfer ? this.txTransferTo() : undefined,
          receiptImage: this.txReceiptImage() || undefined,
          transactionType: isTransfer ? undefined : this.txType()
        })
      });
      if (res.ok) {
        this.txSubcategory.set('');
        this.txNote.set('');
        this.txAmount.set(null);
        this.txReceiptImage.set('');
        this.loadTransactions();
      } else {
        const data = await res.json() as { error?: string };
        this.ledgerError.set(data.error || 'Failed to record transaction');
      }
    } catch (e: unknown) {
      const err = e as Error;
      this.ledgerError.set(err.message || 'Network error logging transaction');
    }
  }

  // Convert uploaded receipt/photo to Base64 string for persistent storage
  onReceiptFileChange(event: Event) {
    const input = event.target as HTMLInputElement;
    if (input.files && input.files[0]) {
      const file = input.files[0];
      const reader = new FileReader();
      reader.onload = () => {
        this.txReceiptImage.set(reader.result as string);
      };
      reader.readAsDataURL(file);
    }
  }

  // Delete Transaction
  async deleteTransaction(id: string) {
    const userToken = this.token();
    if (!userToken) return;
    try {
      const res = await fetch(this.getApiUrl(`/api/transactions/${id}`), {
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${userToken}` }
      });
      if (res.ok) {
        this.loadTransactions();
      }
    } catch (e) {
      console.error('Failed to delete', e);
    }
  }

  // Administrative seed tool
  async seedSampleData() {
    const userToken = this.token();
    if (!userToken) return;
    try {
      // Seed several mock transactions dynamically
      const samples = [
        { note: 'Dividend payout Reliance', amount: 4500, flowDirection: 'Income', category: '💼 Income', accountSource: 'Savings Account', period: '2026-06-12T09:00:00Z' },
        { note: 'Zomato food order delivery', amount: 620, flowDirection: 'Exp.', category: '🍜 Food', accountSource: 'HDFC Credit Card', period: '2026-06-18T20:30:00Z' },
        { note: 'Monthly Gym Membership', amount: 1500, flowDirection: 'Exp.', category: '🧘🏼 Health', accountSource: 'Cash Account', period: '2026-06-01T08:00:00Z' },
        { note: 'Office Transport Uber Auto', amount: 280, flowDirection: 'Exp.', category: '🚗 Transport', accountSource: 'Cash Account', period: '2026-06-25T11:15:00Z' },
        { note: 'Stock Investment SIP mutual fund', amount: 10000, flowDirection: 'Exp.', category: '📈 Investment', accountSource: 'Savings Account', period: '2026-06-10T10:00:00Z' }
      ];
      for (const sample of samples) {
        await fetch(this.getApiUrl('/api/transactions'), {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${userToken}`
          },
          body: JSON.stringify(sample)
        });
      }
      this.loadTransactions();
    } catch (e) {
      console.error('Failed to seed sample data', e);
    }
  }

  // Administrative clear tool
  async resetDatabase() {
    const userToken = this.token();
    if (!userToken) return;
    try {
      // Delete all user transactions
      for (const tx of this.transactions()) {
        await fetch(this.getApiUrl(`/api/transactions/${tx.id}`), {
          method: 'DELETE',
          headers: { 'Authorization': `Bearer ${userToken}` }
        });
      }
      this.loadTransactions();
    } catch (e) {
      console.error('Failed to reset user database', e);
    }
  }

  // Parse SMS text using server-side Regex Engine
  async handleParseSMS() {
    const sms = this.smsText();
    if (!sms || !sms.trim()) {
      this.smsError.set('Please type or paste an SMS string first.');
      return;
    }
    this.isParsingSMS.set(true);
    this.smsError.set('');
    try {
      const res = await fetch(this.getApiUrl('/api/transactions/parse-sms'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: sms })
      });
      const data = await res.json() as ParsedSMSTransaction;
      if (res.ok) {
        this.txAccount.set(data.account_source);
        this.txCategory.set(data.category);
        this.txSubcategory.set(data.subcategory);
        this.txNote.set(data.note);
        this.txAmount.set(data.amount);
        this.txFlow.set(data.flow_direction);
      } else {
        const errData = data as unknown as { error?: string };
        this.smsError.set(errData.error || 'Failed to parse SMS');
      }
    } catch (e: unknown) {
      const err = e as Error;
      this.smsError.set(err.message || 'SMS parsing connection error');
    } finally {
      this.isParsingSMS.set(false);
    }
  }

  // Paste a selected SMS preset
  applyPreset(text: string) {
    this.smsText.set(text);
    this.smsError.set('');
    this.handleParseSMS();
  }

  // Add and Delete Milestones
  addMilestone() {
    const target = this.newMilestoneTarget().trim();
    const amount = this.newMilestoneAmount() || 0;
    const timeline = this.newMilestoneTimeline().trim() || 'Undated';
    if (!target || amount <= 0) {
      return;
    }
    
    const priority = this.newMilestonePriority();
    const years_left = this.newMilestoneYears() || 1.0;
    const amount_required_today = this.newMilestoneRequiredToday() || amount;
    const amount_available_today = this.newMilestoneAvailableToday() || 0;
    const inflation = this.newMilestoneInflation();
    const step_up = this.newMilestoneStepUp();
    const sip_required = this.newMilestoneSip() || 0;

    const newGoal: Milestone = {
      target,
      amount,
      timeline,
      priority,
      years_left,
      amount_required_today,
      amount_available_today,
      inflation,
      step_up,
      sip_required
    };

    this.milestones.update(list => [...list, newGoal]);
    
    this.newMilestoneTarget.set('');
    this.newMilestoneAmount.set(null);
    this.newMilestoneTimeline.set('');
    this.newMilestonePriority.set(1.0);
    this.newMilestoneYears.set(1.0);
    this.newMilestoneRequiredToday.set(null);
    this.newMilestoneAvailableToday.set(null);
    this.newMilestoneInflation.set(0.05);
    this.newMilestoneStepUp.set(0.05);
    this.newMilestoneSip.set(null);
    
    // Auto-save milestones back to profile goals in DB
    this.saveUserProfile();
  }

  removeMilestone(idx: number) {
    this.milestones.update(list => list.filter((_, i) => i !== idx));
    
    // Auto-save milestones back to profile goals in DB
    this.saveUserProfile();
  }

  // Trigger Fiduciary Gemini AI Diagnostic
  async generateAIDiagnostic() {
    const userToken = this.token();
    if (!userToken) return;
    this.isAnalyzing.set(true);
    this.analysisError.set('');
    this.analysisResult.set(null);

    const payload = {
      netWorthMatrix: {
        assets: this.calculatedSavingsPool(),
        liabilities: this.calculatedLiabilityPool(),
        savings: this.calculatedSavingsPool()
      },
      milestones: this.milestones().map(m => ({
        target: m.target,
        amount: m.amount,
        timeline: m.timeline,
        priority: m.priority || 1.0,
        years_left: m.years_left || 1.0,
        amount_required_today: m.amount_required_today || m.amount || 0,
        amount_available_today: m.amount_available_today || 0,
        inflation: m.inflation || 0.05,
        step_up: m.step_up || 0.05,
        sip_required: m.sip_required || 0
      })),
      burnRates: this.categoryBurnRates().map(b => ({
        category: b.category,
        amount: b.amount
      }))
    };

    try {
      const res = await fetch(this.getApiUrl('/api/advisor/diagnostic'), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${userToken}`
        },
        body: JSON.stringify(payload)
      });
      const data = await res.json() as Record<string, unknown>;
      if (res.ok) {
        const rawProjections = (data['projectionYears'] || data['projection_years'] || []) as Record<string, number>[];
        const rawViability = (data['milestoneViability'] || data['milestone_viability'] || []) as Record<string, unknown>[];
        const rawRecs = (data['recommendations'] || []) as Record<string, string>[];

        const formattedResult: DiagnosticResponse = {
          projectionYears: rawProjections.map((p) => ({
            year: p['year'] || 0,
            estimatedAssets: p['estimatedAssets'] || p['estimated_assets'] || 0,
            estimatedLiabilities: p['estimatedLiabilities'] || p['estimated_liabilities'] || 0,
            netWorth: p['netWorth'] || p['net_worth'] || 0
          })),
          milestoneViability: rawViability.map((m) => ({
            target: (m['target'] as string) || '',
            isViable: m['isViable'] !== undefined ? !!m['isViable'] : !!m['is_viable'],
            inflationAdjustedCost: (m['inflationAdjustedCost'] as number) || (m['inflation_adjusted_cost'] as number) || 0,
            shortfall: (m['shortfall'] as number) !== undefined ? (m['shortfall'] as number) : 0,
            advice: (m['advice'] as string) || ''
          })),
          recommendations: rawRecs.map((r) => ({
            title: r['title'] || '',
            impact: (r['impact'] as 'High' | 'Medium' | 'Low') || 'Medium',
            financialBenefits: r['financialBenefits'] || r['financial_benefits'] || '',
            actionPlan: r['actionPlan'] || r['action_plan'] || ''
          })),
          inflationImpactNote: (data['inflationImpactNote'] as string) || (data['inflation_impact_note'] as string) || ''
        };
        this.analysisResult.set(formattedResult);
      } else {
        this.analysisError.set((data['error'] as string) || 'Gemini advisor analysis failed.');
      }
    } catch (e: unknown) {
      const err = e as Error;
      this.analysisError.set(err.message || 'Advisor connection timeout. Verify key configuration.');
    } finally {
      this.isAnalyzing.set(false);
    }
  }

  updateStartingBalance(key: string, event: Event) {
    const val = +(event.target as HTMLInputElement).value || 0;
    this.startingBalances.update(b => ({ ...b, [key]: val }));
  }

  updateCategoryBudget(key: string, event: Event) {
    const val = +(event.target as HTMLInputElement).value || 0;
    this.categoryBudgets.update(b => ({ ...b, [key]: val }));
  }

  // Account Management
  newAccountName = signal<string>('');
  newAccountCategory = signal<AccountCategory>('Savings');
  newAccountType = signal<string>('Savings');
  newAccountBalance = signal<number>(0);

  addAccount() {
    if (!this.newAccountName().trim()) return;
    const account: Account = {
      id: crypto.randomUUID(),
      name: this.newAccountName(),
      category: this.newAccountCategory(),
      type: this.newAccountType(),
      startingBalance: this.newAccountBalance()
    };
    this.accounts.update(accs => [...accs, account]);
    this.newAccountName.set('');
    this.newAccountBalance.set(0);
  }

  removeAccount(id: string) {
    this.accounts.update(accs => accs.filter(a => a.id !== id));
  }

  updateAccountBalance(id: string, event: Event) {
    const val = +(event.target as HTMLInputElement).value || 0;
    this.accounts.update(accs => accs.map(a => a.id === id ? { ...a, startingBalance: val } : a));
  }


  exportFilteredToCSV() {
    const list = this.filteredTransactions();
    if (list.length === 0) return;

    // Define CSV Headers
    const headers = ['Date', 'Institution', 'Flow', 'Category', 'Subcategory', 'Note', 'Amount (INR)', 'Transfer To'];
    
    // Format rows
    const rows = list.map(tx => [
      tx.period.substring(0, 10),
      `"${tx.accountSource.replace(/"/g, '""')}"`,
      `"${tx.flowDirection}"`,
      `"${tx.category.replace(/"/g, '""')}"`,
      `"${(tx.subcategory || '').replace(/"/g, '""')}"`,
      `"${(tx.note || '').replace(/"/g, '""')}"`,
      tx.amount,
      `"${(tx.transferTo || '').replace(/"/g, '""')}"`
    ]);

    // Construct CSV content
    const csvContent = [headers.join(','), ...rows.map(e => e.join(','))].join('\n');
    
    // Download logic
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', `private_ledger_export_${new Date().toISOString().substring(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  }
}
