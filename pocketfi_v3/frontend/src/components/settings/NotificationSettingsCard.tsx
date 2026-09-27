import React, { useEffect, useState } from 'react'
import { Bell, BellRing, Mail } from 'lucide-react'
import { GlassCard } from '../GlassCard'
import { SettingsTabHeader } from '../mobile/SettingsTabHeader'
import { SettingsToggle } from './SettingsToggle'
import { fetchNotificationPreferences, updateNotificationPreferences } from '../../services/api'
import {
  getNotificationPreferences,
  mergeNotificationPreferences,
  setNotificationPreferences,
  type NotificationPreferences,
} from '../../utils/settingsPreferences'

type RowDef = {
  id: keyof NotificationPreferences
  label: string
  description?: string
  email: boolean
  inApp: boolean
}

const ROWS: RowDef[] = [
  {
    id: 'daily_transaction_reminder',
    label: 'Daily login & transaction reminder',
    description: 'Nudge to sign in and log today’s spending or income (9 AM IST email when enabled).',
    email: true,
    inApp: true,
  },
  { id: 'subscription_renewal', label: 'Subscription renewal reminders', email: true, inApp: true },
  { id: 'recurring_payment', label: 'Recurring payment reminders', email: true, inApp: true },
  { id: 'weekly_portfolio', label: 'Weekly portfolio digest', email: true, inApp: false },
  { id: 'budget_alerts', label: 'Budget alerts', email: false, inApp: true },
]

export const NotificationSettingsCard: React.FC = () => {
  const [prefs, setPrefs] = useState<NotificationPreferences>(() => getNotificationPreferences())
  const [loading, setLoading] = useState(true)
  const [syncError, setSyncError] = useState('')

  useEffect(() => {
    let cancelled = false
    ;(async () => {
      try {
        const remote = await fetchNotificationPreferences()
        if (cancelled) return
        const merged = mergeNotificationPreferences(remote)
        setNotificationPreferences(merged)
        setPrefs(merged)
      } catch {
        if (!cancelled) {
          setSyncError('Could not load saved preferences. Showing local settings.')
        }
      } finally {
        if (!cancelled) setLoading(false)
      }
    })()
    return () => {
      cancelled = true
    }
  }, [])

  const persist = async (next: NotificationPreferences) => {
    setPrefs(next)
    setNotificationPreferences(next)
    setSyncError('')
    try {
      await updateNotificationPreferences(next)
    } catch {
      setSyncError('Could not save to your account. Preferences are stored on this device only.')
    }
  }

  const updateChannel = (
    key: keyof NotificationPreferences,
    channel: 'email' | 'inApp',
    value: boolean,
  ) => {
    const next = {
      ...prefs,
      [key]: { ...prefs[key], [channel]: value },
    }
    void persist(next)
  }

  return (
    <GlassCard elevated className="space-y-4">
      <SettingsTabHeader
        icon={BellRing}
        title="Notifications"
        mobileTitle="Notifications"
        subtitle="Choose how you'd like to be reached. Changes sync to your PocketFi account."
      />

      {syncError && <p className="text-xs text-warning pf-text-secondary">{syncError}</p>}
      {loading && <p className="text-xs pf-text-muted">Loading notification preferences…</p>}

      <div className="hidden sm:grid grid-cols-[1fr_auto_auto] gap-x-4 gap-y-1 text-[10px] font-bold uppercase tracking-wider pf-text-muted px-1">
        <span />
        <span className="text-center w-24">Email</span>
        <span className="text-center w-24">In-app</span>
      </div>

      <ul className="space-y-0 divide-y divide-border-subtle border border-border-subtle rounded-xl overflow-hidden">
        {ROWS.map((row) => (
          <li
            key={row.id}
            className="grid grid-cols-1 sm:grid-cols-[1fr_auto_auto] sm:items-center gap-3 sm:gap-4 px-3 py-3 bg-surface"
          >
            <div>
              <p className="text-sm font-medium pf-text">{row.label}</p>
              {row.description && (
                <p className="mt-0.5 text-xs pf-text-muted leading-relaxed">{row.description}</p>
              )}
            </div>
            <div className="flex sm:flex-col items-center justify-between sm:justify-center gap-2 sm:w-24">
              {row.email ? (
                <>
                  <span className="sm:hidden text-[10px] font-bold uppercase pf-text-muted flex items-center gap-1">
                    <Mail className="w-3.5 h-3.5" /> Email
                  </span>
                  <SettingsToggle
                    checked={prefs[row.id].email}
                    onChange={(v) => updateChannel(row.id, 'email', v)}
                    label={`${row.label} email`}
                    disabled={loading}
                  />
                </>
              ) : (
                <span className="hidden sm:block sm:w-12" aria-hidden />
              )}
            </div>
            <div className="flex sm:flex-col items-center justify-between sm:justify-center gap-2 sm:w-24">
              {row.inApp ? (
                <>
                  <span className="sm:hidden text-[10px] font-bold uppercase pf-text-muted flex items-center gap-1">
                    <Bell className="w-3.5 h-3.5" /> In-app
                  </span>
                  <SettingsToggle
                    checked={prefs[row.id].inApp}
                    onChange={(v) => updateChannel(row.id, 'inApp', v)}
                    label={`${row.label} in-app`}
                    disabled={loading}
                  />
                </>
              ) : (
                <span className="hidden sm:block sm:w-12" aria-hidden />
              )}
            </div>
          </li>
        ))}
      </ul>
    </GlassCard>
  )
}
