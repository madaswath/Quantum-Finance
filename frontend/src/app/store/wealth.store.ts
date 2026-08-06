import {Injectable, signal, computed} from '@angular/core';
import {Account} from '../core/models/account';
import {Milestone} from '../core/models/goal';
import {CategoryTree} from '../core/models/portfolio';

export const DEFAULT_CATEGORIES: CategoryTree = {
  income: {
    'Salary': ['Primary Salary'],
    'Other Inflows': ['Reimbursements', 'Refunds & Misc'],
  },
  expense: {
    'Health': ['Hospital Expenses', 'General Healthcare', 'Pharmacy / Medicines'],
    'Social Life': ['General Social & Outings', 'Family Events & Personal', 'Vacations & Trips'],
    'Household': ['Rent', 'Groceries', 'Home Utilities', 'Maintenance', 'Vegetables & Fruits', 'Mobile / DTH Recharges', 'Housekeeping', 'Digital Subscriptions'],
    'Standard / Loans': ['Loan EMI', 'Family Fixed Expenses', 'Outstation Travel'],
    'Transport': ['Car Maintenance & Service', 'Car Running Costs / Fuel', 'Bus & Train Tickets', 'Cab & Auto Fares', 'Toll Fees'],
    'Food': ['Dinner', 'Snacks & Beverages', 'Lunch', 'Breakfast', 'Eating Out'],
    'Apparel': ['Fashion & Apparel', 'Clothing', 'Footwear / Shoes'],
  },
  assets: {
    'FD & RD': ['Fixed Deposit', 'Recurring Deposit'],
    'Receivables & Loans': ['Personal Loans Given'],
    'Alternative Investments': ['Chit Funds'],
    'Cash & Bank': ['Post Office Savings', 'Savings Account', 'Physical Cash'],
  },
  liabilities: {
    'Loans & Borrowings': ['Auto Loan', 'Personal Loan', 'Jewel Loan'],
    'Credit Cards & Wallets': ['Credit Card', 'Digital Wallet / Card'],
  },
};

const DEFAULT_ACCOUNTS: Account[] = [
  {id: '1', name: 'Cash', category: 'Cash', type: 'Cash', startingBalance: 15000},
  {id: '2', name: 'ICICI Savings', category: 'Savings', type: 'Savings', startingBalance: 125000},
  {id: '3', name: 'SBI Savings', category: 'Savings', type: 'Savings', startingBalance: 45000},
  {id: '4', name: 'HDFC Fixed Deposit', category: 'Investments', type: 'FD', startingBalance: 250000},
  {id: '5', name: 'ICICI Recurring Deposit', category: 'Investments', type: 'RD', startingBalance: 60000},
  {id: '6', name: 'LIC Term Insurance', category: 'Investments', type: 'Insurance', startingBalance: 150000},
  {id: '7', name: 'HDFC Credit Card', category: 'Liabilities', type: 'Credit Card', startingBalance: -8500},
  {id: '8', name: 'SBI Home Loan', category: 'Liabilities', type: 'Loan', startingBalance: 1500000},
  {id: '9', name: 'Car Loan', category: 'Liabilities', type: 'Loan', startingBalance: 320000},
];

const DEFAULT_MILESTONES: Milestone[] = [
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
    sip_required: 15000,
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
    sip_required: 10000,
  },
];

@Injectable({providedIn: 'root'})
export class WealthStore {
  readonly isPrivacyModeActive = signal(false);
  readonly customCategories = signal<CategoryTree>(structuredClone(DEFAULT_CATEGORIES));

  readonly profileName = signal('');
  readonly profileAge = signal<number | null>(null);
  readonly profileIncome = signal<number | null>(null);
  readonly walletBalance = signal(0);
  readonly isSavingProfile = signal(false);
  readonly saveProfileStatus = signal('');
  readonly subscriptionTier = signal<'Free' | 'Plus' | 'Pro'>('Free');
  readonly isPremium = computed(() => this.subscriptionTier() !== 'Free');
  readonly profileLoaded = signal(false);
  readonly profileOnboarded = signal(false);

  readonly accounts = signal<Account[]>([...DEFAULT_ACCOUNTS]);
  readonly milestones = signal<Milestone[]>([...DEFAULT_MILESTONES]);

  readonly retirementAge = signal(55);
  readonly lifeExpectancy = signal(85);
  readonly postRetirementMonthlyExp = signal(80000);
  readonly expectedInflationRate = signal(0.06);
  readonly postRetirementReturnRate = signal(0.08);
}
