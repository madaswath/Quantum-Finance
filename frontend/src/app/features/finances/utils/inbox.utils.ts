import {Transaction} from '../../../core/models/transaction';

export type FeedGroupId = 'today' | 'yesterday' | 'earlier_this_week' | 'last_week' | 'older';

export interface FeedGroup {
  id: FeedGroupId;
  label: string;
  transactions: Transaction[];
}

export type InboxFilterId =
  | 'all'
  | 'expense'
  | 'income'
  | 'transfers'
  | 'today'
  | 'yesterday'
  | 'needs_review'
  | 'recurring'
  | 'subscriptions'
  | 'large'
  | 'cash'
  | 'credit_card'
  | 'upi';

export interface InboxFilterChip {
  id: InboxFilterId;
  label: string;
  icon?: string;
}

export const INBOX_FILTER_CHIPS: InboxFilterChip[] = [
  {id: 'all', label: 'All Transactions'},
  {id: 'expense', label: 'Expense'},
  {id: 'income', label: 'Income'},
  {id: 'transfers', label: 'Transfer'},
  {id: 'today', label: 'Today'},
  {id: 'yesterday', label: 'Yesterday'},
  {id: 'needs_review', label: 'Needs Review', icon: 'flag'},
  {id: 'recurring', label: 'Recurring', icon: 'repeat'},
  {id: 'subscriptions', label: 'Subscriptions', icon: 'subscriptions'},
  {id: 'large', label: 'Large Expenses', icon: 'trending_up'},
  {id: 'cash', label: 'Cash', icon: 'payments'},
  {id: 'credit_card', label: 'Credit Card', icon: 'credit_card'},
  {id: 'upi', label: 'UPI', icon: 'qr_code'},
];

const SUBSCRIPTION_KEYWORDS = ['netflix', 'spotify', 'prime', 'subscription', 'renewal', 'youtube', 'hotstar'];
const LARGE_EXPENSE_THRESHOLD = 5000;

function startOfDay(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

function daysAgo(n: number): Date {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return startOfDay(d);
}

export function feedGroupForDate(dateStr: string): FeedGroupId {
  const txDate = startOfDay(new Date(dateStr));
  const today = startOfDay(new Date());
  const diffDays = Math.floor((today.getTime() - txDate.getTime()) / 86400000);

  if (diffDays === 0) return 'today';
  if (diffDays === 1) return 'yesterday';
  if (diffDays <= 6) return 'earlier_this_week';
  if (diffDays <= 13) return 'last_week';
  return 'older';
}

const GROUP_LABELS: Record<FeedGroupId, string> = {
  today: 'Today',
  yesterday: 'Yesterday',
  earlier_this_week: 'Earlier This Week',
  last_week: 'Last Week',
  older: 'Older',
};

const GROUP_ORDER: FeedGroupId[] = ['today', 'yesterday', 'earlier_this_week', 'last_week', 'older'];

export function groupTransactions(transactions: Transaction[]): FeedGroup[] {
  const buckets = new Map<FeedGroupId, Transaction[]>();
  for (const id of GROUP_ORDER) {
    buckets.set(id, []);
  }

  const sorted = [...transactions].sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );

  for (const tx of sorted) {
    const group = feedGroupForDate(tx.createdAt);
    buckets.get(group)!.push(tx);
  }

  return GROUP_ORDER.map(id => ({
    id,
    label: GROUP_LABELS[id],
    transactions: buckets.get(id)!,
  })).filter(g => g.transactions.length > 0);
}

export function needsReview(tx: Transaction): boolean {
  const cat = (tx.category || '').toLowerCase();
  if (!cat || cat === 'uncategorized' || cat === 'other' || cat === 'general') return true;
  if (!tx.subcategory?.trim()) return true;
  return false;
}

export function isRecurring(tx: Transaction): boolean {
  const note = (tx.note || '').toLowerCase();
  return SUBSCRIPTION_KEYWORDS.some(k => note.includes(k)) || note.includes('emi') || note.includes('monthly');
}

export function isSubscription(tx: Transaction): boolean {
  const note = (tx.note || '').toLowerCase();
  const cat = (tx.category || '').toLowerCase();
  return SUBSCRIPTION_KEYWORDS.some(k => note.includes(k) || cat.includes(k));
}

export function matchesInboxFilter(tx: Transaction, filter: InboxFilterId): boolean {
  if (filter === 'all') return true;

  const note = (tx.note || '').toLowerCase();
  const source = (tx.accountSource || '').toLowerCase();
  const group = feedGroupForDate(tx.createdAt);

  switch (filter) {
    case 'today':
      return group === 'today';
    case 'yesterday':
      return group === 'yesterday';
    case 'needs_review':
      return needsReview(tx);
    case 'recurring':
      return isRecurring(tx);
    case 'subscriptions':
      return isSubscription(tx);
    case 'large':
      return tx.flowDirection === 'Exp.' && tx.amount >= LARGE_EXPENSE_THRESHOLD;
    case 'expense':
      return tx.flowDirection === 'Exp.';
    case 'income':
      return tx.flowDirection === 'Income';
    case 'transfers':
      return tx.flowDirection === 'Transfer';
    case 'cash':
      return source.includes('cash') || note.includes('cash') || tx.transferTo === 'Cash';
    case 'credit_card':
      return source.includes('card') || source.includes('hdfc') || source.includes('icici');
    case 'upi':
      return note.includes('upi') || source.includes('upi') || note.includes('gpay') || note.includes('phonepe');
    default:
      return true;
  }
}

export interface BudgetItem {
  category: string;
  limit: number;
  spent: number;
  percent: number;
  remaining: number;
}

export function computeBudgetItems(
  budgets: Record<string, number>,
  transactions: Transaction[]
): BudgetItem[] {
  const txs = transactions.filter(t => t.flowDirection === 'Exp.');
  const rollups: Record<string, {limit: number; spent: number}> = {};

  for (const [key, limit] of Object.entries(budgets)) {
    const major = key.includes(' - ') ? key.split(' - ')[0] : key;
    if (!rollups[major]) rollups[major] = {limit: 0, spent: 0};
    rollups[major].limit += Number(limit);
  }

  for (const major of Object.keys(rollups)) {
    rollups[major].spent = txs
      .filter(t => t.category.toLowerCase() === major.toLowerCase())
      .reduce((sum, t) => sum + Number(t.amount), 0);
  }

  return Object.entries(rollups).map(([category, {limit, spent}]) => {
    const percent = limit > 0 ? Math.round((spent / limit) * 100) : 0;
    return {category, limit, spent, percent, remaining: limit - spent};
  });
}

export function todaySpend(transactions: Transaction[]): number {
  return transactions
    .filter(t => t.flowDirection === 'Exp.' && feedGroupForDate(t.createdAt) === 'today')
    .reduce((sum, t) => sum + Number(t.amount || 0), 0);
}

export function monthSpend(transactions: Transaction[]): number {
  const now = new Date();
  return transactions
    .filter(t => {
      if (t.flowDirection !== 'Exp.') return false;
      const d = new Date(t.createdAt);
      return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
    })
    .reduce((sum, t) => sum + Number(t.amount || 0), 0);
}

export function monthIncome(transactions: Transaction[]): number {
  const now = new Date();
  return transactions
    .filter(t => {
      if (t.flowDirection !== 'Income') return false;
      const d = new Date(t.createdAt);
      return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
    })
    .reduce((sum, t) => sum + Number(t.amount || 0), 0);
}
