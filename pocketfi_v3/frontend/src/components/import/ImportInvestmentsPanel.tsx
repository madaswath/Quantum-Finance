import React, { useState } from 'react'
import { previewFileImport, type FileImportPreviewResponse } from '../../services/api'
import { formatINRCompact } from '../../utils/formatCurrency'
import { HoldingsImportReview } from './HoldingsImportReview'
import { ImportErrorState } from './ImportErrorState'
import { ImportProgress } from './ImportProgress'
import { ImportUploadDropzone } from './ImportUploadDropzone'
import { classifyUploadError, isHoldingsPreview } from './importUxUtils'

type Props = {
  onHistory?: (payload: { filename: string; rowCount: number; imported?: boolean }) => void
  onSwitchToTransactions?: () => void
}

export const ImportInvestmentsPanel: React.FC<Props> = ({ onHistory, onSwitchToTransactions }) => {
  const [busy, setBusy] = useState(false)
  const [errorKind, setErrorKind] = useState<ReturnType<typeof classifyUploadError> | null>(null)
  const [errorDetail, setErrorDetail] = useState<string | null>(null)
  const [filename, setFilename] = useState<string | null>(null)
  const [preview, setPreview] = useState<FileImportPreviewResponse | null>(null)
  const [savedLine, setSavedLine] = useState<string | null>(null)

  const reset = () => {
    setPreview(null)
    setFilename(null)
    setErrorKind(null)
    setErrorDetail(null)
  }

  const runPreview = async (file: File) => {
    setBusy(true)
    setErrorKind(null)
    setErrorDetail(null)
    setPreview(null)
    setFilename(file.name)
    try {
      const data = (await previewFileImport(file, {
        importIntent: 'investments',
        onProgress: () => {},
      })) as FileImportPreviewResponse

      if (isHoldingsPreview(data)) {
        const holdings = data.holdings ?? data.preview_holdings ?? []
        setPreview(data)
        onHistory?.({ filename: file.name, rowCount: holdings.length, imported: false })
        return
      }

      const txCount = data.preview_transactions?.length ?? 0
      if (txCount > 0) {
        setErrorKind('wrong_intent')
        return
      }

      if (data.column_mapping?.requires_manual_mapping) {
        setErrorKind('ambiguous_columns')
        return
      }

      setErrorKind('no_holdings')
      setErrorDetail(data.warnings?.[0])
    } catch (e: any) {
      const detail = e.response?.data?.detail
      const msg = typeof detail === 'string' ? detail : e.message || 'Could not read file.'
      setErrorDetail(msg)
      setErrorKind(classifyUploadError(msg, 'investments'))
    } finally {
      setBusy(false)
    }
  }

  if (preview && filename) {
    return (
      <HoldingsImportReview
        filename={filename}
        preview={preview}
        onDismiss={reset}
        onChangeType={onSwitchToTransactions}
        onCommitted={({ rowCount, imported, netWorth }) => {
          onHistory?.({ filename, rowCount, imported })
          if (imported) {
            setSavedLine(
              netWorth == null
                ? `${rowCount} holdings saved.`
                : `${rowCount} holdings saved. Net worth is now ${formatINRCompact(netWorth)}.`,
            )
          }
        }}
      />
    )
  }

  return (
    <div className="space-y-4">
      <ImportProgress current={1} />
      <ImportUploadDropzone intent="investments" busy={busy} onFile={(f) => void runPreview(f)} />
      {savedLine && (
        <div className="rounded-xl border border-border-subtle bg-surface p-3">
          <p className="text-sm font-semibold pf-text">{savedLine}</p>
          <button
            type="button"
            className="mt-2 text-sm font-bold text-brand"
            onClick={() => {
              sessionStorage.setItem('pocketfi_asset_bucket', 'investments')
              window.location.assign('/app/assets')
            }}
          >
            Open investments
          </button>
        </div>
      )}
      {errorKind && (
        <ImportErrorState
          kind={errorKind}
          detail={errorDetail ?? undefined}
          onTryAnother={reset}
          onSwitchIntent={onSwitchToTransactions}
        />
      )}
    </div>
  )
}
