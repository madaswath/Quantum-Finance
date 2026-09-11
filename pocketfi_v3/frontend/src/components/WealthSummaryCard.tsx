import React, { useState } from 'react'
import { Scale, ChevronUp, ChevronDown, TrendingUp, TrendingDown, ArrowRight } from 'lucide-react'
import { GlassCard } from './GlassCard'
import { ThemePreset } from '../types'
import { formatINR } from '../utils/formatCurrency'

export interface WealthGroupItem {
  name: string
  value: number
  color?: string
  item_count?: number
}

export interface WealthAccountItem {
  name: string
  value: number
  subtitle?: string
}

export interface WealthSummaryData {
  total_assets: number
  total_liabilities: number
  assets_pct: number
  liabilities_pct: number
  asset_groups: WealthGroupItem[]
  liability_groups: WealthGroupItem[]
  asset_accounts?: WealthAccountItem[]
  liability_accounts?: WealthAccountItem[]
  asset_category_count: number
  liability_type_count: number
}

interface WealthSummaryCardProps {
  wealth: WealthSummaryData | null
  theme?: ThemePreset
  onNavigate?: (path: string, portfolioTab?: 'assets' | 'liabilities' | 'accounts') => void
}

const WealthGroupRow: React.FC<{
  item: WealthGroupItem
  total: number
  barColor: string
  amountClass: string
}> = ({ item, total, barColor, amountClass }) => {
  const pct = total > 0 ? (item.value / total) * 100 : 0
  const dotColor = item.color || barColor

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2 min-w-0">
          <div className="w-2 h-2 rounded-full flex-shrink-0" style={{ backgroundColor: dotColor }} />
          <span className="text-xs font-sans truncate pf-text-secondary">{item.name}</span>
        </div>
        <span className={`text-xs font-mono font-bold flex-shrink-0 ${amountClass}`}>
          {formatINR(item.value)}
        </span>
      </div>
      <div className="h-1 rounded-full overflow-hidden bg-surface-muted border border-border-subtle">
        <div className="h-full rounded-full transition-all duration-300" style={{ width: `${pct}%`, backgroundColor: barColor }} />
      </div>
    </div>
  )
}

export const WealthSummaryCard: React.FC<WealthSummaryCardProps> = ({
  wealth,
  onNavigate,
}) => {
  const [collapsed, setCollapsed] = useState(false)

  const totalAssets = wealth?.total_assets || 0
  const totalLiabilities = wealth?.total_liabilities || 0
  const assetsPct = wealth?.assets_pct || 0
  const liabilitiesPct = wealth?.liabilities_pct || 0
  const assetGroups = wealth?.asset_groups || []
  const liabilityGroups = wealth?.liability_groups || []
  const hasData = totalAssets > 0 || totalLiabilities > 0

  const handleNav = (portfolioTab: 'assets' | 'liabilities' | 'accounts') => {
    sessionStorage.setItem('pocketfi_portfolio_tab', portfolioTab)
    onNavigate?.('/assets', portfolioTab)
  }

  return (
    <GlassCard className="overflow-hidden h-full flex flex-col">
      <button
        type="button"
        onClick={() => setCollapsed((prev) => !prev)}
        className="w-full flex items-center gap-2 pb-3 mb-4 border-b border-border-subtle"
      >
        {collapsed ? (
          <ChevronDown className="w-4 h-4 flex-shrink-0 pf-text-muted" />
        ) : (
          <ChevronUp className="w-4 h-4 flex-shrink-0 pf-text-muted" />
        )}
        <Scale className="w-4 h-4 text-income flex-shrink-0" />
        <h3 className="text-sm font-bold uppercase tracking-wider font-mono pf-text">Portfolio</h3>
      </button>

      {!collapsed && (
        <div className="space-y-5">
          {!hasData ? (
            <p className="text-xs text-center py-8 font-sans pf-text-muted">
              No assets or liabilities yet. Add them in Portfolio to see your breakdown.
            </p>
          ) : (
            <>
              <div className="space-y-2">
                {/* Asset / Liability bar — uses chart colours as they are graphical encoding */}
                <div className="flex h-2.5 rounded-full overflow-hidden">
                  <div
                    className="transition-all duration-300"
                    style={{ width: `${assetsPct}%`, backgroundColor: 'var(--pf-chart-income)' }}
                  />
                  <div
                    className="transition-all duration-300"
                    style={{ width: `${liabilitiesPct}%`, backgroundColor: 'var(--pf-chart-expense)' }}
                  />
                </div>
                <div className="flex items-center justify-between text-[10px] font-mono font-bold uppercase tracking-wider">
                  <span className="pf-text-income">{assetsPct}% Assets</span>
                  <span className="pf-text-expense">{liabilitiesPct}% Liabilities</span>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                {/* Assets panel */}
                <div className="rounded-2xl p-4 border-l-4 bg-surface-muted border border-border-subtle" style={{ borderLeftColor: 'var(--pf-chart-income)' }}>
                  <div className="flex items-start justify-between gap-3 mb-4">
                    <div className="flex items-center gap-2">
                      <TrendingUp className="w-4 h-4 pf-text-income" />
                      <span className="text-xs font-bold uppercase tracking-wider font-mono pf-text">
                        Assets
                      </span>
                      <span className="text-[10px] px-1.5 py-0.5 rounded-full font-mono bg-surface-elevated border border-border-subtle pf-text-muted">
                        {wealth?.asset_category_count || 0}
                      </span>
                    </div>
                    <span className="text-lg font-mono font-extrabold pf-text-income">
                      {formatINR(totalAssets)}
                    </span>
                  </div>
                  <div className="space-y-4">
                    {assetGroups.length === 0 ? (
                      <p className="text-xs pf-text-muted">No assets recorded</p>
                    ) : (
                      assetGroups.map((item) => (
                        <WealthGroupRow
                          key={item.name}
                          item={item}
                          total={totalAssets}
                          barColor={item.color || '#3b82f6'}
                          amountClass="pf-text-income"
                        />
                      ))
                    )}
                  </div>
                </div>

                {/* Liabilities panel */}
                <div className="rounded-2xl p-4 border-l-4 bg-surface-muted border border-border-subtle" style={{ borderLeftColor: 'var(--pf-chart-expense)' }}>
                  <div className="flex items-start justify-between gap-3 mb-4">
                    <div className="flex items-center gap-2">
                      <TrendingDown className="w-4 h-4 pf-text-expense" />
                      <span className="text-xs font-bold uppercase tracking-wider font-mono pf-text">
                        Liabilities
                      </span>
                      <span className="text-[10px] px-1.5 py-0.5 rounded-full font-mono bg-surface-elevated border border-border-subtle pf-text-muted">
                        {wealth?.liability_type_count || 0}
                      </span>
                    </div>
                    <span className="text-lg font-mono font-extrabold pf-text-expense">
                      {formatINR(totalLiabilities)}
                    </span>
                  </div>
                  <div className="space-y-4">
                    {liabilityGroups.length === 0 ? (
                      <p className="text-xs pf-text-muted">No liabilities recorded</p>
                    ) : (
                      liabilityGroups.map((item) => (
                        <WealthGroupRow
                          key={item.name}
                          item={item}
                          total={totalLiabilities}
                          barColor="var(--pf-chart-expense)"
                          amountClass="pf-text-expense"
                        />
                      ))
                    )}
                  </div>
                </div>
              </div>

              {onNavigate && (
                <div className="flex flex-wrap items-center gap-4 pt-1 text-xs font-sans pf-text-muted">
                  <button type="button" onClick={() => handleNav('accounts')} className="inline-flex items-center gap-1 transition-colors pf-text-muted hover:pf-text">
                    Accounts <ArrowRight className="w-3 h-3" />
                  </button>
                  <button type="button" onClick={() => handleNav('assets')} className="inline-flex items-center gap-1 transition-colors pf-text-muted hover:pf-text">
                    All assets <ArrowRight className="w-3 h-3" />
                  </button>
                  <button type="button" onClick={() => handleNav('liabilities')} className="inline-flex items-center gap-1 transition-colors pf-text-muted hover:pf-text">
                    All liabilities <ArrowRight className="w-3 h-3" />
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      )}
    </GlassCard>
  )
}
