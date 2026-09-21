import React, { useEffect, useState } from 'react'
import { Minus, Plus, Type } from 'lucide-react'
import { GlassCard } from '../GlassCard'
import { SettingsTabHeader } from '../mobile/SettingsTabHeader'
import {
  TEXT_SCALE_LABELS,
  TEXT_SCALE_ORDER,
  getTextScale,
  setTextScale,
  type TextScale,
} from '../../utils/settingsPreferences'

export const TextSizeSettingsCard: React.FC = () => {
  const [scale, setScaleState] = useState<TextScale>(() => getTextScale())

  useEffect(() => {
    const onScale = (event: Event) => {
      const next = (event as CustomEvent<TextScale>).detail
      if (next) setScaleState(next)
    }
    window.addEventListener('pocketfi:text-scale', onScale)
    return () => window.removeEventListener('pocketfi:text-scale', onScale)
  }, [])

  const step = (delta: number) => {
    const idx = TEXT_SCALE_ORDER.indexOf(scale)
    const next = TEXT_SCALE_ORDER[Math.min(TEXT_SCALE_ORDER.length - 1, Math.max(0, idx + delta))]
    setTextScale(next)
    setScaleState(next)
  }

  return (
    <GlassCard elevated className="space-y-4">
      <SettingsTabHeader
        icon={Type}
        title="Text size"
        mobileTitle="Text size"
        subtitle="Make text throughout the app larger or smaller. Saved on this device."
      />

      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={() => step(-1)}
          disabled={scale === TEXT_SCALE_ORDER[0]}
          className="pf-text-size-step min-h-[44px] min-w-[44px] rounded-lg border flex items-center justify-center disabled:opacity-40"
          aria-label="Decrease text size"
        >
          <Minus className="w-4 h-4" />
        </button>
        <span className="text-sm font-semibold pf-text min-w-[5.5rem] text-center">
          {TEXT_SCALE_LABELS[scale]}
        </span>
        <button
          type="button"
          onClick={() => step(1)}
          disabled={scale === TEXT_SCALE_ORDER[TEXT_SCALE_ORDER.length - 1]}
          className="pf-text-size-step min-h-[44px] min-w-[44px] rounded-lg border flex items-center justify-center disabled:opacity-40"
          aria-label="Increase text size"
        >
          <Plus className="w-4 h-4" />
        </button>
        <span className="text-3xl font-serif pf-text ml-1" aria-hidden>
          Aa
        </span>
      </div>
    </GlassCard>
  )
}
