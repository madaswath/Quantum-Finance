/** Offline Lite — read-only cached dashboard snapshot (IndexedDB). */

const DB_NAME = 'pocketfi_offline_lite'
const DB_VERSION = 1
const SNAPSHOT_STORE = 'dashboard_snapshot'

type DashboardSnapshot = {
  synced_at: string
  summary: unknown
  intelligence: unknown
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION)
    req.onupgradeneeded = () => {
      const db = req.result
      if (!db.objectStoreNames.contains(SNAPSHOT_STORE)) {
        db.createObjectStore(SNAPSHOT_STORE)
      }
    }
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
}

export async function saveDashboardSnapshot(summary: unknown, intelligence: unknown): Promise<void> {
  if (typeof indexedDB === 'undefined') return
  const db = await openDb()
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(SNAPSHOT_STORE, 'readwrite')
    tx.objectStore(SNAPSHOT_STORE).put(
      { synced_at: new Date().toISOString(), summary, intelligence } satisfies DashboardSnapshot,
      'latest',
    )
    tx.oncomplete = () => resolve()
    tx.onerror = () => reject(tx.error)
  })
  db.close()
}

export async function loadDashboardSnapshot(): Promise<DashboardSnapshot | null> {
  if (typeof indexedDB === 'undefined') return null
  const db = await openDb()
  const result = await new Promise<DashboardSnapshot | null>((resolve, reject) => {
    const tx = db.transaction(SNAPSHOT_STORE, 'readonly')
    const req = tx.objectStore(SNAPSHOT_STORE).get('latest')
    req.onsuccess = () => resolve((req.result as DashboardSnapshot) || null)
    req.onerror = () => reject(req.error)
  })
  db.close()
  return result
}

export function isOfflineLiteActive(): boolean {
  return typeof navigator !== 'undefined' && !navigator.onLine
}
