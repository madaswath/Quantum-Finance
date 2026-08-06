import {Account} from './account';

export interface CategoryTree {
  income: Record<string, string[]>;
  expense: Record<string, string[]>;
  assets: Record<string, string[]>;
  liabilities: Record<string, string[]>;
}

export interface UserProfilePayload {
  name: string;
  age: number | null;
  income: number | null;
  goals: unknown[];
  accounts: Account[];
  subscriptionTier: 'Free' | 'Plus' | 'Pro';
  isPremium: boolean;
  is_onboarded: boolean;
  custom_categories: CategoryTree;
}

export interface UserProfileResponse {
  name: string;
  age: number | null;
  income: number | null;
  goals: unknown[];
  accounts: Account[];
  subscriptionTier: 'Free' | 'Plus' | 'Pro';
  isPremium?: boolean;
  is_onboarded: boolean;
  custom_categories: CategoryTree;
  wallet_balance?: number;
}
