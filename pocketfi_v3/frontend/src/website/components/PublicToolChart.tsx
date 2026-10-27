import React from 'react'
import { APP_PATHS } from '../../routing/paths'
import { saveConversionIntent } from '../../services/conversionIntent'
import { formatINR } from '../../utils/formatCurrency'

const METER_COLORS = [
  'var(--pf-chart-income)',
  'var(--pf-chart-secondary)',
  'var(--pf-chart-warning)',
  'var(--pf-chart-investment)',
  'var(--pf-chart-expense)',
]

export type BarRow = { label: string; value: number; color: string }

export const PublicCompareBars: React.FC<{ rows: BarRow[]; caption: string }> = ({ rows, caption }) => {
  const max = Math.max(...rows.map((row) => row.value), 1)
  return (
    <figure className="mt-4" aria-label={caption}>
      <figcaption className="text-xs font-semibold pf-text">{caption}</figcaption>
      <div className="mt-3 space-y-2.5">
        {rows.map((row) => (
          <div key={row.label}>
            <div className="flex items-baseline justify-between gap-3 text-xs">
              <span className="inline-flex items-center gap-2 font-medium" style={{ color: row.color }}>
                <span className="h-2 w-2 rounded-full" style={{ background: row.color }} />
                {row.label}
              </span>
              <span className="font-mono font-semibold tabular-nums pf-text">{formatINR(row.value)}</span>
            </div>
            <div className="mt-1 h-2.5 overflow-hidden rounded-full bg-surface">
              <div
                className="h-full rounded-full"
                style={{ width: `${Math.max(4, (row.value / max) * 100)}%`, background: row.color }}
              />
            </div>
          </div>
        ))}
      </div>
    </figure>
  )
}

export const PublicYearChart: React.FC<{
  points: Array<{ label: string; invested: number; corpus: number }>
  caption: string
}> = ({ points, caption }) => {
  const max = Math.max(...points.map((point) => point.corpus), 1)
  return (
    <figure className="mt-4" aria-label={caption}>
      <figcaption className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <span className="font-semibold pf-text">{caption}</span>
        <span className="inline-flex items-center gap-3 pf-text-muted">
          <span className="inline-flex items-center gap-1 font-medium" style={{ color: 'var(--pf-chart-income)' }}><span className="h-2 w-2 rounded-sm bg-[var(--pf-chart-income)]" /> Invested</span>
          <span className="inline-flex items-center gap-1 font-medium" style={{ color: 'var(--pf-chart-secondary)' }}><span className="h-2 w-2 rounded-sm bg-[var(--pf-chart-secondary)]" /> Corpus</span>
        </span>
      </figcaption>
      <div className="mt-3 flex h-36 items-end gap-1">
        {points.map((point) => (
          <div key={point.label} className="flex h-full min-w-0 flex-1 items-end gap-px" title={`${point.label}: invested ${formatINR(point.invested)}, corpus ${formatINR(point.corpus)}`}>
            <div className="w-1/2 rounded-t bg-[var(--pf-chart-income)]" style={{ height: `${Math.max(2, (point.invested / max) * 100)}%` }} />
            <div className="w-1/2 rounded-t bg-[var(--pf-chart-secondary)]" style={{ height: `${Math.max(2, (point.corpus / max) * 100)}%` }} />
          </div>
        ))}
      </div>
      <div className="mt-1 flex justify-between text-[10px] pf-text-muted">
        <span>{points[0]?.label}</span>
        <span>{points[points.length - 1]?.label}</span>
      </div>
    </figure>
  )
}

export const PublicShareBar: React.FC<{
  parts: Array<{ label: string; pct: number; color: string }>
  caption: string
}> = ({ parts, caption }) => (
  <figure className="mt-4" aria-label={caption}>
    <figcaption className="text-xs font-semibold pf-text">{caption}</figcaption>
    <div className="mt-3 flex h-3 overflow-hidden rounded-full bg-surface">
      {parts.map((part) => (
        <div key={part.label} style={{ width: `${part.pct}%`, background: part.color }} title={`${part.label} ${part.pct}%`} />
      ))}
    </div>
    <ul className="mt-3 space-y-1 text-xs pf-text-secondary">
      {parts.map((part) => (
        <li key={part.label} className="flex items-center justify-between gap-3">
          <span className="inline-flex items-center gap-2 font-medium" style={{ color: part.color }}>
            <span className="h-2 w-2 rounded-full" style={{ background: part.color }} />
            {part.label}
          </span>
          <span className="font-mono tabular-nums pf-text">{part.pct}%</span>
        </li>
      ))}
    </ul>
  </figure>
)

export const PublicCorpusPath: React.FC<{
  points: Array<{ label: string; value: number }>
  caption: string
}> = ({ points, caption }) => {
  const max = Math.max(...points.map((point) => point.value), 1)
  return (
    <figure className="mt-4" aria-label={caption}>
      <figcaption className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <span className="font-semibold pf-text">{caption}</span>
        <span className="inline-flex items-center gap-1 font-medium" style={{ color: 'var(--pf-chart-secondary)' }}>
          <span className="h-2 w-2 rounded-sm bg-[var(--pf-chart-secondary)]" /> Corpus
        </span>
      </figcaption>
      <div className="mt-3 flex h-36 items-end gap-px">
        {points.map((point) => (
          <div
            key={point.label}
            className="min-w-0 flex-1 rounded-t bg-[var(--pf-chart-secondary)]"
            style={{ height: `${Math.max(2, (point.value / max) * 100)}%` }}
            title={`${point.label}: ${formatINR(point.value)}`}
          />
        ))}
      </div>
      <div className="mt-1 flex justify-between text-[10px] pf-text-muted">
        <span>{points[0]?.label}</span>
        <span>{points[points.length - 1]?.label}</span>
      </div>
    </figure>
  )
}

export const PublicMeters: React.FC<{
  rows: Array<{ label: string; valueLabel: string; pct: number; color?: string }>
  caption: string
}> = ({ rows, caption }) => (
  <figure className="mt-4" aria-label={caption}>
    <figcaption className="text-xs font-semibold pf-text">{caption}</figcaption>
    <div className="mt-3 space-y-2.5">
      {rows.map((row, index) => {
        const color = row.color || METER_COLORS[index % METER_COLORS.length]
        return (
          <div key={row.label}>
            <div className="flex justify-between gap-3 text-xs">
              <span className="inline-flex items-center gap-2 font-medium" style={{ color }}>
                <span className="h-2 w-2 rounded-full" style={{ background: color }} />
                {row.label}
              </span>
              <span className="font-mono tabular-nums pf-text">{row.valueLabel}</span>
            </div>
            <div className="mt-1 h-2.5 overflow-hidden rounded-full bg-surface">
              <div className="h-full rounded-full" style={{ width: `${Math.max(4, Math.min(100, row.pct))}%`, background: color }} />
            </div>
          </div>
        )
      })}
    </div>
  </figure>
)

export const ToolNextStep: React.FC<{ detail: string; label: string; payload?: Record<string, unknown> }> = ({ detail, label, payload }) => (
  <div className="mt-5 flex flex-col gap-3 border-t border-border-subtle pt-4 sm:flex-row sm:items-center sm:justify-between">
    <p className="text-sm pf-text-secondary">{detail}</p>
    <a
      href={APP_PATHS.signup}
      onClick={() => saveConversionIntent('calculator', payload || {}, 'tools')}
      className="inline-flex shrink-0 items-center justify-center rounded-xl bg-brand px-4 py-2.5 text-sm font-semibold text-brand-900 hover:bg-brand-hover"
    >
      {label}
    </a>
  </div>
)
