import React, { useState } from 'react'
import { Scale, ChevronUp, ChevronDown, TrendingUp, TrendingDown, ArrowRight } from 'lucide-react'
import { GlassCard } from './GlassCard'
import { ThemePreset } from '../types'

export interface WealthGroupItem {
  name: string
  value: number
  color?: string
  item_count?: number
}

export interface WealthSummaryData {
  total_assets: number
  total_liabilities: number
  assets_pct: number
  liabilities_pct: number
  asset_groups: WealthGroupItem[]
  liability_groups: WealthGroupItem[]
  asset_category_count: number
  liability_type_count: number
}

interface WealthSummaryCardProps {
  wealth: WealthSummaryData | null
  theme?: ThemePreset
  onNavigate?: (path: string, portfolioTab?: 'assets' | 'liabilities' | 'accounts') => void
}

const formatIndianLakhs = (val: number) => {
  if (val >= 10000000) return `${(val / 10000000).toFixed(2)}Cr`
  if (val >= 100000) return `${(val / 100000).toFixed(2)}L`
  if (val >= 1000) return `${(val / 1000).toFixed(1)}K`
  return val.toFixed(0)
}

const WealthGroupRow: React.FC<{
  item: WealthGroupItem
  total: number
  barColor: string
  amountClass: string
  theme: ThemePreset
}> = ({ item, total, barColor, amountClass, theme }) => {
  const pct = total > 0 ? (item.value / total) * 100 : 0
  const dotColor = item.color || barColor
  const labelClass = theme === 'light' ? 'text-slate-800' : 'text-slate-200'
  const trackClass = theme === 'light' ? 'bg-slate-200' : 'bg-white/10'

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2 min-w-0">
          <div className="w-2 h-2 rounded-full flex-shrink-0" style={{ backgroundColor: dotColor }} />
          <span className={`text-xs font-sans truncate ${labelClass}`}>{item.name}</span>
        </div>
        <span className={`text-xs font-mono font-bold flex-shrink-0 ${amountClass}`}>
          ₹{formatIndianLakhs(item.value)}
        </span>
      </div>
      <div className={`h-1 rounded-full overflow-hidden ${trackClass}`}>
        <div className="h-full rounded-full transition-all duration-300" style={{ width: `${pct}%`, backgroundColor: barColor }} />
      </div>
    </div>
  )
}

export const WealthSummaryCard: React.FC<WealthSummaryCardProps> = ({
  wealth,
  theme = 'dark',
  onNavigate,
}) => {
  const [collapsed, setCollapsed] = useState(false)
  const isLight = theme === 'light'

  const titleClass = isLight ? 'text-slate-900' : 'text-white'
  const mutedClass = isLight ? 'text-slate-500' : 'text-[#86868b]'
  const panelClass = isLight ? 'bg-slate-50 border border-slate-200' : 'bg-white/[0.02] border border-white/10'
  const linkClass = isLight
    ? 'text-slate-600 hover:text-slate-900'
    : 'text-[#86868b] hover:text-white'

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
        className={`w-full flex items-center gap-2 pb-3 mb-4 border-b ${
          isLight ? 'border-slate-200' : 'border-white/10'
        }`}
      >
        {collapsed ? (
          <ChevronDown className={`w-4 h-4 flex-shrink-0 ${mutedClass}`} />
        ) : (
          <ChevronUp className={`w-4 h-4 flex-shrink-0 ${mutedClass}`} />
        )}
        <Scale className="w-4 h-4 text-emerald-400 flex-shrink-0" />
        <h3 className={`text-sm font-bold uppercase tracking-wider font-mono ${titleClass}`}>Wealth</h3>
      </button>

      {!collapsed && (
        <div className="space-y-5">
          {!hasData ? (
            <p className={`text-xs text-center py-8 font-sans ${mutedClass}`}>
              No assets or liabilities yet. Add them in Portfolio to see your wealth breakdown.
            </p>
          ) : (
            <>
              <div className="space-y-2">
                <div className="flex h-2.5 rounded-full overflow-hidden">
                  <div
                    className="bg-emerald-500 transition-all duration-300"
                    style={{ width: `${assetsPct}%` }}
                  />
                  <div
                    className="bg-rose-400 transition-all duration-300"
                    style={{ width: `${liabilitiesPct}%` }}
                  />
                </div>
                <div className="flex items-center justify-between text-[10px] font-mono font-bold uppercase tracking-wider">
                  <span className="text-emerald-400">{assetsPct}% Assets</span>
                  <span className="text-rose-400">{liabilitiesPct}% Liabilities</span>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                {/* Assets panel */}
                <div className={`rounded-2xl p-4 border-l-4 border-emerald-500 ${panelClass}`}>
                  <div className="flex items-start justify-between gap-3 mb-4">
                    <div className="flex items-center gap-2">
                      <TrendingUp className="w-4 h-4 text-emerald-400" />
                      <span className={`text-xs font-bold uppercase tracking-wider font-mono ${titleClass}`}>
                        Assets
                      </span>
                      <span className={`text-[10px] px-1.5 py-0.5 rounded-full font-mono ${isLight ? 'bg-slate-200 text-slate-600' : 'bg-white/10 text-[#86868b]'}`}>
                        {wealth?.asset_category_count || 0}
                      </span>
                    </div>
                    <span className="text-lg font-mono font-extrabold text-emerald-400">
                      ₹{formatIndianLakhs(totalAssets)}
                    </span>
                  </div>
                  <div className="space-y-4">
                    {assetGroups.length === 0 ? (
                      <p className={`text-xs ${mutedClass}`}>No assets recorded</p>
                    ) : (
                      assetGroups.map((item) => (
                        <WealthGroupRow
                          key={item.name}
                          item={item}
                          total={totalAssets}
                          barColor={item.color || '#3b82f6'}
                          amountClass="text-emerald-400"
                          theme={theme}
                        />
                      ))
                    )}
                  </div>
                </div>

                {/* Liabilities panel */}
                <div className={`rounded-2xl p-4 border-l-4 border-rose-400 ${panelClass}`}>
                  <div className="flex items-start justify-between gap-3 mb-4">
                    <div className="flex items-center gap-2">
                      <TrendingDown className="w-4 h-4 text-rose-400" />
                      <span className={`text-xs font-bold uppercase tracking-wider font-mono ${titleClass}`}>
                        Liabilities
                      </span>
                      <span className={`text-[10px] px-1.5 py-0.5 rounded-full font-mono ${isLight ? 'bg-slate-200 text-slate-600' : 'bg-white/10 text-[#86868b]'}`}>
                        {wealth?.liability_type_count || 0}
                      </span>
                    </div>
                    <span className="text-lg font-mono font-extrabold text-rose-400">
                      ₹{formatIndianLakhs(totalLiabilities)}
                    </span>
                  </div>
                  <div className="space-y-4">
                    {liabilityGroups.length === 0 ? (
                      <p className={`text-xs ${mutedClass}`}>No liabilities recorded</p>
                    ) : (
                      liabilityGroups.map((item) => (
                        <WealthGroupRow
                          key={item.name}
                          item={item}
                          total={totalLiabilities}
                          barColor="#f87171"
                          amountClass="text-rose-400"
                          theme={theme}
                        />
                      ))
                    )}
                  </div>
                </div>
              </div>

              {onNavigate && (
                <div className={`flex flex-wrap items-center gap-4 pt-1 text-xs font-sans ${mutedClass}`}>
                  <button type="button" onClick={() => handleNav('accounts')} className={`inline-flex items-center gap-1 transition-colors ${linkClass}`}>
                    Accounts <ArrowRight className="w-3 h-3" />
                  </button>
                  <button type="button" onClick={() => handleNav('assets')} className={`inline-flex items-center gap-1 transition-colors ${linkClass}`}>
                    All assets <ArrowRight className="w-3 h-3" />
                  </button>
                  <button type="button" onClick={() => handleNav('liabilities')} className={`inline-flex items-center gap-1 transition-colors ${linkClass}`}>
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
