import React from 'react'
import type { ImportErrorKind } from './importUxUtils'

type Props = {
  kind: ImportErrorKind
  detail?: string
  onTryAnother?: () => void
  onMapColumns?: () => void
  onSwitchIntent?: () => void
}

export const ImportErrorState: React.FC<Props> = ({ kind, detail, onTryAnother, onMapColumns, onSwitchIntent }) => {
  const content: Record<ImportErrorKind, { title: string; body: string; primary?: string; secondary?: string }> = {
    unsupported_file: {
      title: "We can't read this file yet",
      body: 'PocketFi currently supports CSV and XLSX files.',
      primary: 'Choose another file',
    },
    empty_file: {
      title: 'No financial data found',
      body: 'We opened the file but could not identify transactions or investments.',
      primary: 'Try another file',
      secondary: 'Map columns manually',
    },
    ambiguous_columns: {
      title: 'We need help understanding a few columns',
      body: 'PocketFi identified most of the file, but some fields need confirmation.',
      primary: 'Map columns manually',
      secondary: 'Try another file',
    },
    no_holdings: {
      title: 'No investment holdings found',
      body: 'This looks like an investment file, but PocketFi could not find holdings such as symbol, quantity, or value.',
      primary: 'Try another file',
      secondary: 'Review detected columns',
    },
    wrong_intent: {
      title: 'This file looks like transactions',
      body: 'Switch to Transactions to import bank or card activity from this file.',
      primary: 'Go to Transactions',
    },
    generic: {
      title: 'Something went wrong',
      body: detail || 'Please try another file or contact support if this keeps happening.',
      primary: 'Try another file',
    },
  }

  const c = content[kind]

  return (
    <div
      data-testid="import-error-state"
      className="rounded-2xl border border-amber-500/30 bg-amber-500/5 p-4 space-y-2"
      role="alert"
    >
      <h3 className="text-sm font-extrabold pf-text">{c.title}</h3>
      <p className="text-xs pf-text-muted leading-relaxed">{c.body}</p>
      {detail && kind === 'generic' && <p className="text-[11px] pf-text-muted font-mono">{detail}</p>}
      <div className="flex flex-wrap gap-2 pt-1">
        {c.primary && onTryAnother && kind !== 'wrong_intent' && (
          <button type="button" onClick={onTryAnother} className="text-xs font-bold text-brand hover:underline">
            {c.primary}
          </button>
        )}
        {kind === 'wrong_intent' && onSwitchIntent && (
          <button type="button" onClick={onSwitchIntent} className="text-xs font-bold text-brand hover:underline">
            {c.primary}
          </button>
        )}
        {c.secondary && onMapColumns && (
          <button type="button" onClick={onMapColumns} className="text-xs font-bold pf-text-muted hover:underline">
            {c.secondary}
          </button>
        )}
      </div>
    </div>
  )
}
