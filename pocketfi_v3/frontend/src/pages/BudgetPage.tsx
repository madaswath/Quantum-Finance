import React, { useState, useEffect } from 'react'
import { GlassCard } from '../components/GlassCard'
import { Edit2, Trash2, Plus, AlertCircle, Zap, ListFilter, ChevronRight, ChevronDown, ChevronLeft, Calendar } from 'lucide-react'
import {
  fetchBudgets, saveBudget, deleteBudget,
  fetchTransactions, updateUserProfile,
} from '../services/api'
import { UserProfile } from '../types'
import { EXPENSE_TAXONOMY, getExpenseCategoryLabel, getExpenseSubcategoryGroups, getExpenseSubcategories, resolveExpenseCategoryKey, resolveExpenseCategoryLabel, resolveExpenseSubcategory } from '../utils/taxonomy'
import { GroupedSelectOptions } from '../components/TaxonomySelectOptions'
import { PF_FIELD, PF_SELECT, PF_LABEL, PF_BTN_SECONDARY, PF_BTN_PRIMARY } from '../utils/formClasses'
import { PremiumGate } from '../components/billing/PremiumGate'
import { usePremiumAccess } from '../core/billing/usePremiumAccess'
import { openUpgradeModal } from '../components/billing/BillingShell'
import {
  buildDefaultCategoryCaps,
  get503020Summary,
  getRecommendedCategoryCap,
  sumAllocatedByBucket,
  getMonthlyInvestSurplus,
} from '../utils/budget503020'
import { buildBudgetSpentMap } from '../utils/budgetSpent'
import { budgetSpentBarWidthPct } from '../utils/budgetBurn'
import { MobileBudget } from '../components/mobile/MobileBudget'
import { PageIntro } from '../components/navigation/PageIntro'

interface BudgetPageProps {
  profile?: UserProfile | null
}

export const BudgetPage: React.FC<BudgetPageProps> = ({ profile }) => {
  const { isPremium } = usePremiumAccess()
  const FREE_MAIN_CATEGORY_LIMIT = 7
  const FREE_SUBCATEGORY_PER_MAIN = 3
  // Main Budget State
  const [budgets, setBudgets] = useState<any[]>([])
  const [editingCategory, setEditingCategory] = useState<string | null>(null)
  const [editAmount, setEditAmount] = useState('')
  const [bulkEdit, setBulkEdit] = useState(false)
  const [bulkAmounts, setBulkAmounts] = useState<Record<string, string>>({})
  const [splitCategories, setSplitCategories] = useState<Record<string, boolean>>({})
  const [budgetMonth, setBudgetMonth] = useState(new Date().getMonth() + 1)
  const [budgetYear, setBudgetYear] = useState(new Date().getFullYear())

  // User Profile Inflow State
  const [monthlyTakeHome, setMonthlyTakeHome] = useState<number>(0)
  const [limitDraft, setLimitDraft] = useState('')
  const [loadingBudgets, setLoadingBudgets] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [autoAllocating, setAutoAllocating] = useState(false)

  // Expandable List Rows State
  const [expandedCategories, setExpandedCategories] = useState<Record<string, boolean>>({
    'Food': true,
  })

  // Add New Budget Modal State
  const [showAddModal, setShowAddModal] = useState(false)
  const [newMainCategory, setNewMainCategory] = useState('Food')
  const [newSubcategory, setNewSubcategory] = useState('')
  const [newAllocatedAmount, setNewAllocatedAmount] = useState('')

  const loadData = async (incomeOverride?: number) => {
    setLoadError('')
    try {
      const userInflow = Number(
        incomeOverride ?? (monthlyTakeHome > 0 ? monthlyTakeHome : profile?.monthly_take_home) ?? 0,
      )
      if (userInflow > 0) setMonthlyTakeHome(userInflow)

      const [bData, txData] = await Promise.all([
        fetchBudgets(budgetMonth, budgetYear),
        fetchTransactions(
          undefined,
          'expense',
          1,
          500,
          budgetMonth,
          budgetYear,
          undefined,
          undefined,
          { period: 'month' },
        ).catch(() => ({ items: [] })),
      ])

      const spentMap = buildBudgetSpentMap(txData?.items || [])
      let initialBudgets = Array.isArray(bData) ? bData : []
      const mainRows = initialBudgets.filter((row: { category?: string }) => !String(row.category || '').includes(' - '))
      const mainSum = mainRows.reduce((sum: number, row: { allocated_amount?: number }) => sum + Number(row.allocated_amount || 0), 0)
      if (userInflow > 0 && (mainRows.length === 0 || mainSum > userInflow + 1)) {
        const caps = buildDefaultCategoryCaps(userInflow)
        const saved = await Promise.all(
          Object.entries(caps).map(async ([category, amount]) => {
            try {
              return await saveBudget(category, amount)
            } catch {
              return { category, allocated_amount: amount }
            }
          }),
        )
        const extras = mainRows.filter((row: { category?: string }) => !caps[String(row.category || '')])
        await Promise.all(extras.map((row: { category?: string }) => saveBudget(String(row.category || ''), 0).catch(() => null)))
        const subs = initialBudgets.filter((row: { category?: string }) => String(row.category || '').includes(' - '))
        initialBudgets = [...saved, ...subs, ...extras.map((row: { category?: string }) => ({ ...row, allocated_amount: 0 }))]
      }

      const canonicalBudgetCategory = (name: string) => {
        const raw = String(name)
        const splitAt = raw.indexOf(' - ')
        if (splitAt === -1) return resolveExpenseCategoryLabel(raw)
        const main = raw.slice(0, splitAt)
        const sub = raw.slice(splitAt + 3)
        const key = resolveExpenseCategoryKey(main)
        const resolvedSub = resolveExpenseSubcategory(sub, key)
        return `${getExpenseCategoryLabel(key)} - ${resolvedSub || sub}`
      }

      const mergedByName = new Map<string, any>()
      for (const row of initialBudgets) {
        const category = canonicalBudgetCategory(row.category)
        const existing = mergedByName.get(category)
        if (!existing) {
          mergedByName.set(category, { ...row, category })
          continue
        }
        existing.allocated_amount = parseFloat(existing.allocated_amount || 0) + parseFloat(row.allocated_amount || 0)
      }

      const mergedBudgets = [...mergedByName.values()].map((b: any) => ({
        ...b,
        spent_amount: spentMap[b.category] ?? b.spent_amount ?? 0,
      }))

      setBudgets(mergedBudgets)
    } catch (e) {
      console.error(e)
      setLoadError('The budget could not be loaded. Check that you are signed in, then try again.')
    } finally {
      setLoadingBudgets(false)
    }
  }

  useEffect(() => {
    loadData()
  }, [profile?.monthly_take_home, budgetMonth, budgetYear])

  useEffect(() => {
    setLimitDraft(monthlyTakeHome > 0 ? String(monthlyTakeHome) : '')
  }, [monthlyTakeHome])

  const shiftBudgetMonth = (delta: number) => {
    const date = new Date(budgetYear, budgetMonth - 1 + delta, 1)
    setBudgetMonth(date.getMonth() + 1)
    setBudgetYear(date.getFullYear())
  }

  const toggleCategoryExpand = (catName: string) => {
    setExpandedCategories(prev => ({ ...prev, [catName]: !prev[catName] }))
  }

  const applyIncomeAllocation = async (income = monthlyTakeHome) => {
    if (income <= 0) {
      setLoadError('Enter monthly income. The category caps are a split of that amount.')
      return
    }
    setAutoAllocating(true)
    setLoadError('')
    try {
      const caps = buildDefaultCategoryCaps(income)
      const extras = budgets.filter((row) => !String(row.category || '').includes(' - ') && caps[row.category] == null)
      await Promise.all([
        ...Object.entries(caps).map(([category, amount]) => saveBudget(category, amount)),
        ...extras.map((row) => saveBudget(row.category, 0)),
      ])
      await loadData(income)
    } catch (e) {
      console.error(e)
      setLoadError('The income split could not be saved.')
    } finally {
      setAutoAllocating(false)
    }
  }

  const saveMonthlyLimit = async () => {
    const next = parseFloat(limitDraft)
    if (!Number.isFinite(next) || next <= 0) return
    try {
      await updateUserProfile({ monthly_take_home: next })
      setMonthlyTakeHome(next)
      setLoadError('')
      await applyIncomeAllocation(next)
    } catch (e) {
      console.error(e)
      setLoadError('The monthly income limit could not be saved.')
    }
  }

  const handleSaveBudgetLimit = async (category: string, amountToSave?: number) => {
    const val = amountToSave !== undefined ? amountToSave : parseFloat(editAmount)
    if (isNaN(val)) return
    const otherTotal = budgets
      .filter((row) => !String(row.category).includes(' - ') && row.category !== category)
      .reduce((sum, row) => sum + parseFloat(row.allocated_amount || 0), 0)
    if (monthlyTakeHome > 0 && otherTotal + val > monthlyTakeHome + 1) {
      setLoadError(`That amount puts the categories ₹${Math.round(otherTotal + val - monthlyTakeHome).toLocaleString('en-IN')} over the monthly limit of ₹${monthlyTakeHome.toLocaleString('en-IN')}.`)
      return
    }
    try {
      await saveBudget(category, val)
      setEditingCategory(null)
      setEditAmount('')
      await loadData()
    } catch (e) {
      console.error(e)
    }
  }

  const countMainCategories = (rows: any[] = budgets) =>
    rows.filter((b) => !String(b.category).includes(' - ')).length

  const countSubcategoriesForMain = (main: string, rows: any[] = budgets) =>
    rows.filter((b) => String(b.category).startsWith(`${main} - `)).length

  const openAddBudgetModal = () => {
    if (!isPremium && countMainCategories() >= FREE_MAIN_CATEGORY_LIMIT) {
      openUpgradeModal()
      return
    }
    setNewMainCategory('Food')
    setNewSubcategory('')
    setNewAllocatedAmount('')
    setShowAddModal(true)
  }

  const openEditSubCapModal = (catName: string, subName: string, existingAmount?: number) => {
    const subKey = `${catName} - ${subName}`
    const hasExisting = budgets.some((b) => b.category === subKey)
    if (!isPremium && !hasExisting && countSubcategoriesForMain(catName) >= FREE_SUBCATEGORY_PER_MAIN) {
      openUpgradeModal()
      return
    }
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

    const isSubBudget = categoryKey.includes(' - ')
    const existing = budgets.find((b) => b.category === categoryKey)
    if (!isPremium && !existing) {
      if (isSubBudget && countSubcategoriesForMain(newMainCategory) >= FREE_SUBCATEGORY_PER_MAIN) {
        openUpgradeModal()
        return
      }
      if (!isSubBudget && countMainCategories() >= FREE_MAIN_CATEGORY_LIMIT) {
        openUpgradeModal()
        return
      }
    }

    try {
      await saveBudget(categoryKey, amount)
      closeAddBudgetModal()
      await loadData()
    } catch (e) {
      console.error(e)
    }
  }

  const handleDeleteBudgetLimit = async (id: string) => {
    try {
      await deleteBudget(id)
      loadData()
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

  const subBudgetsMap: Record<string, any[]> = {}
  Object.entries(subcategoryBudgetsMap).forEach(([key, row]) => {
    const main = key.split(' - ')[0]
    if (!subBudgetsMap[main]) subBudgetsMap[main] = []
    subBudgetsMap[main].push(row)
  })

  const subcategoryNamesMap: Record<string, string[]> = {}
  Object.keys(mainBudgetsMap).forEach((catName) => {
    const matchingKey = resolveExpenseCategoryKey(catName)
    subcategoryNamesMap[catName] = getExpenseSubcategories(matchingKey)
  })

  const plan503020 = get503020Summary(monthlyTakeHome)
  const needsAllocated = sumAllocatedByBucket(budgets, 'need', monthlyTakeHome)
  const wantsAllocated = sumAllocatedByBucket(budgets, 'want', monthlyTakeHome)
  const investAllocated = sumAllocatedByBucket(budgets, 'invest', monthlyTakeHome)
  const investSurplusTarget = getMonthlyInvestSurplus(monthlyTakeHome)

  const monthNames = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
  const totalSpent = Object.values(mainBudgetsMap).reduce((sum, row: any) => sum + parseFloat(row.spent_amount || row.spent || 0), 0)
  const daysInMonth = new Date(budgetYear, budgetMonth, 0).getDate()
  const today = new Date()
  const isCurrentMonth = today.getFullYear() === budgetYear && today.getMonth() + 1 === budgetMonth
  const dayOfMonth = isCurrentMonth ? today.getDate() : daysInMonth
  const daysLeft = Math.max(0, daysInMonth - dayOfMonth)
  const categoryTotal = Object.values(mainBudgetsMap).reduce((sum, row: any) => sum + parseFloat(row.allocated_amount || row.allocated || 0), 0)
  const budgetLimit = monthlyTakeHome
  const overIncome = budgetLimit > 0 && categoryTotal > budgetLimit + 1
  const spentPct = budgetSpentBarWidthPct(totalSpent, budgetLimit)
  const pacePct = (dayOfMonth / daysInMonth) * 100
  const overBudget = budgetLimit > 0 && totalSpent > budgetLimit

  const saveBulkEdit = async () => {
    const entries = Object.entries(bulkAmounts)
    const total = entries.reduce((sum, [, value]) => sum + (parseFloat(value) || 0), 0)
    if (monthlyTakeHome > 0 && total > monthlyTakeHome + 1) {
      setLoadError(`Category caps total ₹${Math.round(total).toLocaleString('en-IN')}, which is ₹${Math.round(total - monthlyTakeHome).toLocaleString('en-IN')} over the monthly limit.`)
      return
    }
    setLoadError('')
    await Promise.all(entries.map(([category, value]) => {
      const next = parseFloat(value)
      if (!Number.isFinite(next)) return Promise.resolve()
      return saveBudget(category, next)
    }))
    setBulkEdit(false)
    await loadData(monthlyTakeHome > 0 ? monthlyTakeHome : undefined)
  }

  const openBulkEdit = () => {
    const next: Record<string, string> = {}
    Object.entries(mainBudgetsMap).forEach(([name, row]: [string, any]) => {
      next[name] = String(parseFloat(row.allocated_amount || row.allocated || 0))
    })
    setBulkAmounts(next)
    setBulkEdit(true)
  }

  const saveSubcategorySplit = async (catName: string, alloc: number, subs: string[]) => {
    if (subs.length === 0) return
    const share = Math.round((alloc / subs.length) * 100) / 100
    await Promise.all(subs.map((sub) => saveBudget(`${catName} - ${sub}`, share)))
    await loadData()
  }

  const newCategoryRecommendedCap = getRecommendedCategoryCap(newMainCategory, monthlyTakeHome)
  const freePlanHint = !isPremium
    ? `Free plan: ${countMainCategories()}/${FREE_MAIN_CATEGORY_LIMIT} main categories · up to ${FREE_SUBCATEGORY_PER_MAIN} sub-caps per category`
    : undefined

  return (
    <>
      <PageIntro
        title="Budget"
        subtitle={
          monthlyTakeHome > 0
            ? `₹${Math.max(0, Math.round(monthlyTakeHome - categoryTotal)).toLocaleString('en-IN')} left this month after these caps. Goals add your EMI on top of this living cost.`
            : 'Set monthly income so the caps can stay inside it. Goals add your EMI on top of this living cost.'
        }
      />
      <div className="lg:hidden">
        <MobileBudget
          monthlyTakeHome={monthlyTakeHome}
          needPool={plan503020.needPool}
          wantPool={plan503020.wantPool}
          investPool={investSurplusTarget}
          needLabel={plan503020.needLabel}
          wantLabel={plan503020.wantLabel}
          investLabel={plan503020.investLabel}
          needsAllocated={needsAllocated}
          wantsAllocated={wantsAllocated}
          investAllocated={investAllocated}
          mainBudgetsMap={mainBudgetsMap}
          subcategoryNamesMap={subcategoryNamesMap}
          subcategoryBudgetsMap={subcategoryBudgetsMap}
          splitCategories={splitCategories}
          expandedCategories={expandedCategories}
          onToggleExpand={toggleCategoryExpand}
          onAutoAllocate={() => { void applyIncomeAllocation() }}
          autoAllocating={autoAllocating}
          isPremium={isPremium}
          onAdd={openAddBudgetModal}
          freePlanHint={freePlanHint}
          onEditCategory={(category, amount) => {
            setEditingCategory(category)
            setEditAmount(String(amount))
          }}
          editingCategory={editingCategory}
          editAmount={editAmount}
          onEditAmountChange={setEditAmount}
          onSaveEdit={handleSaveBudgetLimit}
          onCancelEdit={() => {
            setEditingCategory(null)
            setEditAmount('')
          }}
          onAddSubCap={openEditSubCapModal}
          onToggleSplit={(cat, enabled) => setSplitCategories((prev) => ({ ...prev, [cat]: enabled }))}
          onApplySplit={saveSubcategorySplit}
          monthLabel={`${['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'][budgetMonth - 1]} ${budgetYear}`}
          onPrevMonth={() => shiftBudgetMonth(-1)}
          onNextMonth={() => shiftBudgetMonth(1)}
        />
      </div>

      <div className="hidden lg:block space-y-6 font-sans">
      <GlassCard elevated className="border-border">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div className="flex items-center gap-1 p-1 bg-surface-muted rounded-xl border border-border-subtle">
            <button type="button" onClick={() => shiftBudgetMonth(-1)} className="p-1 rounded-lg hover:bg-surface" title="Previous month">
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="px-2 text-sm font-bold flex items-center gap-1.5">
              <Calendar className="w-3.5 h-3.5 text-brand" />
              {monthNames[budgetMonth - 1]} {budgetYear}
            </span>
            <button type="button" onClick={() => shiftBudgetMonth(1)} className="p-1 rounded-lg hover:bg-surface" title="Next month">
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
          <p className="text-xs font-mono pf-text-muted">{daysLeft} day{daysLeft === 1 ? '' : 's'} left in this month</p>
        </div>
        <div className="flex flex-wrap items-end justify-between gap-3 text-xs font-mono mb-2">
          <span className="pf-text">Spent ₹{totalSpent.toLocaleString('en-IN')}</span>
          <label className="flex items-center gap-2 pf-text">
            Monthly limit
            <input
              type="number"
              min={0}
              value={limitDraft}
              onChange={(e) => setLimitDraft(e.target.value)}
              onBlur={() => { void saveMonthlyLimit() }}
              className="pf-field w-32 text-right"
            />
          </label>
        </div>
        <div className="relative h-3 w-full rounded-full bg-surface-muted overflow-hidden">
          <div className={`h-full ${overBudget ? 'bg-red-500' : 'bg-brand'}`} style={{ width: `${budgetLimit > 0 ? spentPct : 0}%` }} />
          <div className="absolute top-0 bottom-0 w-0.5 bg-foreground/40" style={{ left: `${pacePct}%` }} title="Pace for days elapsed" />
        </div>
        <p className="mt-2 text-xs pf-text">
          {loadingBudgets
            ? 'Loading the budget…'
            : budgetLimit <= 0
            ? 'Enter monthly income. Category caps are a split of that amount.'
            : overBudget
            ? `Spending is over income by ₹${(totalSpent - budgetLimit).toLocaleString('en-IN')}.`
            : `₹${Math.max(0, budgetLimit - totalSpent).toLocaleString('en-IN')} left of income.`}
        </p>
        {overIncome && (
          <p className="mt-1 text-xs font-semibold text-warning">
            Category caps total ₹{categoryTotal.toLocaleString('en-IN')}, which is ₹{(categoryTotal - budgetLimit).toLocaleString('en-IN')} over income. Lower a category, or raise the monthly limit.
          </p>
        )}
        {loadError && <p className="mt-1 text-xs font-semibold text-danger">{loadError}</p>}
      </GlassCard>

      {/* LIST FORMAT: Major Categories with Expandable Subcategory List Rows */}
      <GlassCard elevated>
        <div className="flex items-center justify-between gap-4 mb-4 border-b border-border-subtle pb-3">
          <div className="flex items-center gap-2">
            <ListFilter className="w-5 h-5 text-brand" />
            <span className="font-bold pf-text text-sm">Budget Allocations</span>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => { void applyIncomeAllocation() }}
              disabled={autoAllocating}
              className="p-2.5 rounded-xl pf-btn-ai text-xs transition-all shadow-lg flex items-center gap-1.5 border border-ai-border"
              title="Split monthly income across categories"
            >
              <Zap className="w-4 h-4 text-warning" />
              <span className="hidden sm:inline">{autoAllocating ? 'Allocating...' : 'Auto-Allocate'}</span>
            </button>

            <button
              type="button"
              onClick={openBulkEdit}
              className="p-2.5 rounded-xl bg-surface-muted text-xs flex items-center gap-1.5 border border-border-subtle"
            >
              <Edit2 className="w-4 h-4" />
              <span className="hidden sm:inline">Edit allocations</span>
            </button>

            {!isPremium && countMainCategories() >= FREE_MAIN_CATEGORY_LIMIT ? (
              <PremiumGate feature="budgets" layout="inline" />
            ) : (
              <button
                onClick={openAddBudgetModal}
                className="p-2.5 rounded-xl pf-btn-primary text-xs transition-all shadow-lg flex items-center gap-1.5"
                title="Add Budget Limit (+)"
              >
                <Plus className="w-4 h-4 font-extrabold" />
                <span className="hidden sm:inline">Add Budget Limit</span>
              </button>
            )}
          </div>
        </div>

        {bulkEdit && (
          <div className="mb-4 space-y-2 rounded-xl border border-border-subtle p-3">
            <p className="text-xs font-bold pf-text">Edit category allocations</p>
            <p className="text-[11px] pf-text-secondary">
              These caps must add up to at most the monthly limit of ₹{monthlyTakeHome.toLocaleString('en-IN')}.
            </p>
            {Object.keys(bulkAmounts).map((name) => (
              <label key={name} className="flex items-center justify-between gap-3 text-xs">
                <span className="truncate pf-text">{name}</span>
                <input
                  type="number"
                  value={bulkAmounts[name]}
                  onChange={(e) => setBulkAmounts((prev) => ({ ...prev, [name]: e.target.value }))}
                  className="pf-field w-28 pf-text"
                />
              </label>
            ))}
            {(() => {
              const draftTotal = Object.values(bulkAmounts).reduce((sum, value) => sum + (parseFloat(value) || 0), 0)
              const draftOver = monthlyTakeHome > 0 && draftTotal > monthlyTakeHome + 1
              return (
                <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
                  <p className={`text-[11px] font-semibold ${draftOver ? 'text-warning' : 'pf-text'}`}>
                    {draftOver
                      ? `Total ₹${Math.round(draftTotal).toLocaleString('en-IN')} is ₹${Math.round(draftTotal - monthlyTakeHome).toLocaleString('en-IN')} over the monthly limit.`
                      : `Total ₹${Math.round(draftTotal).toLocaleString('en-IN')} of ₹${monthlyTakeHome.toLocaleString('en-IN')}.`}
                  </p>
                  <div className="flex gap-2">
                    <button type="button" onClick={() => setBulkEdit(false)} className="px-3 py-1.5 rounded-lg bg-surface-muted text-xs pf-text">Cancel</button>
                    <button
                      type="button"
                      disabled={draftOver}
                      onClick={() => { void saveBulkEdit() }}
                      className="px-3 py-1.5 rounded-lg bg-brand text-brand-fg text-xs font-semibold disabled:opacity-50"
                    >
                      Save
                    </button>
                  </div>
                </div>
              )
            })()}
          </div>
        )}

        {!isPremium && (
          <p className="text-[10px] pf-text-muted mb-3 font-mono">
            Free plan: {countMainCategories()}/{FREE_MAIN_CATEGORY_LIMIT} main categories · up to {FREE_SUBCATEGORY_PER_MAIN} sub-caps per category
          </p>
        )}

        {/* Collapsible List Format Table */}
        <div className="space-y-3 font-mono">
          {Object.keys(mainBudgetsMap).length === 0 ? (
            <div className="py-8 text-center pf-text-muted text-xs">
              No budgets created yet. Click "+ Add Budget Limit" or "Auto-Allocate" above to begin.
            </div>
          ) : (
            Object.keys(mainBudgetsMap).map((catName) => {
              const b = mainBudgetsMap[catName]
              const isExpanded = !!expandedCategories[catName]

              const spent = parseFloat(b.spent_amount || b.spent || 0)
              const alloc = parseFloat(b.allocated_amount || b.allocated || 0)
              const pct = Math.min(100, Math.round((spent / Math.max(1, alloc)) * 100))
              const isOver = spent > alloc

              const recommendedCap = getRecommendedCategoryCap(catName, monthlyTakeHome)
              const matchingKey = resolveExpenseCategoryKey(catName)
              const availableSubcategories = getExpenseSubcategories(matchingKey)

              return (
                <div key={b.id || catName} className="rounded-2xl bg-surface-muted border border-border-subtle overflow-hidden transition-all">
                  {/* MAJOR CATEGORY HEADER ROW */}
                  <div
                    onClick={() => toggleCategoryExpand(catName)}
                    className="p-4 flex flex-col md:flex-row md:items-center justify-between gap-4 cursor-pointer hover:bg-surface-muted transition-colors"
                  >
                    <div className="flex items-center gap-3">
                      <div className="p-1.5 rounded-lg bg-surface-muted border border-border-subtle pf-text">
                        {isExpanded ? <ChevronDown className="w-4 h-4 text-brand" /> : <ChevronRight className="w-4 h-4 pf-text-muted" />}
                      </div>
                      <div>
                        <div className="flex items-center gap-2 font-sans">
                          <span className="font-bold pf-text text-base">{catName}</span>
                          {isOver ? (
                            <span className="px-2 py-0.5 rounded text-[10px] bg-expense-bg border border-expense/20 text-expense font-semibold flex items-center gap-1 font-mono">
                              <AlertCircle className="w-3 h-3" /> ₹{(spent - alloc).toLocaleString('en-IN')} over budget
                            </span>
                          ) : pct >= 90 ? (
                            <span className="px-2 py-0.5 rounded text-[10px] bg-warning-bg border border-warning/20 text-warning font-semibold flex items-center gap-1 font-mono">
                              <AlertCircle className="w-3 h-3" /> Near limit ({pct}%)
                            </span>
                          ) : null}
                        </div>
                        <p className="text-[11px] pf-text-secondary font-sans mt-0.5">
                          Cap: ₹{recommendedCap.toLocaleString('en-IN')}/mo · {availableSubcategories.length} subcategories
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-4 text-xs font-mono" onClick={(e) => e.stopPropagation()}>
                      <div className="text-right">
                        <span className="font-extrabold pf-text text-sm">
                          ₹{spent.toLocaleString('en-IN')} / ₹{alloc.toLocaleString('en-IN')}
                        </span>
                        <span className="ml-2 pf-text-secondary text-xs">({pct}% spent)</span>
                        {recommendedCap > 0 && alloc !== recommendedCap && (
                          <p className="text-[10px] text-warning mt-0.5">Cap target ₹{recommendedCap.toLocaleString('en-IN')}</p>
                        )}
                      </div>

                      <div className="flex items-center gap-2">
                        {editingCategory === catName ? (
                          <div className="flex items-center gap-1">
                            <input
                              type="number"
                              value={editAmount}
                              onChange={(e) => setEditAmount(e.target.value)}
                              placeholder="New Limit"
                              className="pf-field w-24 p-1 text-xs"
                            />
                            <button
                              onClick={() => handleSaveBudgetLimit(catName)}
                              className="px-2 py-1 rounded bg-brand text-brand-fg text-xs font-semibold"
                            >
                              Save
                            </button>
                            <button
                              onClick={() => setEditingCategory(null)}
                              className="px-2 py-1 rounded bg-surface-muted pf-text text-xs"
                            >
                              Cancel
                            </button>
                          </div>
                        ) : (
                          <button
                            onClick={() => { setEditingCategory(catName); setEditAmount(alloc.toString()); }}
                            className="p-1.5 rounded-lg bg-surface-muted pf-text-secondary hover:pf-text"
                            title="Modify budget limit"
                          >
                            <Edit2 className="w-4 h-4" />
                          </button>
                        )}

                        <button
                          onClick={() => handleDeleteBudgetLimit(b.id)}
                          className="p-1.5 rounded-lg bg-surface-muted pf-text-secondary hover:text-expense"
                          title="Delete category budget"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Predictive Progress Bar for Major Category */}
                  <div className="w-full bg-surface-muted h-2 overflow-hidden">
                    <div
                      className={`h-full transition-all duration-300 ${
                        isOver
                          ? 'bg-expense'
                          : pct >= 90
                          ? 'bg-rose-500'
                          : pct >= 70
                          ? 'bg-warning'
                          : 'bg-brand'
                      }`}
                      style={{ width: `${alloc > 0 ? Math.min(100, (spent / alloc) * 100) : spent > 0 ? 100 : 0}%` }}
                    />
                  </div>

                  {/* EXPANDED SUBCATEGORIES NESTED LIST */}
                  {isExpanded && (
                    <div className="p-4 bg-surface-muted border-t border-border-subtle space-y-2 font-sans">
                      <div className="flex items-center justify-between text-[11px] font-mono pf-text-muted uppercase pb-1 border-b border-border-subtle">
                        <span>Subcategory</span>
                        <label className="flex items-center gap-2 normal-case">
                          <span>Split allocation</span>
                          <input
                            type="checkbox"
                            checked={!!splitCategories[catName]}
                            onChange={(e) => setSplitCategories((prev) => ({ ...prev, [catName]: e.target.checked }))}
                          />
                        </label>
                      </div>

                      {splitCategories[catName] ? (
                        <div className="flex items-center justify-between text-xs pb-2">
                          <span>Even split of ₹{alloc.toLocaleString('en-IN')} across {availableSubcategories.length} subcategories</span>
                          <button
                            type="button"
                            className="px-2 py-1 rounded bg-brand text-white text-[11px] font-bold"
                            onClick={() => saveSubcategorySplit(catName, alloc, availableSubcategories)}
                          >
                            Apply split
                          </button>
                        </div>
                      ) : null}

                      {availableSubcategories.map((subName) => {
                        const subKey = `${catName} - ${subName}`
                        const subBudgetRecord = subcategoryBudgetsMap[subKey]
                        const subSpent = parseFloat(
                          String(subBudgetRecord?.spent_amount ?? subBudgetRecord?.spent ?? 0),
                        )
                        const subAlloc = subBudgetRecord
                          ? parseFloat(String(subBudgetRecord.allocated_amount || 0))
                          : splitCategories[catName] && availableSubcategories.length > 0
                            ? alloc / availableSubcategories.length
                            : 0
                        const subBarPct =
                          subAlloc > 0 ? Math.min(100, (subSpent / subAlloc) * 100) : subSpent > 0 ? 100 : 0
                        const subOver = subAlloc > 0 && subSpent > subAlloc

                        return (
                          <div
                            key={subName}
                            className="p-2.5 rounded-xl bg-surface border border-border-subtle space-y-1.5 text-xs"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <div className="flex items-center gap-2 min-w-0">
                                <span className="text-brand shrink-0">└</span>
                                <span className="font-bold pf-text truncate">{subName}</span>
                              </div>
                              <span className={`font-mono font-bold shrink-0 ${subOver ? 'text-expense' : 'pf-text'}`}>
                                ₹{subSpent.toLocaleString('en-IN')}
                                {subAlloc > 0 ? ` / ₹${Math.round(subAlloc).toLocaleString('en-IN')}` : ''}
                              </span>
                            </div>
                            {subAlloc > 0 ? (
                              <div className="h-1.5 rounded-full bg-surface-muted overflow-hidden">
                                <div
                                  className={`h-full ${subOver ? 'bg-expense' : 'bg-brand'}`}
                                  style={{ width: `${subBarPct}%` }}
                                />
                              </div>
                            ) : null}
                            <div className="flex items-center justify-end gap-2">
                              {!isPremium &&
                              !subBudgetRecord &&
                              countSubcategoriesForMain(catName) >= FREE_SUBCATEGORY_PER_MAIN ? (
                                <PremiumGate feature="budgets" layout="inline" />
                              ) : (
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
                                className="px-2.5 py-1 rounded-lg bg-surface-muted hover:bg-brand-muted border border-brand-border text-brand font-bold text-[11px]"
                              >
                                {subBudgetRecord ? 'Edit cap' : 'Set cap'}
                              </button>
                              )}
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
      </div>

      {/* ADD / CREATE NEW CATEGORY & SUBCATEGORY BUDGET MODAL */}
      {showAddModal && (
        <div className="fixed inset-0 z-[var(--z-overlay)] flex items-center justify-center p-4 bg-black/80 backdrop-blur-md font-sans">
          <GlassCard elevated className="w-full max-w-md p-6 border border-border max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-border-subtle pb-3 mb-4">
              <h3 className="text-base font-bold pf-text flex items-center gap-2">
                <Plus className="w-5 h-5 text-brand" />
                Add Category / Subcategory Budget Limit
              </h3>
              <button onClick={closeAddBudgetModal} className="pf-text-muted hover:pf-text">✕</button>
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
                  <p className="text-[11px] pf-text-muted">Select a main category to see its available subcategories.</p>
                )}
              </div>

              <div>
                <label className={PF_LABEL}>Allocated Monthly Limit (₹) *</label>
                {newCategoryRecommendedCap > 0 && (
                  <p className="mb-1 text-[10px] text-brand font-mono">
                    Recommended cap: ₹{newCategoryRecommendedCap.toLocaleString('en-IN')}/mo
                  </p>
                )}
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

              <div className="flex items-center justify-end gap-3 pt-4 border-t border-border-subtle">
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
    </>
  )
}
