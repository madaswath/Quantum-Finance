import React, { useState } from 'react'
import { CheckCircle2, ShieldCheck, X } from 'lucide-react'
import type { ArthurParsedProposal } from '../../utils/arthurChat'
import { applyArthurParsedProposal } from '../../utils/applyArthurProposal'

type Props = {
  proposal: ArthurParsedProposal
  index: number
  onDismiss?: () => void
  onApplied?: () => void
}

function formatChanges(changes: Record<string, unknown> | undefined): string {
  if (!changes || Object.keys(changes).length === 0) return '—'
  return Object.entries(changes)
    .map(([k, v]) => `${k.replace(/_/g, ' ')}: ${String(v)}`)
    .join(' · ')
}

export const ArthurSuggestedChangeCard: React.FC<Props> = ({ proposal, index, onDismiss, onApplied }) => {
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [dismissed, setDismissed] = useState(false)

  if (dismissed) return null

  const title = proposal.title || proposal.type.replace(/_/g, ' ')
  const summary = proposal.summary || 'Arthur suggested a change to your financial data.'

  const handleDismiss = () => {
    setDismissed(true)
    onDismiss?.()
  }

  const handleConfirm = async () => {
    setError('')
    setLoading(true)
    try {
      await applyArthurParsedProposal(proposal)
      onApplied?.()
      setDismissed(true)
    } catch (err) {
      const axiosDetail = (err as { response?: { data?: { detail?: string } } })?.response?.data?.detail
      setError(typeof axiosDetail === 'string' ? axiosDetail : (err as Error).message || 'Could not apply this change.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="mt-3 rounded-xl border border-ai-border bg-ai-muted/40 p-3 space-y-3">
      <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-wide text-ai">
        <ShieldCheck className="w-3.5 h-3.5" />
        Confirm before applying · suggestion {index + 1}
      </div>
      <div className="text-xs pf-text-secondary space-y-1">
        <p className="font-bold pf-text">{title}</p>
        <p>{summary}</p>
        <p className="text-[11px] pf-text-muted">{formatChanges(proposal.changes)}</p>
      </div>
      {error ? <p className="text-xs text-expense">{error}</p> : null}
      <div className="flex gap-2 justify-end">
        <button
          type="button"
          onClick={handleDismiss}
          className="rounded-lg border border-border-subtle px-3 py-2 text-xs font-semibold pf-text min-h-[44px] inline-flex items-center gap-1"
        >
          <X className="w-3.5 h-3.5" />
          Dismiss
        </button>
        <button
          type="button"
          onClick={handleConfirm}
          disabled={loading}
          className="rounded-lg bg-brand px-3 py-2 text-xs font-bold text-brand-fg min-h-[44px] inline-flex items-center gap-1.5 disabled:opacity-50"
        >
          <CheckCircle2 className="w-3.5 h-3.5" />
          {loading ? 'Applying…' : 'Confirm & apply'}
        </button>
      </div>
    </div>
  )
}
