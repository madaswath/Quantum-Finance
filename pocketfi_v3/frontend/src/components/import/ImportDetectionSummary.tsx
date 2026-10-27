import React from 'react'
import { FileSpreadsheet } from 'lucide-react'
import type { FileImportPreviewResponse } from '../../services/api'
import { confidenceLabel, humanDetectionSubtitle, humanDetectionTitle } from './importUxUtils'

type Props = {
  filename: string
  preview: FileImportPreviewResponse
  onChangeType?: () => void
}

export const ImportDetectionSummary: React.FC<Props> = ({ filename, preview, onChangeType }) => {
  const sheetCount = preview.sheets?.length ?? 1
  const conf = confidenceLabel(preview.confidence)
  const isHoldings = preview.import_kind === 'holdings'

  return (
    <div data-testid="import-detection-summary" className="rounded-2xl border border-brand/25 bg-brand/5 p-4 space-y-2">
      <p className="text-xs font-bold uppercase tracking-wide text-brand">File understood</p>
      <h3 className="text-lg font-extrabold pf-text">{humanDetectionTitle(preview, filename)}</h3>
      <p className="text-sm pf-text-muted">{humanDetectionSubtitle(preview)}</p>
      <div className="flex flex-wrap gap-3 text-[11px] pf-text-muted pt-1">
        <span className="inline-flex items-center gap-1">
          <FileSpreadsheet className="w-3.5 h-3.5" aria-hidden />
          {filename}
        </span>
        {sheetCount > 1 && <span>{sheetCount} sheets</span>}
        {sheetCount === 1 && <span>1 sheet</span>}
        {conf && <span>{conf}</span>}
      </div>
      <p className="text-xs pf-text pt-1">
        {isHoldings
          ? 'PocketFi detected this as an investment holdings export.'
          : 'PocketFi detected this as a transaction export.'}
      </p>
      {onChangeType && (
        <button type="button" onClick={onChangeType} className="text-xs font-bold text-brand hover:underline">
          Not correct? Change type
        </button>
      )}
    </div>
  )
}
