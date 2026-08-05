import {Injectable, signal, computed, inject} from '@angular/core';
import {AuthService} from './auth.service';
import {Account, Milestone, ProjectionYear, MilestoneViability, Recommendation} from '../app';

export interface CategoryTree {
  income: { [major: string]: string[] };
  expense: { [major: string]: string[] };
  assets: { [major: string]: string[] };
  liabilities: { [major: string]: string[] };
}

export const DEFAULT_CATEGORIES: CategoryTree = {
  income: {
    'Salary': ['Primary Salary'],
    'Other Inflows': ['Reimbursements', 'Refunds & Misc']
  },
  expense: {
    'Health': ['Hospital Expenses', 'General Healthcare', 'Pharmacy / Medicines'],
    'Social Life': ['General Social & Outings', 'Family Events & Personal', 'Vacations & Trips'],
    'Household': ['Rent', 'Groceries', 'Home Utilities', 'Maintenance', 'Vegetables & Fruits', 'Mobile / DTH Recharges', 'Housekeeping', 'Digital Subscriptions'],
    'Standard / Loans': ['Loan EMI', 'Family Fixed Expenses', 'Outstation Travel'],
    'Transport': ['Car Maintenance & Service', 'Car Running Costs / Fuel', 'Bus & Train Tickets', 'Cab & Auto Fares', 'Toll Fees'],
    'Food': ['Dinner', 'Snacks & Beverages', 'Lunch', 'Breakfast', 'Eating Out'],
    'Apparel': ['Fashion & Apparel', 'Clothing', 'Footwear / Shoes']
  },
  assets: {
    'FD & RD': ['Fixed Deposit', 'Recurring Deposit'],
    'Receivables & Loans': ['Personal Loans Given'],
    'Alternative Investments': ['Chit Funds'],
    'Cash & Bank': ['Post Office Savings', 'Savings Account', 'Physical Cash']
  },
  liabilities: {
    'Loans & Borrowings': ['Auto Loan', 'Personal Loan', 'Jewel Loan'],
    'Credit Cards & Wallets': ['Credit Card', 'Digital Wallet / Card']
  }
};

@Injectable({
  providedIn: 'root'
})
export class WealthService {
  private authService = inject(AuthService);
  isPrivacyModeActive = signal<boolean>(false);

  // Custom Categories tree state
  customCategories = signal<CategoryTree>(JSON.parse(JSON.stringify(DEFAULT_CATEGORIES)));

  // Profile data
  profileName = signal<string>('');
  profileAge = signal<number | null>(null);
  profileIncome = signal<number | null>(null);
  walletBalance = signal<number>(0);
  isSavingProfile = signal<boolean>(false);
  saveProfileStatus = signal<string>('');
  
  subscriptionTier = signal<'Free' | 'Plus' | 'Pro'>('Free');
  isPremium = computed(() => this.subscriptionTier() !== 'Free');
  profileLoaded = signal<boolean>(false);
  profileOnboarded = signal<boolean>(false);

  setSubscriptionTier(tier: 'Free' | 'Plus' | 'Pro') {
    this.subscriptionTier.set(tier);
    this.saveUserProfile();
  }


  // Accounts state
  accounts = signal<Account[]>([
    { id: '1', name: 'Cash', category: 'Cash', type: 'Cash', startingBalance: 15000 },
    { id: '2', name: 'ICICI Savings', category: 'Savings', type: 'Savings', startingBalance: 125000 },
    { id: '3', name: 'SBI Savings', category: 'Savings', type: 'Savings', startingBalance: 45000 },
    { id: '4', name: 'HDFC Fixed Deposit', category: 'Investments', type: 'FD', startingBalance: 250000 },
    { id: '5', name: 'ICICI Recurring Deposit', category: 'Investments', type: 'RD', startingBalance: 60000 },
    { id: '6', name: 'LIC Term Insurance', category: 'Investments', type: 'Insurance', startingBalance: 150000 },
    { id: '7', name: 'HDFC Credit Card', category: 'Liabilities', type: 'Credit Card', startingBalance: -8500 },
    { id: '8', name: 'SBI Home Loan', category: 'Liabilities', type: 'Loan', startingBalance: 1500000 },
    { id: '9', name: 'Car Loan', category: 'Liabilities', type: 'Loan', startingBalance: 320000 }
  ]);

  getAccountCurrentValue(acc: Account): number {
    const startVal = acc.startingBalance;
    if (!acc.investmentType || acc.investmentType === 'general') {
      return startVal;
    }

    const start = acc.startDate ? new Date(acc.startDate) : new Date();
    const now = new Date();
    const elapsedMonths = Math.max(0, (now.getFullYear() - start.getFullYear()) * 12 + now.getMonth() - start.getMonth());
    const rate = (acc.interestRate || 0) / 100;

    if (acc.investmentType === 'stocks' || acc.investmentType === 'mutualfund') {
      const units = acc.units || 0;
      const price = acc.currentPrice ?? acc.purchasePrice ?? 0;
      return units * price;
    }

    if (acc.investmentType === 'ulip' || acc.investmentType === 'chit') {
      if (rate > 0 && elapsedMonths > 0) {
        return Math.round(startVal * Math.pow(1 + rate / 12, elapsedMonths));
      }
      return startVal;
    }

    if (acc.investmentType === 'loan') {
      const tenure = acc.tenureMonths || 36;
      if (elapsedMonths >= tenure) {
        return 0;
      }
      const r = rate / 12;
      if (r === 0) {
        return Math.max(0, startVal - (startVal / tenure) * elapsedMonths);
      }
      const p = elapsedMonths;
      const outstanding = startVal * (Math.pow(1 + r, tenure) - Math.pow(1 + r, p)) / (Math.pow(1 + r, tenure) - 1);
      // Loans are stored as negative numbers in our system representing liability debt
      return Math.round(-Math.max(0, outstanding));
    }

    return startVal;
  }

  computedAccounts = computed(() => {
    return this.accounts().map(a => ({
      ...a,
      startingBalance: this.getAccountCurrentValue(a)
    }));
  });

  // Milestones/Goals state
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

  // Assets and liabilities breakdown
  assetsList = computed(() => this.accounts().filter(a => a.category !== 'Liabilities'));
  liabilitiesList = computed(() => this.accounts().filter(a => a.category === 'Liabilities'));

  totalAssetsValue = computed(() => {
    return this.assetsList().reduce((sum, a) => sum + Math.max(0, Number(a.startingBalance)), 0);
  });

  totalLiabilitiesValue = computed(() => {
    return this.liabilitiesList().reduce((sum, a) => sum + Math.abs(Number(a.startingBalance)), 0);
  });

  netWorthValue = computed(() => {
    return this.totalAssetsValue() - this.totalLiabilitiesValue();
  });

  // FIRE Inputs
  retirementAge = signal<number>(55);
  lifeExpectancy = signal<number>(85);
  postRetirementMonthlyExp = signal<number>(80000);
  expectedInflationRate = signal<number>(0.06);
  postRetirementReturnRate = signal<number>(0.08);

  allocationMatrix = computed(() => {
    const list = this.computedAccounts();
    let realEstate = 0;
    let domesticEquity = 0;
    let usEquity = 0;
    let debt = 0;
    let gold = 0;
    let crypto = 0;
    let misc = 0;

    for (const a of list) {
      const type = (a.type || '').toLowerCase();
      const cat = (a.category || '').toLowerCase();
      const name = (a.name || '').toLowerCase();

      if (type.includes('real estate') || type.includes('property') || type.includes('reit')) {
        realEstate += Math.max(0, a.startingBalance);
      } else if (type.includes('stocks') || type.includes('equity') || type.includes('mutualfund') || type.includes('holding') || name.includes('holding') || type.includes('mutual fund')) {
        if (name.includes('us') || type.includes('us')) {
          usEquity += Math.max(0, a.startingBalance);
        } else {
          domesticEquity += Math.max(0, a.startingBalance);
        }
      } else if (cat.includes('savings') || type.includes('fd') || type.includes('rd') || type.includes('debt') || type.includes('retirement') || type.includes('pf') || cat.includes('cash') || type.includes('cash')) {
        debt += Math.max(0, a.startingBalance);
      } else if (type.includes('gold') || name.includes('gold') || type.includes('commodity')) {
        gold += Math.max(0, a.startingBalance);
      } else if (type.includes('crypto') || name.includes('crypto') || type.includes('bitcoin')) {
        crypto += Math.max(0, a.startingBalance);
      } else {
        misc += Math.max(0, a.startingBalance);
      }
    }
    return { realEstate, domesticEquity, usEquity, debt, gold, crypto, misc };
  });

  investRealEstate = computed(() => this.allocationMatrix().realEstate);
  investDomesticEquity = computed(() => this.allocationMatrix().domesticEquity);
  investUsEquity = computed(() => this.allocationMatrix().usEquity);
  investDebt = computed(() => this.allocationMatrix().debt);
  investGold = computed(() => this.allocationMatrix().gold);
  investCrypto = computed(() => this.allocationMatrix().crypto);
  investMisc = computed(() => this.allocationMatrix().misc);

  totalInvestedNetWorth = computed(() => {
    return this.investRealEstate() + this.investDomesticEquity() + this.investUsEquity() + this.investDebt() + this.investGold() + this.investCrypto() + this.investMisc();
  });


  async loadUserProfile() {
    const token = this.authService.token();
    if (!token) return;
    try {
      const res = await fetch(this.authService.getApiUrl('/api/user-profile'), {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        this.profileName.set(data.name || '');
        this.profileAge.set(data.age || null);
        this.profileIncome.set(data.income || null);
        this.walletBalance.set(Number(data.wallet_balance) || 0);
        
        if (data.goals && Array.isArray(data.goals)) {
          this.milestones.set(data.goals);
        }
        if (data.accounts) {
          this.accounts.set(data.accounts);
        }
        this.profileOnboarded.set(data.is_onboarded || false);
        if (data.custom_categories && typeof data.custom_categories === 'object' && Object.keys(data.custom_categories).length > 0) {
          this.customCategories.set(data.custom_categories);
        } else {
          this.customCategories.set(JSON.parse(JSON.stringify(DEFAULT_CATEGORIES)));
        }
        const tier = data.subscriptionTier || (data.isPremium ? 'Pro' : 'Free');
        this.subscriptionTier.set(tier);
        this.profileLoaded.set(true);
      } else if (res.status === 401 || res.status === 403) {
        this.authService.logout();
      }
    } catch (e) {
      console.error('Failed to load profile in WealthService', e);
    }
  }

  async saveUserProfile(additionalData: Record<string, any> = {}) {
    const token = this.authService.token();
    if (!token) return;
    this.isSavingProfile.set(true);
    this.saveProfileStatus.set('');
    try {
      const res = await fetch(this.authService.getApiUrl('/api/user-profile'), {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          name: this.profileName(),
          age: this.profileAge(),
          income: this.profileIncome(),
          goals: this.milestones(),
          accounts: this.accounts(),
          subscriptionTier: this.subscriptionTier(),
          isPremium: this.subscriptionTier() !== 'Free',
          is_onboarded: this.profileOnboarded(),
          custom_categories: this.customCategories(),
          ...additionalData
        })
      });
      if (res.ok) {
        this.saveProfileStatus.set('Profile updated successfully.');
        setTimeout(() => this.saveProfileStatus.set(''), 4000);
      } else {
        this.saveProfileStatus.set('Failed to save profile.');
      }
    } catch (e) {
      console.error('Failed to save profile in WealthService', e);
      this.saveProfileStatus.set('Network error while saving profile.');
    } finally {
      this.isSavingProfile.set(false);
    }
  }
}
