import {Injectable, inject, computed} from '@angular/core';
import {WalletApi} from '../core/api/wallet.api';
import {Account} from '../core/models/account';
import {Milestone} from '../core/models/goal';
import {CategoryTree} from '../core/models/portfolio';
import {AuthStore} from '../store/auth.store';
import {WealthStore, DEFAULT_CATEGORIES} from '../store/wealth.store';

export type {CategoryTree};
export {DEFAULT_CATEGORIES};

@Injectable({providedIn: 'root'})
export class WealthService {
  private readonly store = inject(WealthStore);
  private readonly walletApi = inject(WalletApi);
  private readonly authStore = inject(AuthStore);

  readonly isPrivacyModeActive = this.store.isPrivacyModeActive;
  readonly customCategories = this.store.customCategories;
  readonly profileName = this.store.profileName;
  readonly profileAge = this.store.profileAge;
  readonly profileIncome = this.store.profileIncome;
  readonly walletBalance = this.store.walletBalance;
  readonly isSavingProfile = this.store.isSavingProfile;
  readonly saveProfileStatus = this.store.saveProfileStatus;
  readonly subscriptionTier = this.store.subscriptionTier;
  readonly isPremium = this.store.isPremium;
  readonly profileLoaded = this.store.profileLoaded;
  readonly profileOnboarded = this.store.profileOnboarded;
  readonly accounts = this.store.accounts;
  readonly milestones = this.store.milestones;
  readonly retirementAge = this.store.retirementAge;
  readonly lifeExpectancy = this.store.lifeExpectancy;
  readonly postRetirementMonthlyExp = this.store.postRetirementMonthlyExp;
  readonly expectedInflationRate = this.store.expectedInflationRate;
  readonly postRetirementReturnRate = this.store.postRetirementReturnRate;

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
      return Math.round(-Math.max(0, outstanding));
    }

    return startVal;
  }

  readonly computedAccounts = computed(() =>
    this.accounts().map(a => ({
      ...a,
      startingBalance: this.getAccountCurrentValue(a),
    }))
  );

  readonly assetsList = computed(() => this.accounts().filter(a => a.category !== 'Liabilities'));
  readonly liabilitiesList = computed(() => this.accounts().filter(a => a.category === 'Liabilities'));

  readonly totalAssetsValue = computed(() =>
    this.assetsList().reduce((sum, a) => sum + Math.max(0, Number(a.startingBalance)), 0)
  );

  readonly totalLiabilitiesValue = computed(() =>
    this.liabilitiesList().reduce((sum, a) => sum + Math.abs(Number(a.startingBalance)), 0)
  );

  readonly netWorthValue = computed(() => this.totalAssetsValue() - this.totalLiabilitiesValue());

  readonly allocationMatrix = computed(() => {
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
    return {realEstate, domesticEquity, usEquity, debt, gold, crypto, misc};
  });

  readonly investRealEstate = computed(() => this.allocationMatrix().realEstate);
  readonly investDomesticEquity = computed(() => this.allocationMatrix().domesticEquity);
  readonly investUsEquity = computed(() => this.allocationMatrix().usEquity);
  readonly investDebt = computed(() => this.allocationMatrix().debt);
  readonly investGold = computed(() => this.allocationMatrix().gold);
  readonly investCrypto = computed(() => this.allocationMatrix().crypto);
  readonly investMisc = computed(() => this.allocationMatrix().misc);

  readonly totalInvestedNetWorth = computed(() =>
    this.investRealEstate() + this.investDomesticEquity() + this.investUsEquity() +
    this.investDebt() + this.investGold() + this.investCrypto() + this.investMisc()
  );

  setSubscriptionTier(tier: 'Free' | 'Plus' | 'Pro'): void {
    this.subscriptionTier.set(tier);
    void this.saveUserProfile();
  }

  async loadUserProfile(): Promise<void> {
    if (!this.authStore.token()) return;
    try {
      const data = await this.walletApi.getProfile();
      this.profileName.set(data.name || '');
      this.profileAge.set(data.age || null);
      this.profileIncome.set(data.income || null);
      this.walletBalance.set(Number(data.wallet_balance) || 0);

      if (data.goals && Array.isArray(data.goals)) {
        this.milestones.set(data.goals as Milestone[]);
      }
      if (data.accounts) {
        this.accounts.set(data.accounts);
      }
      this.profileOnboarded.set(data.is_onboarded || false);
      if (data.custom_categories && typeof data.custom_categories === 'object' && Object.keys(data.custom_categories).length > 0) {
        this.customCategories.set(data.custom_categories);
      } else {
        this.customCategories.set(structuredClone(DEFAULT_CATEGORIES));
      }
      const tier = data.subscriptionTier || (data.isPremium ? 'Pro' : 'Free');
      this.subscriptionTier.set(tier);
      this.profileLoaded.set(true);
    } catch (e) {
      console.error('Failed to load profile in WealthService', e);
    }
  }

  async saveUserProfile(additionalData: Record<string, unknown> = {}): Promise<void> {
    if (!this.authStore.token()) return;
    this.isSavingProfile.set(true);
    this.saveProfileStatus.set('');
    try {
      await this.walletApi.saveProfile({
        name: this.profileName(),
        age: this.profileAge(),
        income: this.profileIncome(),
        goals: this.milestones(),
        accounts: this.accounts(),
        subscriptionTier: this.subscriptionTier(),
        isPremium: this.subscriptionTier() !== 'Free',
        is_onboarded: this.profileOnboarded(),
        custom_categories: this.customCategories(),
        ...additionalData,
      });
      this.saveProfileStatus.set('Profile updated successfully.');
      setTimeout(() => this.saveProfileStatus.set(''), 4000);
    } catch (e) {
      console.error('Failed to save profile in WealthService', e);
      this.saveProfileStatus.set('Network error while saving profile.');
    } finally {
      this.isSavingProfile.set(false);
    }
  }
}
