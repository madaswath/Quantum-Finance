import React from 'react'
import { ChevronDown, ChevronRight, Plus, Zap } from 'lucide-react'
import {
  MobileActionRow,
  MobileEmptyState,
  MobileSection,
  mobileActionBtn,
  mobileCard,
} from './mobileLayout'
import { budgetSpentBarWidthPct, getBudgetBurnBarClass, getBudgetBurnLabel, getBudgetBurnLevel } from '../../utils/budgetBurn'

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
  subcategoryNamesMap: Record<string, string[]>
  subcategoryBudgetsMap: Record<string, BudgetRow>
  splitCategories: Record<string, boolean>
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
  onToggleSplit?: (cat: string, enabled: boolean) => void
  onApplySplit?: (cat: string, alloc: number, subs: string[]) => void
  monthLabel?: string
  onPrevMonth?: () => void
  onNextMonth?: () => void
}

const fmt = (n: number) => `₹${Math.round(n).toLocaleString('en-IN')}`

export const MobileBudget: React.FC<MobileBudgetProps> = ({
  monthlyTakeHome,
  mainBudgetsMap,
  subcategoryNamesMap,
  subcategoryBudgetsMap,
  splitCategories,
  expandedCategories,
  onToggleExpand,
  onAutoAllocate,
  autoAllocating,
  onAdd,
  freePlanHint,
  onEditCategory,
  editingCategory,
  editAmount,
  onEditAmountChange,
  onSaveEdit,
  onCancelEdit,
  onAddSubCap,
  onToggleSplit,
  onApplySplit,
  monthLabel,
  onPrevMonth,
  onNextMonth,
}) => {
  const mainKeys = Object.keys(mainBudgetsMap)
  const totalSpent = mainKeys.reduce((sum, key) => sum + Number(mainBudgetsMap[key].spent_amount || mainBudgetsMap[key].spent || 0), 0)
  const categoryTotal = mainKeys.reduce((sum, key) => sum + Number(mainBudgetsMap[key].allocated_amount || 0), 0)
  const overIncome = monthlyTakeHome > 0 && categoryTotal > monthlyTakeHome + 1
  const budgetLimit = monthlyTakeHome
  const spentPct = budgetSpentBarWidthPct(totalSpent, budgetLimit)

  return (
    <div className="mobile-page space-y-4 font-sans">
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <button type="button" onClick={onPrevMonth} className="min-h-[44px] px-2">‹</button>
          <span className="text-sm font-bold">{monthLabel}</span>
          <button type="button" onClick={onNextMonth} className="min-h-[44px] px-2">›</button>
        </div>
        <p className="text-[11px] font-mono pf-text-muted">Spent {fmt(totalSpent)} · Limit {fmt(budgetLimit)}</p>
        {overIncome && (
          <p className="text-[11px] font-semibold text-warning">
            Caps total {fmt(categoryTotal)}, {fmt(categoryTotal - monthlyTakeHome)} over income.
          </p>
        )}
        <div className="h-3 rounded-full bg-surface-muted overflow-hidden">
          <div
            className={`h-full ${budgetLimit > 0 && totalSpent > budgetLimit ? 'bg-expense' : 'bg-brand'}`}
            style={{ width: `${spentPct}%` }}
          />
        </div>
      </div>

      <MobileActionRow>
        <button type="button" onClick={onAutoAllocate} disabled={autoAllocating} className={`${mobileActionBtn} pf-btn-ai border border-ai-border`}>
          <Zap className="w-4 h-4" /> {autoAllocating ? 'Allocating…' : 'Auto-Allocate'}
        </button>
        <button type="button" onClick={onAdd} className={`${mobileActionBtn} pf-btn-primary`}>
          <Plus className="w-4 h-4" /> Add cap
        </button>
      </MobileActionRow>

      {freePlanHint && <p className="text-[10px] pf-text-muted font-mono">{freePlanHint}</p>}

      <MobileSection title="Budget allocations">
        {mainKeys.length === 0 ? (
          <MobileEmptyState title="No budgets yet" hint="Add caps or auto-allocate" actionLabel="+ Add cap" onAction={onAdd} />
        ) : (
          <div className="space-y-2">
            {mainKeys.map((catName) => {
              const b = mainBudgetsMap[catName]
              const spent = parseFloat(String(b.spent_amount ?? b.spent ?? 0))
              const alloc = parseFloat(String(b.allocated_amount ?? 0))
              const barPct = budgetSpentBarWidthPct(spent, alloc)
              const pct = alloc > 0 ? Math.round((spent / alloc) * 100) : spent > 0 ? 100 : 0
              const isOver = alloc > 0 && spent > alloc
              const burnLabel = getBudgetBurnLabel(spent, alloc)
              const subs = subcategoryNamesMap[catName] || []
              const expanded = !!expandedCategories[catName]
              const splitOn = !!splitCategories[catName]

              return (
                <div key={b.id || catName} className={`${mobileCard()} space-y-2`}>
                  <button type="button" onClick={() => onToggleExpand(catName)} className="w-full flex items-center justify-between gap-2 touch-manipulation min-h-[44px]">
                    <div className="flex items-center gap-2 min-w-0">
                      {expanded ? <ChevronDown className="w-4 h-4 text-brand shrink-0" /> : <ChevronRight className="w-4 h-4 pf-text-muted shrink-0" />}
                      <p className="text-sm font-bold pf-text truncate text-left">{catName}</p>
                    </div>
                    <div className="text-right font-mono text-xs flex-shrink-0">
                      <p className={isOver ? 'text-expense font-bold' : 'pf-text font-bold'}>
                        {fmt(spent)} / {fmt(alloc)}
                      </p>
                      <p className="pf-text-muted">{pct}%{burnLabel ? ` · ${burnLabel.split(' · ').pop()}` : ''}</p>
                    </div>
                  </button>
                  <div className="h-1.5 rounded-full bg-surface-muted overflow-hidden">
                    <div
                      className={`h-full ${getBudgetBurnBarClass(getBudgetBurnLevel(spent, alloc))}`}
                      style={{ width: `${barPct}%` }}
                    />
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
                      <button type="button" onClick={onCancelEdit} className="text-xs pf-text-muted min-h-[44px] px-2">Cancel</button>
                    </div>
                  ) : (
                    <button type="button" onClick={() => onEditCategory(catName, alloc)} className="text-[11px] text-brand font-bold touch-manipulation min-h-[44px]">
                      Edit cap
                    </button>
                  )}
                  {expanded && subs.length > 0 && (
                    <div className="pt-2 border-t border-border-subtle space-y-2">
                      {onToggleSplit ? (
                        <label className="flex items-center justify-between text-[11px] font-mono pf-text-muted">
                          <span>Split allocation</span>
                          <input
                            type="checkbox"
                            checked={splitOn}
                            onChange={(e) => onToggleSplit(catName, e.target.checked)}
                          />
                        </label>
                      ) : null}
                      {splitOn && onApplySplit ? (
                        <button
                          type="button"
                          className="text-[11px] font-bold text-brand touch-manipulation min-h-[44px]"
                          onClick={() => onApplySplit(catName, alloc, subs)}
                        >
                          Apply even split ({fmt(alloc / subs.length)} each)
                        </button>
                      ) : null}
                      {subs.map((subName) => {
                        const subKey = `${catName} - ${subName}`
                        const subRow = subcategoryBudgetsMap[subKey]
                        const subSpent = parseFloat(String(subRow?.spent_amount ?? subRow?.spent ?? 0))
                        const subAlloc = subRow
                          ? parseFloat(String(subRow.allocated_amount ?? 0))
                          : splitOn
                            ? alloc / subs.length
                            : 0
                        const subBarPct = budgetSpentBarWidthPct(subSpent, subAlloc)
                        const subOver = subAlloc > 0 && subSpent > subAlloc

                        return (
                          <div key={subKey} className="rounded-lg border border-border-subtle bg-surface-muted/50 p-2 space-y-1.5">
                            <div className="flex items-center justify-between gap-2 text-[11px] font-mono">
                              <span className="pf-text font-sans font-semibold truncate">{subName}</span>
                              <span className={subOver ? 'text-expense font-bold' : 'pf-text font-bold'}>
                                {fmt(subSpent)}
                                {subAlloc > 0 ? ` / ${fmt(subAlloc)}` : ''}
                              </span>
                            </div>
                            {subAlloc > 0 ? (
                              <div className="h-1 rounded-full bg-surface-muted overflow-hidden">
                                <div
                                  className={`h-full ${subOver ? 'bg-expense' : 'bg-brand'}`}
                                  style={{ width: `${subBarPct}%` }}
                                />
                              </div>
                            ) : null}
                            <button
                              type="button"
                              onClick={() => onAddSubCap(catName, subName, subRow ? subAlloc : undefined)}
                              className="text-[10px] text-brand font-bold touch-manipulation min-h-[36px]"
                            >
                              {subRow ? 'Edit sub-cap' : 'Set sub-cap'}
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
