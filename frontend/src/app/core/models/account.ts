export type AccountCategory = 'Savings' | 'Cash' | 'Card' | 'Investments' | 'Liabilities';

export interface Account {
  id: string;
  name: string;
  category: AccountCategory;
  type: string;
  startingBalance: number;
  startDate?: string;
  purchasePrice?: number;
  units?: number;
  interestRate?: number;
  currentPrice?: number;
  investmentType?: string;
  tenureMonths?: number;
}
