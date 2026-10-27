import React from 'react'
import { usePremiumAccess } from '../../core/billing/usePremiumAccess'

export const ArthurQuotaMeter: React.FC<{ className?: string; compact?: boolean }> = ({
  className = '',
  compact = false,
}) => {
  const { billing, isPremium } = usePremiumAccess()
  const meter = (billing.entitlements?.meters as Record<
    string,
    { used?: number; limit?: number | null; usage_percentage?: number }
  > | undefined)?.arthur_ai

  if (isPremium || !meter?.limit) return null

  const used = meter.used ?? 0
  const limit = meter.limit ?? 0
  const pct =
    meter.usage_percentage ?? (limit > 0 ? Math.round((used / limit) * 100) : 0)
  const exhausted = limit > 0 && used >= limit

  return (
    <div className={`rounded-xl border border-ai-border bg-ai-bg px-3 py-2 ${className}`}>
      <div className="flex items-center justify-between gap-2 text-[11px] font-mono">
        <span className="font-bold pf-text-ai">Arthur credits today</span>
        <span className={exhausted ? 'text-expense font-bold' : 'pf-text-secondary'}>
          {used} / {limit}
        </span>
      </div>
      <div className="mt-1.5 h-1.5 rounded-full bg-surface-muted overflow-hidden">
        <div
          className={`h-full transition-all ${pct >= 100 ? 'bg-expense' : pct >= 80 ? 'bg-warning' : 'bg-ai'}`}
          style={{ width: `${Math.min(100, pct)}%` }}
        />
      </div>
      {!compact && pct >= 80 && !exhausted && (
        <p className="mt-1.5 text-[10px] text-warning font-medium">
          Arthur usage is getting close to today&apos;s limit.
        </p>
      )}
      {!compact && exhausted && (
        <p className="mt-1.5 text-[10px] text-expense font-medium">Daily credits exhausted.</p>
      )}
    </div>
  )
}
