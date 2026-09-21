import React, { useEffect, useState } from 'react'
import { RefreshCw, WifiOff, Check } from 'lucide-react'
import { getOfflineQueueCount, subscribeOfflineQueue } from '../services/offlineQueue'
import { cn } from '../utils/cn'

export const OfflineSyncBanner: React.FC = () => {
  const [online, setOnline] = useState(() => (typeof navigator !== 'undefined' ? navigator.onLine : true))
  const [pending, setPending] = useState(0)
  const [justSynced, setJustSynced] = useState(false)

  useEffect(() => {
    const refresh = () => {
      void getOfflineQueueCount().then(setPending)
    }
    refresh()
    const unsub = subscribeOfflineQueue(refresh)
    const onOnline = () => {
      setOnline(true)
      refresh()
    }
    const onOffline = () => setOnline(false)
    window.addEventListener('online', onOnline)
    window.addEventListener('offline', onOffline)
    return () => {
      unsub()
      window.removeEventListener('online', onOnline)
      window.removeEventListener('offline', onOffline)
    }
  }, [])

  useEffect(() => {
    if (!online || pending > 0) {
      setJustSynced(false)
      return
    }
    const hadPending = sessionStorage.getItem('pocketfi_offline_had_pending') === '1'
    if (hadPending) {
      setJustSynced(true)
      sessionStorage.removeItem('pocketfi_offline_had_pending')
      const t = window.setTimeout(() => setJustSynced(false), 4000)
      return () => window.clearTimeout(t)
    }
  }, [online, pending])

  useEffect(() => {
    if (pending > 0) sessionStorage.setItem('pocketfi_offline_had_pending', '1')
  }, [pending])

  if (justSynced) {
    return (
      <div
        className="offline-sync-banner flex items-center gap-2 px-4 py-2 text-sm border-b border-border-subtle bg-success-muted text-success"
        role="status"
      >
        <Check className="w-4 h-4 shrink-0" aria-hidden />
        All changes synced
      </div>
    )
  }

  if (!online) {
    return (
      <div
        className={cn(
          'offline-sync-banner flex items-center gap-2 px-4 py-2 text-sm border-b border-border-subtle',
          pending > 0 ? 'bg-warning/10 text-warning-fg' : 'bg-surface-muted pf-text-muted',
        )}
        role="status"
      >
        <WifiOff className="w-4 h-4 shrink-0" aria-hidden />
        {pending > 0
          ? `Offline — ${pending} change${pending === 1 ? '' : 's'} waiting to sync`
          : 'Offline — viewing saved data'}
      </div>
    )
  }

  if (pending > 0) {
    return (
      <div
        className="offline-sync-banner flex items-center gap-2 px-4 py-2 text-sm border-b border-border-subtle bg-brand-bg/80 pf-text"
        role="status"
      >
        <RefreshCw className="w-4 h-4 shrink-0 animate-spin text-brand" aria-hidden />
        Syncing {pending} offline change{pending === 1 ? '' : 's'}…
      </div>
    )
  }

  return null
}
