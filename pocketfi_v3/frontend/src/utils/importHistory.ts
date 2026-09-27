export type ImportKind = 'assets' | 'transactions'

export type ImportBatchRecord = {
  id: string
  kind: ImportKind
  filename: string
  importedAt: string
  rowCount: number
  periodLabel?: string
  totalIn?: number
  totalOut?: number
  note?: string
}

const STORAGE_KEY = 'pocketfi.import.history.v1'

function storageKey(userId?: string) {
  return userId ? `${STORAGE_KEY}.${userId}` : STORAGE_KEY
}

export function loadImportHistory(userId?: string): ImportBatchRecord[] {
  try {
    const raw = localStorage.getItem(storageKey(userId))
    if (!raw) return []
    const parsed = JSON.parse(raw) as ImportBatchRecord[]
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

export function saveImportHistory(records: ImportBatchRecord[], userId?: string) {
  try {
    localStorage.setItem(storageKey(userId), JSON.stringify(records.slice(0, 20)))
  } catch {
    /* ignore quota */
  }
}

export function appendImportHistory(entry: Omit<ImportBatchRecord, 'id'>, userId?: string): ImportBatchRecord[] {
  const record: ImportBatchRecord = { ...entry, id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}` }
  const next = [record, ...loadImportHistory(userId)].slice(0, 20)
  saveImportHistory(next, userId)
  return next
}

export function removeImportHistory(id: string, userId?: string): ImportBatchRecord[] {
  const next = loadImportHistory(userId).filter((r) => r.id !== id)
  saveImportHistory(next, userId)
  return next
}
