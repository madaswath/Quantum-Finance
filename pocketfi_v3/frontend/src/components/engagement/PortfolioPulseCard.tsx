import React, { useEffect, useState } from 'react'
import { TrendingDown, TrendingUp, Minus } from 'lucide-react'
import {
  submitDailyPulse,
  type PortfolioPulse,
} from '../../services/engagementApi'
import { formatINR } from '../../utils/formatCurrency'

type PortfolioPulseCardProps = {
  pulse: PortfolioPulse
  onUpdated?: (pulse: PortfolioPulse) => void
}

const CALLS = [
  { id: 'up' as const, label: 'Up', icon: TrendingUp },
  { id: 'flat' as const, label: 'Flat', icon: Minus },
  { id: 'down' as const, label: 'Down', icon: TrendingDown },
]

export const PortfolioPulseCard: React.FC<PortfolioPulseCardProps> = ({ pulse, onUpdated }) => {
  const [current, setCurrent] = useState(pulse)
  const [calling, setCalling] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    setCurrent(pulse)
  }, [pulse])

  const change = current.change
  const revealed = current.already_called || !current.can_call

  const callMove = async (direction: 'up' | 'down' | 'flat') => {
    if (calling || current.already_called) return
    setCalling(true)
    setError('')
    try {
      const res = await submitDailyPulse(direction)
      setCurrent(res.portfolio_pulse)
      onUpdated?.(res.portfolio_pulse)
    } catch {
      setError('Could not save that call. Try again.')
    } finally {
      setCalling(false)
    }
  }

  const changeLabel =
    change == null
      ? null
      : `${change > 0 ? '+' : ''}${formatINR(change)} since ${current.previous_date || 'last check-in'}`

  return (
    <div className="rounded-xl border border-border-subtle bg-surface px-3 py-3">
      <p className="text-[10px] font-mono uppercase tracking-wide pf-text-muted">Today&apos;s portfolio</p>
      <p className="mt-1 text-xl font-extrabold pf-text">{formatINR(current.net_worth)}</p>
      <p className="text-[10px] pf-text-muted">
        Assets {formatINR(current.total_assets)} · Loans {formatINR(current.total_liabilities)}
      </p>

      {!current.can_call && (
        <p className="mt-2 text-xs pf-text-secondary">
          This is your starting line. Tomorrow&apos;s first login shows whether net worth moved.
        </p>
      )}

      {current.can_call && !current.already_called && (
        <div className="mt-3">
          <p className="text-xs pf-text-secondary">Did net worth rise, hold, or fall since your last check-in?</p>
          <div className="mt-2 grid grid-cols-3 gap-2">
            {CALLS.map((item) => (
              <button
                key={item.id}
                type="button"
                disabled={calling}
                onClick={() => void callMove(item.id)}
                className="inline-flex items-center justify-center gap-1 rounded-lg border border-border-subtle py-2 text-xs font-bold pf-text min-h-[44px] disabled:opacity-50"
              >
                <item.icon className="h-3.5 w-3.5" />
                {item.label}
              </button>
            ))}
          </div>
        </div>
      )}

      {revealed && changeLabel && (
        <p className={`mt-2 text-xs font-semibold ${change && change > 0 ? 'text-income' : change && change < 0 ? 'text-expense' : 'pf-text-secondary'}`}>
          {changeLabel}
          {current.already_called && current.correct ? ' · You called it. +XP' : ''}
          {current.already_called && current.correct === false ? ' · Recorded. Come back tomorrow.' : ''}
        </p>
      )}
      {error && <p className="mt-2 text-xs text-warning">{error}</p>}
    </div>
  )
}
