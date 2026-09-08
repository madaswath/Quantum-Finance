import React from 'react'

type UsageMeterProps = {
  label: string
  used: number
  limit?: number | null
  unlimited?: boolean
  compact?: boolean
}

export const UsageMeter: React.FC<UsageMeterProps> = ({ label, used, limit, unlimited, compact }) => {
  if (unlimited || limit == null) return null

  const ratio = Math.min(100, Math.round((used / Math.max(limit, 1)) * 100))
  const atLimit = used >= limit

  return (
    <div className={compact ? 'space-y-1' : 'space-y-1.5'}>
      <div className="flex items-center justify-between gap-2 text-[10px] pf-text-muted">
        <span>{label}</span>
        <span className={atLimit ? 'font-semibold text-amber-500' : ''}>
          {used}/{limit}
        </span>
      </div>
      <div className="h-1.5 rounded-full bg-surface-muted overflow-hidden">
        <div
          className={`h-full rounded-full ${atLimit ? 'bg-amber-500' : 'bg-primary'}`}
          style={{ width: `${ratio}%` }}
        />
      </div>
    </div>
  )
}
