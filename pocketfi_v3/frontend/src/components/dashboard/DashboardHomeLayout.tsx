import React from 'react'
import { formatINR, formatINRCompact } from '../../utils/formatCurrency'
import { Section } from '../ui/Section'
import { APP_PATHS } from '../../routing/paths'
import { resumeOnboarding } from '../../utils/engagementEvents'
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
  loggedToday?: boolean
  setupSkipped?: boolean
  creditsToNextGoal?: number | null
  calculatorNote?: string | null
  offlineSyncedAt?: string | null
  upcomingBills?: Array<{ name: string; amount: number }>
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
  loggedToday = true,
  setupSkipped = false,
  creditsToNextGoal = null,
  calculatorNote = null,
  offlineSyncedAt,
  upcomingBills = [],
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
  const budgetLeft = Math.max(0, budgetAllocated - budgetSpent)
  const liabilityRows = wealthSummary?.liability_accounts || []
  const cardDebt = liabilityRows
    .filter((row) => /card/i.test(`${row.subtitle || ''} ${row.name || ''}`))
    .reduce((sum, row) => sum + (Number(row.value) || 0), 0)
  const loanDebt = Math.max(0, totalLiabilities - cardDebt)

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
      <header className="pf-page-title space-y-1">
        <h1 className="pf-narrative-greeting">
          {dashboardGreeting()}, {firstName}
        </h1>
        <p className="pf-narrative-lead">Your accounts, cash flow, budget, and goals.</p>
      </header>

      {loadError ? <div className="pf-banner pf-banner-danger">{loadError}</div> : null}
      {setupSkipped ? (
        <section className="rounded-2xl border border-border-subtle bg-surface p-4">
          <p className="text-sm font-semibold pf-text">Setup is still open</p>
          <p className="mt-1 text-xs pf-text-secondary">We will ask again next visit. You can finish income and one account now.</p>
          <button type="button" className="mt-3 text-sm font-bold text-brand" onClick={() => resumeOnboarding()}>
            Resume setup
          </button>
        </section>
      ) : null}
      {calculatorNote ? (
        <section className="rounded-2xl border border-border-subtle bg-surface p-4">
          <p className="text-sm font-semibold pf-text">Use the numbers from the calculator</p>
          <p className="mt-1 text-xs pf-text-secondary">{calculatorNote}</p>
        </section>
      ) : null}
      {!loggedToday ? (
        <section className="rounded-2xl border border-brand/40 bg-brand-muted p-4">
          <p className="text-sm font-semibold pf-text">Log today’s spending</p>
          <p className="mt-1 text-xs pf-text-secondary">
            +10 XP and +5 credits
            {creditsToNextGoal != null ? ` · ${creditsToNextGoal} credits until your next goal` : ''}.
          </p>
          <button
            type="button"
            className="mt-3 rounded-xl bg-brand px-4 py-2 text-sm font-bold text-brand-foreground"
            onClick={() => onNavigate?.(APP_PATHS.ledger)}
          >
            Add today’s transaction
          </button>
        </section>
      ) : null}
      {offlineSyncedAt ? (
        <div className="pf-banner pf-banner-warning text-sm">
          Offline — last synced {new Date(offlineSyncedAt).toLocaleString()}.
        </div>
      ) : null}

      <section className="pf-balance-card" aria-label="Net worth">
        <p className="text-[11px] font-semibold uppercase tracking-[0.16em] pf-balance-muted">Net worth · ₹ INR</p>
        <p className="mt-2 text-4xl font-semibold tabular-nums">{formatINR(netWorthValue)}</p>
        <p className="mt-2 text-sm pf-balance-muted">
          Assets {formatINRCompact(totalAssets)} · Loans {formatINRCompact(loanDebt)} · Cards {formatINRCompact(cardDebt)}
        </p>
        <p className="mt-3 text-sm font-semibold">{formatINR(budgetLeft)} left in this month's budget</p>
        <div className="mt-6 grid grid-cols-3 gap-3 border-t border-white/15 pt-4">
          <div>
            <p className="text-[11px] uppercase tracking-wide pf-balance-muted">In</p>
            <p className="mt-1 text-sm font-semibold tabular-nums">{formatINRCompact(totalIncome)}</p>
          </div>
          <div>
            <p className="text-[11px] uppercase tracking-wide pf-balance-muted">Out</p>
            <p className="mt-1 text-sm font-semibold tabular-nums">{formatINRCompact(totalExpenses)}</p>
          </div>
          <div>
            <p className="text-[11px] uppercase tracking-wide pf-balance-muted">Saved</p>
            <p className="mt-1 text-sm font-semibold tabular-nums">{formatINRCompact(saved)}</p>
          </div>
        </div>
        {upcomingBills.length > 0 ? (
          <div className="mt-4 border-t border-white/15 pt-3">
            <p className="text-[11px] uppercase tracking-wide pf-balance-muted">Coming up</p>
            <ul className="mt-2 space-y-1">
              {upcomingBills.map((bill) => (
                <li key={bill.name} className="flex items-baseline justify-between gap-3 text-sm">
                  <span>{bill.name}</span>
                  <span className="tabular-nums font-semibold">{formatINR(bill.amount)}</span>
                </li>
              ))}
            </ul>
          </div>
        ) : null}
        <div className="mt-4 flex flex-wrap justify-end gap-4">
          <button type="button" onClick={() => onNavigate?.(APP_PATHS.import)} className="text-sm font-semibold pf-balance-muted">
            Update from a statement
          </button>
          <button type="button" onClick={() => onNavigate?.(APP_PATHS.assets)} className="text-sm font-semibold pf-balance-muted">
            View accounts
          </button>
        </div>
      </section>

      <div className="rounded-2xl border border-border-subtle bg-surface p-4">
        <div className="flex items-center justify-between mb-3">
          <p className="text-[10px] font-bold uppercase tracking-wider pf-text-muted">Budget this month</p>
          <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-surface-muted pf-text-muted">{monthBadge()}</span>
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
          embedded
          title="Account allocation"
          subtitle={`Assets (${assetAccounts.length}) · Liabilities (${liabilityAccounts.length})`}
          totalLabel="Assets + debt"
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
