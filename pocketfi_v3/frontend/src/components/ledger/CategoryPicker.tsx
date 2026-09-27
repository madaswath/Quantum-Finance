import React, { useEffect, useMemo, useState } from 'react'
import { ChevronDown, ChevronUp, Pencil, X } from 'lucide-react'
import { APP_PATHS } from '../../routing/paths'
import { EXPENSE_TAXONOMY } from '../../utils/taxonomy'
import { fetchCustomCategories } from '../../services/api'
import {
  buildExpenseCategoryTree,
  incomeCategoryTilesForUser,
  type StoredUserCategory,
} from '../../utils/userCategoryTaxonomy'

export function goToCategoriesSettings() {
  const url = `${APP_PATHS.settings}#categories`
  window.history.pushState({}, '', url)
  window.dispatchEvent(new PopStateEvent('popstate'))
}

export function goToAccounts() {
  window.history.pushState({}, '', `${APP_PATHS.assets}#accounts`)
  window.dispatchEvent(new PopStateEvent('popstate'))
}

type ExpenseProps = {
  mode: 'expense'
  categoryKey: string
  categoryLabel: string
  subcategory: string
  onCategory: (key: string) => void
  onSubcategory: (value: string) => void
}

type IncomeProps = {
  mode: 'income'
  categoryKey: string
  categoryLabel: string
  subcategory: string
  onCategory: (key: string) => void
  onSubcategory: (value: string) => void
}

type Props = (ExpenseProps | IncomeProps) & { label?: string }

export function CategoryPicker(props: Props) {
  const { label = 'Category', categoryKey, categoryLabel, subcategory, onCategory, onSubcategory } = props
  const [open, setOpen] = useState(false)
  const [expandedKey, setExpandedKey] = useState<string | null>(categoryKey)
  const [userCategories, setUserCategories] = useState<StoredUserCategory[]>([])

  useEffect(() => {
    if (!open) return
    void fetchCustomCategories()
      .then((rows) => setUserCategories(Array.isArray(rows) ? rows : []))
      .catch(() => setUserCategories([]))
  }, [open])

  const expenseTree = useMemo(
    () => buildExpenseCategoryTree(userCategories),
    [userCategories],
  )

  const incomeTiles = useMemo(() => incomeCategoryTilesForUser(userCategories), [userCategories])

  const expandedMain = expenseTree.find((m) => m.key === expandedKey)

  const pickIncome = (mainKey: string, sub: string) => {
    onCategory(mainKey)
    onSubcategory(sub)
    setOpen(false)
  }

  const pickExpenseSub = (mainKey: string, sub: string) => {
    onCategory(mainKey)
    onSubcategory(sub)
    setOpen(false)
  }

  const display = subcategory ? `${categoryLabel} · ${subcategory}` : categoryLabel

  return (
    <div className="col-span-2">
      <p className="pf-label mb-1">{label}</p>
      <button type="button" onClick={() => setOpen(true)} className="pf-field w-full text-left border-b-2 border-brand/40">
        {display}
      </button>
      {open ? (
        <div className="fixed inset-0 z-[85] flex flex-col justify-end bg-black/50" onClick={() => setOpen(false)}>
          <div className="bg-surface rounded-t-2xl max-h-[80vh] flex flex-col" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between px-4 py-3 bg-neutral-900 text-white rounded-t-2xl">
              <span className="font-bold text-sm">Category</span>
              <div className="flex items-center gap-3">
                <button type="button" onClick={goToCategoriesSettings} aria-label="Edit categories">
                  <Pencil className="w-4 h-4" />
                </button>
                <button type="button" onClick={() => setOpen(false)} aria-label="Close">
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>
            <div className="p-3 overflow-y-auto">
              {props.mode === 'income' ? (
                <div className="grid grid-cols-3 gap-2">
                  {incomeTiles.map((tile) => (
                    <button
                      key={`${tile.mainKey}-${tile.sub}`}
                      type="button"
                      onClick={() => pickIncome(tile.mainKey, tile.sub)}
                      className={`min-h-[56px] rounded-xl border px-2 py-2 text-xs font-semibold ${
                        subcategory === tile.sub ? 'border-brand bg-brand/10 text-brand' : 'border-border-subtle'
                      }`}
                    >
                      {tile.sub}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={goToCategoriesSettings}
                    className="min-h-[56px] rounded-xl border border-dashed border-border-subtle text-xs font-bold pf-text-muted"
                  >
                    Add
                  </button>
                </div>
              ) : (
                <div className="space-y-2">
                  <div className="grid grid-cols-3 gap-2">
                    {expenseTree.map((main) => {
                      const expanded = expandedKey === main.key
                      const labelText = main.isUserMain ? main.label : EXPENSE_TAXONOMY[main.key]?.label ?? main.label
                      return (
                        <button
                          key={main.key}
                          type="button"
                          onClick={() => {
                            setExpandedKey(expanded ? null : main.key)
                            onCategory(main.key)
                            if (main.subs.length === 1) pickExpenseSub(main.key, main.subs[0])
                          }}
                          className={`min-h-[56px] rounded-xl border px-2 py-2 text-xs font-semibold flex flex-col items-center justify-center gap-0.5 ${
                            categoryKey === main.key ? 'border-red-400 bg-red-500/10 text-red-600' : 'border-border-subtle'
                          }`}
                        >
                          <span className="text-center leading-tight">{labelText}</span>
                          {expanded ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
                        </button>
                      )
                    })}
                  </div>
                  {expandedMain ? (
                    <div className="grid grid-cols-3 gap-2 pt-2 border-t border-border-subtle">
                      {expandedMain.subs.map((sub) => (
                        <button
                          key={sub}
                          type="button"
                          onClick={() => pickExpenseSub(expandedMain.key, sub)}
                          className={`min-h-[48px] rounded-xl border px-2 py-2 text-xs font-semibold ${
                            subcategory === sub ? 'border-brand bg-brand/10 text-brand' : 'border-border-subtle'
                          }`}
                        >
                          {sub}
                        </button>
                      ))}
                      <button
                        type="button"
                        onClick={goToCategoriesSettings}
                        className="min-h-[48px] rounded-xl border border-dashed text-xs font-bold pf-text-muted"
                      >
                        Add
                      </button>
                    </div>
                  ) : null}
                </div>
              )}
            </div>
          </div>
        </div>
      ) : null}
    </div>
  )
}
