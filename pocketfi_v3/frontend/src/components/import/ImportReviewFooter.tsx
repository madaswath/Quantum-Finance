import React from 'react'

type Props = {
  variant: 'transactions' | 'investments'
  readyCount: number
  canImport?: boolean
  importing?: boolean
  onImport?: () => void
  onBack?: () => void
  commitEnabled?: boolean
}

export const ImportReviewFooter: React.FC<Props> = ({
  variant,
  readyCount,
  canImport,
  importing,
  onImport,
  onBack,
  commitEnabled,
}) => (
  <div className="sticky bottom-0 z-10 -mx-4 px-4 py-3 bg-surface/95 backdrop-blur border-t border-border-subtle mt-4">
    <p className="text-xs font-semibold pf-text mb-2">
      {readyCount} {variant === 'investments' ? 'holdings' : 'transactions'} reviewed
    </p>
    {variant === 'investments' && !commitEnabled && (
      <div data-testid="import-investment-safety-gate" className="text-[11px] pf-text-muted mb-3 leading-relaxed">
        {canImport
          ? 'Confirm the investment account and resolve rows that need review before importing.'
          : 'Review available — importing into your portfolio may be limited until account and instrument checks pass.'}
      </div>
    )}
    <div className="flex gap-2">
      {onBack && (
        <button
          type="button"
          onClick={onBack}
          className="flex-1 py-2.5 rounded-xl border border-border-subtle text-sm font-bold pf-text"
        >
          Upload another file
        </button>
      )}
      {variant === 'investments' && canImport && onImport && (
        <button
          type="button"
          disabled={importing}
          onClick={onImport}
          className="flex-[2] py-2.5 rounded-xl bg-brand text-brand-foreground text-sm font-bold disabled:opacity-50"
        >
          {importing ? 'Importing…' : `Import ${readyCount} holdings`}
        </button>
      )}
    </div>
  </div>
)
