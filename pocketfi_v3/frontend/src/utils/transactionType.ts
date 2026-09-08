/**
 * Classify CSV direction labels into income | expense | transfer.
 * Transfer In / Transfer Out must be checked before loose "in" / "out" matching.
 */

const normalizeLabel = (value: string) => (value || '').trim().toLowerCase().replace(/\./g, '')

export const matchAccountName = (label: string, knownAccountNames: string[]): string | null => {
  if (!label || ['-', '', '—', 'Standard'].includes(label.trim())) return null
  const norm = normalizeLabel(label)
  const exact = new Map(knownAccountNames.filter(Boolean).map((name) => [name.toLowerCase(), name]))
  if (exact.has(norm)) return exact.get(norm) || null
  for (const name of knownAccountNames) {
    const n = name.toLowerCase()
    if (norm.includes(n) || n.includes(norm)) return name
  }
  return null
}

const isSameAccountLabel = (a: string, b: string) => normalizeLabel(a) === normalizeLabel(b)

export const classifyTransactionType = (
  direction: string,
  options?: {
    source?: string
    category?: string
    subcategory?: string
    knownAccountNames?: string[]
  },
): 'income' | 'expense' | 'transfer' => {
  const known = options?.knownAccountNames || []
  const d = normalizeLabel(direction)

  if (d.includes('transfer') || d.includes('xfer') || d === 'trf' || d === 'tr') {
    return 'transfer'
  }

  if (options?.source && known.length > 0) {
    const dest =
      matchAccountName(options.category || '', known) ||
      matchAccountName(options.subcategory || '', known)
    if (dest && !isSameAccountLabel(dest, options.source)) {
      return 'transfer'
    }
  }

  if (['expense', 'exp', 'debit', 'withdrawal', 'spent', 'paid'].some((k) => d.includes(k))) {
    return 'expense'
  }
  if (/\bout\b/.test(d)) return 'expense'

  if (['income', 'credit', 'deposit', 'salary'].some((k) => d.includes(k))) {
    return 'income'
  }
  if (/\bin\b/.test(d)) return 'income'

  return 'expense'
}

export const resolveTransferCounterparty = (
  source: string,
  category: string,
  subcategory: string,
  knownAccountNames: string[],
): string | null => {
  for (const field of [category, subcategory]) {
    const matched = matchAccountName(field || '', knownAccountNames)
    if (matched && source && !isSameAccountLabel(matched, source)) return matched
  }
  return null
}
