import React, { useState, useEffect } from 'react'
import { GlassCard } from '../components/GlassCard'
import { Edit2, Trash2, Plus, AlertCircle, Zap, ListFilter, ChevronRight, ChevronDown } from 'lucide-react'
import {
  fetchBudgets, saveBudget, deleteBudget,
  fetchTransactions,
} from '../services/api'
import { UserProfile } from '../types'
import { EXPENSE_TAXONOMY, getExpenseSubcategoryGroups, getExpenseSubcategories, resolveExpenseCategoryKey } from '../utils/taxonomy'
import { GroupedSelectOptions } from '../components/TaxonomySelectOptions'
import { PF_FIELD, PF_SELECT, PF_LABEL, PF_BTN_SECONDARY, PF_BTN_PRIMARY } from '../utils/formClasses'

interface BudgetPageProps {
  profile?: UserProfile | null
}

export const BudgetPage: React.FC<BudgetPageProps> = ({ profile }) => {
  // Main Budget State
  const [budgets, setBudgets] = useState<any[]>([])
  const [editingCategory, setEditingCategory] = useState<string | null>(null)
  const [editAmount, setEditAmount] = useState('')

  // User Profile Inflow State
  const [monthlyTakeHome, setMonthlyTakeHome] = useState<number>(350000)
  const [autoAllocating, setAutoAllocating] = useState(false)

  // Expandable List Rows State
  const [expandedCategories, setExpandedCategories] = useState<Record<string, boolean>>({
    'Food & Dining': true,
    'Household & Utilities': true
  })

  // Add New Budget Modal State
  const [showAddModal, setShowAddModal] = useState(false)
  const [newMainCategory, setNewMainCategory] = useState('Food & Dining')
  const [newSubcategory, setNewSubcategory] = useState('')
  const [newAllocatedAmount, setNewAllocatedAmount] = useState('')

  const loadData = async (options?: { silent?: boolean }) => {
    try {
      const now = new Date()
      const [bData, txData] = await Promise.all([
        fetchBudgets().catch(() => []),
        fetchTransactions(
          undefined,
          'expense',
          1,
          250,
          now.getMonth() + 1,
          now.getFullYear()
        ).catch(() => ({ items: [] }))
      ])

      const userInflow = profile?.monthly_take_home || 350000
      setMonthlyTakeHome(userInflow)

      const spentMap: Record<string, number> = {}
      if (txData?.items) {
        txData.items.forEach((tx: any) => {
          let catKey = tx.category || 'General'
          if (tx.subcategory) {
            spentMap[`${catKey} - ${tx.subcategory}`] = (spentMap[`${catKey} - ${tx.subcategory}`] || 0) + (parseFloat(tx.amount) || 0)
          }
          spentMap[catKey] = (spentMap[catKey] || 0) + (parseFloat(tx.amount) || 0)
        })
      }

      // Calculate default formula amounts for ALL taxonomy categories based on profile inflow
      const needs = userInflow * 0.50
      const wants = userInflow * 0.30
      const savings = userInflow * 0.20

      const defaultCategoryCaps: Record<string, number> = {
        'Food & Dining': Math.round(needs * 0.30),
        'Household & Utilities': Math.round(needs * 0.45),
        'Travel & Transport': Math.round(needs * 0.15),
        'Health & Medical': Math.round(needs * 0.10),
        'Social Life & Entertainment': Math.round(wants * 0.35),
        'Shopping & Clothes': Math.round(wants * 0.35),
        'Bills & Subscriptions': Math.round(wants * 0.30),
        'Investments & Savings': Math.round(savings * 0.80),
        'Education & Learning': Math.round(savings * 0.20),
        'Miscellaneous': 15000
      }

      let initialBudgets = bData
      if (!initialBudgets || initialBudgets.length === 0) {
        initialBudgets = Object.keys(defaultCategoryCaps).map((cat, idx) => ({
          id: (idx + 1).toString(),
          category: cat,
          allocated_amount: defaultCategoryCaps[cat]
        }))
      }

      const mergedBudgets = initialBudgets.map((b: any) => ({
        ...b,
        spent_amount: spentMap[b.category] ?? b.spent_amount ?? 0
      }))

      setBudgets(mergedBudgets)
    } catch (e) {
      console.error(e)
    }
  }

  useEffect(() => {
    loadData()
  }, [profile?.monthly_take_home])

  const toggleCategoryExpand = (catName: string) => {
    setExpandedCategories(prev => ({ ...prev, [catName]: !prev[catName] }))
  }

  const handleApply50_30_20_Allocations = async () => {
    setAutoAllocating(true)
    const needs = monthlyTakeHome * 0.50
    const wants = monthlyTakeHome * 0.30
    const savings = monthlyTakeHome * 0.20

    const autoPlan = [
      { category: 'Food & Dining', amount: Math.round(needs * 0.30) },
      { category: 'Household & Utilities', amount: Math.round(needs * 0.45) },
      { category: 'Travel & Transport', amount: Math.round(needs * 0.15) },
      { category: 'Health & Medical', amount: Math.round(needs * 0.10) },
      { category: 'Social Life & Entertainment', amount: Math.round(wants * 0.35) },
      { category: 'Shopping & Clothes', amount: Math.round(wants * 0.35) },
      { category: 'Bills & Subscriptions', amount: Math.round(wants * 0.30) },
      { category: 'Investments & Savings', amount: Math.round(savings * 0.80) },
      { category: 'Education & Learning', amount: Math.round(savings * 0.20) },
      { category: 'Miscellaneous', amount: 15000 }
    ]

    try {
      for (const item of autoPlan) {
        await saveBudget(item.category, item.amount)
      }
      await loadData({ silent: true })
    } catch (e) {
      console.error(e)
    } finally {
      setAutoAllocating(false)
    }
  }

  const handleSaveBudgetLimit = async (category: string, amountToSave?: number) => {
    const val = amountToSave !== undefined ? amountToSave : parseFloat(editAmount)
    if (isNaN(val)) return
    try {
      await saveBudget(category, val)
      setEditingCategory(null)
      setEditAmount('')
      await loadData({ silent: true })
    } catch (e) {
      console.error(e)
    }
  }

  const openAddBudgetModal = () => {
    setNewMainCategory('Food & Dining')
    setNewSubcategory('')
    setNewAllocatedAmount('')
    setShowAddModal(true)
  }

  const openEditSubCapModal = (catName: string, subName: string, existingAmount?: number) => {
    setNewMainCategory(catName)
    setNewSubcategory(subName)
    setNewAllocatedAmount(existingAmount != null ? String(existingAmount) : '')
    setShowAddModal(true)
  }

  const closeAddBudgetModal = () => {
    setShowAddModal(false)
    setNewSubcategory('')
    setNewAllocatedAmount('')
  }

  const handleAddBudgetSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    const amount = parseFloat(newAllocatedAmount)
    if (!newAllocatedAmount || Number.isNaN(amount)) return

    const mainKey = resolveExpenseCategoryKey(newMainCategory)
    const validSubs = getExpenseSubcategories(mainKey)
    const sub = newSubcategory.trim()

    let categoryKey = newMainCategory
    // Only attach subcategory when explicitly selected and valid for this main category
    if (sub && validSubs.includes(sub)) {
      categoryKey = `${newMainCategory} - ${sub}`
    }

    try {
      await saveBudget(categoryKey, amount)
      closeAddBudgetModal()
      await loadData({ silent: true })
    } catch (e) {
      console.error(e)
    }
  }

  const handleDeleteBudgetLimit = async (id: string) => {
    try {
      await deleteBudget(id)
      loadData({ silent: true })
    } catch (e) {
      console.error(e)
    }
  }

  const expenseTaxonomyKeys = Object.keys(EXPENSE_TAXONOMY)
  const selectedCategoryKey = resolveExpenseCategoryKey(newMainCategory)
  const currentSubcategoryGroups = getExpenseSubcategoryGroups(selectedCategoryKey)
  const currentSubcategories = getExpenseSubcategories(selectedCategoryKey)

  // Split budgets into Major Categories vs Subcategory limits
  const mainBudgetsMap: Record<string, any> = {}
  const subcategoryBudgetsMap: Record<string, any> = {}

  budgets.forEach(b => {
    if (b.category.includes(' - ')) {
      subcategoryBudgetsMap[b.category] = b
    } else {
      mainBudgetsMap[b.category] = b
    }
  })

  const needsCategories = ['Food & Dining', 'Groceries & Essentials', 'Housing & Utilities', 'Travel & Transport', 'Health & Medical', 'Education & Learning']
  const wantsCategories = ['Entertainment & Social', 'Shopping & Personal', 'Bills & Subscriptions', 'Miscellaneous']

  const getCategoryGroupBadge = (catName: string) => {
    if (needsCategories.includes(catName)) return { label: 'Needs (50%)', cls: 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30' }
    if (wantsCategories.includes(catName)) return { label: 'Wants (30%)', cls: 'bg-purple-500/20 text-purple-400 border-purple-500/30' }
    return { label: 'Savings & Debt (20%)', cls: 'bg-cyan-500/20 text-cyan-300 border-cyan-500/30' }
  }

  return (
    <div className="space-y-6 font-sans">
      {/* LIST FORMAT: Major Categories with Expandable Subcategory List Rows */}
      <GlassCard elevated>
        <div className="flex items-center justify-between gap-4 mb-4 border-b border-white/10 pb-3">
          <div className="flex items-center gap-2">
            <ListFilter className="w-5 h-5 text-cyan-400" />
            <span className="font-bold text-white text-sm">Budget Allocations</span>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={handleApply50_30_20_Allocations}
              disabled={autoAllocating}
              className="p-2.5 rounded-xl bg-purple-600/80 hover:bg-purple-500 text-white font-bold text-xs transition-all shadow-lg flex items-center gap-1.5 border border-purple-500/40"
              title="Auto-Allocate budget limits based on monthly take-home salary"
            >
              <Zap className="w-4 h-4 text-amber-300" />
              <span className="hidden sm:inline">{autoAllocating ? 'Allocating...' : 'Auto-Allocate'}</span>
            </button>

            <button
              onClick={openAddBudgetModal}
              className="p-2.5 rounded-xl bg-cyanAccent text-black font-bold text-xs hover:bg-cyan-300 transition-all shadow-lg flex items-center gap-1.5"
              title="Add Budget Limit (+)"
            >
              <Plus className="w-4 h-4 font-extrabold" />
              <span className="hidden sm:inline">Add Budget Limit</span>
            </button>
          </div>
        </div>

        {/* Collapsible List Format Table */}
        <div className="space-y-3 font-mono">
          {Object.keys(mainBudgetsMap).length === 0 ? (
            <div className="py-8 text-center text-[#86868b] text-xs">
              No budgets created yet. Click "+ Add Budget Limit" or "Auto-Allocate 50/30/20" above to begin.
            </div>
          ) : (
            Object.keys(mainBudgetsMap).map((catName) => {
              const b = mainBudgetsMap[catName]
              const isExpanded = !!expandedCategories[catName]

              const spent = parseFloat(b.spent_amount || b.spent || 0)
              const alloc = parseFloat(b.allocated_amount || b.allocated || 0)
              const pct = Math.min(100, Math.round((spent / Math.max(1, alloc)) * 100))
              const isOver = spent > alloc

              const badge = getCategoryGroupBadge(catName)
              const matchingKey = resolveExpenseCategoryKey(catName)
              const availableSubcategories = getExpenseSubcategories(matchingKey)

              return (
                <div key={b.id || catName} className="rounded-2xl bg-white/[0.03] border border-white/10 overflow-hidden transition-all">
                  {/* MAJOR CATEGORY HEADER ROW */}
                  <div
                    onClick={() => toggleCategoryExpand(catName)}
                    className="p-4 flex flex-col md:flex-row md:items-center justify-between gap-4 cursor-pointer hover:bg-white/[0.04] transition-colors"
                  >
                    <div className="flex items-center gap-3">
                      <div className="p-1.5 rounded-lg bg-white/10 text-white">
                        {isExpanded ? <ChevronDown className="w-4 h-4 text-cyan-300" /> : <ChevronRight className="w-4 h-4 text-[#86868b]" />}
                      </div>
                      <div>
                        <div className="flex items-center gap-2 font-sans">
                          <span className="font-bold text-white text-base">{catName}</span>
                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-mono border ${badge.cls}`}>
                            {badge.label}
                          </span>
                          {isOver && (
                            <span className="px-2 py-0.5 rounded text-[10px] bg-rose-500/20 text-rose-300 flex items-center gap-1 font-mono">
                              <AlertCircle className="w-3 h-3" /> Over Budget
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-[#86868b] font-sans mt-0.5">
                          {availableSubcategories.length} subcategories available • Click to expand
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-4 text-xs font-mono" onClick={(e) => e.stopPropagation()}>
                      <div className="text-right">
                        <span className="font-extrabold text-white text-sm">
                          ₹{spent.toLocaleString('en-IN')} / ₹{alloc.toLocaleString('en-IN')}
                        </span>
                        <span className="ml-2 text-[#86868b] text-xs">({pct}% spent)</span>
                      </div>

                      <div className="flex items-center gap-2">
                        {editingCategory === catName ? (
                          <div className="flex items-center gap-1">
                            <input
                              type="number"
                              value={editAmount}
                              onChange={(e) => setEditAmount(e.target.value)}
                              placeholder="New Limit"
                              className="w-24 p-1 rounded bg-black border border-white/20 text-white text-xs"
                            />
                            <button
                              onClick={() => handleSaveBudgetLimit(catName)}
                              className="px-2 py-1 bg-cyanAccent text-black font-bold rounded text-[11px]"
                            >
                              Save
                            </button>
                          </div>
                        ) : (
                          <button
                            onClick={() => { setEditingCategory(catName); setEditAmount(alloc.toString()); }}
                            className="p-1.5 rounded-lg bg-white/[0.06] text-[#86868b] hover:text-white"
                            title="Modify budget limit"
                          >
                            <Edit2 className="w-4 h-4" />
                          </button>
                        )}

                        <button
                          onClick={() => handleDeleteBudgetLimit(b.id)}
                          className="p-1.5 rounded-lg bg-white/[0.06] text-[#86868b] hover:text-rose-400"
                          title="Delete category budget"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Progress Bar for Major Category */}
                  <div className="w-full bg-white/10 h-1.5 overflow-hidden">
                    <div
                      className={`h-full transition-all duration-300 ${isOver ? 'bg-rose-500' : 'bg-cyanAccent'}`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>

                  {/* EXPANDED SUBCATEGORIES NESTED LIST */}
                  {isExpanded && (
                    <div className="p-4 bg-black/40 border-t border-white/10 space-y-2 font-sans">
                      <div className="flex items-center justify-between text-[11px] font-mono text-[#86868b] uppercase pb-1 border-b border-white/10">
                        <span>Subcategory Name</span>
                        <span>Subcategory Budget / Custom Cap Status</span>
                      </div>

                      {availableSubcategories.map((subName) => {
                        const subKey = `${catName} - ${subName}`
                        const subBudgetRecord = subcategoryBudgetsMap[subKey]

                        return (
                          <div
                            key={subName}
                            className="p-2.5 rounded-xl bg-white/[0.03] hover:bg-white/[0.06] border border-white/5 flex items-center justify-between text-xs transition-colors"
                          >
                            <div className="flex items-center gap-2">
                              <span className="text-cyan-400">└</span>
                              <span className="font-bold text-slate-200">{subName}</span>
                            </div>

                            <div className="flex items-center gap-3 font-mono">
                              {subBudgetRecord ? (
                                <span className="font-bold text-amber-300">
                                  Custom Cap: ₹{parseFloat(subBudgetRecord.allocated_amount || 0).toLocaleString('en-IN')}
                                </span>
                              ) : (
                                <span className="text-[#86868b] text-[11px]">Calculated inside {catName} cap</span>
                              )}

                              <button
                                onClick={() =>
                                  openEditSubCapModal(
                                    catName,
                                    subName,
                                    subBudgetRecord
                                      ? parseFloat(subBudgetRecord.allocated_amount || 0)
                                      : undefined,
                                  )
                                }
                                className="px-2.5 py-1 rounded-lg bg-white/[0.06] hover:bg-cyan-500/20 text-cyan-300 font-bold text-[11px] transition-all flex items-center gap-1"
                              >
                                <Plus className="w-3 h-3" />
                                <span>{subBudgetRecord ? 'Edit Sub-Cap' : 'Set Sub-Cap'}</span>
                              </button>
                            </div>
                          </div>
                        )
                      })}
                    </div>
                  )}
                </div>
              )
            })
          )}
        </div>
      </GlassCard>

      {/* ADD / CREATE NEW CATEGORY & SUBCATEGORY BUDGET MODAL */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md font-sans">
          <GlassCard elevated className="w-full max-w-md p-6 border border-white/20">
            <div className="flex items-center justify-between border-b border-white/10 pb-3 mb-4">
              <h3 className="text-base font-bold text-white flex items-center gap-2">
                <Plus className="w-5 h-5 text-cyanAccent" />
                Add Category / Subcategory Budget Limit
              </h3>
              <button onClick={closeAddBudgetModal} className="text-[#86868b] hover:text-white">✕</button>
            </div>

            <form onSubmit={handleAddBudgetSubmit} className="space-y-4 text-xs font-sans">
              <div>
                <label className={PF_LABEL}>Select Major Category *</label>
                <select
                  value={newMainCategory}
                  onChange={(e) => {
                    setNewMainCategory(e.target.value)
                    setNewSubcategory('')
                  }}
                  className={PF_SELECT}
                >
                  {expenseTaxonomyKeys.map(k => (
                    <option key={k} value={EXPENSE_TAXONOMY[k].label}>{EXPENSE_TAXONOMY[k].label}</option>
                  ))}
                  <option value="General">General Expense</option>
                </select>
              </div>

              <div>
                <label className={PF_LABEL}>Select Subcategory for "{newMainCategory}"</label>
                {currentSubcategories.length > 0 ? (
                  <select
                    value={newSubcategory}
                    onChange={(e) => setNewSubcategory(e.target.value)}
                    className={PF_SELECT}
                  >
                    <option value="">(Entire Major Category Level Budget)</option>
                    <GroupedSelectOptions groups={currentSubcategoryGroups} />
                  </select>
                ) : (
                  <p className="text-[11px] text-[#86868b]">Select a main category to see its available subcategories.</p>
                )}
              </div>

              <div>
                <label className={PF_LABEL}>Allocated Monthly Limit (₹) *</label>
                <input
                  type="number"
                  step="0.01"
                  required
                  placeholder="e.g. 15000"
                  value={newAllocatedAmount}
                  onChange={(e) => setNewAllocatedAmount(e.target.value)}
                  className={`${PF_FIELD} font-mono text-sm font-bold`}
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-4 border-t border-white/10">
                <button
                  type="button"
                  onClick={closeAddBudgetModal}
                  className={PF_BTN_SECONDARY}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className={PF_BTN_PRIMARY}
                >
                  Save Budget Limit
                </button>
              </div>
            </form>
          </GlassCard>
        </div>
      )}
    </div>
  )
}
