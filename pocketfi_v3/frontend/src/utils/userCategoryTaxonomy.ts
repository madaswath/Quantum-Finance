import {
  EXPENSE_TAXONOMY,
  INCOME_TAXONOMY,
  getExpenseCategoryLabel,
  getExpenseSubcategories,
  getIncomeSubcategories,
} from './taxonomy'
import { findExpenseMainKeyByLabel, findIncomeMainKeyByLabel } from './taxonomyOverrides'

export type StoredUserCategory = {
  id?: string
  type: 'expense' | 'income'
  main_category: string
  subcategory?: string | null
}

export type CategoryTreeMain = {
  key: string
  label: string
  subs: string[]
  userAddedSubs: Set<string>
  isUserMain: boolean
}

function mergeCustomIntoExpense(custom: StoredUserCategory[]): CategoryTreeMain[] {
  const extraSubs = new Map<string, Set<string>>()
  const userMains = new Map<string, { label: string; subs: Set<string> }>()

  for (const c of custom) {
    if (c.type !== 'expense') continue
    const mainLabel = c.main_category?.trim()
    if (!mainLabel) continue
    const systemKey = findExpenseMainKeyByLabel(mainLabel)
    if (systemKey) {
      const set = extraSubs.get(systemKey) || new Set()
      if (c.subcategory?.trim()) set.add(c.subcategory.trim())
      extraSubs.set(systemKey, set)
    } else {
      const entry = userMains.get(mainLabel) || { label: mainLabel, subs: new Set<string>() }
      if (c.subcategory?.trim()) entry.subs.add(c.subcategory.trim())
      userMains.set(mainLabel, entry)
    }
  }

  const mains: CategoryTreeMain[] = Object.keys(EXPENSE_TAXONOMY).map((key) => {
    const baseSubs = getExpenseSubcategories(key)
    const added = extraSubs.get(key) || new Set<string>()
    const subs = [...baseSubs]
    for (const s of added) {
      if (!subs.includes(s)) subs.push(s)
    }
    return {
      key,
      label: getExpenseCategoryLabel(key),
      subs,
      userAddedSubs: added,
      isUserMain: false,
    }
  })

  for (const [key, meta] of userMains) {
    mains.push({
      key,
      label: meta.label,
      subs: [...meta.subs],
      userAddedSubs: meta.subs,
      isUserMain: true,
    })
  }

  return mains
}

function mergeCustomIntoIncome(custom: StoredUserCategory[]): CategoryTreeMain[] {
  const extraSubs = new Map<string, Set<string>>()
  const userMains = new Map<string, { label: string; subs: Set<string> }>()

  for (const c of custom) {
    if (c.type !== 'income') continue
    const mainLabel = c.main_category?.trim()
    if (!mainLabel) continue
    const systemKey = findIncomeMainKeyByLabel(mainLabel)
    if (systemKey) {
      const set = extraSubs.get(systemKey) || new Set()
      if (c.subcategory?.trim()) set.add(c.subcategory.trim())
      extraSubs.set(systemKey, set)
    } else {
      const entry = userMains.get(mainLabel) || { label: mainLabel, subs: new Set<string>() }
      if (c.subcategory?.trim()) entry.subs.add(c.subcategory.trim())
      userMains.set(mainLabel, entry)
    }
  }

  const mains: CategoryTreeMain[] = Object.keys(INCOME_TAXONOMY).map((key) => {
    const baseSubs = getIncomeSubcategories(key)
    const added = extraSubs.get(key) || new Set<string>()
    const subs = [...baseSubs]
    for (const s of added) {
      if (!subs.includes(s)) subs.push(s)
    }
    return {
      key,
      label: INCOME_TAXONOMY[key].label,
      subs,
      userAddedSubs: added,
      isUserMain: false,
    }
  })

  for (const [key, meta] of userMains) {
    mains.push({
      key,
      label: meta.label,
      subs: [...meta.subs],
      userAddedSubs: meta.subs,
      isUserMain: true,
    })
  }

  return mains
}

export const buildExpenseCategoryTree = (custom: StoredUserCategory[]) => mergeCustomIntoExpense(custom)

export const buildIncomeCategoryTree = (custom: StoredUserCategory[]) => mergeCustomIntoIncome(custom)

export const expenseSubcategoriesForUser = (mainKey: string, custom: StoredUserCategory[]) => {
  const tree = mergeCustomIntoExpense(custom)
  return tree.find((m) => m.key === mainKey)?.subs ?? getExpenseSubcategories(mainKey)
}

export const incomeCategoryTilesForUser = (custom: StoredUserCategory[]) => {
  return mergeCustomIntoIncome(custom).flatMap((main) =>
    main.subs.map((sub) => ({ mainKey: main.key, mainLabel: main.label, sub })),
  )
}
