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
  syncStatus?: 'connected' | 'needs_reauth' | 'unknown'
  lastSyncedAt?: string | null
}

export type MobilePortfolioProps = {
  netWorth: number
  totalAssets: number
  totalLiabilities: number
  activeTab: 'assets' | 'liabilities' | 'accounts'
  onTabChange: (tab: 'assets' | 'liabilities' | 'accounts') => void
  rows: PortfolioRow[]
  onAdd: () => void
  onRowClick?: (row: PortfolioRow) => void
  reauthBanner?: React.ReactNode
  loading?: boolean
}

export const MobilePortfolio: React.FC<MobilePortfolioProps> = ({
  netWorth,
  totalAssets,
  totalLiabilities,
  activeTab,
  onTabChange,
  rows,
  onAdd,
  onRowClick,
  reauthBanner,
  loading = false,
}) => {
  const tabLabel = activeTab === 'assets' ? 'Assets' : activeTab === 'liabilities' ? 'Liabilities' : 'Accounts'

  return (
    <div className="mobile-page space-y-4 font-sans">
      {reauthBanner}
      <section className={`${mobileCard()} pf-hero-wealth text-white p-5 border border-brand/30`}>
        <p className="text-white/80 text-xs font-semibold uppercase tracking-wider">Net Worth</p>
        <p className="mt-1 text-3xl font-extrabold font-mono text-white">
          ₹{formatINRCompact(netWorth)}
        </p>
        <div className="mt-3 grid grid-cols-2 gap-2 text-xs font-mono pt-2 border-t border-white/10">
          <span className="text-emerald-200">Assets: ₹{formatINRCompact(totalAssets)}</span>
          <span className="text-rose-200">Debt: ₹{formatINRCompact(totalLiabilities)}</span>
        </div>
      </section>

      <MobileChipBar
        items={[
          { id: 'assets', label: 'Assets', active: activeTab === 'assets', onClick: () => onTabChange('assets') },
          { id: 'liabilities', label: 'Debt', active: activeTab === 'liabilities', onClick: () => onTabChange('liabilities') },
          { id: 'accounts', label: 'Accounts', active: activeTab === 'accounts', onClick: () => onTabChange('accounts') },
        ]}
      />

      <button
        type="button"
        onClick={onAdd}
        className={`${mobileActionBtn} w-full bg-brand text-brand-fg font-semibold shadow-sm hover:opacity-90 active:scale-[0.98]`}
      >
        <Plus className="w-4 h-4" /> Add {activeTab === 'accounts' ? 'account' : activeTab === 'liabilities' ? 'liability' : 'asset'}
      </button>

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
              const Wrapper = onRowClick ? 'button' : 'div'
              return (
                <Wrapper
                  key={row.id}
                  type={onRowClick ? 'button' : undefined}
                  onClick={onRowClick ? () => onRowClick(row) : undefined}
                  className={`w-full text-left ${mobileCard()} touch-manipulation min-h-[52px]`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-text truncate">{row.name}</p>
                      <p className="text-[10px] text-text-muted font-mono truncate">
                        {row.subtitle || row.type}
                        {row.syncStatus === 'connected' && row.lastSyncedAt ? ` · Synced` : ''}
                        {row.syncStatus === 'needs_reauth' ? ' · Needs reauth' : ''}
                      </p>
                    </div>
                    <p className={`text-sm font-bold font-mono flex-shrink-0 ${activeTab === 'liabilities' ? 'text-expense' : 'text-income'}`}>
                      ₹{formatINRCompact(val)}
                    </p>
                  </div>
                </Wrapper>
              )
            })}
            {rows.length > 12 && (
              <p className="text-[10px] text-center pf-text-muted font-mono">+{rows.length - 12} more on desktop</p>
            )}
          </div>
        )}
      </MobileSection>
    </div>
  )
}
