// --- PocketFi financial taxonomy (categories → grouped subcategories) ---

import { resolveTransferCounterparty } from './transactionType'

export type TaxonomyGroup = {
  label: string
  items: string[]
}

export type ExpenseCategoryDef = {
  label: string
  description: string
  groups: TaxonomyGroup[]
}

export type AssetCategoryDef = {
  label: string
  icon: string
  description: string
  groups: TaxonomyGroup[]
}

const flattenGroups = (groups: TaxonomyGroup[]): string[] =>
  groups.flatMap((group) => group.items)

// --- INCOME ---

export const INCOME_TAXONOMY: Record<string, { label: string; groups: TaxonomyGroup[] }> = {
  Earned: {
    label: 'Earned Income',
    groups: [
      { label: 'Primary', items: ['Salary', 'Bonus & Incentives'] },
      { label: 'Professional', items: ['Business Income', 'Freelance / Consulting'] },
    ],
  },
  Investment: {
    label: 'Investment Income',
    groups: [
      { label: 'Market', items: ['Dividends', 'Interest Income', 'Capital Gains'] },
      { label: 'Property', items: ['Rental Income'] },
    ],
  },
  Other: {
    label: 'Other Income',
    groups: [
      { label: 'Adjustments', items: ['Refunds & Cashbacks', 'Gifts & Allowances'] },
      { label: 'Fallback', items: ['Other Income'] },
    ],
  },
}

/** Flat list for filters and simple dropdowns */
export const INCOME_CATEGORIES = flattenGroups(
  Object.values(INCOME_TAXONOMY).flatMap((cat) => cat.groups),
)

// --- EXPENSE ---

export const EXPENSE_TAXONOMY: Record<string, ExpenseCategoryDef> = {
  Food: {
    label: 'Food & Dining',
    description: 'Prepared meals, delivery, and dining out',
    groups: [
      {
        label: 'Meals',
        items: ['Restaurant Dining', 'Food Delivery', 'Cafes & Snacks', 'Office / Work Meals'],
      },
    ],
  },
  Groceries: {
    label: 'Groceries & Essentials',
    description: 'Home groceries and daily essentials',
    groups: [
      {
        label: 'Groceries',
        items: ['Supermarket Groceries', 'Milk & Dairy', 'Fruits & Vegetables', 'Household Staples'],
      },
    ],
  },
  Housing: {
    label: 'Housing & Utilities',
    description: 'Rent, utilities, and home services',
    groups: [
      { label: 'Housing', items: ['Rent / Mortgage', 'Society Maintenance', 'Home Repairs'] },
      { label: 'Utilities', items: ['Electricity', 'Water & Gas', 'Internet & Broadband', 'Mobile & DTH'] },
      { label: 'Services', items: ['Maid & Domestic Help', 'Pest Control & Cleaning'] },
    ],
  },
  Health: {
    label: 'Health & Medical',
    description: 'Medical care and wellness',
    groups: [
      { label: 'Care', items: ['Doctor Consultation', 'Medicines & Pharmacy', 'Diagnostics & Lab Tests', 'Hospital & Procedures'] },
      { label: 'Coverage & Fitness', items: ['Health Insurance Premium', 'Fitness & Gym'] },
    ],
  },
  Shopping: {
    label: 'Shopping & Personal',
    description: 'Retail and personal purchases',
    groups: [
      {
        label: 'Retail',
        items: ['Clothing & Footwear', 'Electronics & Gadgets', 'Home & Appliances', 'Personal Care & Beauty', 'Online Marketplace'],
      },
    ],
  },
  Travel: {
    label: 'Travel & Transport',
    description: 'Commute and travel',
    groups: [
      { label: 'Daily Commute', items: ['Fuel & Charging', 'Cab & Ride Share', 'Public Transport', 'Parking & Toll'] },
      { label: 'Trips', items: ['Flights', 'Trains & Bus', 'Hotels & Stay'] },
      { label: 'Vehicle', items: ['Vehicle Service & Maintenance'] },
    ],
  },
  Bills: {
    label: 'Bills & Subscriptions',
    description: 'Recurring bills and subscriptions',
    groups: [
      { label: 'Payments', items: ['Credit Card Bill', 'Insurance Premium (Non-Health)', 'Taxes & Government Fees'] },
      { label: 'Subscriptions', items: ['OTT & Streaming', 'Software & Cloud', 'Memberships'] },
    ],
  },
  Education: {
    label: 'Education & Learning',
    description: 'Schooling and skill development',
    groups: [
      { label: 'Academic', items: ['School & Tuition', 'Books & Stationery', 'Coaching & Exams'] },
      { label: 'Professional', items: ['Courses & Certifications'] },
    ],
  },
  Investments: {
    label: 'Investments & Savings',
    description: 'Outbound investments and savings transfers',
    groups: [
      { label: 'Market', items: ['Mutual Fund SIP', 'Stock & ETF Purchase'] },
      { label: 'Deposits', items: ['Fixed Deposit (FD)', 'Recurring Deposit (RD)', 'PPF / NPS / EPF'] },
      { label: 'Transfers', items: ['Family Transfer', 'Wallet Top-up'] },
    ],
  },
  Social: {
    label: 'Entertainment & Social',
    description: 'Leisure, events, and social spending',
    groups: [
      { label: 'Leisure', items: ['Movies & Events', 'Outings & Recreation', 'Hobbies & Clubs'] },
      { label: 'Gifting', items: ['Gifts & Celebrations'] },
    ],
  },
  Misc: {
    label: 'Miscellaneous',
    description: 'Other or uncategorized spending',
    groups: [
      { label: 'Other', items: ['Cash Withdrawal', 'Charity & Donations', 'Bank Charges & Fees', 'Uncategorized Expense'] },
    ],
  },
}

// --- ASSETS ---

export const ALL_ASSET_CATEGORIES: Record<string, AssetCategoryDef> = {
  Equity: {
    label: 'Equity',
    icon: 'TrendingUp',
    description: 'Market-linked equity holdings',
    groups: [
      { label: 'Listed', items: ['Direct Stock / Shares', 'Equity Mutual Funds', 'Index Funds & Equity ETFs', 'ELSS Tax Saver Funds'] },
      { label: 'Private', items: ['Unlisted / Pre-IPO Equity', 'ESOPs / RSUs', 'Angel / Startup Equity', 'PMS / AIF Equity'] },
    ],
  },
  Debt: {
    label: 'Debt & Fixed Income',
    icon: 'Landmark',
    description: 'Fixed income and government savings',
    groups: [
      { label: 'Bank Deposits', items: ['Bank FD', 'Bank / Post Office RD', 'High-Yield Savings'] },
      { label: 'Retirement & Govt Schemes', items: ['PPF', 'EPF / VPF', 'NPS (Tier I & II)', 'SSY', 'SCSS', 'NSC / KVP'] },
      { label: 'Market Debt', items: ['Debt Mutual Funds', 'Corporate Bonds & NCDs', 'Government Securities', 'Sovereign Gold Bonds (Yield)'] },
      { label: 'Alternative Lending', items: ['RBI Floating Rate Bonds', 'P2P Lending', 'Invoice Discounting'] },
    ],
  },
  'Real Estate': {
    label: 'Real Estate',
    icon: 'Home',
    description: 'Property and REIT exposure',
    groups: [
      { label: 'Physical', items: ['Residential Property', 'Commercial Property', 'Land / Plot'] },
      { label: 'Structured', items: ['REITs', 'Fractional Real Estate'] },
    ],
  },
  Commodities: {
    label: 'Commodities',
    icon: 'Coins',
    description: 'Gold, silver, and commodities',
    groups: [
      { label: 'Physical', items: ['Physical Gold', 'Physical Silver'] },
      { label: 'Paper', items: ['Gold ETF / Fund', 'Silver ETF / Fund'] },
    ],
  },
  'Cash & Savings': {
    label: 'Cash & Savings',
    icon: 'Wallet',
    description: 'Liquid cash and bank balances',
    groups: [
      { label: 'Banking', items: ['Savings Bank Account', 'Current Bank Account', 'Digital Wallets'] },
      { label: 'Cash', items: ['Cash in Hand'] },
    ],
  },
  Crypto: {
    label: 'Crypto & Digital Assets',
    icon: 'Bitcoin',
    description: 'Digital assets and tokens',
    groups: [
      { label: 'Tokens', items: ['Bitcoin & Major Crypto', 'Altcoins & Utility Tokens', 'Staking & Yield'] },
      { label: 'Collectibles', items: ['NFTs & Digital Collectibles'] },
    ],
  },
  Alternatives: {
    label: 'Alternatives',
    icon: 'Layers',
    description: 'Collectibles and private assets',
    groups: [
      { label: 'Passion Assets', items: ['Art & Antiques', 'Luxury Watches', 'Collectibles'] },
      { label: 'Private Markets', items: ['Private Equity / VC Funds', 'Equipment Leasing'] },
    ],
  },
  Other: {
    label: 'Other Assets',
    icon: 'Plus',
    description: 'Deposits and receivables',
    groups: [
      { label: 'Receivables', items: ['Security Deposits', 'Money Lent to Others'] },
    ],
  },
}

export const COMMON_ASSET_TYPES = [
  { name: 'Direct Stock', icon: 'TrendingUp', category: 'Equity' },
  { name: 'Equity Mutual Fund', icon: 'PieChart', category: 'Equity' },
  { name: 'Physical Gold', icon: 'Coins', category: 'Commodities' },
  { name: 'Savings Account', icon: 'Wallet', category: 'Cash & Savings' },
  { name: 'Bank FD', icon: 'Landmark', category: 'Debt' },
  { name: 'Residential Property', icon: 'Home', category: 'Real Estate' },
  { name: 'EPF / VPF', icon: 'Briefcase', category: 'Debt' },
  { name: 'PPF', icon: 'ShieldCheck', category: 'Debt' },
]

export const COMMON_LIABILITY_TYPES = [
  { name: 'Home Loan', icon: 'Home', type: 'home_loan' },
  { name: 'Vehicle Loan', icon: 'Car', type: 'car_loan' },
  { name: 'Personal Loan', icon: 'User', type: 'personal_loan' },
  { name: 'Education Loan', icon: 'GraduationCap', type: 'education_loan' },
  { name: 'Credit Card', icon: 'CreditCard', type: 'credit_card' },
  { name: 'Gold Loan', icon: 'Coins', type: 'gold_loan' },
  { name: 'Business Loan', icon: 'Briefcase', type: 'business_loan' },
  { name: 'Friends / Family', icon: 'Users', type: 'friend_loan' },
  { name: 'Other', icon: 'MoreHorizontal', type: 'other' },
]

// --- Legacy label mapping (existing DB / CSV rows) ---

export const EXPENSE_CATEGORY_ALIASES: Record<string, string> = {
  'Household & Utilities': 'Housing & Utilities',
  'Shopping & Clothes': 'Shopping & Personal',
  'Social Life & Entertainment': 'Entertainment & Social',
  'Bills & Utilities': 'Bills & Subscriptions',
  Investments: 'Investments & Savings',
  General: 'Miscellaneous',
  Food: 'Food & Dining',
  Household: 'Housing & Utilities',
  Health: 'Health & Medical',
  Shopping: 'Shopping & Personal',
  Travel: 'Travel & Transport',
  Bills: 'Bills & Subscriptions',
  Education: 'Education & Learning',
  Social: 'Entertainment & Social',
  Misc: 'Miscellaneous',
  Income: 'Other Income',
}

export const EXPENSE_SUBCATEGORY_ALIASES: Record<string, string> = {
  'Groceries & Vegetables': 'Supermarket Groceries',
  Groceries: 'Supermarket Groceries',
  'Vegetables & Milk': 'Fruits & Vegetables',
  'Snacks & Tea': 'Cafes & Snacks',
  Breakfast: 'Restaurant Dining',
  Lunch: 'Restaurant Dining',
  Dinner: 'Restaurant Dining',
  'Eating out & Swiggy': 'Food Delivery',
  'Electricity & Water': 'Electricity',
  'Internet & Mobile': 'Internet & Broadband',
  'Maid & Maintenance': 'Maid & Domestic Help',
  'Hospital & Dressing': 'Hospital & Procedures',
  'Medicines & Huggies': 'Medicines & Pharmacy',
  'Apparel & Shoes': 'Clothing & Footwear',
  'Electronics & Gadgets': 'Electronics & Gadgets',
  'Home Appliances': 'Home & Appliances',
  'Personal Care': 'Personal Care & Beauty',
  'Online Shopping': 'Online Marketplace',
  'Fuel & Petrol': 'Fuel & Charging',
  'Cab & Auto': 'Cab & Ride Share',
  'Flight & Train': 'Flights',
  'Vehicle Maintenance': 'Vehicle Service & Maintenance',
  'Mobile Recharge': 'Mobile & DTH',
  'OTT Subscriptions': 'OTT & Streaming',
  'Credit Card Bill': 'Credit Card Bill',
  'Insurance Premium': 'Insurance Premium (Non-Health)',
  'Taxes & Fees': 'Taxes & Government Fees',
  'Tuition & School': 'School & Tuition',
  'Stock Purchase': 'Stock & ETF Purchase',
  'Mutual Fund SIP': 'Mutual Fund SIP',
  'Fixed Deposit (FD)': 'Fixed Deposit (FD)',
  'Recurring Deposit (RD)': 'Recurring Deposit (RD)',
  'PPF / NPS': 'PPF / NPS / EPF',
  'Movies & Events': 'Movies & Events',
  'Outings & Drinks': 'Outings & Recreation',
  'Flowers & Others': 'Gifts & Celebrations',
  'Transfers to Family': 'Family Transfer',
  'Uncategorized Expense': 'Uncategorized Expense',
  'Business / Freelance': 'Freelance / Consulting',
}

export const INCOME_CATEGORY_ALIASES: Record<string, string> = {
  'Business / Freelance': 'Freelance / Consulting',
  'Business Income': 'Business Income',
}

// --- Helpers ---

export const getExpenseCategoryKeys = (): string[] => Object.keys(EXPENSE_TAXONOMY)

export const getExpenseCategoryLabel = (key: string): string =>
  EXPENSE_TAXONOMY[key]?.label || EXPENSE_CATEGORY_ALIASES[key] || key

export const resolveExpenseCategoryKey = (labelOrKey: string): string => {
  const raw = (labelOrKey || '').trim()
  if (!raw) return 'Misc'
  if (EXPENSE_TAXONOMY[raw]) return raw
  const aliasLabel = EXPENSE_CATEGORY_ALIASES[raw] || raw
  const match = Object.entries(EXPENSE_TAXONOMY).find(([, def]) => def.label === aliasLabel)
  return match?.[0] || 'Misc'
}

export const getExpenseSubcategoryGroups = (key: string): TaxonomyGroup[] =>
  EXPENSE_TAXONOMY[key]?.groups || EXPENSE_TAXONOMY.Misc.groups

export const getExpenseSubcategories = (key: string): string[] =>
  flattenGroups(getExpenseSubcategoryGroups(key))

export const getAllExpenseSubcategories = (): string[] =>
  flattenGroups(Object.values(EXPENSE_TAXONOMY).flatMap((cat) => cat.groups))

export const getAssetSubcategoryGroups = (key: string): TaxonomyGroup[] =>
  ALL_ASSET_CATEGORIES[key]?.groups || ALL_ASSET_CATEGORIES.Other.groups

export const getAssetSubcategories = (key: string): string[] =>
  flattenGroups(getAssetSubcategoryGroups(key))

/** Subcategories that must be stored as ledger accounts (not standalone assets). */
export const CASH_SAVINGS_ASSET_CLASSES = new Set([
  ...getAssetSubcategories('Cash & Savings'),
  'Savings Account',
  'Cash Balance',
  'Digital Wallet',
  'Savings Bank Account',
])

export const isCashSavingsAssetClass = (assetClass: string): boolean => {
  const normalized = (assetClass || '').trim().toLowerCase()
  if (!normalized) return false
  for (const item of CASH_SAVINGS_ASSET_CLASSES) {
    if (item.toLowerCase() === normalized) return true
  }
  return (
    normalized.includes('savings') && normalized.includes('account')
  ) || normalized.includes('digital wallet') || normalized === 'cash'
}

export const accountTypeForAssetClass = (assetClass: string): 'bank' | 'cash' | 'wallet' => {
  const normalized = (assetClass || '').trim().toLowerCase()
  if (normalized === 'cash in hand' || normalized === 'cash balance' || normalized === 'cash') {
    return 'cash'
  }
  if (normalized.includes('wallet')) return 'wallet'
  return 'bank'
}

/** @deprecated Prefer getAssetSubcategories(mainCategoryKey) */
export const ASSET_CATEGORIES = flattenGroups(
  Object.values(ALL_ASSET_CATEGORIES).flatMap((cat) => cat.groups),
)

export const LIABILITY_TYPES = COMMON_LIABILITY_TYPES.map((l) => l.name)

export const resolveExpenseCategoryLabel = (value: string): string => {
  const key = resolveExpenseCategoryKey(value)
  return getExpenseCategoryLabel(key)
}

export const resolveExpenseSubcategory = (subcategory: string, categoryKey?: string): string => {
  const raw = (subcategory || '').trim()
  if (!raw) return ''
  if (EXPENSE_SUBCATEGORY_ALIASES[raw]) return EXPENSE_SUBCATEGORY_ALIASES[raw]
  if (categoryKey) {
    const valid = getExpenseSubcategories(categoryKey)
    if (valid.includes(raw)) return raw
  }
  const all = getAllExpenseSubcategories()
  if (all.includes(raw)) return raw
  return raw
}

export const resolveIncomeCategory = (category: string): string => {
  const raw = (category || '').trim()
  if (!raw) return 'Other Income'
  if (INCOME_CATEGORY_ALIASES[raw]) return INCOME_CATEGORY_ALIASES[raw]
  if (INCOME_CATEGORIES.includes(raw)) return raw
  return 'Other Income'
}

export const getIncomeSubcategoryGroups = (): TaxonomyGroup[] =>
  Object.values(INCOME_TAXONOMY).flatMap((cat) => cat.groups)

export const getIncomeSubcategoryGroupsForKey = (key: string): TaxonomyGroup[] =>
  INCOME_TAXONOMY[key]?.groups || INCOME_TAXONOMY.Other.groups

export const getIncomeSubcategories = (key: string): string[] =>
  flattenGroups(getIncomeSubcategoryGroupsForKey(key))

export const resolveIncomeMainCategoryKey = (category?: string, subcategory?: string): string => {
  const sub = (subcategory || '').trim()
  const catLabel = (category || '').trim()

  for (const [key, def] of Object.entries(INCOME_TAXONOMY)) {
    if (catLabel && def.label === catLabel) return key
    if (sub && getIncomeSubcategories(key).includes(sub)) return key
  }

  if (sub) {
    for (const [key] of Object.entries(INCOME_TAXONOMY)) {
      if (getIncomeSubcategories(key).includes(sub)) return key
    }
  }

  return 'Earned'
}

export const RULE_ACCOUNT_PREFIX = 'account:'

export const toRuleAccountValue = (accountId: string): string => `${RULE_ACCOUNT_PREFIX}${accountId}`

export const isRuleAccountValue = (value: string): boolean => value.startsWith(RULE_ACCOUNT_PREFIX)

export const parseRuleAccountId = (value: string): string => value.slice(RULE_ACCOUNT_PREFIX.length)

export const inferCategoryFromText = (text: string, txType: 'income' | 'expense' | 'transfer' = 'expense'): string => {
  const lower = (text || '').trim().toLowerCase()
  if (!lower) return txType === 'income' ? 'Salary' : 'Miscellaneous'

  if (txType === 'income') {
    if (['salary', 'payroll', 'wage', 'stipend', 'bonus'].some((k) => lower.includes(k))) return 'Salary'
    if (['dividend', 'interest'].some((k) => lower.includes(k))) return 'Interest Income'
    if (['rental', 'rent'].some((k) => lower.includes(k))) return 'Rental Income'
    if (['freelance', 'business', 'consult'].some((k) => lower.includes(k))) return 'Freelance / Consulting'
    if (['refund', 'cashback'].some((k) => lower.includes(k))) return 'Refunds & Cashbacks'
    return 'Other Income'
  }

  if (['swiggy', 'zomato', 'restaurant', 'cafe', 'dine', 'breakfast', 'lunch', 'dinner'].some((k) => lower.includes(k))) {
    return 'Food & Dining'
  }
  if (['grocery', 'grocer', 'supermarket', 'milk', 'vegetable', 'bigbasket', 'blinkit'].some((k) => lower.includes(k))) {
    return 'Groceries & Essentials'
  }
  if (['rent', 'electricity', 'wifi', 'broadband', 'water', 'gas', 'maid', 'maintenance', 'society'].some((k) => lower.includes(k))) {
    return 'Housing & Utilities'
  }
  if (['uber', 'ola', 'fuel', 'petrol', 'diesel', 'fastag', 'metro', 'cab', 'flight', 'irctc'].some((k) => lower.includes(k))) {
    return 'Travel & Transport'
  }
  if (['zerodha', 'groww', 'sip', 'mutual fund', 'stock', 'fd', 'deposit', 'ppf', 'nps'].some((k) => lower.includes(k))) {
    return 'Investments & Savings'
  }
  if (['amazon', 'flipkart', 'myntra', 'shopping', 'mall', 'apparel'].some((k) => lower.includes(k))) {
    return 'Shopping & Personal'
  }
  if (['hospital', 'pharmacy', 'medical', 'doctor', 'health', 'diagnostic'].some((k) => lower.includes(k))) {
    return 'Health & Medical'
  }
  if (['netflix', 'spotify', 'movie', 'entertainment', 'prime video'].some((k) => lower.includes(k))) {
    return 'Entertainment & Social'
  }
  if (['recharge', 'subscription', 'insurance premium', 'tax', 'credit card bill'].some((k) => lower.includes(k))) {
    return 'Bills & Subscriptions'
  }
  if (['school', 'tuition', 'coaching', 'course', 'certification', 'book'].some((k) => lower.includes(k))) {
    return 'Education & Learning'
  }
  return 'Miscellaneous'
}

export const normalizeTransactionCategory = (params: {
  category?: string
  subcategory?: string
  merchant?: string
  source?: string
  txType?: 'income' | 'expense' | 'transfer'
  knownAccountNames?: string[]
}): { category: string; subcategory: string } => {
  const known = new Set((params.knownAccountNames || []).map((n) => n.trim().toLowerCase()).filter(Boolean))
  const txType = params.txType || 'expense'
  let cat = (params.category || '').trim()
  let subcat = (params.subcategory || '').trim()
  const note = (params.merchant || '').trim()
  const acct = (params.source || '').trim()

  const isAccountLabel = (value: string) => {
    if (!value) return false
    const lower = value.toLowerCase()
    return known.has(lower) || (acct && lower === acct.toLowerCase())
  }

  if (cat.includes(' - ')) {
    const parts = cat.split(' - ')
    cat = parts[0].trim()
    if (!subcat) subcat = parts.slice(1).join(' - ').trim()
  }

  if (isAccountLabel(cat)) cat = ''
  if (isAccountLabel(subcat)) subcat = ''

  if (txType === 'transfer') {
    const dest = resolveTransferCounterparty(
      acct,
      params.category || '',
      params.subcategory || '',
      params.knownAccountNames || [],
    )
    return {
      category: dest || 'Transfer',
      subcategory: note || subcat || '',
    }
  }

  if (txType === 'income') {
    if (!cat) cat = inferCategoryFromText(subcat || note, 'income')
    return {
      category: resolveIncomeCategory(cat),
      subcategory: subcat,
    }
  }

  if (!cat) {
    cat = inferCategoryFromText(subcat || note, txType)
  }

  const categoryKey = resolveExpenseCategoryKey(cat)
  const categoryLabel = getExpenseCategoryLabel(categoryKey)

  if (!subcat && note) {
    const inferred = inferCategoryFromText(note, txType)
    if (inferred === categoryLabel) {
      subcat = ''
    }
  }

  return {
    category: categoryLabel,
    subcategory: resolveExpenseSubcategory(subcat, categoryKey),
  }
}
