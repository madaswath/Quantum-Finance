import React, { useState } from 'react'
import { ImportErrorState } from './ImportErrorState'
import { ImportProgress } from './ImportProgress'
import { ImportUploadDropzone } from './ImportUploadDropzone'
import { classifyUploadError } from './importUxUtils'

type Props = {
  onFileSelected: (file: File) => void
  uploading?: boolean
  uploadError?: string | null
}

export const ImportTransactionsPanel: React.FC<Props> = ({ onFileSelected, uploading, uploadError }) => {
  const [cleared, setCleared] = useState(false)

  const showError = uploadError && !cleared
  const errorKind = showError ? classifyUploadError(uploadError, 'transactions') : null

  return (
    <div className="space-y-4">
      <ImportProgress current={uploading ? 2 : 1} />
      <p className="text-sm pf-text-muted leading-relaxed">
        Import bank, card, or finance-app transactions. After you upload, PocketFi opens a review step before anything
        is added.
      </p>
      <ImportUploadDropzone intent="transactions" busy={uploading} onFile={(f) => {
        setCleared(false)
        onFileSelected(f)
      }} />
      {errorKind && (
        <ImportErrorState kind={errorKind} detail={uploadError ?? undefined} onTryAnother={() => setCleared(true)} />
      )}
    </div>
  )
}
