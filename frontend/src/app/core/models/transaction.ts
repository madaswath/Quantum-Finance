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

export interface CategorizationRule {
  id?: string;
  keyword: string;
  category: string;
}
