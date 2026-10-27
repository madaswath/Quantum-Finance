import React, { useMemo, useState } from 'react'
import { formatINR } from '../../utils/formatCurrency'
import { clearConversionIntent, peekConversionIntent, type ConversionIntent } from '../../services/conversionIntent'
import { seedGoalFromIntent } from '../../services/api'

interface ConversionIntentPromptProps {
  onDismiss?: () => void
  onCreated?: () => void
}

function describeIntent(intent: ConversionIntent): { title: string; lines: Array<{ label: string; value: string }> } {
  const p = intent.payload || {}
  if (intent.intent === 'fire' || intent.intent === 'fire_calculator') {
    return {
      title: 'We saved the FIRE plan you calculated',
      lines: [
        { label: 'Target corpus', value: formatINR(Number(p.fire_number || 0)) },
        { label: 'Required monthly', value: formatINR(Number(p.monthly_investment_needed || 0)) },
        { label: 'Years to FIRE (est.)', value: String(p.years_to_fire ?? '—') },
      ],
    }
  }
  return {
    title: 'We saved a plan from your calculator session',
    lines: [{ label: 'Intent', value: intent.intent }],
  }
}

export const ConversionIntentPrompt: React.FC<ConversionIntentPromptProps> = ({ onDismiss, onCreated }) => {
  const pending = useMemo(() => peekConversionIntent(), [])
  const [open, setOpen] = useState(Boolean(pending))
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  if (!open || !pending) return null

  const copy = describeIntent(pending)

  const dismiss = () => {
    clearConversionIntent()
    setOpen(false)
    onDismiss?.()
  }

  const createGoal = async () => {
    setBusy(true)
    setError('')
    try {
      await seedGoalFromIntent(pending.intent, pending.payload)
      clearConversionIntent()
      setOpen(false)
      onCreated?.()
    } catch (e: any) {
      setError(e.response?.data?.detail || 'Could not create goal.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 p-4">
      <div className="w-full max-w-md rounded-2xl border border-white/10 bg-[#121218] p-5 shadow-xl">
        <h2 className="text-lg font-semibold text-white">Welcome to PocketFi</h2>
        <p className="mt-2 text-sm text-slate-300">{copy.title}</p>
        <ul className="mt-4 space-y-2 text-sm">
          {copy.lines.map((line) => (
            <li key={line.label} className="flex justify-between gap-3 text-slate-200">
              <span className="text-slate-400">{line.label}</span>
              <span className="font-medium tabular-nums">{line.value}</span>
            </li>
          ))}
        </ul>
        {error && <p className="mt-3 text-sm text-rose-400">{error}</p>}
        <div className="mt-5 flex flex-col gap-2 sm:flex-row">
          <button
            type="button"
            disabled={busy}
            onClick={createGoal}
            className="flex-1 rounded-xl bg-emerald-500 py-2.5 text-sm font-bold text-[#052e1a] disabled:opacity-60"
          >
            {busy ? 'Creating…' : 'Create this goal'}
          </button>
          <button
            type="button"
            onClick={dismiss}
            className="flex-1 rounded-xl border border-white/15 py-2.5 text-sm font-semibold text-slate-200"
          >
            Not now
          </button>
        </div>
      </div>
    </div>
  )
}
