import React from 'react'
import { formatINR, formatINRCompact } from '../../utils/formatCurrency'
import { Section } from '../ui/Section'
import { APP_PATHS } from '../../routing/paths'
import type { GoalsSummaryData } from '../GoalsProgressCard'
import type { WealthSummaryData } from '../WealthSummaryCard'
import { DashboardOnboardingHero } from './DashboardOnboardingHero'
import { DashboardDonutPanel } from './DashboardDonutPanel'

export interface DashboardHomeLayoutProps {
  userName?: string
  onNavigate?: (path: string) => void
  loadError: string
  showOnboarding?: boolean
  netWorthValue: number
  totalIncome: number
  totalExpenses: number
  totalAssets: number
  totalLiabilities: number
  wealthSummary: WealthSummaryData | null
  budgetAllocated: number
  budgetSpent: number
  goalsSummary: GoalsSummaryData | null
  recentTransactions: Array<{
    id: string
    merchant?: string
    category?: string
    amount: number
    type: string
    transaction_date?: string
    account_name?: string
  }>
  offlineSyncedAt?: string | null
}

function dashboardGreeting(): string {
  const h = new Date().getHours()
  if (h < 12) return 'Good morning'
  if (h < 17) return 'Good afternoon'
  return 'Good evening'
}

function monthBadge(): string {
  const d = new Date()
  return d.toLocaleString('en-IN', { month: 'short', year: 'numeric' }).toUpperCase()
}

export const DashboardHomeLayout: React.FC<DashboardHomeLayoutProps> = ({
  userName,
  onNavigate,
  loadError,
  showOnboarding = false,
  netWorthValue,
  totalIncome,
  totalExpenses,
  totalAssets,
  totalLiabilities,
  wealthSummary,
  budgetAllocated,
  budgetSpent,
  goalsSummary,
  recentTransactions,
  offlineSyncedAt,
}) => {
  const netFlow = totalIncome - totalExpenses
  const saved = Math.max(0, netFlow)
  const firstName = userName?.split(' ')[0] || 'there'
  const goals = (goalsSummary?.goals || []).slice(0, 2)
  const assetAccounts = wealthSummary?.asset_accounts || []
  const liabilityAccounts = wealthSummary?.liability_accounts || []

  const daysInMonth = new Date(new Date().getFullYear(), new Date().getMonth() + 1, 0).getDate()
  const dayOfMonth = new Date().getDate()
  const budgetPct = budgetAllocated > 0 ? Math.min(100, (budgetSpent / budgetAllocated) * 100) : 0
  const pacePct = (dayOfMonth / daysInMonth) * 100
  const overBudget = budgetAllocated > 0 && budgetSpent > budgetAllocated

  const ASSET_COLORS = ['#10b981', '#06b6d4', '#3b82f6', '#14b8a6', '#6366f1', '#84cc16', '#22c55e']
  const LIABILITY_COLORS = ['#f43f5e', '#ef4444', '#f97316', '#e11d48', '#fb7185', '#fb923c']

  const wealthTotal = totalAssets + totalLiabilities
  const wealthSplit: Array<{ name: string; value: number; color: string; sharePct: number }> = []

  if (assetAccounts.length > 0 || liabilityAccounts.length > 0) {
    assetAccounts.forEach((acc, idx) => {
      if (acc.value > 0) {
        wealthSplit.push({
          name: `${acc.name} (Asset)`,
          value: acc.value,
          color: ASSET_COLORS[idx % ASSET_COLORS.length],
          sharePct: wealthTotal > 0 ? Math.round((acc.value / wealthTotal) * 100) : 0,
        })
      }
    })
    liabilityAccounts.forEach((acc, idx) => {
      if (acc.value > 0) {
        wealthSplit.push({
          name: `${acc.name} (Debt)`,
          value: acc.value,
          color: LIABILITY_COLORS[idx % LIABILITY_COLORS.length],
          sharePct: wealthTotal > 0 ? Math.round((acc.value / wealthTotal) * 100) : 0,
        })
      }
    })
  }

  if (wealthSplit.length === 0) {
    if (totalAssets > 0) {
      wealthSplit.push({
        name: 'Assets',
        value: totalAssets,
        color: '#10b981',
        sharePct: wealthTotal > 0 ? Math.round((totalAssets / wealthTotal) * 100) : 100,
      })
    }
    if (totalLiabilities > 0) {
      wealthSplit.push({
        name: 'Liabilities',
        value: totalLiabilities,
        color: '#f43f5e',
        sharePct: wealthTotal > 0 ? Math.round((totalLiabilities / wealthTotal) * 100) : 0,
      })
    }
  }

  if (showOnboarding) {
    return (
      <div className="pf-home-layout space-y-5 font-sans">
        <DashboardOnboardingHero
          onConnectAccount={() => onNavigate?.('/assets')}
          onAddManually={() => onNavigate?.(APP_PATHS.ledger)}
        />
      </div>
    )
  }

  return (
    <div className="pf-home-layout space-y-5 font-sans max-w-6xl mx-auto pb-4">
      <header className="space-y-1">
        <h1 className="pf-narrative-greeting">
          {dashboardGreeting()}, {firstName}
        </h1>
        <p className="pf-narrative-lead">Overview across accounts, cash flow, budget, and goals.</p>
      </header>

      {loadError ? <div className="pf-banner pf-banner-danger">{loadError}</div> : null}
      {offlineSyncedAt ? (
        <div className="pf-banner pf-banner-warning text-sm">
          Offline — last synced {new Date(offlineSyncedAt).toLocaleString()}.
        </div>
      ) : null}

      <div className="pf-surface-level-2 rounded-2xl border border-border-subtle p-4 lg:p-5">
        <p className="text-[10px] font-bold uppercase tracking-wider pf-text-muted">Net worth · ₹ INR</p>
        <p className="mt-2 text-3xl lg:text-4xl font-extrabold tabular-nums pf-text">{formatINR(netWorthValue)}</p>
        <div className="mt-3 flex justify-end">
          <button type="button" onClick={() => onNavigate?.(APP_PATHS.assets)} className="text-xs font-semibold text-brand">
            View history →
          </button>
        </div>
      </div>

      <div className="pf-surface-level-2 rounded-2xl border border-border-subtle p-4">
        <div className="flex items-center justify-between mb-3">
          <p className="text-[10px] font-bold uppercase tracking-wider pf-text-muted">This month</p>
          <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-surface-muted pf-text-muted">{monthBadge()}</span>
        </div>
        <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 text-sm font-mono tabular-nums">
          <span>
            <span className="text-[10px] pf-text-muted uppercase mr-1">In</span>
            <span className="font-bold pf-text-income">{formatINRCompact(totalIncome)}</span>
          </span>
          <span>
            <span className="text-[10px] pf-text-muted uppercase mr-1">Out</span>
            <span className="font-bold pf-text-expense">{formatINRCompact(totalExpenses)}</span>
          </span>
          <span>
            <span className="text-[10px] pf-text-muted uppercase mr-1">Saved</span>
            <span className="font-bold pf-text">{formatINRCompact(saved)}</span>
          </span>
        </div>
        <div className="mt-4 relative h-2 rounded-full bg-surface-muted overflow-hidden">
          <div
            className={`h-full ${overBudget ? 'bg-red-500' : 'bg-brand'}`}
            style={{ width: `${budgetAllocated > 0 ? budgetPct : 0}%` }}
          />
          <div className="absolute top-0 bottom-0 w-0.5 bg-foreground/30" style={{ left: `${pacePct}%` }} />
        </div>
        <p className={`mt-2 text-xs ${overBudget ? 'text-red-500' : 'text-success'}`}>
          Budget {Math.round(budgetPct)}% spent · day {dayOfMonth}/{daysInMonth}
          {overBudget ? ` · over by ${formatINR(budgetSpent - budgetAllocated)}` : ''}
        </p>
        <div className="mt-2 flex justify-end">
          <button
            type="button"
            onClick={() => onNavigate?.(`${APP_PATHS.ledger}#insights`)}
            className="text-xs font-semibold pf-text-muted"
          >
            Insights →
          </button>
        </div>
      </div>

      <Section
        title="Wealth split"
        divider={false}
        className="pf-surface-level-2 p-4"
        action={
          onNavigate ? (
            <button type="button" onClick={() => onNavigate(APP_PATHS.assets)} className="pf-btn-tertiary text-xs min-h-[44px]">
              View portfolio →
            </button>
          ) : undefined
        }
      >
        <DashboardDonutPanel
          title="Account Allocation"
          subtitle={`Assets (${assetAccounts.length}) · Liabilities (${liabilityAccounts.length})`}
          totalLabel="Gross Wealth"
          totalValue={wealthTotal}
          totalColorClass="pf-text"
          data={wealthSplit}
          emptyMessage="Add accounts in Portfolio to see your wealth split"
          accentClass="pf-chart-accent-brand"
        />
      </Section>

      <Section
        title="Goal progress"
        divider={false}
        className="pf-surface-level-2 p-4"
        action={
          onNavigate ? (
            <button type="button" onClick={() => onNavigate(APP_PATHS.goals)} className="pf-btn-tertiary text-xs min-h-[44px]">
              All goals →
            </button>
          ) : undefined
        }
      >
        {goals.length === 0 ? (
          <p className="text-sm pf-text-muted">Create a goal to track progress.</p>
        ) : (
          <div className="space-y-4">
            {goals.map((goal) => (
              <div key={goal.id} className="space-y-1.5">
                <div className="flex items-start justify-between gap-2">
                  <p className="text-sm font-semibold truncate pf-text">{goal.title}</p>
                  <span className="text-xs font-mono font-bold text-brand tabular-nums">{goal.progress_pct}%</span>
                </div>
                <div className="h-2 rounded-full overflow-hidden bg-surface-muted border border-border-subtle">
                  <div className="h-full bg-brand transition-all" style={{ width: `${Math.min(100, goal.progress_pct)}%` }} />
                </div>
              </div>
            ))}
          </div>
        )}
      </Section>

      <Section
        title="Recent activity"
        divider={false}
        className="pf-surface-level-2 p-4"
        action={
          onNavigate ? (
            <button type="button" onClick={() => onNavigate(APP_PATHS.ledger)} className="pf-btn-tertiary text-xs min-h-[44px]">
              All →
            </button>
          ) : undefined
        }
      >
        {recentTransactions.length === 0 ? (
          <p className="text-sm pf-text-muted">No transactions this month yet.</p>
        ) : (
          <ul className="space-y-3">
            {recentTransactions.map((tx) => {
              const isIncome = tx.type === 'income'
              const amt = Number(tx.amount) || 0
              return (
                <li key={tx.id} className="flex items-start justify-between gap-2 text-sm">
                  <div className="min-w-0">
                    <p className="font-semibold pf-text truncate">{tx.merchant || tx.category || 'Transaction'}</p>
                    <p className="text-[11px] pf-text-muted truncate">
                      {tx.category}
                      {tx.account_name ? ` · ${tx.account_name}` : ''}
                      {tx.transaction_date ? ` · ${tx.transaction_date}` : ''}
                    </p>
                  </div>
                  <span className={`font-mono font-bold tabular-nums shrink-0 ${isIncome ? 'pf-text-income' : 'pf-text-expense'}`}>
                    {isIncome ? '+' : '-'}{formatINRCompact(amt)}
                  </span>
                </li>
              )
            })}
          </ul>
        )}
      </Section>
    </div>
  )
}
