import {
  EXPENSE_TAXONOMY,
  INCOME_TAXONOMY,
  getExpenseCategoryLabel,
  type TaxonomyGroup,
} from './taxonomy'

export type TaxonomyOverrideRecord = {
  id: string
  category_type: 'expense' | 'income'
  main_key: string
  subcategory?: string | null
  operation: 'hide' | 'rename' | 'add'
  value?: string | null
}

export type MergedTaxonomyCategory = {
  key: string
  label: string
  groups: TaxonomyGroup[]
  isCustomMain?: boolean
  overrideIds: string[]
}

const subKey = (mainKey: string, sub: string) => `${mainKey}|${sub}`

export const buildMergedExpenseTaxonomy = (overrides: TaxonomyOverrideRecord[]): MergedTaxonomyCategory[] => {
  const hiddenMains = new Set<string>()
  const hiddenSubs = new Set<string>()
  const mainRenames = new Map<string, string>()
  const subRenames = new Map<string, string>()
  const addedSubs = new Map<string, { name: string; overrideId: string }[]>()
  const addedMains: MergedTaxonomyCategory[] = []

  overrides
    .filter((o) => o.category_type === 'expense')
    .forEach((o) => {
      if (o.operation === 'hide' && !o.subcategory) hiddenMains.add(o.main_key)
      if (o.operation === 'hide' && o.subcategory) hiddenSubs.add(subKey(o.main_key, o.subcategory))
      if (o.operation === 'rename' && !o.subcategory && o.value) mainRenames.set(o.main_key, o.value)
      if (o.operation === 'rename' && o.subcategory && o.value) subRenames.set(subKey(o.main_key, o.subcategory), o.value)
      if (o.operation === 'add' && !o.subcategory && o.value) {
        addedMains.push({
          key: o.main_key,
          label: o.value,
          groups: [{ label: 'Custom', items: [] }],
          isCustomMain: true,
          overrideIds: [o.id],
        })
      }
      if (o.operation === 'add' && o.subcategory) {
        const list = addedSubs.get(o.main_key) || []
        list.push({ name: o.subcategory, overrideId: o.id })
        addedSubs.set(o.main_key, list)
      }
    })

  const merged: MergedTaxonomyCategory[] = []

  Object.entries(EXPENSE_TAXONOMY).forEach(([key, def]) => {
    if (hiddenMains.has(key)) return
    const label = mainRenames.get(key) || def.label
    const groups = def.groups.map((group) => ({
      label: group.label,
      items: [
        ...group.items
          .filter((item) => !hiddenSubs.has(subKey(key, item)))
          .map((item) => subRenames.get(subKey(key, item)) || item),
        ...(addedSubs.get(key)?.map((x) => x.name) || []),
      ],
    }))
    merged.push({ key, label, groups, overrideIds: [] })
  })

  return [...merged, ...addedMains]
}

export const buildMergedIncomeTaxonomy = (overrides: TaxonomyOverrideRecord[]): MergedTaxonomyCategory[] => {
  const hiddenMains = new Set<string>()
  const hiddenSubs = new Set<string>()
  const mainRenames = new Map<string, string>()
  const subRenames = new Map<string, string>()
  const addedSubs = new Map<string, { name: string; overrideId: string }[]>()
  const addedMains: MergedTaxonomyCategory[] = []

  overrides
    .filter((o) => o.category_type === 'income')
    .forEach((o) => {
      if (o.operation === 'hide' && !o.subcategory) hiddenMains.add(o.main_key)
      if (o.operation === 'hide' && o.subcategory) hiddenSubs.add(subKey(o.main_key, o.subcategory))
      if (o.operation === 'rename' && !o.subcategory && o.value) mainRenames.set(o.main_key, o.value)
      if (o.operation === 'rename' && o.subcategory && o.value) subRenames.set(subKey(o.main_key, o.subcategory), o.value)
      if (o.operation === 'add' && !o.subcategory && o.value) {
        addedMains.push({
          key: o.main_key,
          label: o.value,
          groups: [{ label: 'Custom', items: [] }],
          isCustomMain: true,
          overrideIds: [o.id],
        })
      }
      if (o.operation === 'add' && o.subcategory) {
        const list = addedSubs.get(o.main_key) || []
        list.push({ name: o.subcategory, overrideId: o.id })
        addedSubs.set(o.main_key, list)
      }
    })

  const merged: MergedTaxonomyCategory[] = []

  Object.entries(INCOME_TAXONOMY).forEach(([key, def]) => {
    if (hiddenMains.has(key)) return
    const label = mainRenames.get(key) || def.label
    const groups = def.groups.map((group) => ({
      label: group.label,
      items: [
        ...group.items
          .filter((item) => !hiddenSubs.has(subKey(key, item)))
          .map((item) => subRenames.get(subKey(key, item)) || item),
        ...(addedSubs.get(key)?.map((x) => x.name) || []),
      ],
    }))
    merged.push({ key, label, groups, overrideIds: [] })
  })

  return [...merged, ...addedMains]
}

export const findExpenseMainKeyByLabel = (label: string): string | null => {
  const match = Object.keys(EXPENSE_TAXONOMY).find((key) => getExpenseCategoryLabel(key) === label)
  return match || null
}

export const findIncomeMainKeyByLabel = (label: string): string | null => {
  const match = Object.entries(INCOME_TAXONOMY).find(([, def]) => def.label === label)
  return match?.[0] || null
}

export const slugifyMainKey = (label: string) =>
  `custom_${label.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '') || 'category'}`
