import React from 'react'
import { AlertCircle, Layers, Minus, Plus, RefreshCw } from 'lucide-react'

type Props = {
  total: number
  create?: number
  update?: number
  unchanged?: number
  review?: number
  variant: 'holdings' | 'transactions'
}

export const ImportSummaryMetrics: React.FC<Props> = ({ total, create = 0, update = 0, unchanged = 0, review = 0, variant }) => {
  const totalLabel = variant === 'holdings' ? 'Holdings' : 'Transactions'
  const reviewHighlight = review > 0

  return (
    <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
      <Metric icon={<Layers className="w-4 h-4" />} value={total} label={totalLabel} testId="import-summary-total" />
      <Metric icon={<Plus className="w-4 h-4" />} value={create} label="New" testId="import-summary-create" />
      <Metric icon={<RefreshCw className="w-4 h-4" />} value={update} label="Updates" testId="import-summary-update" />
      <Metric icon={<Minus className="w-4 h-4" />} value={unchanged} label="No change" testId="import-summary-unchanged" />
      <Metric
        icon={<AlertCircle className="w-4 h-4" />}
        value={review}
        label="Need review"
        testId="import-summary-review"
        emphasize={reviewHighlight}
      />
    </div>
  )
}

function Metric({
  icon,
  value,
  label,
  testId,
  emphasize,
}: {
  icon: React.ReactNode
  value: number
  label: string
  testId: string
  emphasize?: boolean
}) {
  return (
    <div
      data-testid={testId}
      className={`rounded-xl border px-3 py-2.5 ${emphasize ? 'border-amber-500/40 bg-amber-500/10' : 'border-border-subtle bg-surface-muted'}`}
    >
      <div className="flex items-center gap-1.5 pf-text-muted">{icon}</div>
      <p className={`text-xl font-extrabold mt-1 ${emphasize ? 'text-amber-700' : 'pf-text'}`}>{value}</p>
      <p className="text-[10px] font-bold uppercase tracking-wide pf-text-muted">{label}</p>
    </div>
  )
}
