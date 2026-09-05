import React from 'react'
import { ChevronDown, ChevronRight, Plus, Zap } from 'lucide-react'
import { PremiumGate } from '../billing/PremiumGate'
import { getCategoryGroupBadge } from '../../utils/budget503020'
import {
  MobileActionRow,
  MobileEmptyState,
  MobilePageHeader,
  MobileSection,
  mobileActionBtn,
  mobileCard,
  mobileSectionTitle,
} from './mobileLayout'

type BudgetRow = {
  id?: string
  category: string
  allocated_amount?: number | string
  spent_amount?: number | string
  spent?: number | string
}

export type MobileBudgetProps = {
  monthlyTakeHome: number
  needPool: number
  wantPool: number
  investPool: number
  needLabel: string
  wantLabel: string
  investLabel: string
  needsAllocated: number
  wantsAllocated: number
  investAllocated: number
  mainBudgetsMap: Record<string, BudgetRow>
  subBudgetsMap: Record<string, BudgetRow[]>
  expandedCategories: Record<string, boolean>
  onToggleExpand: (cat: string) => void
  onAutoAllocate: () => void
  autoAllocating: boolean
  isPremium: boolean
  onAdd: () => void
  freePlanHint?: string
  onEditCategory: (category: string, amount: number) => void
  editingCategory: string | null
  editAmount: string
  onEditAmountChange: (v: string) => void
  onSaveEdit: (category: string) => void
  onCancelEdit: () => void
  onAddSubCap: (main: string, sub: string, amount?: number) => void
}

const fmt = (n: number) => `₹${Math.round(n).toLocaleString('en-IN')}`

export const MobileBudget: React.FC<MobileBudgetProps> = ({
  monthlyTakeHome,
  needPool,
  wantPool,
  investPool,
  needLabel,
  wantLabel,
  investLabel,
  needsAllocated,
  wantsAllocated,
  investAllocated,
  mainBudgetsMap,
  subBudgetsMap,
  expandedCategories,
  onToggleExpand,
  onAutoAllocate,
  autoAllocating,
  isPremium,
  onAdd,
  freePlanHint,
  onEditCategory,
  editingCategory,
  editAmount,
  onEditAmountChange,
  onSaveEdit,
  onCancelEdit,
  onAddSubCap,
}) => {
  const mainKeys = Object.keys(mainBudgetsMap)

  return (
    <div className="mobile-page space-y-4 font-sans">
      <MobilePageHeader
        title="Budgeting"
        subtitle={`Take-home ${fmt(monthlyTakeHome)}/mo · 50/30/20`}
      />

      <div className="grid grid-cols-3 gap-2 text-[10px] font-mono">
        <div className={`${mobileCard(false)} border-emerald-500/20`}>
          <p className="text-emerald-300 font-bold uppercase">{needLabel.replace(' (50%)', '')}</p>
          <p className="mt-1 text-sm font-extrabold text-white">{fmt(needPool)}</p>
          <p className="text-[#86868b]">{Math.round((needsAllocated / Math.max(1, needPool)) * 100)}% set</p>
        </div>
        <div className={`${mobileCard(false)} border-purple-500/20`}>
          <p className="text-purple-300 font-bold uppercase">{wantLabel.replace(' (30%)', '')}</p>
          <p className="mt-1 text-sm font-extrabold text-white">{fmt(wantPool)}</p>
          <p className="text-[#86868b]">{Math.round((wantsAllocated / Math.max(1, wantPool)) * 100)}% set</p>
        </div>
        <div className={`${mobileCard(false)} border-cyan-500/20`}>
          <p className="text-cyan-300 font-bold uppercase">Invest</p>
          <p className="mt-1 text-sm font-extrabold text-white">{fmt(investPool)}</p>
          <p className="text-[#86868b]">{fmt(investAllocated)} SIP</p>
        </div>
      </div>

      <MobileActionRow>
        {isPremium ? (
          <button type="button" onClick={onAutoAllocate} disabled={autoAllocating} className={`${mobileActionBtn} bg-purple-600/80 text-white border border-purple-500/40`}>
            <Zap className="w-4 h-4" /> {autoAllocating ? 'Allocating…' : 'Auto-Allocate'}
          </button>
        ) : (
          <PremiumGate feature="budget_auto_allocate" layout="inline" />
        )}
        <button type="button" onClick={onAdd} className={`${mobileActionBtn} bg-cyanAccent text-black`}>
          <Plus className="w-4 h-4" /> Add cap
        </button>
      </MobileActionRow>

      {freePlanHint && <p className="text-[10px] text-[#86868b] font-mono">{freePlanHint}</p>}

      <MobileSection title="Category caps">
        {mainKeys.length === 0 ? (
          <MobileEmptyState title="No budgets yet" hint="Add caps or run Auto-Allocate" actionLabel="+ Add category cap" onAction={onAdd} />
        ) : (
          <div className="space-y-2">
            {mainKeys.map((catName) => {
              const b = mainBudgetsMap[catName]
              const spent = parseFloat(String(b.spent_amount ?? b.spent ?? 0))
              const alloc = parseFloat(String(b.allocated_amount ?? 0))
              const pct = Math.min(100, Math.round((spent / Math.max(1, alloc)) * 100))
              const isOver = spent > alloc
              const badge = getCategoryGroupBadge(catName)
              const subs = subBudgetsMap[catName] || []
              const expanded = !!expandedCategories[catName]

              return (
                <div key={b.id || catName} className={`${mobileCard(false)} space-y-2`}>
                  <button type="button" onClick={() => onToggleExpand(catName)} className="w-full flex items-center justify-between gap-2 touch-manipulation min-h-[44px]">
                    <div className="flex items-center gap-2 min-w-0">
                      {expanded ? <ChevronDown className="w-4 h-4 text-cyan-300" /> : <ChevronRight className="w-4 h-4 text-[#86868b]" />}
                      <div className="text-left min-w-0">
                        <p className="text-sm font-bold text-white truncate">{catName}</p>
                        <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded border ${badge.cls}`}>{badge.label}</span>
                      </div>
                    </div>
                    <div className="text-right font-mono text-xs flex-shrink-0">
                      <p className={isOver ? 'text-rose-400 font-bold' : 'text-white font-bold'}>
                        {fmt(spent)} / {fmt(alloc)}
                      </p>
                      <p className="text-[#86868b]">{pct}%</p>
                    </div>
                  </button>
                  <div className="h-1.5 rounded-full bg-white/10 overflow-hidden">
                    <div className={`h-full ${isOver ? 'bg-rose-500' : 'bg-primary'}`} style={{ width: `${pct}%` }} />
                  </div>
                  {editingCategory === catName ? (
                    <div className="flex gap-2 items-center">
                      <input
                        type="number"
                        value={editAmount}
                        onChange={(e) => onEditAmountChange(e.target.value)}
                        className="pf-field flex-1 h-9 text-xs"
                      />
                      <button type="button" onClick={() => onSaveEdit(catName)} className="text-xs font-bold text-primary min-h-[44px] px-2">Save</button>
                      <button type="button" onClick={onCancelEdit} className="text-xs text-[#86868b] min-h-[44px] px-2">Cancel</button>
                    </div>
                  ) : (
                    <button type="button" onClick={() => onEditCategory(catName, alloc)} className="text-[11px] text-cyanAccent font-bold touch-manipulation min-h-[44px]">
                      Edit cap
                    </button>
                  )}
                  {expanded && subs.length > 0 && (
                    <div className="pt-2 border-t border-white/10 space-y-2">
                      {subs.map((sub) => {
                        const subSpent = parseFloat(String(sub.spent_amount ?? sub.spent ?? 0))
                        const subAlloc = parseFloat(String(sub.allocated_amount ?? 0))
                        const subKey = sub.category
                        const subName = subKey.split(' - ')[1] || subKey
                        return (
                          <div key={subKey} className="flex items-center justify-between text-[11px] font-mono">
                            <span className="text-slate-300 truncate pr-2">{subName}</span>
                            <button type="button" onClick={() => onAddSubCap(catName, subName, subAlloc)} className="text-cyanAccent font-bold touch-manipulation min-h-[44px]">
                              {fmt(subSpent)} / {fmt(subAlloc)}
                            </button>
                          </div>
                        )
                      })}
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        )}
      </MobileSection>
    </div>
  )
}
