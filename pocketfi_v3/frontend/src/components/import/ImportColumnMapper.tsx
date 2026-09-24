import React, { useMemo, useState } from 'react'
import { AlertTriangle } from 'lucide-react'

/** PocketFi import column semantics (matches backend ColumnSemantic). */
export const IMPORT_COLUMN_SEMANTICS = [
  { value: 'UNKNOWN', label: '— Ignore / unknown —' },
  { value: 'DATE', label: 'Date' },
  { value: 'DESCRIPTION', label: 'Description / narration' },
  { value: 'MERCHANT', label: 'Merchant' },
  { value: 'DEBIT', label: 'Debit' },
  { value: 'CREDIT', label: 'Credit' },
  { value: 'AMOUNT', label: 'Amount' },
  { value: 'DIRECTION', label: 'Direction (in/out)' },
  { value: 'BALANCE', label: 'Balance' },
  { value: 'REFERENCE', label: 'Reference / UTR' },
  { value: 'ACCOUNT', label: 'Account' },
  { value: 'CATEGORY', label: 'Category' },
  { value: 'SUBCATEGORY', label: 'Subcategory' },
  { value: 'IGNORE', label: 'Ignore column' },
] as const

type ColumnMappingColumn = {
  index: number
  header: string
  semantic: string
}

type ImportColumnMapperProps = {
  columns: ColumnMappingColumn[]
  initialMap?: Record<string, string>
  rememberFormat: boolean
  onRememberFormatChange: (value: boolean) => void
  onApply: (columnMap: Record<string, string>, remember: boolean) => void
  applying?: boolean
  error?: string | null
}

export const ImportColumnMapper: React.FC<ImportColumnMapperProps> = ({
  columns,
  initialMap,
  rememberFormat,
  onRememberFormatChange,
  onApply,
  applying = false,
  error = null,
}) => {
  const [draft, setDraft] = useState<Record<string, string>>(() => {
    const base: Record<string, string> = {}
    for (const col of columns) {
      const key = String(col.index)
      base[key] = initialMap?.[key] || (col.semantic !== 'UNKNOWN' ? col.semantic : 'UNKNOWN')
    }
    return base
  })

  const validationHint = useMemo(() => {
    const values = Object.values(draft).filter(v => v && v !== 'UNKNOWN' && v !== 'IGNORE')
    const hasDate = values.includes('DATE')
    const hasAmount = values.includes('AMOUNT') || values.includes('DEBIT') || values.includes('CREDIT')
    if (!hasDate) return 'Map one column to Date before continuing.'
    if (!hasAmount) return 'Map Amount or Debit/Credit columns before continuing.'
    return null
  }, [draft])

  return (
    <div className="space-y-4 mb-6">
      <div className="p-3 rounded-xl bg-warning-muted border border-warning-border text-warning flex items-start gap-2 text-xs">
        <AlertTriangle className="w-4 h-4 flex-shrink-0 mt-0.5" />
        <span>
          PocketFi could not fully recognize this statement layout. Match each statement column to a PocketFi field.
        </span>
      </div>

      <div className="overflow-x-auto rounded-xl border border-border-subtle">
        <table className="w-full text-xs">
          <thead>
            <tr className="bg-surface-muted pf-text-muted text-left">
              <th className="py-2 px-3 font-semibold">Statement column</th>
              <th className="py-2 px-3 font-semibold">PocketFi field</th>
            </tr>
          </thead>
          <tbody>
            {columns.map(col => (
              <tr key={col.index} className="border-t border-border-subtle">
                <td className="py-2 px-3 pf-text font-medium">{col.header || `Column ${col.index + 1}`}</td>
                <td className="py-2 px-3">
                  <select
                    className="w-full pf-input text-xs"
                    value={draft[String(col.index)] || 'UNKNOWN'}
                    onChange={e =>
                      setDraft(prev => ({ ...prev, [String(col.index)]: e.target.value }))
                    }
                    aria-label={`Map column ${col.header}`}
                  >
                    {IMPORT_COLUMN_SEMANTICS.map(opt => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <label className="flex items-center gap-2 text-xs pf-text-secondary cursor-pointer">
        <input
          type="checkbox"
          checked={rememberFormat}
          onChange={e => onRememberFormatChange(e.target.checked)}
          className="rounded border-border bg-surface-muted text-ai focus:ring-ai"
        />
        <span>Remember this format for future imports</span>
      </label>

      {(validationHint || error) && (
        <p className="text-xs text-warning" role="alert">
          {error || validationHint}
        </p>
      )}

      <button
        type="button"
        disabled={!!validationHint || applying}
        onClick={() => onApply(draft, rememberFormat)}
        className="pf-btn pf-btn-ai text-xs font-bold disabled:opacity-50"
      >
        {applying ? 'Applying…' : 'Apply column mapping'}
      </button>
    </div>
  )
}
