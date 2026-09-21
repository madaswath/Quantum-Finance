/** Offline Lite phase 2 — mutation queue replayed via /sync/offline-mutations */

import { apiClient } from './api'

const QUEUE_DB = 'pocketfi_offline_queue'
const STORE = 'mutations'

const queueListeners = new Set<() => void>()

function notifyQueueChange() {
  queueListeners.forEach((fn) => fn())
}

export function subscribeOfflineQueue(listener: () => void): () => void {
  queueListeners.add(listener)
  return () => queueListeners.delete(listener)
}

export async function getOfflineQueueCount(): Promise<number> {
  const rows = await listQueuedMutations()
  return rows.length
}

/** One opaque idempotency key per queued user action (never derived from tx fields). */
export function newOfflineIdempotencyKey(): string {
  return `offline:${crypto.randomUUID()}`
}

type QueuedMutation = {
  local_id: string
  idempotency_key: string
  operation: 'create_transaction' | 'update_budget'
  payload: Record<string, unknown>
  created_at: string
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(QUEUE_DB, 1)
    req.onupgradeneeded = () => {
      const db = req.result
      if (!db.objectStoreNames.contains(STORE)) {
        db.createObjectStore(STORE, { keyPath: 'local_id' })
      }
    }
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
}

export async function enqueueOfflineMutation(mutation: Omit<QueuedMutation, 'created_at'>) {
  if (typeof indexedDB === 'undefined') return
  const db = await openDb()
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE, 'readwrite')
    tx.objectStore(STORE).put({ ...mutation, created_at: new Date().toISOString() })
    tx.oncomplete = () => {
      notifyQueueChange()
      resolve()
    }
    tx.onerror = () => reject(tx.error)
  })
  db.close()
}

async function listQueuedMutations(): Promise<QueuedMutation[]> {
  if (typeof indexedDB === 'undefined') return []
  const db = await openDb()
  const rows = await new Promise<QueuedMutation[]>((resolve, reject) => {
    const tx = db.transaction(STORE, 'readonly')
    const req = tx.objectStore(STORE).getAll()
    req.onsuccess = () => resolve((req.result as QueuedMutation[]) || [])
    req.onerror = () => reject(req.error)
  })
  db.close()
  return rows
}

async function removeMutation(localId: string) {
  const db = await openDb()
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE, 'readwrite')
    tx.objectStore(STORE).delete(localId)
    tx.oncomplete = () => {
      notifyQueueChange()
      resolve()
    }
    tx.onerror = () => reject(tx.error)
  })
  db.close()
}

export async function flushOfflineMutationQueue(): Promise<void> {
  if (!navigator.onLine) return
  const pending = await listQueuedMutations()
  if (!pending.length) return
  const res = await apiClient.post('/sync/offline-mutations', {
    mutations: pending.map((m) => ({
      local_id: m.local_id,
      idempotency_key: m.idempotency_key,
      operation: m.operation,
      payload: m.payload,
    })),
  })
  const results: Array<{ local_id: string; status: string }> = res.data?.results || []
  for (const row of results) {
    if (row.status === 'applied' || row.status === 'duplicate') {
      await removeMutation(row.local_id)
    }
  }
  notifyQueueChange()
}
