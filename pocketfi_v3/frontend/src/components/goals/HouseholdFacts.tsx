import React from 'react'
import type { HouseholdPlan } from '../../utils/householdPlan'

export const HouseholdFacts: React.FC<{ plan: HouseholdPlan }> = ({ plan }) => (
  <div className="space-y-3">
    {plan.insights.length > 0 && (
      <div className="flex gap-3 overflow-x-auto snap-x snap-mandatory pb-1">
        {plan.insights.map((item) => {
          const ok = item.id === 'emergency-ok'
          return (
            <article
              key={item.id}
              className={`snap-start shrink-0 w-[17rem] max-w-[80vw] rounded-xl border p-3 ${
                ok ? 'border-success-border bg-success-muted' : 'border-warning-border bg-warning-muted'
              }`}
            >
              <p className="text-xs font-semibold pf-text">{item.title}</p>
              <p className="mt-1 text-[11px] leading-relaxed pf-text-secondary">{item.body}</p>
            </article>
          )
        })}
      </div>
    )}
  </div>
)
