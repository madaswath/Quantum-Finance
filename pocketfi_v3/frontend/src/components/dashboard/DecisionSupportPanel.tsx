import React from 'react'
import { formatINR } from '../../utils/formatCurrency'
import { Section } from '../ui/Section'
import { APP_PATHS } from '../../routing/paths'

export interface DecisionSupportPanelProps {
  intelligence: any
  onNavigate?: (path: string) => void
}

export const DecisionSupportPanel: React.FC<DecisionSupportPanelProps> = ({ intelligence, onNavigate }) => {
  if (!intelligence) return null

  const nw = intelligence.analysis?.net_worth_change
  const needs = intelligence.needs_attention || []
  const actions = intelligence.actions || []

  return (
    <Section title="Decision support" id="insights">
      <p className="mb-4 text-sm pf-text-secondary">What changed, what matters, and what to do next.</p>
      <div className="grid gap-4 lg:grid-cols-3">
        <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
          <p className="text-xs uppercase tracking-wide text-slate-400">Net worth</p>
          <p className="mt-1 text-2xl font-bold text-white">{formatINR(intelligence.facts?.net_worth || 0)}</p>
          {nw && (
            <p className={`mt-2 text-sm ${nw.change_amount >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
              {nw.change_amount >= 0 ? '↑' : '↓'} {formatINR(Math.abs(nw.change_amount))} {nw.period_label}
            </p>
          )}
          {nw?.drivers?.length > 0 && (
            <ul className="mt-3 space-y-1 text-xs text-slate-300">
              {nw.drivers.map((d: any) => (
                <li key={d.label}>
                  {d.label}: {formatINR(d.amount)}
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
          <p className="text-xs uppercase tracking-wide text-slate-400">Needs attention</p>
          <ul className="mt-2 space-y-2">
            {needs.length === 0 && <li className="text-sm text-slate-400">No urgent items — keep tracking weekly.</li>}
            {needs.map((item: any) => (
              <li key={item.title} className="text-sm text-slate-200">
                <span className="font-semibold text-white">{item.title}</span>
                <span className="block text-slate-400">
                  {item.summary || item.value}
                  {item.target ? ` · target ${item.target}` : ''}
                </span>
              </li>
            ))}
          </ul>
        </div>

        <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
          <p className="text-xs uppercase tracking-wide text-slate-400">Next best actions</p>
          <ol className="mt-2 space-y-2 list-decimal list-inside">
            {actions.slice(0, 3).map((action: any) => (
              <li key={action.title} className="text-sm text-slate-200">
                {action.title}
                <span className="block text-slate-400 text-xs">{action.summary || action.detail}</span>
              </li>
            ))}
          </ol>
          {onNavigate && (
            <button
              type="button"
              onClick={() => onNavigate(APP_PATHS.arthur)}
              className="mt-4 text-sm font-semibold text-emerald-400 hover:text-emerald-300"
            >
              Ask Arthur to review →
            </button>
          )}
        </div>
      </div>
    </Section>
  )
}
