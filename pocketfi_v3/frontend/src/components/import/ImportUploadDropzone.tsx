import React, { useRef, useState } from 'react'
import { Download, Loader2, Upload } from 'lucide-react'
import type { ImportIntent } from './importUxUtils'
import { downloadAssetImportTemplate, downloadTransactionImportTemplate } from '../../utils/importTemplates'

type Props = {
  intent: ImportIntent
  busy?: boolean
  onFile: (file: File) => void
}

export const ImportUploadDropzone: React.FC<Props> = ({ intent, busy, onFile }) => {
  const inputRef = useRef<HTMLInputElement>(null)
  const [dragOver, setDragOver] = useState(false)

  const pick = (file: File | null | undefined) => {
    if (file) onFile(file)
  }

  return (
    <div className="space-y-3">
      <div
        data-testid="import-upload-dropzone"
        className={`rounded-2xl border-2 border-dashed p-6 sm:p-8 text-center transition-colors ${
          dragOver ? 'border-brand bg-brand/5' : 'border-border-subtle bg-surface-muted'
        }`}
        onDragOver={(e) => {
          e.preventDefault()
          setDragOver(true)
        }}
        onDragLeave={() => setDragOver(false)}
        onDrop={(e) => {
          e.preventDefault()
          setDragOver(false)
          pick(e.dataTransfer.files?.[0])
        }}
      >
        <input
          ref={inputRef}
          data-testid="import-file-input"
          type="file"
          accept=".csv,.tsv,.txt,.xlsx,.pdf"
          className="sr-only"
          onChange={(e) => pick(e.target.files?.[0])}
        />
        {busy ? (
          <Loader2 className="w-10 h-10 animate-spin text-brand mx-auto" aria-label="Analyzing file" />
        ) : (
          <Upload className="w-10 h-10 pf-text-muted mx-auto" aria-hidden />
        )}
        <h3 className="text-sm font-extrabold pf-text mt-3">Upload statement or export</h3>
        <p className="text-xs pf-text-muted mt-1">Drag and drop a bank or investment statement. CSV, Excel, or PDF.</p>
        <button
          type="button"
          disabled={busy}
          onClick={() => inputRef.current?.click()}
          className="mt-4 px-5 py-2.5 rounded-xl bg-brand text-brand-foreground text-sm font-bold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-brand"
        >
          Choose file
        </button>
        <p className="text-[11px] pf-text-muted mt-4 max-w-md mx-auto leading-relaxed">
          PocketFi can handle different column names and layouts. You&apos;ll review what was detected before anything
          is imported.
        </p>
      </div>

      <details className="text-xs">
        <summary className="cursor-pointer font-semibold pf-text-muted hover:pf-text">Not sure what to upload?</summary>
        <div className="mt-2 pl-1">
          <button
            type="button"
            onClick={intent === 'transactions' ? downloadTransactionImportTemplate : downloadAssetImportTemplate}
            className="inline-flex items-center gap-2 text-brand font-bold hover:underline"
          >
            <Download className="w-3.5 h-3.5" />
            Download PocketFi {intent === 'transactions' ? 'transaction' : 'investment'} template
          </button>
        </div>
      </details>
    </div>
  )
}
