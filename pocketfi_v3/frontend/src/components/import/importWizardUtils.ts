/** Helpers for import wizard summary and filtering. */

export type ImportReviewFilter =
  | 'all'
  | 'new'
  | 'income'
  | 'expenses'
  | 'transfers'
  | 'duplicates'
  | 'needs_review'

export type ImportCompletionStats = {
  imported: number
  duplicatesSkipped: number
  transferPairsLinked: number
  needsReview: number
  failed: number
  rememberedRules: number
}

export type EditableImportRow = Record<string, any> & {
  _remember_category?: boolean
}

export function rowNeedsReview(tx: EditableImportRow): boolean {
  if (tx.is_duplicate) return false
  const tax = tx.taxonomy_classification
  const nature = tx.nature
  return Boolean(
    tax?.requires_review ||
      nature?.requires_review ||
      tx.transaction_nature === 'UNKNOWN',
  )
}

export function isTransferRow(tx: EditableImportRow): boolean {
  return tx.type === 'transfer' || ['INTERNAL_TRANSFER', 'CREDIT_CARD_PAYMENT', 'INVESTMENT_TRANSFER'].includes(tx.transaction_nature)
}

export function computeImportSummary(rows: EditableImportRow[]) {
  const summary = {
    total: rows.length,
    expenses: 0,
    income: 0,
    transfers: 0,
    creditCardPayments: 0,
    duplicates: 0,
    needsReview: 0,
  }
  for (const tx of rows) {
    if (tx.is_duplicate) summary.duplicates += 1
    if (rowNeedsReview(tx)) summary.needsReview += 1
    if (isTransferRow(tx)) {
      summary.transfers += 1
      if (tx.transaction_nature === 'CREDIT_CARD_PAYMENT') summary.creditCardPayments += 1
    } else if (tx.type === 'income') summary.income += 1
    else if (tx.type === 'expense') summary.expenses += 1
  }
  return summary
}

export function filterImportRows(rows: EditableImportRow[], filter: ImportReviewFilter): EditableImportRow[] {
  switch (filter) {
    case 'new':
      return rows.filter((tx) => !tx.is_duplicate)
    case 'income':
      return rows.filter((tx) => tx.type === 'income')
    case 'expenses':
      return rows.filter((tx) => tx.type === 'expense')
    case 'transfers':
      return rows.filter((tx) => isTransferRow(tx))
    case 'duplicates':
      return rows.filter((tx) => tx.is_duplicate)
    case 'needs_review':
      return rows.filter((tx) => rowNeedsReview(tx))
    default:
      return rows
  }
}

export function statementPeriodFromRows(rows: EditableImportRow[]): string | null {
  const dates = rows
    .map((r) => String(r.date || '').trim())
    .filter(Boolean)
    .sort()
  if (!dates.length) return null
  if (dates.length === 1) return dates[0]
  return `${dates[0]} — ${dates[dates.length - 1]}`
}

export function detectInstitutionLabel(preview: any): string {
  const hints = preview?.tabular?.institution_hints
  if (Array.isArray(hints) && hints.length) return hints.join(', ')
  return preview?.column_mapping?.institution || 'Unknown institution'
}

export function detectDocumentTypeLabel(preview: any): string {
  const kind = preview?.tabular?.sheet_kind
  if (kind === 'holdings') return 'Investment holdings'
  return 'Bank / card transactions'
}

export function mappingReviewStatus(preview: any): { label: string; tone: 'ok' | 'review' } {
  if (preview?.column_mapping?.requires_manual_mapping) {
    return { label: 'Needs column mapping', tone: 'review' }
  }
  const conf = preview?.column_mapping?.confidence
  if (conf === 'REVIEW_REQUIRED' || conf === 'LOW') {
    return { label: 'Review recommended', tone: 'review' }
  }
  return { label: 'Ready to review', tone: 'ok' }
}
