import type { FileImportPreviewResponse, NormalizedHoldingCandidate } from '../../services/api'

export type ImportIntent = 'transactions' | 'investments'

export function parseImportHash(hash: string): ImportIntent {
  const h = hash.replace('#', '').toLowerCase()
  if (h === 'transactions') return 'transactions'
  if (h === 'investments' || h === 'assets' || h === '') return 'investments'
  return 'investments'
}

export function importHashForIntent(intent: ImportIntent): string {
  return intent === 'transactions' ? '#transactions' : '#investments'
}

export const HOLDING_ACTION_LABEL: Record<string, string> = {
  CREATE: 'New',
  UPDATE: 'Update',
  UNCHANGED: 'No change',
  REVIEW: 'Review',
  SKIP: 'Skip',
  ERROR: 'Issue',
}

export function humanDetectionTitle(preview: FileImportPreviewResponse, filename: string): string {
  const inst = preview.institution
  if (preview.import_kind === 'holdings') {
    if (inst) return `${inst} holdings`
    return filename.replace(/\.(csv|xlsx|tsv)$/i, '') || 'Investment holdings'
  }
  if (inst) return `${inst} statement`
  return filename.replace(/\.(csv|xlsx|tsv)$/i, '') || 'Transaction export'
}

export function humanDetectionSubtitle(preview: FileImportPreviewResponse): string {
  const inst = preview.institution ?? 'Finance export'
  const count = preview.holdings?.length ?? preview.total_records ?? 0
  if (preview.import_kind === 'holdings') {
    return `${inst} · Investments · ${count} holding${count === 1 ? '' : 's'}`
  }
  const tx = preview.preview_transactions?.length ?? preview.total_records ?? 0
  return `${inst} · Transactions · ${count || tx} row${(count || tx) === 1 ? '' : 's'}`
}

export function confidenceLabel(confidence?: number): string {
  if (confidence == null) return ''
  if (confidence >= 0.85) return 'High confidence'
  if (confidence >= 0.6) return 'Medium confidence'
  return 'Needs confirmation'
}

export type ImportErrorKind =
  | 'unsupported_file'
  | 'empty_file'
  | 'ambiguous_columns'
  | 'no_holdings'
  | 'wrong_intent'
  | 'generic'

export function classifyUploadError(message: string, intent: ImportIntent): ImportErrorKind {
  const m = message.toLowerCase()
  if (m.includes('unsupported') || m.includes('extension') || m.includes('415')) return 'unsupported_file'
  if (m.includes('empty')) return 'empty_file'
  if (m.includes('column') && (m.includes('map') || m.includes('manual'))) return 'ambiguous_columns'
  if (intent === 'investments' && (m.includes('no holding') || m.includes('holdings detected'))) return 'no_holdings'
  if (m.includes('transaction') && intent === 'investments') return 'wrong_intent'
  if (m.includes('no data') || m.includes('could not identify')) return 'empty_file'
  return 'generic'
}

export function isHoldingsPreview(preview: FileImportPreviewResponse): boolean {
  if (preview.import_kind === 'holdings') return true
  const rows = preview.holdings ?? preview.preview_holdings
  return Array.isArray(rows) && rows.length > 0
}

export function holdingNeedsReview(h: NormalizedHoldingCandidate): boolean {
  return Boolean(h.requires_review || h.import_action === 'REVIEW')
}
