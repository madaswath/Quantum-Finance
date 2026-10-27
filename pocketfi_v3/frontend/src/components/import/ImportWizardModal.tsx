import React, { useCallback, useId, useMemo, useRef, useState } from 'react'
import {
  Upload,
  CheckCircle2,
  Loader2,
  AlertTriangle,
  ChevronRight,
  ChevronLeft,
  FileSpreadsheet,
  Landmark,
  ListChecks,
  PartyPopper,
} from 'lucide-react'
import { GlassCard } from '../GlassCard'
import { ImportColumnMapper } from './ImportColumnMapper'
import { AccountResolutionForm, buildDefaultAccountResolution } from '../AccountResolutionForm'
import {
  EXPENSE_TAXONOMY,
  INCOME_TAXONOMY,
  getExpenseSubcategories,
  getIncomeSubcategories,
  resolveExpenseCategoryKey,
} from '../../utils/taxonomy'
import {
  computeImportSummary,
  detectDocumentTypeLabel,
  detectInstitutionLabel,
  filterImportRows,
  ImportCompletionStats,
  ImportReviewFilter,
  EditableImportRow,
  mappingReviewStatus,
  rowNeedsReview,
  isTransferRow,
  statementPeriodFromRows,
} from './importWizardUtils'

const STEPS = ['Upload', 'Detect', 'Account', 'Review', 'Complete'] as const
const ACCEPT = '.csv,.tsv,.txt,.xlsx,.pdf'

type ImportWizardModalProps = {
  open: boolean
  step: number
  onStepChange: (step: number) => void
  onClose: () => void
  previewData: any | null
  accounts: { id: string; name: string; type: string }[]
  accountResolutions: Record<string, any>
  onAccountResolutionsChange: React.Dispatch<React.SetStateAction<Record<string, any>>>
  rememberImportFormat: boolean
  onRememberImportFormatChange: (v: boolean) => void
  skipDuplicates: boolean
  onSkipDuplicatesChange: (v: boolean) => void
  transactions: EditableImportRow[]
  onTransactionsChange: React.Dispatch<React.SetStateAction<EditableImportRow[]>>
  onFileUpload: (file: File) => Promise<void>
  onApplyColumnMap: (columnMap: Record<string, string>, remember: boolean) => void
  applyingColumnMap: boolean
  columnMapError: string | null
  uploading?: boolean
  previewReadProgress?: {
    completed: number
    total: number
    phase: string
    pct: number
    etaSeconds: number
  } | null
  importing: boolean
  importProgress: {
    completedRows: number
    totalRowsToImport: number
    progressPct: number
    etaSeconds: number
    currentAddingItem: string
  }
  onCommit: () => Promise<void>
  completionStats: ImportCompletionStats | null
  uploadError?: string | null
}

export const ImportWizardModal: React.FC<ImportWizardModalProps> = ({
  open,
  step,
  onStepChange,
  onClose,
  previewData,
  accounts,
  accountResolutions,
  onAccountResolutionsChange,
  rememberImportFormat,
  onRememberImportFormatChange,
  skipDuplicates,
  onSkipDuplicatesChange,
  transactions,
  onTransactionsChange,
  onFileUpload,
  onApplyColumnMap,
  applyingColumnMap,
  columnMapError,
  uploading = false,
  previewReadProgress = null,
  importing,
  importProgress,
  onCommit,
  completionStats,
  uploadError,
}) => {
  const titleId = useId()
  const [reviewFilter, setReviewFilter] = useState<ImportReviewFilter>('all')
  const [dragOver, setDragOver] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)

  const summary = useMemo(() => computeImportSummary(transactions), [transactions])
  const filteredRows = useMemo(
    () => filterImportRows(transactions, reviewFilter),
    [transactions, reviewFilter],
  )
  const mappingStatus = previewData ? mappingReviewStatus(previewData) : null
  const period = useMemo(() => statementPeriodFromRows(transactions), [transactions])

  const needsColumnMap = Boolean(previewData?.column_mapping?.requires_manual_mapping)
  const canLeaveDetect = previewData && !needsColumnMap && transactions.length > 0
  const unmapped = previewData?.unmapped_sources || []

  const pickFiles = useCallback(
    async (file: File) => {
      await onFileUpload(file)
      // Step advance is handled by the parent (applyImportPreviewToWizard);
      // do NOT call onStepChange here so errors keep the user on step 1.
    },
    [onFileUpload],
  )

  const onDrop = (e: React.DragEvent) => {
    e.preventDefault()
    setDragOver(false)
    const file = e.dataTransfer.files?.[0]
    if (file) pickFiles(file)
  }

  const updateRow = (index: number, patch: Partial<EditableImportRow>) => {
    onTransactionsChange((prev) => prev.map((row, i) => (i === index ? { ...row, ...patch } : row)))
  }

  const updateRowCategory = (index: number, tx: EditableImportRow, mainKey: string, sub: string) => {
    if (tx.type === 'income') {
      const label = INCOME_TAXONOMY[mainKey]?.label || mainKey
      updateRow(index, {
        category: label,
        subcategory: sub,
        taxonomy_classification: {
          ...(tx.taxonomy_classification || {}),
          category_id: mainKey,
          category: label,
          subcategory: sub,
          classification_source: 'user_correction',
        },
      })
      return
    }
    const label = EXPENSE_TAXONOMY[mainKey]?.label || mainKey
    updateRow(index, {
      category: label,
      subcategory: sub,
      taxonomy_classification: {
        ...(tx.taxonomy_classification || {}),
        category_id: mainKey,
        category: label,
        subcategory: sub,
        classification_source: 'user_correction',
      },
    })
  }

  if (!open) return null

  return (
    <div
      className="fixed inset-0 z-[var(--z-overlay)] flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/80 backdrop-blur-md font-sans"
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
    >
      <GlassCard elevated className="w-full sm:max-w-4xl !p-0 border border-border h-[92vh] sm:h-auto sm:max-h-[88vh] flex flex-col overflow-hidden rounded-t-2xl sm:rounded-2xl shadow-2xl">
        <div className="flex-shrink-0 flex items-start justify-between border-b border-border-subtle p-4 sm:p-5 gap-3">
          <div>
            <h2 id={titleId} className="text-lg font-bold pf-text flex items-center gap-2">
              <Upload className="w-5 h-5 text-ai" aria-hidden />
              Import statement
            </h2>
            <p className="text-xs pf-text-muted mt-1">CSV, TSV, TXT, XLSX, or PDF (tables)</p>
          </div>
          <button type="button" onClick={onClose} className="pf-text-muted hover:pf-text px-2 py-1 min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg hover:bg-surface-muted" aria-label="Close import wizard">
            ✕
          </button>
        </div>

        <nav aria-label="Import steps" className="flex-shrink-0 flex flex-wrap gap-1.5 px-4 sm:px-6 pt-3 pb-2 border-b border-border-subtle/50">
          {STEPS.map((label, i) => {
            const n = i + 1
            const active = step === n
            const done = step > n
            return (
              <div
                key={label}
                className={`flex items-center gap-1 text-[11px] font-mono px-2 py-1 rounded-lg border ${
                  active
                    ? 'border-ai-border bg-ai-muted text-ai'
                    : done
                      ? 'border-success-border bg-success-muted text-success'
                      : 'border-border-subtle pf-text-muted'
                }`}
                aria-current={active ? 'step' : undefined}
              >
                <span className="font-bold">{n}</span>
                <span>{label}</span>
              </div>
            )
          })}
        </nav>

        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-4 sm:p-6 space-y-4">
        {importing && step === 4 && (
          <div className="mb-4 p-3 rounded-xl bg-ai-muted border border-ai-border space-y-2 font-mono text-xs" aria-live="polite">
            <div className="flex justify-between">
              <span className="flex items-center gap-2 pf-text">
                <Loader2 className="w-4 h-4 animate-spin text-ai" aria-hidden />
                Importing {importProgress.completedRows} of {importProgress.totalRowsToImport}
              </span>
              <span className="text-ai font-bold">{importProgress.progressPct}%</span>
            </div>
            <div className="w-full h-2 bg-surface-muted rounded-full overflow-hidden">
              <div className="h-full bg-ai transition-all" style={{ width: `${importProgress.progressPct}%` }} />
            </div>
            <p className="pf-text-muted truncate">{importProgress.currentAddingItem}</p>
          </div>
        )}

        {step === 1 && (
          <section aria-label="Upload statement">
            <div
              onDragOver={(e) => {
                e.preventDefault()
                setDragOver(true)
              }}
              onDragLeave={() => setDragOver(false)}
              onDrop={onDrop}
              className={`border-2 border-dashed rounded-2xl p-8 text-center transition-colors ${
                dragOver ? 'border-ai bg-ai-muted/40' : 'border-border-subtle bg-surface-muted'
              }`}
            >
              <FileSpreadsheet className="w-10 h-10 mx-auto text-ai mb-3" aria-hidden />
              <p className="pf-text font-semibold text-sm">Drop your statement here</p>
              <p className="text-xs pf-text-muted mt-1 mb-4">Supported: CSV, TSV, TXT, XLSX, PDF</p>
              <button
                type="button"
                className="pf-btn pf-btn-ai text-xs font-bold"
                disabled={uploading}
                onClick={() => fileInputRef.current?.click()}
              >
                {uploading ? 'Reading file…' : 'Choose file'}
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept={ACCEPT}
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0]
                  e.target.value = ''
                  if (f) pickFiles(f)
                }}
              />
            </div>
      {(uploading || previewReadProgress) && (
              <div className="mt-4 p-4 rounded-2xl bg-ai-muted/60 border border-ai-border space-y-3 font-mono text-xs" aria-live="polite">
                <div className="flex items-center justify-between gap-2">
                  <span className="flex items-center gap-2 pf-text">
                    <Loader2 className="w-3.5 h-3.5 animate-spin text-ai flex-shrink-0" aria-hidden />
                    <span className="truncate">{previewPhaseLabel(previewReadProgress?.phase || 'reading_file')}</span>
                  </span>
                  <span className="text-ai font-bold tabular-nums flex-shrink-0">{previewReadProgress?.pct ?? 0}%</span>
                </div>
                {previewReadProgress && previewReadProgress.total > 1 && (
                  <div className="flex items-center justify-between text-[11px] pf-text-muted tabular-nums">
                    <span>{previewReadProgress.completed} of {previewReadProgress.total} rows processed</span>
                    {previewReadProgress.etaSeconds > 0 && (
                      <span>~{previewReadProgress.etaSeconds}s left</span>
                    )}
                  </div>
                )}
                <div className="w-full h-2.5 bg-surface-muted rounded-full overflow-hidden border border-border-subtle">
                  <div
                    className="h-full bg-ai rounded-full transition-all duration-300"
                    style={{ width: `${previewReadProgress?.pct ?? 4}%` }}
                  />
                </div>
              </div>
            )}
            {uploadError && (
              <p className="mt-3 text-xs text-danger flex items-center gap-1" role="alert">
                <AlertTriangle className="w-4 h-4" /> {uploadError}
              </p>
            )}
          </section>
        )}

        {step === 2 && previewData && (
          <section aria-label="Detection results" className="space-y-4">
            {previewData.import_schema && (
              <details className="p-3 rounded-xl bg-surface-muted border border-border-subtle text-xs">
                <summary className="font-semibold pf-text cursor-pointer">PocketFi required columns & your accounts</summary>
                <p className="mt-2 pf-text-muted">{previewData.import_schema.requirements_summary}</p>
                <ul className="mt-2 space-y-0.5 font-mono pf-text-secondary max-h-32 overflow-auto">
                  {(previewData.import_schema.pocketfi_fields || []).map((f: { semantic: string; label: string; required: string }) => (
                    <li key={f.semantic}>
                      {f.semantic}: {f.label} ({f.required})
                    </li>
                  ))}
                </ul>
                <p className="mt-2 pf-text-muted">
                  Accounts: {(previewData.import_schema.existing_accounts || []).length} · Assets:{' '}
                  {(previewData.import_schema.existing_assets || []).length} · Liabilities:{' '}
                  {(previewData.import_schema.existing_liabilities || []).length}
                </p>
              </details>
            )}

            <div className="p-4 rounded-xl bg-success-muted/30 border border-success-border text-sm">
              <p className="font-semibold pf-text">PocketFi recognized your statement.</p>
              <ul className="mt-2 text-xs pf-text-secondary space-y-1 font-mono">
                <li>Institution: {detectInstitutionLabel(previewData)}</li>
                <li>Document: {detectDocumentTypeLabel(previewData)}</li>
                {period && <li>Period: {period}</li>}
                <li>Rows: {previewData.row_stats?.parsed_rows ?? transactions.length}</li>
                <li>Status: {mappingStatus?.label}</li>
                {previewData.row_stats?.batch_analyzer?.requested > 0 && (
                  <li>
                    Batch Jev: {previewData.row_stats.batch_analyzer.decided}/
                    {previewData.row_stats.batch_analyzer.requested} categorized
                  </li>
                )}
              </ul>
            </div>

            {previewData.pocketfi_table?.rows?.length > 0 && (
              <details className="p-3 rounded-xl border border-border-subtle bg-surface-muted text-xs">
                <summary className="font-semibold pf-text cursor-pointer">Normalized PocketFi table preview</summary>
                <div className="mt-2 overflow-auto max-h-40">
                  <table className="w-full font-mono text-[10px]">
                    <thead>
                      <tr>
                        {(previewData.pocketfi_table.headers || []).map((h: string) => (
                          <th key={h} className="text-left p-1 pf-text-muted">
                            {h}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {previewData.pocketfi_table.rows.slice(0, 8).map((row: Record<string, string>, idx: number) => (
                        <tr key={idx} className="border-t border-border-subtle">
                          {(previewData.pocketfi_table.headers || []).map((h: string) => (
                            <td key={h} className="p-1 whitespace-nowrap">
                              {row[h]}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </details>
            )}

            {needsColumnMap && previewData.column_mapping?.columns?.length > 0 && (
              <ImportColumnMapper
                columns={previewData.column_mapping.columns}
                rememberFormat={rememberImportFormat}
                onRememberFormatChange={onRememberImportFormatChange}
                onApply={onApplyColumnMap}
                applying={applyingColumnMap}
                error={columnMapError}
              />
            )}
          </section>
        )}

        {step === 3 && previewData && (
          <section aria-label="Account mapping" className="space-y-4">
            <div className="flex items-center gap-2 text-sm pf-text">
              <Landmark className="w-4 h-4 text-brand" aria-hidden />
              <span>Match statement accounts to your PocketFi accounts.</span>
            </div>
            {unmapped.length === 0 ? (
              <p className="text-xs pf-text-muted p-3 rounded-xl bg-surface-muted border border-border-subtle">
                All statement accounts matched existing PocketFi accounts.
              </p>
            ) : (
              <>
                <div className="p-3 rounded-xl bg-warning-muted border border-warning-border text-warning flex items-center gap-2 text-xs">
                  <AlertTriangle className="w-4 h-4 flex-shrink-0" aria-hidden />
                  Confirm each unmapped account before import. New accounts are only created when you choose Create.
                </div>
                {unmapped.map((unmappedSrc: string) => (
                  <AccountResolutionForm
                    key={unmappedSrc}
                    unmappedSrc={unmappedSrc}
                    resolution={accountResolutions[unmappedSrc] || buildDefaultAccountResolution(unmappedSrc)}
                    existingAccounts={accounts}
                    onChange={(patch) =>
                      onAccountResolutionsChange((prev) => ({
                        ...prev,
                        [unmappedSrc]: { ...(prev[unmappedSrc] || buildDefaultAccountResolution(unmappedSrc)), ...patch },
                      }))
                    }
                  />
                ))}
              </>
            )}
          </section>
        )}

        {step === 4 && previewData && (
          <section aria-label="Review transactions" className="space-y-3">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px] font-mono">
              <StatPill label="Total" value={summary.total} />
              <StatPill label="Expenses" value={summary.expenses} />
              <StatPill label="Income" value={summary.income} />
              <StatPill label="Transfers" value={summary.transfers} />
              <StatPill label="Card payments" value={summary.creditCardPayments} />
              <StatPill label="Duplicates" value={summary.duplicates} />
              <StatPill label="Need review" value={summary.needsReview} />
            </div>

            <div className="flex flex-wrap gap-1" role="tablist" aria-label="Review filters">
              {(
                [
                  ['all', 'All'],
                  ['new', 'New'],
                  ['income', 'Income'],
                  ['expenses', 'Expenses'],
                  ['transfers', 'Transfers'],
                  ['duplicates', 'Duplicates'],
                  ['needs_review', 'Needs Review'],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  role="tab"
                  aria-selected={reviewFilter === key}
                  className={`px-2 py-1 rounded-lg text-[11px] border ${
                    reviewFilter === key ? 'border-ai-border bg-ai-muted text-ai' : 'border-border-subtle pf-text-muted'
                  }`}
                  onClick={() => setReviewFilter(key)}
                >
                  {label}
                </button>
              ))}
            </div>

            <label className="flex items-center gap-2 text-xs pf-text-secondary">
              <input
                type="checkbox"
                checked={skipDuplicates}
                onChange={(e) => onSkipDuplicatesChange(e.target.checked)}
                className="rounded border-border"
              />
              Skip duplicate transactions on import
            </label>

            <div className="max-h-[42vh] overflow-auto border border-border-subtle rounded-xl">
              <table className="w-full text-left text-[11px] font-mono hidden md:table">
                <thead className="sticky top-0 bg-surface-muted pf-text-muted">
                  <tr>
                    <th className="p-2">Date</th>
                    <th className="p-2">Merchant</th>
                    <th className="p-2">Amount</th>
                    <th className="p-2">Nature</th>
                    <th className="p-2">Category</th>
                    <th className="p-2">Account</th>
                    <th className="p-2">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredRows.map((tx, rowIdx) => {
                    const globalIndex = transactions.findIndex((t, i) => t === tx && i >= rowIdx)
                    const globalIndexSafe = globalIndex >= 0 ? globalIndex : transactions.indexOf(tx)
                    const review = rowNeedsReview(tx)
                    const transfer = isTransferRow(tx)
                    const catKey =
                      tx.taxonomy_classification?.category_id ||
                      resolveExpenseCategoryKey(tx.category || '')
                    return (
                      <tr
                        key={`${globalIndex}-${tx.date}-${tx.amount}`}
                        className={`border-t border-border-subtle ${tx.is_duplicate ? 'opacity-60' : ''} ${review ? 'bg-warning-muted/20' : ''}`}
                      >
                        <td className="p-2 whitespace-nowrap">{tx.date}</td>
                        <td className="p-2 max-w-[140px] truncate" title={tx.merchant}>
                          {tx.merchant}
                        </td>
                        <td className="p-2">₹{Number(tx.amount).toFixed(2)}</td>
                        <td className="p-2">{tx.transaction_nature || tx.type}</td>
                        <td className="p-2 min-w-[160px]">
                          {!transfer && tx.type !== 'transfer' ? (
                            <div className="space-y-1">
                              {tx.type === 'income' ? (
                                <IncomeCategoryPick
                                  tx={tx}
                                  onPick={(mk, sub) => updateRowCategory(globalIndexSafe, tx, mk, sub)}
                                />
                              ) : (
                                <ExpenseCategoryPick
                                  catKey={catKey}
                                  sub={tx.subcategory || ''}
                                  onPick={(mk, sub) => updateRowCategory(globalIndexSafe, tx, mk, sub)}
                                />
                              )}
                              <label className="flex items-center gap-1 text-[10px] pf-text-muted">
                                <input
                                  type="checkbox"
                                  checked={Boolean(tx._remember_category)}
                                  onChange={(e) => updateRow(globalIndexSafe, { _remember_category: e.target.checked })}
                                />
                                Remember for this merchant
                              </label>
                            </div>
                          ) : (
                            <span className="pf-text-muted">{tx.to_account_name || tx.category || 'Transfer'}</span>
                          )}
                        </td>
                        <td className="p-2">{tx.source}</td>
                        <td className="p-2">
                          {tx.is_duplicate && <span className="text-warning">Duplicate</span>}
                          {!tx.is_duplicate && review && <span className="text-warning">Review</span>}
                          {!tx.is_duplicate && !review && <span className="text-success">OK</span>}
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>

              <div className="md:hidden divide-y divide-border-subtle">
                {filteredRows.map((tx) => {
                  const globalIndex = transactions.indexOf(tx)
                  const catKey =
                    tx.taxonomy_classification?.category_id || resolveExpenseCategoryKey(tx.category || '')
                  return (
                    <div key={`m-${globalIndex}`} className="p-3 space-y-2">
                      <div className="flex justify-between gap-2">
                        <span className="font-semibold pf-text truncate">{tx.merchant}</span>
                        <span className="font-mono">₹{Number(tx.amount).toFixed(2)}</span>
                      </div>
                      <div className="text-[10px] pf-text-muted">{tx.date} · {tx.source}</div>
                      {!isTransferRow(tx) && (
                        <ExpenseCategoryPick
                          catKey={catKey}
                          sub={tx.subcategory || ''}
                          onPick={(mk, sub) => updateRowCategory(globalIndex, tx, mk, sub)}
                        />
                      )}
                    </div>
                  )
                })}
              </div>
            </div>
          </section>
        )}

        {step === 5 && completionStats && (
          <section aria-label="Import complete" className="text-center space-y-4 py-4">
            <PartyPopper className="w-12 h-12 mx-auto text-success" aria-hidden />
            <h3 className="text-lg font-bold pf-text">Import finished</h3>
            <ul className="text-sm pf-text-secondary space-y-1 font-mono text-left max-w-sm mx-auto">
              <li>Imported: {completionStats.imported}</li>
              <li>These rows are now in Transactions. Budget spent follows their categories. A holding import updates the portfolio.</li>
              <li>Duplicates skipped: {completionStats.duplicatesSkipped}</li>
              <li>Transfers linked: {completionStats.transferPairsLinked}</li>
              <li>Items requiring later review: {completionStats.needsReview}</li>
              {completionStats.rememberedRules > 0 && (
                <li>Remembered merchant rules: {completionStats.rememberedRules}</li>
              )}
              {completionStats.failed > 0 && <li className="text-danger">Failed: {completionStats.failed}</li>}
            </ul>
            <button type="button" className="pf-btn pf-btn-ai font-bold text-xs" onClick={() => { window.location.assign('/app/budget') }}>
              Open Budget
            </button>
          </section>
        )}
        </div>

        {step < 5 && (
          <div className="flex-shrink-0 flex justify-between items-center p-4 sm:px-6 border-t border-border-subtle bg-surface/95 backdrop-blur-sm">
            <button
              type="button"
              className="px-3.5 py-2 rounded-xl bg-surface-muted pf-text text-xs flex items-center gap-1.5 disabled:opacity-40 hover:bg-surface-elevated transition-colors min-h-[40px]"
              disabled={step <= 1 || importing}
              onClick={() => onStepChange(Math.max(1, step - 1))}
            >
              <ChevronLeft className="w-4 h-4" aria-hidden /> Back
            </button>
            {step === 1 && !previewData && (
              <span className="text-[11px] pf-text-muted hidden sm:inline">Select or drop a statement file above to proceed</span>
            )}
            {step === 4 ? (
              <button
                type="button"
                className="pf-btn pf-btn-ai font-bold text-xs flex items-center gap-2 disabled:opacity-50 min-h-[40px] px-5"
                disabled={importing || needsColumnMap || !transactions.length}
                onClick={() => onCommit()}
              >
                {importing ? <Loader2 className="w-4 h-4 animate-spin" /> : <ListChecks className="w-4 h-4" />}
                Import {skipDuplicates ? summary.total - summary.duplicates : summary.total} transactions
              </button>
            ) : (
              <button
                type="button"
                className="pf-btn pf-btn-ai font-bold text-xs flex items-center gap-1.5 disabled:opacity-50 min-h-[40px] px-5"
                disabled={
                  (step === 1 && !previewData) ||
                  (step === 2 && !canLeaveDetect) ||
                  importing ||
                  uploading
                }
                onClick={() => onStepChange(Math.min(4, step + 1))}
              >
                Next <ChevronRight className="w-4 h-4" aria-hidden />
              </button>
            )}
          </div>
        )}
      </GlassCard>
    </div>
  )
}

function previewPhaseLabel(phase: string): string {
  switch (phase) {
    case 'mapping_columns':
      return 'Detecting columns'
    case 'parsing_rows':
      return 'Reading transactions'
    case 'mapping_accounts':
      return 'Matching accounts (Jev)'
    case 'batch_analyzer':
      return 'Batch categorization (Jev)'
    case 'finalizing':
      return 'Finalizing preview'
    default:
      return 'Reading file'
  }
}

function StatPill({ label, value }: { label: string; value: number }) {
  return (
    <div className="p-2 rounded-lg bg-surface-muted border border-border-subtle">
      <div className="pf-text-muted">{label}</div>
      <div className="font-bold pf-text text-sm">{value}</div>
    </div>
  )
}

function ExpenseCategoryPick({
  catKey,
  sub,
  onPick,
}: {
  catKey: string
  sub: string
  onPick: (mainKey: string, sub: string) => void
}) {
  const [mainKey, setMainKey] = useState(catKey in EXPENSE_TAXONOMY ? catKey : 'Misc')
  const subs = getExpenseSubcategories(mainKey)
  return (
    <div className="flex flex-col gap-1">
      <select
        className="pf-select text-[10px] py-1"
        value={mainKey}
        onChange={(e) => {
          const mk = e.target.value
          setMainKey(mk)
          const first = getExpenseSubcategories(mk)[0] || ''
          onPick(mk, first)
        }}
        aria-label="Expense category"
      >
        {Object.keys(EXPENSE_TAXONOMY).map((k) => (
          <option key={k} value={k}>
            {EXPENSE_TAXONOMY[k].label}
          </option>
        ))}
      </select>
      <select
        className="pf-select text-[10px] py-1"
        value={sub || subs[0] || ''}
        onChange={(e) => onPick(mainKey, e.target.value)}
        aria-label="Expense subcategory"
      >
        {subs.map((s) => (
          <option key={s} value={s}>
            {s}
          </option>
        ))}
      </select>
    </div>
  )
}

function IncomeCategoryPick({
  tx,
  onPick,
}: {
  tx: EditableImportRow
  onPick: (mainKey: string, sub: string) => void
}) {
  const initialKey =
    tx.taxonomy_classification?.category_id ||
    Object.entries(INCOME_TAXONOMY).find(([, v]) => v.label === tx.category)?.[0] ||
    'Earned'
  const [mainKey, setMainKey] = useState(initialKey)
  const subs = getIncomeSubcategories(mainKey)
  return (
    <div className="flex flex-col gap-1">
      <select
        className="pf-select text-[10px] py-1"
        value={mainKey}
        onChange={(e) => {
          const mk = e.target.value
          setMainKey(mk)
          const first = getIncomeSubcategories(mk)[0] || ''
          onPick(mk, first)
        }}
        aria-label="Income category"
      >
        {Object.keys(INCOME_TAXONOMY).map((k) => (
          <option key={k} value={k}>
            {INCOME_TAXONOMY[k].label}
          </option>
        ))}
      </select>
      <select
        className="pf-select text-[10px] py-1"
        value={tx.subcategory || subs[0] || ''}
        onChange={(e) => onPick(mainKey, e.target.value)}
        aria-label="Income subcategory"
      >
        {subs.map((s) => (
          <option key={s} value={s}>
            {s}
          </option>
        ))}
      </select>
    </div>
  )
}
