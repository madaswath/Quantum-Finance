import React from 'react'
import { Plus } from 'lucide-react'
import { formatINRCompact } from '../../utils/formatCurrency'
import {
  MobileChipBar,
  MobileEmptyState,
  MobilePageHeader,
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
}) => {
  const tabLabel = activeTab === 'assets' ? 'Assets' : activeTab === 'liabilities' ? 'Liabilities' : 'Accounts'

  return (
    <div className="mobile-page space-y-4 font-sans">
      <MobilePageHeader title="Portfolio & Debt" subtitle="Holdings, loans, and cash accounts" />

      <section className={mobileCard(false)}>
        <p className={mobileSectionTitle(false)}>Net Worth</p>
        <p className={`mt-1 text-3xl font-extrabold font-mono ${netWorth >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
          ₹{formatINRCompact(netWorth)}
        </p>
        <div className="mt-2 grid grid-cols-2 gap-2 text-[11px] font-mono">
          <span className="text-emerald-400">Assets ₹{formatINRCompact(totalAssets)}</span>
          <span className="text-rose-400">Liab ₹{formatINRCompact(totalLiabilities)}</span>
        </div>
      </section>

      <MobileChipBar
        items={[
          { id: 'assets', label: 'Assets', active: activeTab === 'assets', onClick: () => onTabChange('assets') },
          { id: 'liabilities', label: 'Debt', active: activeTab === 'liabilities', onClick: () => onTabChange('liabilities') },
          { id: 'accounts', label: 'Accounts', active: activeTab === 'accounts', onClick: () => onTabChange('accounts') },
        ]}
      />

      <button type="button" onClick={onAdd} className={`${mobileActionBtn} w-full bg-cyanAccent text-black`}>
        <Plus className="w-4 h-4" /> Add {activeTab === 'accounts' ? 'account' : activeTab === 'liabilities' ? 'liability' : 'asset'}
      </button>

      <MobileSection title={tabLabel}>
        {rows.length === 0 ? (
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
                  className={`w-full text-left ${mobileCard(false)} touch-manipulation min-h-[52px]`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-white truncate">{row.name}</p>
                      {(row.subtitle || row.type) && (
                        <p className="text-[10px] text-[#86868b] font-mono truncate">{row.subtitle || row.type}</p>
                      )}
                    </div>
                    <p className={`text-sm font-bold font-mono flex-shrink-0 ${activeTab === 'liabilities' ? 'text-rose-400' : 'text-emerald-400'}`}>
                      ₹{formatINRCompact(val)}
                    </p>
                  </div>
                </Wrapper>
              )
            })}
            {rows.length > 12 && (
              <p className="text-[10px] text-center text-[#86868b] font-mono">+{rows.length - 12} more on desktop</p>
            )}
          </div>
        )}
      </MobileSection>
    </div>
  )
}
