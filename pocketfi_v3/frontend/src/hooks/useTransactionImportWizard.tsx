import React, { useCallback, useState } from 'react'
import {
  commitCSVImport,
  previewCSVImport,
  previewFileImport,
  type ImportPreviewProgress,
} from '../services/api'
import { ImportWizardModal } from '../components/import/ImportWizardModal'
import {
  ASSET_CATEGORIES,
  getAssetSubcategories,
  LIABILITY_TYPES,
} from '../utils/taxonomy'
import {
  EditableImportRow,
  ImportCompletionStats,
  rowNeedsReview,
  statementPeriodFromRows,
} from '../components/import/importWizardUtils'
import { parseCsvClientSidePreview } from '../components/import/parseCsvClientSide'
import { useToast } from '../components/ui/Toast'

type AccountRef = { id: string; name: string; type: string }

export type ImportWizardCompletePayload = {
  filename: string
  stats: ImportCompletionStats
  transactions: EditableImportRow[]
}

export function useTransactionImportWizard(
  accounts: AccountRef[],
  onComplete?: (payload: ImportWizardCompletePayload) => void,
  defaultLedgerAccountId?: string,
) {
  const defaultLedgerAccount =
    accounts.find((a) => a.id === defaultLedgerAccountId) || accounts[0] || null
  const toast = useToast()
  const [showCSVWizard, setShowCSVWizard] = useState(false)
  const [importWizardStep, setImportWizardStep] = useState(1)
  const [csvPreviewData, setCsvPreviewData] = useState<any>(null)
  const [editedImportTransactions, setEditedImportTransactions] = useState<EditableImportRow[]>([])
  const [importCompletionStats, setImportCompletionStats] = useState<ImportCompletionStats | null>(null)
  const [importUploadError, setImportUploadError] = useState<string | null>(null)
  const [importUploading, setImportUploading] = useState(false)
  const [previewReadProgress, setPreviewReadProgress] = useState<ImportPreviewProgress | null>(null)
  const [accountResolutions, setAccountResolutions] = useState<Record<string, any>>({})
  const [skipDuplicates, setSkipDuplicates] = useState(true)
  const [importSourceFile, setImportSourceFile] = useState<File | null>(null)
  const [rememberImportFormat, setRememberImportFormat] = useState(false)
  const [columnMapError, setColumnMapError] = useState<string | null>(null)
  const [applyingColumnMap, setApplyingColumnMap] = useState(false)
  const [importing, setImporting] = useState(false)
  const [completedRows, setCompletedRows] = useState(0)
  const [totalRowsToImport, setTotalRowsToImport] = useState(0)
  const [progressPct, setProgressPct] = useState(0)
  const [etaSeconds, setEtaSeconds] = useState(0)
  const [currentAddingItem, setCurrentAddingItem] = useState('')

  const applyImportPreviewToWizard = useCallback(
    (preview: any, file: File | null) => {
      setCsvPreviewData(preview)
      setImportSourceFile(file)
      setEditedImportTransactions((preview.preview_transactions || []).map((tx: EditableImportRow) => ({ ...tx })))
      setImportWizardStep(2)
      setColumnMapError(null)

      const hints = preview.account_mapping_hints || {}
      const initResolutions: Record<string, any> = {}
      for (const unmappedSrc of preview.unmapped_sources || []) {
        const hint = hints[unmappedSrc]
        if (hint?.suggested_account_id && !hint.requires_review) {
          initResolutions[unmappedSrc] = {
            classification: 'asset',
            action: 'existing',
            account_id: hint.suggested_account_id,
            new_name: hint.suggested_account_name || unmappedSrc,
            main_category: 'Cash & Savings',
            subcategory: getAssetSubcategories('Cash & Savings')[0] || ASSET_CATEGORIES[0],
            account_type: 'bank',
            opening_balance: 0,
            invested_value: 0,
            interest_rate: 0,
            original_amount: 0,
            emi_amount: 0,
            start_date: new Date().toISOString().split('T')[0],
            due_date: new Date().toISOString().split('T')[0],
            lender_bank: '',
            loan_account_no: '',
            balance_as_of: new Date().toISOString().split('T')[0],
          }
          continue
        }

        const isLiab =
          unmappedSrc.toLowerCase().includes('card') ||
          unmappedSrc.toLowerCase().includes('loan') ||
          unmappedSrc.toLowerCase().includes('outstanding')
        const defaultMainCat = isLiab ? 'Debt' : 'Cash & Savings'
        const defaultSubcat = isLiab ? LIABILITY_TYPES[0] : getAssetSubcategories('Cash & Savings')[0] || ASSET_CATEGORIES[0]

        initResolutions[unmappedSrc] = {
          classification: isLiab ? 'liability' : 'asset',
          action: hint?.suggested_account_id ? 'existing' : 'create',
          account_id: hint?.suggested_account_id || defaultLedgerAccount?.id || accounts[0]?.id || '',
          new_name: unmappedSrc,
          main_category: defaultMainCat,
          subcategory: defaultSubcat,
          account_type: isLiab ? 'credit_card' : 'bank',
          opening_balance: 0,
          invested_value: 0,
          interest_rate: 0,
          original_amount: 0,
          emi_amount: 0,
          start_date: new Date().toISOString().split('T')[0],
          due_date: new Date().toISOString().split('T')[0],
          lender_bank: '',
          loan_account_no: '',
          balance_as_of: new Date().toISOString().split('T')[0],
        }
      }
      setAccountResolutions(initResolutions)
      setShowCSVWizard(true)
    },
    [accounts, defaultLedgerAccount?.id],
  )

  const fetchImportPreview = useCallback(
    async (file: File, options?: { columnMap?: Record<string, string>; rememberFormat?: boolean }) => {
      const isStructuredBinary = /\.(xlsx|pdf)$/i.test(file.name)
      const onProgress = (p: ImportPreviewProgress) => setPreviewReadProgress(p)
      try {
        return await previewFileImport(file, {
          columnMap: options?.columnMap,
          rememberFormat: options?.rememberFormat,
          importIntent: 'transactions',
          onProgress,
        })
      } catch (err: any) {
        if (isStructuredBinary) throw err
        const text = await file.text()
        try {
          return await previewCSVImport(text, file.name, {
            columnMap: options?.columnMap,
            rememberFormat: options?.rememberFormat,
            onProgress,
          })
        } catch {
          return parseCsvClientSidePreview(accounts, text, defaultLedgerAccount?.name)
        }
      }
    },
    [accounts, defaultLedgerAccount?.name],
  )

  const processImportFileUpload = useCallback(
    async (file: File) => {
      setImportUploading(true)
      setImportUploadError(null)
      setPreviewReadProgress({ completed: 0, total: 1, phase: 'reading_file', pct: 0, etaSeconds: 0 })
      try {
        const preview = await fetchImportPreview(file)
        const needsColumnMap = preview?.column_mapping?.requires_manual_mapping
        if (!needsColumnMap && (!preview?.preview_transactions || preview.preview_transactions.length === 0)) {
          setImportUploadError('Could not parse any transaction rows from the file. Please check file format.')
          return
        }
        applyImportPreviewToWizard(preview, file)
      } catch (err: any) {
        setImportUploadError(err.response?.data?.detail || err.message || 'Could not read file.')
      } finally {
        setImportUploading(false)
        setPreviewReadProgress(null)
      }
    },
    [applyImportPreviewToWizard, fetchImportPreview],
  )

  const handleApplyColumnMap = useCallback(
    async (columnMap: Record<string, string>, remember: boolean) => {
      if (!importSourceFile) {
        setColumnMapError('Original file is missing — please re-upload the statement.')
        return
      }
      setApplyingColumnMap(true)
      setColumnMapError(null)
      setPreviewReadProgress({ completed: 0, total: 1, phase: 'mapping_columns', pct: 0, etaSeconds: 0 })
      try {
        const preview = await fetchImportPreview(importSourceFile, { columnMap, rememberFormat: remember })
        if (preview?.column_mapping?.requires_manual_mapping) {
          setColumnMapError('Column mapping is still incomplete. Check Date and Amount fields.')
          setCsvPreviewData(preview)
          return
        }
        if (!preview?.preview_transactions?.length) {
          setColumnMapError('No transaction rows parsed with this mapping.')
          return
        }
        applyImportPreviewToWizard(preview, importSourceFile)
        setImportWizardStep(2)
        if (remember && preview.saved_format_template) {
          toast.success('Format saved for future imports')
        }
      } catch (err: any) {
        const detail = err.response?.data?.detail
        if (detail?.column_map_errors) {
          setColumnMapError(detail.column_map_errors.join(' '))
        } else {
          setColumnMapError(typeof detail === 'string' ? detail : err.message || 'Could not apply mapping')
        }
      } finally {
        setApplyingColumnMap(false)
        setPreviewReadProgress(null)
      }
    },
    [applyImportPreviewToWizard, fetchImportPreview, importSourceFile, toast],
  )

  const closeImportWizard = useCallback(() => {
    setShowCSVWizard(false)
    setCsvPreviewData(null)
    setImportWizardStep(1)
    setEditedImportTransactions([])
    setImportCompletionStats(null)
    setImportSourceFile(null)
    setImportUploadError(null)
    setColumnMapError(null)
    setPreviewReadProgress(null)
  }, [])

  const openImportWizard = useCallback(() => {
    setImportWizardStep(1)
    setImportCompletionStats(null)
    setImportUploadError(null)
    setShowCSVWizard(true)
  }, [])

  const handleCommitCSVImport = useCallback(async () => {
    if (!csvPreviewData) return
    setImporting(true)

    const sourceRows =
      editedImportTransactions.length > 0 ? editedImportTransactions : csvPreviewData.preview_transactions || []

    const finalTxs = sourceRows
      .map((tx: EditableImportRow) => {
        const { _remember_category, ...rest } = tx
        return {
          ...rest,
          remember_category: Boolean(_remember_category || tx.remember_category),
          skip: skipDuplicates && tx.is_duplicate,
        }
      })
      .filter((tx: any) => !tx.skip)

    const totalCount = finalTxs.length
    setTotalRowsToImport(totalCount)
    setCompletedRows(0)
    setProgressPct(0)
    setEtaSeconds(Math.ceil(totalCount * 0.05))

    const chunkSize = 15
    const startTime = Date.now()
    const completion: ImportCompletionStats = {
      imported: 0,
      duplicatesSkipped: Math.max(0, sourceRows.length - finalTxs.length),
      transferPairsLinked: csvPreviewData.row_stats?.transfer_pairs_linked ?? 0,
      needsReview: sourceRows.filter((tx) => rowNeedsReview(tx)).length,
      failed: 0,
      rememberedRules: 0,
    }

    try {
      for (let i = 0; i < finalTxs.length; i += chunkSize) {
        const chunk = finalTxs.slice(i, i + chunkSize)
        const currentItem = chunk[chunk.length - 1]
        setCurrentAddingItem(`${currentItem?.merchant || 'Transaction'} (₹${currentItem?.amount || 0})`)

        const res = await commitCSVImport(accountResolutions, chunk)
        completion.imported += res?.imported_count ?? chunk.length
        completion.rememberedRules += res?.row_stats?.remembered_category_rules ?? 0

        const processed = Math.min(totalCount, i + chunk.length)
        setCompletedRows(processed)
        setProgressPct(Math.round((processed / totalCount) * 100))

        const elapsedSec = (Date.now() - startTime) / 1000
        const speed = processed / Math.max(0.1, elapsedSec)
        setEtaSeconds(Math.max(0, Math.ceil((totalCount - processed) / speed)))
        await new Promise((r) => setTimeout(r, 0))
      }

      setImportCompletionStats(completion)
      setImportWizardStep(5)
      onComplete?.({
        filename: importSourceFile?.name || 'import.csv',
        stats: completion,
        transactions: sourceRows,
      })
    } catch (err: any) {
      completion.failed = Math.max(0, totalCount - completion.imported)
      setImportCompletionStats(completion)
      setImportWizardStep(5)
      toast.error(err.response?.data?.detail || err.message || 'Import failed')
    } finally {
      setImporting(false)
    }
  }, [
    accountResolutions,
    csvPreviewData,
    editedImportTransactions,
    importSourceFile,
    onComplete,
    skipDuplicates,
    toast,
  ])

  const wizardModal =
    showCSVWizard ? (
      <ImportWizardModal
        open={showCSVWizard}
        step={importWizardStep}
        onStepChange={setImportWizardStep}
        onClose={closeImportWizard}
        previewData={csvPreviewData}
        accounts={accounts}
        accountResolutions={accountResolutions}
        onAccountResolutionsChange={setAccountResolutions}
        rememberImportFormat={rememberImportFormat}
        onRememberImportFormatChange={setRememberImportFormat}
        skipDuplicates={skipDuplicates}
        onSkipDuplicatesChange={setSkipDuplicates}
        transactions={editedImportTransactions}
        onTransactionsChange={setEditedImportTransactions}
        onFileUpload={processImportFileUpload}
        onApplyColumnMap={handleApplyColumnMap}
        applyingColumnMap={applyingColumnMap}
        columnMapError={columnMapError}
        uploading={importUploading}
        previewReadProgress={previewReadProgress}
        uploadError={importUploadError}
        importing={importing}
        importProgress={{
          completedRows,
          totalRowsToImport,
          progressPct,
          etaSeconds,
          currentAddingItem,
        }}
        onCommit={handleCommitCSVImport}
        completionStats={importCompletionStats}
      />
    ) : null

  return {
    wizardModal,
    processImportFileUpload,
    openImportWizard,
    closeImportWizard,
    importUploading,
    importUploadError,
  }
}
