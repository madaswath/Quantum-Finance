import { normalizeTransactionCategory } from './taxonomy'

export function buildBudgetSpentMap(transactions: Array<Record<string, unknown>>): Record<string, number> {
  const spentMap: Record<string, number> = {}

  for (const tx of transactions) {
    if (String(tx.type || 'expense').toLowerCase() !== 'expense') continue
    const amt = Math.abs(parseFloat(String(tx.amount ?? 0)))
    if (!amt) continue

    const rawCat = String(tx.category || '').trim()
    const rawSub = String(tx.subcategory || '').trim()

    const { category, subcategory } = normalizeTransactionCategory({
      category: rawCat,
      subcategory: rawSub,
      merchant: String(tx.merchant || tx.description || ''),
      txType: 'expense',
    })

    if (subcategory) {
      const subKey = `${category} - ${subcategory}`
      spentMap[subKey] = (spentMap[subKey] || 0) + amt
    }
    if (category) {
      spentMap[category] = (spentMap[category] || 0) + amt
    }

    // Direct key matches if raw differs
    if (rawCat && rawCat !== category) {
      spentMap[rawCat] = (spentMap[rawCat] || 0) + amt
    }
    if (rawSub && rawCat) {
      const directSubKey = `${rawCat} - ${rawSub}`
      spentMap[directSubKey] = (spentMap[directSubKey] || 0) + amt
    }
  }

  return spentMap
}
