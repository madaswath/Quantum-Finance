import React, { useState } from 'react'
import { ArrowLeft, CheckCircle2, ShieldCheck } from 'lucide-react'
import type { ArthurProposal } from '../types'
import { applyLedgerProposal, fetchLedgerProposal } from '../api'
import { formatINR } from '../../../utils/formatCurrency'

type Props = {
  proposal: ArthurProposal
  onApplied?: (proposal: ArthurProposal) => void
  onDismiss?: () => void
}

export const ArthurProposalReview: React.FC<Props> = ({ proposal, onApplied, onDismiss }) => {
  const [step, setStep] = useState<'summary' | 'review'>('summary')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [detail, setDetail] = useState<ArthurProposal>(proposal)

  const current = detail.current
  const proposed = detail.proposed

  const openReview = async () => {
    setError('')
    setLoading(true)
    try {
      const fresh = await fetchLedgerProposal(detail.proposal_id)
      if (fresh.expired || fresh.status === 'EXPIRED') {
        setError('This proposal has expired. Ask Arthur for a new suggestion.')
        return
      }
      setDetail(fresh)
      setStep('review')
    } catch (err) {
      setError((err as Error).message || 'Could not load proposal details.')
    } finally {
      setLoading(false)
    }
  }

  const confirmApply = async () => {
    setError('')
    setLoading(true)
    try {
      const result = await applyLedgerProposal(detail.proposal_id)
      onApplied?.({ ...detail, ...result, status: 'APPLIED' })
    } catch (err) {
      setError((err as Error).message || 'Could not apply proposal.')
    } finally {
      setLoading(false)
    }
  }

  if (step === 'summary') {
    return (
      <div className="mt-3 rounded-xl border border-ai-border bg-ai-muted/40 p-3 space-y-3">
        <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-wide text-ai">
          <ShieldCheck className="w-3.5 h-3.5" />
          Arthur proposal
        </div>
        <div className="text-xs pf-text-secondary space-y-1">
          <p>
            <span className="pf-text-muted">Change: </span>
            {current?.category || '—'}
            {current?.subcategory ? ` · ${current.subcategory}` : ''}
            {typeof current?.amount === 'number' ? ` · ${formatINR(current.amount)}` : ''}
          </p>
          <p>
            <span className="pf-text-muted">To: </span>
            {proposed?.category || '—'}
            {proposed?.subcategory ? ` · ${proposed.subcategory}` : ''}
            {typeof proposed?.amount === 'number' ? ` · ${formatINR(proposed.amount)}` : ''}
          </p>
          {detail.reason ? (
            <p>
              <span className="pf-text-muted">Reason: </span>
              {detail.reason}
            </p>
          ) : null}
        </div>
        {error ? <p className="text-xs text-expense">{error}</p> : null}
        <div className="flex gap-2 justify-end">
          <button
            type="button"
            onClick={onDismiss}
            className="rounded-lg border border-border-subtle px-3 py-2 text-xs font-semibold pf-text min-h-[44px]"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={openReview}
            disabled={loading || detail.expired}
            className="rounded-lg bg-brand px-3 py-2 text-xs font-bold text-brand-fg min-h-[44px] disabled:opacity-50"
          >
            {loading ? 'Loading…' : 'Review & apply'}
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="mt-3 rounded-xl border border-brand-border bg-brand-bg/30 p-3 space-y-3">
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => setStep('summary')}
          className="p-1.5 rounded-lg border border-border-subtle min-h-[44px] min-w-[44px] flex items-center justify-center"
          aria-label="Back"
        >
          <ArrowLeft className="w-4 h-4" />
        </button>
        <h4 className="text-sm font-bold pf-text">Review proposal</h4>
      </div>

      <div className="grid gap-2 text-xs">
        <div className="rounded-lg bg-surface-muted p-2.5 border border-border-subtle">
          <p className="font-semibold pf-text">Transaction</p>
          <p className="pf-text-secondary mt-1">
            {current?.transaction_date || '—'} · {current?.merchant || current?.description || 'Transaction'}
          </p>
        </div>
        <div className="rounded-lg bg-surface-muted p-2.5 border border-border-subtle">
          <p className="font-semibold pf-text">Current</p>
          <p className="pf-text-secondary mt-1">
            {current?.category || '—'}
            {current?.subcategory ? ` · ${current.subcategory}` : ''}
            {typeof current?.amount === 'number' ? ` · ${formatINR(current.amount)}` : ''}
          </p>
        </div>
        <div className="rounded-lg bg-brand-bg p-2.5 border border-brand-border">
          <p className="font-semibold pf-text">Proposed</p>
          <p className="pf-text-secondary mt-1">
            {proposed?.category || '—'}
            {proposed?.subcategory ? ` · ${proposed.subcategory}` : ''}
            {typeof proposed?.amount === 'number' ? ` · ${formatINR(proposed.amount)}` : ''}
          </p>
        </div>
        {detail.reason ? (
          <div className="rounded-lg bg-surface-muted p-2.5 border border-border-subtle">
            <p className="font-semibold pf-text">Reason</p>
            <p className="pf-text-secondary mt-1">{detail.reason}</p>
          </div>
        ) : null}
      </div>

      {error ? <p className="text-xs text-expense">{error}</p> : null}

      <div className="flex gap-2 justify-end">
        <button
          type="button"
          onClick={() => setStep('summary')}
          className="rounded-lg border border-border-subtle px-3 py-2 text-xs font-semibold pf-text min-h-[44px]"
        >
          Back
        </button>
        <button
          type="button"
          onClick={confirmApply}
          disabled={loading}
          className="rounded-lg bg-brand px-3 py-2 text-xs font-bold text-brand-fg min-h-[44px] inline-flex items-center gap-1.5 disabled:opacity-50"
        >
          <CheckCircle2 className="w-4 h-4" />
          {loading ? 'Applying…' : 'Confirm change'}
        </button>
      </div>
    </div>
  )
}
