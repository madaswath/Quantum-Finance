import React from 'react'
import { AlertTriangle } from 'lucide-react'

export interface ReauthAccount {
  id: string
  name: string
  last_synced_at?: string | null
}

interface ReauthBannerProps {
  accounts: ReauthAccount[]
  onReconnect?: (accountId: string) => void
  className?: string
}

function formatSyncTime(iso?: string | null): string {
  if (!iso) return 'Unknown'
  try {
    const d = new Date(iso)
    const now = new Date()
    const sameDay = d.toDateString() === now.toDateString()
    if (sameDay) {
      return `Today, ${d.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' })}`
    }
    return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })
  } catch {
    return iso
  }
}

export const ReauthBanner: React.FC<ReauthBannerProps> = ({ accounts, onReconnect, className = '' }) => {
  if (accounts.length === 0) return null
  const primary = accounts[0]

  return (
    <div className={`pf-banner pf-banner-warning rounded-xl px-4 py-3 ${className}`}>
      <div className="flex items-start gap-3">
        <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5 text-warning" />
        <div className="flex-1 min-w-0">
          <p className="text-sm font-bold pf-text">Bank connection needs attention</p>
          <p className="text-xs pf-text-secondary mt-1">
            Your {primary.name} connection needs to be reauthorized to continue syncing.
            {primary.last_synced_at && (
              <> Last successful sync: {formatSyncTime(primary.last_synced_at)}.</>
            )}
          </p>
          {onReconnect && (
            <button
              type="button"
              onClick={() => onReconnect(primary.id)}
              className="mt-2 pf-touch-target text-xs font-bold text-brand hover:underline"
            >
              Reconnect
            </button>
          )}
        </div>
      </div>
    </div>
  )
}

export function extractReauthAccounts(accounts: Array<Record<string, unknown>>): ReauthAccount[] {
  return accounts
    .filter((a) => {
      const status = String(a.sync_status || a.aa_status || '').toLowerCase()
      return a.needs_reauth === true || status.includes('reauth') || status === 'expired'
    })
    .map((a) => ({
      id: String(a.id),
      name: String(a.name || 'Account'),
      last_synced_at: (a.last_synced_at as string) || null,
    }))
}
