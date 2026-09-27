import React from 'react'
import { AlertTriangle, CheckCircle2, Info } from 'lucide-react'
import type { ImportAccountCandidate, ImportAccountResolution } from '../../services/api'
import { PF_LABEL, PF_SELECT } from '../../utils/formClasses'

type AccountOption = { id: string; name: string; type: string }

type Props = {
  account?: ImportAccountCandidate
  resolution?: ImportAccountResolution
  accountOptions: AccountOption[]
  selectedAccountId: string
  onAccountChange: (id: string) => void
  accountConfirmed: boolean
  onAccountConfirmedChange: (v: boolean) => void
}

export const ImportAccountResolutionCard: React.FC<Props> = ({
  account,
  resolution,
  accountOptions,
  selectedAccountId,
  onAccountChange,
  accountConfirmed,
  onAccountConfirmedChange,
}) => {
  const status = account?.resolution_status ?? resolution?.status
  const displayName = account?.display_name ?? resolution?.display_name ?? 'Investment account'

  let headline = 'Investment account'
  let icon = <Info className="w-5 h-5 text-brand shrink-0" aria-hidden />
  let body: React.ReactNode = null

  if (status === 'EXACT_MATCH') {
    icon = <CheckCircle2 className="w-5 h-5 text-success shrink-0" aria-hidden />
    headline = displayName
    body = (
      <p className="text-xs pf-text-muted leading-relaxed">
        PocketFi matched this file to your existing <strong className="pf-text">{displayName}</strong> account.
      </p>
    )
  } else if (status === 'LIKELY_MATCH') {
    icon = <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0" aria-hidden />
    headline = `We think this belongs to ${displayName.split(' · ')[0]}`
    body = <p className="text-xs pf-text-muted">Confirm the account before importing.</p>
  } else if (status === 'AMBIGUOUS') {
    icon = <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0" aria-hidden />
    headline = 'Choose the investment account'
    body = (
      <p className="text-xs pf-text-muted">
        PocketFi found more than one possible account. Select where these holdings belong.
      </p>
    )
  } else if (status === 'NO_MATCH') {
    icon = <Info className="w-5 h-5 text-brand shrink-0" aria-hidden />
    headline = 'No matching investment account found'
    body = (
      <>
        <p className="text-xs pf-text-muted">Choose an existing account to link these holdings.</p>
        <p className="text-[11px] pf-text-muted mt-2">PocketFi will never create an account automatically.</p>
        <button type="button" disabled className="mt-2 text-xs font-bold pf-text-muted cursor-not-allowed">
          Create investment account (coming soon)
        </button>
      </>
    )
  }

  const showConfirm = status === 'LIKELY_MATCH' || status === 'AMBIGUOUS'
  const showDropdown = status !== 'EXACT_MATCH' || accountOptions.length > 1

  return (
    <div data-testid="import-account-resolution" className="rounded-2xl border border-border-subtle bg-surface p-4 space-y-3">
      <p className="text-xs font-bold uppercase tracking-wide pf-text-muted">Investment account</p>
      <div className="flex gap-2">
        {icon}
        <div className="min-w-0">
          <p className="text-sm font-extrabold pf-text">{headline}</p>
          {body}
        </div>
      </div>
      {showDropdown && (
        <>
          <label className={PF_LABEL} htmlFor="import-account-selector">
            Account
          </label>
          <select
            id="import-account-selector"
            data-testid="import-account-selector"
            value={selectedAccountId}
            onChange={(e) => onAccountChange(e.target.value)}
            className={PF_SELECT}
          >
            {accountOptions.length === 0 ? (
              <option value="">No accounts yet</option>
            ) : (
              accountOptions.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name} — {a.type}
                </option>
              ))
            )}
          </select>
        </>
      )}
      {showConfirm && selectedAccountId && (
        <label className="flex items-start gap-2 text-xs pf-text cursor-pointer">
          <input
            type="checkbox"
            checked={accountConfirmed}
            onChange={(e) => onAccountConfirmedChange(e.target.checked)}
            className="mt-0.5 rounded border-border-subtle"
          />
          I confirm this is the correct investment account for these holdings
        </label>
      )}
    </div>
  )
}
