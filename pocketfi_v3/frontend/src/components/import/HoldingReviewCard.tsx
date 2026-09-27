import React, { useState } from 'react'
import { ChevronDown, ChevronUp } from 'lucide-react'
import type { NormalizedHoldingCandidate } from '../../services/api'
import { formatINRCompact } from '../../utils/formatCurrency'
import { HOLDING_ACTION_LABEL, holdingNeedsReview } from './importUxUtils'

type Props = {
  holding: NormalizedHoldingCandidate
}

function fmtNum(n: number | null | undefined) {
  if (n == null || Number.isNaN(n)) return '—'
  return n.toLocaleString('en-IN', { maximumFractionDigits: 2 })
}

export const HoldingReviewCard: React.FC<Props> = ({ holding: h }) => {
  const [open, setOpen] = useState(false)
  const action = h.import_action ?? (h.requires_review ? 'REVIEW' : 'UNCHANGED')
  const label = HOLDING_ACTION_LABEL[action] ?? action
  const needsReview = holdingNeedsReview(h)

  return (
    <div
      data-testid="holding-review-card"
      className={`rounded-xl border p-3 md:hidden ${needsReview ? 'border-amber-500/40 bg-amber-500/5' : 'border-border-subtle bg-surface'}`}
    >
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="font-extrabold pf-text">{h.symbol || h.instrument_name}</p>
          <p className="text-xs pf-text-muted">{h.instrument_name !== h.symbol ? h.instrument_name : ''}</p>
        </div>
        <span className="text-xs font-bold pf-text">{label}</span>
      </div>
      <dl className="grid grid-cols-2 gap-x-3 gap-y-1 mt-3 text-xs">
        <dt className="pf-text-muted">Quantity</dt>
        <dd className="font-mono text-right pf-text">{fmtNum(h.quantity)}</dd>
        <dt className="pf-text-muted">Avg cost</dt>
        <dd className="font-mono text-right pf-text">{h.average_cost != null ? formatINRCompact(h.average_cost) : '—'}</dd>
        <dt className="pf-text-muted">Current value</dt>
        <dd className="font-mono text-right pf-text">{h.current_value != null ? formatINRCompact(h.current_value) : '—'}</dd>
      </dl>
      {needsReview && (
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          className="mt-2 text-xs font-bold text-brand flex items-center gap-1"
        >
          Review match {open ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
        </button>
      )}
      {open && needsReview && (
        <div className="mt-2 text-[11px] pf-text-muted border-t border-border-subtle pt-2">
          <p className="font-semibold pf-text">Needs your review</p>
          <p className="mt-1">{h.review_reasons?.join(', ') || 'PocketFi could not match this holding confidently.'}</p>
          <p className="mt-2 pf-text-muted">Row-level decisions will be available in a future update. Skip or fix the file for now.</p>
        </div>
      )}
    </div>
  )
}
