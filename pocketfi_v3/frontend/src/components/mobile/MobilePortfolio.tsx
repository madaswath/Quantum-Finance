import React from 'react'
import { Plus } from 'lucide-react'
import { formatINRCompact } from '../../utils/formatCurrency'
import {
  MobileChipBar,
  MobileEmptyState,
  MobileSection,
  mobileActionBtn,
  mobileCard,
  mobileSectionTitle,
} from './mobileLayout'

type PortfolioRow = {
  id: string
  name: string
  value?: number
  balance?: number
  type?: string
  subtitle?: string
  note?: string
  gainLabel?: string
  gainPositive?: boolean
  syncStatus?: 'connected' | 'needs_reauth' | 'unknown'
  lastSyncedAt?: string | null
}

export type MobilePortfolioProps = {
  netWorth: number
  monthChange?: number | null
  totalAssets: number
  totalLiabilities: number
  activeTab: 'assets' | 'liabilities' | 'accounts' | 'allocation'
  onTabChange: (tab: 'assets' | 'liabilities' | 'accounts' | 'allocation') => void
  rows: PortfolioRow[]
  onAdd: () => void
  onRowClick?: (row: PortfolioRow) => void
  expandedRowId?: string | null
  renderExpandedContent?: (row: PortfolioRow) => React.ReactNode
  reauthBanner?: React.ReactNode
  loading?: boolean
  categoryGroups?: Record<string, { items: any[]; totalVal: number; color: string; dotColor: string }>
  targetAllocations?: Record<string, number>
}

export const MobilePortfolio: React.FC<MobilePortfolioProps> = ({
  netWorth,
  monthChange = null,
  totalAssets,
  totalLiabilities,
  activeTab,
  onTabChange,
  rows,
  onAdd,
  onRowClick,
  expandedRowId = null,
  renderExpandedContent,
  reauthBanner,
  loading = false,
  categoryGroups,
  targetAllocations = {
    Equity: 50,
    Debt: 20,
    'Real Estate': 15,
    Commodities: 10,
    'Cash & Savings': 5,
  },
}) => {
  const tabLabel =
    activeTab === 'assets'
      ? 'Assets'
      : activeTab === 'liabilities'
        ? 'Liabilities'
        : activeTab === 'allocation'
          ? 'Allocation'
          : 'Accounts'

  return (
    <div className="mobile-page space-y-4 font-sans">
      {reauthBanner}
      <section className={`${mobileCard()} pf-hero-networth p-5 border border-border-subtle`}>
        <p className="pf-text-muted text-xs font-semibold uppercase tracking-wider">Net Worth</p>
        <p className={`mt-1 text-3xl font-extrabold font-mono pf-text ${netWorth >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}`}>
          ₹{formatINRCompact(netWorth)}
        </p>
        {monthChange != null && (
          <p className={`mt-1 text-xs font-mono ${monthChange >= 0 ? 'text-success' : 'text-danger'}`}>
            This month {monthChange >= 0 ? '+' : ''}₹{formatINRCompact(monthChange)}
          </p>
        )}
        <div className="mt-3 grid grid-cols-2 gap-2 text-xs font-mono pt-2 border-t border-border-subtle">
          <span className="pf-text-income font-bold">Assets: ₹{formatINRCompact(totalAssets)}</span>
          <span className="pf-text-expense font-bold">Debt: ₹{formatINRCompact(totalLiabilities)}</span>
        </div>
      </section>

      <MobileChipBar
        items={[
          { id: 'assets', label: 'Assets', active: activeTab === 'assets', onClick: () => onTabChange('assets') },
          { id: 'liabilities', label: 'Debt', active: activeTab === 'liabilities', onClick: () => onTabChange('liabilities') },
          { id: 'accounts', label: 'Accounts', active: activeTab === 'accounts', onClick: () => onTabChange('accounts') },
          { id: 'allocation', label: 'Allocation', active: activeTab === 'allocation', onClick: () => onTabChange('allocation') },
        ]}
      />

      {activeTab !== 'allocation' ? (
        <button
          type="button"
          onClick={onAdd}
          className={`${mobileActionBtn} w-full bg-brand text-brand-fg font-semibold shadow-sm hover:opacity-90 active:scale-[0.98]`}
        >
          <Plus className="w-4 h-4" /> Add {activeTab === 'accounts' ? 'account' : activeTab === 'liabilities' ? 'liability' : 'asset'}
        </button>
      ) : null}

      {activeTab === 'allocation' ? (
        <div className="space-y-4">
          <div className={`${mobileCard()} p-4 space-y-4`}>
            <div className="flex items-center justify-between border-b border-border-subtle pb-2">
              <div>
                <p className="text-sm font-bold pf-text">Asset Allocation</p>
                <p className="text-[10px] pf-text-muted font-mono">Current vs Target</p>
              </div>
              <p className="text-xs font-mono font-bold pf-text-income">
                Total: ₹{formatINRCompact(totalAssets)}
              </p>
            </div>

            {categoryGroups ? (
              <div className="space-y-3">
                {Object.entries(categoryGroups).map(([catName, catObj]) => {
                  const actualPct = totalAssets > 0 ? (catObj.totalVal / totalAssets) * 100 : 0
                  const targetPct = targetAllocations[catName] || 0
                  const diff = actualPct - targetPct
                  const isBalanced = Math.abs(diff) <= 2

                  return (
                    <div key={catName} className="p-3 rounded-xl bg-surface-muted/60 border border-border-subtle space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${catObj.dotColor}`} />
                          <span className="text-xs font-bold pf-text truncate">{catName}</span>
                          <span className="text-[10px] font-mono pf-text-muted">({catObj.items.length})</span>
                        </div>
                        <span className="text-xs font-mono font-bold pf-text shrink-0">
                          ₹{formatINRCompact(catObj.totalVal)}
                        </span>
                      </div>

                      <div className="space-y-1">
                        <div className="flex items-center justify-between text-[11px] font-mono">
                          <span className="pf-text-secondary font-semibold">
                            Actual: {actualPct.toFixed(1)}%
                          </span>
                          <span className="pf-text-muted">
                            Target: {targetPct}%
                          </span>
                        </div>
                        <div className="h-2 rounded-full overflow-hidden bg-surface-elevated border border-border-subtle relative">
                          <div
                            className="h-full transition-all rounded-full"
                            style={{
                              width: `${Math.min(100, Math.max(actualPct, 3))}%`,
                              backgroundColor: catObj.color,
                            }}
                          />
                        </div>
                      </div>

                      <div className="flex items-center justify-between text-[10px] pt-1 border-t border-border-subtle/50">
                        <span className={`font-medium ${isBalanced ? 'text-emerald-400' : diff > 0 ? 'text-amber-400' : 'text-cyan-400'}`}>
                          {isBalanced ? '✓ On Target' : diff > 0 ? `+${diff.toFixed(1)}% Overweight` : `${diff.toFixed(1)}% Underweight`}
                        </span>
                        <span className="pf-text-muted font-mono">
                          {catObj.items.length === 1 ? catObj.items[0]?.name : `${catObj.items.length} holdings`}
                        </span>
                      </div>
                    </div>
                  )
                })}
              </div>
            ) : (
              <MobileEmptyState
                title="No allocation data"
                hint="Add assets to view your portfolio allocation breakdown."
              />
            )}
          </div>
        </div>
      ) : (
      <MobileSection title={tabLabel}>
        {loading ? (
          <div className="space-y-2">
            {[1, 2, 3].map((i) => (
              <div key={i} className={`${mobileCard()} h-14 animate-pulse bg-surface-muted`} />
            ))}
          </div>
        ) : rows.length === 0 ? (
          <MobileEmptyState
            title={`No ${tabLabel.toLowerCase()} yet`}
            actionLabel={`+ Add ${tabLabel.slice(0, -1).toLowerCase() || 'item'}`}
            onAction={onAdd}
          />
        ) : (
          <div className="space-y-2">
            {rows.slice(0, 12).map((row) => {
              const val = row.value ?? row.balance ?? 0
              const expanded = expandedRowId === row.id
              const Wrapper = onRowClick ? 'button' : 'div'
              return (
                <div key={row.id} className="space-y-2">
                  <Wrapper
                    type={onRowClick ? 'button' : undefined}
                    onClick={onRowClick ? () => onRowClick(row) : undefined}
                    className={`w-full text-left ${mobileCard()} touch-manipulation min-h-[52px] ${expanded ? 'ring-1 ring-brand/40' : ''}`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-sm font-semibold pf-text truncate">{row.name}</p>
                        <p className="text-[10px] pf-text-secondary font-mono truncate">
                          {row.subtitle || row.type}
                          {row.note ? ` · ${row.note}` : ''}
                          {row.syncStatus === 'connected' && row.lastSyncedAt ? ` · Synced` : ''}
                          {row.syncStatus === 'needs_reauth' ? ' · Needs reauth' : ''}
                        </p>
                      </div>
                      <div className="text-right flex-shrink-0">
                        <p className={`text-sm font-bold font-mono ${activeTab === 'liabilities' ? 'text-expense' : 'text-income'}`}>
                          ₹{formatINRCompact(val)}
                        </p>
                        {row.gainLabel && (
                          <p className={`text-[10px] font-mono ${row.gainPositive ? 'text-success' : 'text-danger'}`}>{row.gainLabel}</p>
                        )}
                      </div>
                    </div>
                  </Wrapper>
                  {expanded && renderExpandedContent ? (
                    <div className="px-0.5">{renderExpandedContent(row)}</div>
                  ) : null}
                </div>
              )
            })}
            {rows.length > 12 && (
              <p className="text-[10px] text-center pf-text-muted font-mono">+{rows.length - 12} more on desktop</p>
            )}
          </div>
        )}
      </MobileSection>
      )}
    </div>
  )
}
