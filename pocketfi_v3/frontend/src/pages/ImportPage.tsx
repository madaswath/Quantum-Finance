import React, { useEffect, useState } from 'react'
import { fetchAccounts } from '../services/api'
import { ImportIntentSelector } from '../components/import/ImportIntentSelector'
import { ImportInvestmentsPanel } from '../components/import/ImportInvestmentsPanel'
import { ImportTransactionsPanel } from '../components/import/ImportTransactionsPanel'
import { RecentImportsSection } from '../components/import/RecentImportsSection'
import { useTransactionImportWizard } from '../hooks/useTransactionImportWizard'
import {
  appendImportHistory,
  loadImportHistory,
  removeImportHistory,
  type ImportBatchRecord,
} from '../utils/importHistory'
import { consumeStagedTransactionImportFile } from '../utils/importFileBridge'
import { statementPeriodFromRows } from '../components/import/importWizardUtils'
import type { EditableImportRow } from '../components/import/importWizardUtils'
import { consumeQuickAction, QUICK_ACTION_EVENT, type QuickAction } from '../utils/quickActions'
import { importHashForIntent, parseImportHash, type ImportIntent } from '../components/import/importUxUtils'

export const ImportPage: React.FC = () => {
  const [intent, setIntent] = useState<ImportIntent>(() => parseImportHash(window.location.hash))
  const [accounts, setAccounts] = useState<{ id: string; name: string; type: string }[]>([])
  const [selectedAccountId, setSelectedAccountId] = useState('')
  const [history, setHistory] = useState<ImportBatchRecord[]>([])

  const userId = typeof localStorage !== 'undefined' ? localStorage.getItem('pocketfi_user_id') || undefined : undefined

  const recordTransactionBatch = (payload: {
    filename: string
    stats: { imported: number }
    transactions: EditableImportRow[]
  }) => {
    let totalIn = 0
    let totalOut = 0
    for (const tx of payload.transactions) {
      const amt = Number(tx.amount) || 0
      if (tx.type === 'income') totalIn += amt
      else if (tx.type === 'expense') totalOut += amt
    }
    setHistory(
      appendImportHistory(
        {
          kind: 'transactions',
          filename: payload.filename,
          importedAt: new Date().toISOString(),
          rowCount: payload.stats.imported,
          periodLabel: statementPeriodFromRows(payload.transactions) || undefined,
          totalIn,
          totalOut,
          note: 'Imported',
        },
        userId,
      ),
    )
  }

  const { wizardModal, processImportFileUpload, importUploadError, importUploading } = useTransactionImportWizard(
    accounts,
    recordTransactionBatch,
    selectedAccountId,
  )

  const setIntentAndHash = (next: ImportIntent) => {
    setIntent(next)
    window.history.replaceState({}, '', `${window.location.pathname}${importHashForIntent(next)}`)
  }

  useEffect(() => {
    setHistory(loadImportHistory(userId))
    fetchAccounts()
      .then((rows) => {
        const list = Array.isArray(rows) ? rows : []
        setAccounts(list)
        if (list[0]?.id) setSelectedAccountId(list[0].id)
      })
      .catch(() => setAccounts([]))
  }, [userId])

  useEffect(() => {
    const staged = consumeStagedTransactionImportFile()
    if (staged) {
      setIntentAndHash('transactions')
      void processImportFileUpload(staged)
    }
  }, [processImportFileUpload])

  useEffect(() => {
    const pending = consumeQuickAction()
    if (pending === 'import-csv') setIntentAndHash('transactions')

    const onQuick = (event: Event) => {
      const action = (event as CustomEvent<QuickAction>).detail
      if (action === 'import-csv') setIntentAndHash('transactions')
    }
    window.addEventListener(QUICK_ACTION_EVENT, onQuick)
    return () => window.removeEventListener(QUICK_ACTION_EVENT, onQuick)
  }, [])

  useEffect(() => {
    const onHash = () => setIntent(parseImportHash(window.location.hash))
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [])

  const historyKind = intent === 'investments' ? 'assets' : 'transactions'

  return (
    <div data-testid="import-page" className="mobile-page max-w-3xl mx-auto pb-12 space-y-6 font-sans">
      <header className="space-y-2">
        <h1 className="text-xl font-extrabold pf-text">Import financial data</h1>
        <p className="text-sm pf-text-muted leading-relaxed">
          Bring your financial data into PocketFi from banks, brokers and other finance apps. You&apos;ll review
          everything before anything is added.
        </p>
        <p className="text-xs pf-text-muted">
          <span className="font-semibold pf-text">CSV</span> · <span className="font-semibold pf-text">XLSX</span>
        </p>
        <p className="text-[11px] pf-text-muted">
          Your file is analyzed securely. PocketFi will show what it understood before importing anything.
        </p>
      </header>

      <ImportIntentSelector intent={intent} onIntentChange={setIntentAndHash} />

      <section className="rounded-2xl border border-border-subtle bg-surface p-4 sm:p-5 shadow-sm min-h-[200px]">
        {intent === 'investments' ? (
          <ImportInvestmentsPanel
            onSwitchToTransactions={() => setIntentAndHash('transactions')}
            onHistory={({ filename, rowCount, imported }) => {
              setHistory(
                appendImportHistory(
                  {
                    kind: 'assets',
                    filename,
                    importedAt: new Date().toISOString(),
                    rowCount,
                    note: imported ? 'Imported' : 'Preview only',
                  },
                  userId,
                ),
              )
            }}
          />
        ) : (
          <ImportTransactionsPanel
            onFileSelected={(file) => void processImportFileUpload(file)}
            uploading={importUploading}
            uploadError={importUploadError}
          />
        )}
      </section>

      <RecentImportsSection
        batches={history.filter((b) => b.kind === historyKind)}
        onRemove={(id) => setHistory(removeImportHistory(id, userId))}
      />

      {wizardModal}
    </div>
  )
}
