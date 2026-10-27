import React, { useEffect, useMemo, useState } from 'react'
import { commitHoldingsImport, type FileImportPreviewResponse, type NormalizedHoldingCandidate } from '../../services/api'
import { formatINRCompact } from '../../utils/formatCurrency'
import { useToast } from '../ui/Toast'
import { ImportAccountResolutionCard } from './ImportAccountResolution'
import { ImportDetectionSummary } from './ImportDetectionSummary'
import { ImportProgress } from './ImportProgress'
import { ImportReviewFooter } from './ImportReviewFooter'
import { ImportSummaryMetrics } from './ImportSummaryMetrics'
import { HoldingReviewCard } from './HoldingReviewCard'
import { HOLDING_ACTION_LABEL, holdingNeedsReview } from './importUxUtils'

type Props = {
  filename: string
  preview: FileImportPreviewResponse
  onDismiss: () => void
  onCommitted?: (payload: { rowCount: number; imported: boolean; netWorth?: number | null }) => void
  onChangeType?: () => void
}

function fmtNum(n: number | null | undefined) {
  if (n == null || Number.isNaN(n)) return '—'
  return n.toLocaleString('en-IN', { maximumFractionDigits: 2 })
}

export const HoldingsImportReview: React.FC<Props> = ({ filename, preview, onDismiss, onCommitted, onChangeType }) => {
  const toast = useToast()
  const holdings: NormalizedHoldingCandidate[] = preview.holdings ?? preview.preview_holdings ?? []
  const reviewCount = holdings.filter(holdingNeedsReview).length
  const acct = preview.accounts?.[0]
  const resolution = preview.account_resolution
  const actionCounts = preview.row_stats?.import_actions

  const accountOptions = useMemo(() => {
    const fromPreview = acct?.candidates ?? resolution?.candidates ?? []
    const existing = preview.existing_accounts ?? []
    const byId = new Map<string, { id: string; name: string; type: string }>()
    for (const a of existing) byId.set(a.id, a)
    for (const c of fromPreview) {
      if (!byId.has(c.account_id)) {
        byId.set(c.account_id, { id: c.account_id, name: c.name, type: c.account_type })
      }
    }
    return Array.from(byId.values())
  }, [acct, resolution, preview.existing_accounts])

  const [selectedAccountId, setSelectedAccountId] = useState(
    () => acct?.matched_account_id ?? resolution?.matched_account_id ?? accountOptions[0]?.id ?? '',
  )
  const resolutionStatus = acct?.resolution_status ?? resolution?.status
  const needsAccountConfirm = resolutionStatus != null && resolutionStatus !== 'EXACT_MATCH'
  const [accountConfirmed, setAccountConfirmed] = useState(resolutionStatus === 'EXACT_MATCH')
  const [committing, setCommitting] = useState(false)

  useEffect(() => {
    setSelectedAccountId(acct?.matched_account_id ?? resolution?.matched_account_id ?? accountOptions[0]?.id ?? '')
    setAccountConfirmed(resolutionStatus === 'EXACT_MATCH')
  }, [acct?.matched_account_id, resolution?.matched_account_id, accountOptions, resolutionStatus])

  const idempotencyKey = useMemo(
    () =>
      `holdings-${filename}-${selectedAccountId}-${holdings.length}-${preview.import_fingerprint ?? preview.document_type ?? ''}`,
    [filename, selectedAccountId, holdings.length, preview.import_fingerprint, preview.document_type],
  )

  const canCommit =
    Boolean(preview.commit_enabled) &&
    Boolean(selectedAccountId) &&
    (!needsAccountConfirm || accountConfirmed) &&
    reviewCount === 0

  const runCommit = async () => {
    if (!canCommit || !selectedAccountId) return
    setCommitting(true)
    try {
      const result = await commitHoldingsImport({
        account_id: selectedAccountId,
        account_confirmed: needsAccountConfirm ? accountConfirmed : true,
        holdings,
        idempotency_key: idempotencyKey,
      })
      const imported = (result.stats?.created ?? 0) + (result.stats?.updated ?? 0)
      const netWorth = typeof result.net_worth === 'number' ? result.net_worth : null
      toast.success(
        netWorth == null
          ? `Imported ${imported} holding(s)`
          : `${imported} holdings saved. Net worth is now ${formatINRCompact(netWorth)}.`,
      )
      onCommitted?.({ rowCount: imported, imported: true, netWorth })
      onDismiss()
    } catch (e: any) {
      const detail = e.response?.data?.detail
      const msg = typeof detail === 'object' ? detail.message : typeof detail === 'string' ? detail : e.message
      toast.error(msg || 'Import failed')
    } finally {
      setCommitting(false)
    }
  }

  const multiSheet = (preview.sheets?.length ?? 0) > 1

  return (
    <div className="space-y-4 pb-4">
      <ImportProgress current={2} />

      <ImportDetectionSummary filename={filename} preview={preview} onChangeType={onChangeType} />

      <ImportAccountResolutionCard
        account={acct}
        resolution={resolution}
        accountOptions={accountOptions}
        selectedAccountId={selectedAccountId}
        onAccountChange={setSelectedAccountId}
        accountConfirmed={accountConfirmed}
        onAccountConfirmedChange={setAccountConfirmed}
      />

      {multiSheet && (
        <div className="rounded-xl border border-border-subtle bg-surface-muted p-3 text-xs space-y-2">
          <p className="font-bold pf-text">Data found in this workbook</p>
          {preview.sheets!.map((s) => (
            <label key={s.sheet_name} className="flex items-center gap-2 pf-text-muted">
              <input type="checkbox" checked={Boolean(s.selected)} readOnly disabled className="rounded" />
              <span>
                {s.sheet_name} — {s.row_count ?? 0} rows
                {s.detected_kind === 'transactions' ? ' (transactions not imported here yet)' : ''}
              </span>
            </label>
          ))}
          <p className="text-[10px] pf-text-muted">Transactions in investment workbooks will be supported separately.</p>
        </div>
      )}

      <ImportSummaryMetrics
        variant="holdings"
        total={holdings.length}
        create={actionCounts?.CREATE ?? 0}
        update={actionCounts?.UPDATE ?? 0}
        unchanged={actionCounts?.UNCHANGED ?? 0}
        review={reviewCount}
      />

      <div className="hidden md:block max-h-[360px] overflow-auto rounded-xl border border-border-subtle" data-testid="holdings-review-table">
        <table className="w-full text-xs">
          <thead className="sticky top-0 bg-surface-muted pf-text-muted">
            <tr>
              <th className="text-left px-3 py-2 font-bold">Instrument</th>
              <th className="text-left px-3 py-2 font-bold">Symbol / ISIN</th>
              <th className="text-right px-3 py-2 font-bold">Quantity</th>
              <th className="text-right px-3 py-2 font-bold">Avg. cost</th>
              <th className="text-right px-3 py-2 font-bold">Current value</th>
              <th className="text-center px-3 py-2 font-bold">Status</th>
            </tr>
          </thead>
          <tbody>
            {holdings.map((h, i) => {
              const action = h.import_action ?? (h.requires_review ? 'REVIEW' : 'UNCHANGED')
              return (
                <tr key={`${h.row_number}-${i}`} className="border-t border-border-subtle">
                  <td className="px-3 py-2 font-semibold pf-text">{h.instrument_name || '—'}</td>
                  <td className="px-3 py-2 pf-text-muted font-mono text-[11px]">
                    {[h.symbol, h.isin].filter(Boolean).join(' · ') || '—'}
                  </td>
                  <td className="px-3 py-2 text-right font-mono">{fmtNum(h.quantity)}</td>
                  <td className="px-3 py-2 text-right font-mono">
                    {h.average_cost != null ? formatINRCompact(h.average_cost) : '—'}
                  </td>
                  <td className="px-3 py-2 text-right font-mono">
                    {h.current_value != null ? formatINRCompact(h.current_value) : '—'}
                  </td>
                  <td className="px-3 py-2 text-center font-bold pf-text">{HOLDING_ACTION_LABEL[action] ?? action}</td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>

      <div className="md:hidden space-y-2">
        {holdings.map((h, i) => (
          <HoldingReviewCard key={`${h.row_number}-${i}`} holding={h} />
        ))}
      </div>

      <ImportReviewFooter
        variant="investments"
        readyCount={holdings.length}
        commitEnabled={preview.commit_enabled}
        canImport={canCommit}
        importing={committing}
        onImport={() => void runCommit()}
        onBack={onDismiss}
      />
    </div>
  )
}
