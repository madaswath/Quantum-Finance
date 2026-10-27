import React from 'react'
import { Edit2, Trash2, ChevronRight } from 'lucide-react'

export type SnapshotField = { label: string; value: React.ReactNode }

type PortfolioHoldingSnapshotProps = {
  fields: SnapshotField[]
  progressPct?: number
  progressPaidLabel?: string
  performancePct?: string
  performanceGain?: number
  formatMoney: (n: number) => string
  onViewDetails?: () => void
  onEdit: () => void
  onDelete?: () => void
  deleteLabel?: string
  compact?: boolean
}

export const PortfolioHoldingSnapshot: React.FC<PortfolioHoldingSnapshotProps> = ({
  fields,
  progressPct,
  progressPaidLabel,
  performancePct,
  performanceGain,
  formatMoney,
  onViewDetails,
  onEdit,
  onDelete,
  deleteLabel = 'Delete',
  compact = false,
}) => {
  const showProgress = progressPct != null && progressPct >= 0

  return (
    <div
      className={`rounded-xl border border-border-subtle bg-surface-muted/80 ${compact ? 'p-3' : 'p-4'} space-y-4`}
      onClick={(e) => e.stopPropagation()}
    >
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-x-4 gap-y-3 text-[11px]">
        {fields.map((f) => (
          <div key={f.label}>
            <p className="text-[10px] uppercase tracking-wider pf-text-muted font-mono mb-0.5">{f.label}</p>
            <p className="font-semibold pf-text font-sans">{f.value}</p>
          </div>
        ))}
      </div>

      {performancePct != null && performanceGain != null ? (
        <div className="flex flex-wrap items-center gap-2 text-xs font-mono">
          <span className="pf-text-muted">Performance</span>
          <span className={performanceGain >= 0 ? 'text-success font-bold' : 'text-danger font-bold'}>
            {performanceGain >= 0 ? '+' : ''}
            {formatMoney(performanceGain)} ({performancePct}%)
          </span>
        </div>
      ) : null}

      {showProgress ? (
        <div className="space-y-1.5">
          <div className="flex justify-between text-[10px] font-mono pf-text-muted">
            <span>{progressPct}% repaid</span>
            {progressPaidLabel ? <span>{progressPaidLabel}</span> : null}
          </div>
          <div className="w-full h-2 bg-white/10 rounded-full overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-rose-500 via-purple-500 to-success rounded-full transition-all"
              style={{ width: `${Math.min(100, progressPct)}%` }}
            />
          </div>
        </div>
      ) : null}

      <div className={`flex flex-wrap gap-2 ${compact ? 'flex-col sm:flex-row' : ''}`}>
        {onViewDetails ? (
          <button
            type="button"
            onClick={onViewDetails}
            className="flex-1 min-w-[120px] inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-brand text-brand-foreground font-bold text-xs hover:opacity-90"
          >
            View details
            <ChevronRight className="w-4 h-4" />
          </button>
        ) : null}
        <button
          type="button"
          onClick={onEdit}
          className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl border border-border-subtle bg-surface font-bold text-xs pf-text hover:bg-surface-elevated"
        >
          <Edit2 className="w-3.5 h-3.5" />
          Edit
        </button>
        {onDelete ? (
          <button
            type="button"
            onClick={onDelete}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl border border-danger-border bg-danger-muted font-bold text-xs text-danger hover:bg-rose-500/20"
          >
            <Trash2 className="w-3.5 h-3.5" />
            {deleteLabel}
          </button>
        ) : null}
      </div>
    </div>
  )
}

export function formatPortfolioDisplayDate(value?: string | null): string {
  if (!value) return '—'
  const d = new Date(value)
  if (Number.isNaN(d.getTime())) return value
  return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })
}
