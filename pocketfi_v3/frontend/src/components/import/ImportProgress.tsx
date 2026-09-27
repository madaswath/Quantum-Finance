import React from 'react'
import { Check } from 'lucide-react'

type Step = 1 | 2 | 3

type Props = {
  current: Step
}

const STEPS = [
  { n: 1 as Step, label: 'Upload' },
  { n: 2 as Step, label: 'Review' },
  { n: 3 as Step, label: 'Complete' },
]

export const ImportProgress: React.FC<Props> = ({ current }) => (
  <div className="flex items-center justify-center gap-2 sm:gap-4 py-2" aria-label="Import progress">
    {STEPS.map((step, i) => {
      const done = current > step.n
      const active = current === step.n
      return (
        <React.Fragment key={step.n}>
          <div className="flex items-center gap-1.5 min-w-0">
            <span
              className={`w-6 h-6 rounded-full flex items-center justify-center text-[10px] font-bold shrink-0 ${
                done
                  ? 'bg-brand text-brand-foreground'
                  : active
                    ? 'bg-brand/15 text-brand ring-2 ring-brand'
                    : 'bg-surface-muted pf-text-muted'
              }`}
            >
              {done ? <Check className="w-3.5 h-3.5" aria-hidden /> : step.n}
            </span>
            <span className={`text-xs font-semibold truncate ${active ? 'pf-text' : 'pf-text-muted'}`}>{step.label}</span>
          </div>
          {i < STEPS.length - 1 && <span className="pf-text-muted hidden sm:inline">→</span>}
        </React.Fragment>
      )
    })}
  </div>
)
