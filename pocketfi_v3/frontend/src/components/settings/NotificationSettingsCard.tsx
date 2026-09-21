import React, { useState } from 'react'
import { Bell, BellRing, Mail } from 'lucide-react'
import { GlassCard } from '../GlassCard'
import { SettingsTabHeader } from '../mobile/SettingsTabHeader'
import { SettingsToggle } from './SettingsToggle'
import {
  getNotificationPreferences,
  setNotificationPreferences,
  type NotificationPreferences,
} from '../../utils/settingsPreferences'

type RowDef = {
  id: keyof NotificationPreferences
  label: string
  email: boolean
  inApp: boolean
}

const ROWS: RowDef[] = [
  { id: 'subscription_renewal', label: 'Subscription renewal reminders', email: true, inApp: true },
  { id: 'recurring_payment', label: 'Recurring payment reminders', email: true, inApp: true },
  { id: 'weekly_portfolio', label: 'Weekly portfolio digest', email: true, inApp: false },
  { id: 'budget_alerts', label: 'Budget alerts', email: false, inApp: true },
]

export const NotificationSettingsCard: React.FC = () => {
  const [prefs, setPrefs] = useState<NotificationPreferences>(() => getNotificationPreferences())

  const updateChannel = (
    key: keyof NotificationPreferences,
    channel: 'email' | 'inApp',
    value: boolean,
  ) => {
    setPrefs((prev) => {
      const next = {
        ...prev,
        [key]: { ...prev[key], [channel]: value },
      }
      setNotificationPreferences(next)
      return next
    })
  }

  return (
    <GlassCard elevated className="space-y-4">
      <SettingsTabHeader
        icon={BellRing}
        title="Notifications"
        mobileTitle="Notifications"
        subtitle="Choose how you'd like to be reached. Changes take effect immediately."
      />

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
            <p className="text-sm font-medium pf-text">{row.label}</p>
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
