import React, { useState } from 'react'
import { ChevronDown, ChevronUp } from 'lucide-react'
import type { ImportBatchRecord } from '../../utils/importHistory'

type Props = {
  batches: ImportBatchRecord[]
  onRemove?: (id: string) => void
}

export const RecentImportsSection: React.FC<Props> = ({ batches, onRemove }) => {
  const [open, setOpen] = useState(batches.length > 0)

  if (batches.length === 0) return null

  return (
    <div className="rounded-2xl border border-border-subtle bg-surface-muted/50 overflow-hidden opacity-90">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="w-full flex items-center justify-between px-4 py-3 text-left"
      >
        <div>
          <span className="text-sm font-bold pf-text">Recent activity</span>
          <p className="text-[10px] pf-text-muted mt-0.5">Recent activity on this device</p>
        </div>
        <span className="flex items-center gap-2 text-xs pf-text-muted">
          {batches.length}
          {open ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
        </span>
      </button>
      {open && (
        <div className="px-4 pb-4 space-y-2 border-t border-border-subtle pt-3">
          {batches.map((batch) => {
            const isPreview = batch.note?.toLowerCase().includes('preview')
            const label = isPreview ? 'Preview only' : 'Imported'
            const unit = batch.kind === 'assets' ? 'holdings' : 'transactions'
            return (
              <div key={batch.id} className="rounded-xl border border-border-subtle bg-surface p-3 text-xs">
                <p className="font-bold pf-text">{batch.filename}</p>
                <p className="pf-text-muted mt-0.5">
                  {batch.rowCount} {unit}
                  {batch.periodLabel ? ` · ${batch.periodLabel}` : ''}
                </p>
                <p className="text-[10px] pf-text-muted mt-1">
                  {label} ·{' '}
                  {new Date(batch.importedAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}
                </p>
                {onRemove && (
                  <button
                    type="button"
                    onClick={() => onRemove(batch.id)}
                    className="mt-2 text-[11px] font-bold text-brand hover:underline"
                  >
                    Remove from list
                  </button>
                )}
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
