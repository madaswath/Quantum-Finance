import React from 'react'
import { ArrowRight, LineChart, Wallet } from 'lucide-react'
import type { ImportIntent } from './importUxUtils'

type Props = {
  intent: ImportIntent
  onIntentChange: (intent: ImportIntent) => void
}

export const ImportIntentSelector: React.FC<Props> = ({ intent, onIntentChange }) => (
  <div className="grid sm:grid-cols-2 gap-3">
    <button
      type="button"
      data-testid="import-intent-transactions"
      aria-selected={intent === 'transactions'}
      onClick={() => onIntentChange('transactions')}
      className={`text-left rounded-2xl border p-4 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand ${
        intent === 'transactions'
          ? 'border-brand bg-brand/5 shadow-sm'
          : 'border-border-subtle bg-surface hover:border-brand/40'
      }`}
    >
      <div className="flex items-start justify-between gap-2">
        <Wallet className="w-5 h-5 text-brand shrink-0 mt-0.5" aria-hidden />
        <span className="text-[10px] font-bold uppercase tracking-wide pf-text-muted">Banking & spending</span>
      </div>
      <h2 className="text-base font-extrabold pf-text mt-2">Bank statement</h2>
      <p className="text-xs pf-text-muted mt-1 leading-relaxed">
        Bank statements, credit cards, wallets, and finance-app exports.
      </p>
      <p className="text-[10px] pf-text-muted mt-2">HDFC · ICICI · SBI · Axis · Kotak</p>
      <span className="inline-flex items-center gap-1 text-xs font-bold text-brand mt-3">
        Import a bank statement <ArrowRight className="w-3.5 h-3.5" />
      </span>
    </button>

    <button
      type="button"
      data-testid="import-intent-investments"
      aria-selected={intent === 'investments'}
      onClick={() => onIntentChange('investments')}
      className={`text-left rounded-2xl border p-4 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand ${
        intent === 'investments'
          ? 'border-brand bg-brand/5 shadow-sm'
          : 'border-border-subtle bg-surface hover:border-brand/40'
      }`}
    >
      <div className="flex items-start justify-between gap-2">
        <LineChart className="w-5 h-5 text-brand shrink-0 mt-0.5" aria-hidden />
        <span className="text-[10px] font-bold uppercase tracking-wide pf-text-muted">Portfolio & holdings</span>
      </div>
      <h2 className="text-base font-extrabold pf-text mt-2">Investments</h2>
      <p className="text-xs pf-text-muted mt-1 leading-relaxed">
        Broker holdings, mutual-fund exports, and portfolio spreadsheets.
      </p>
      <p className="text-[10px] pf-text-muted mt-2">Zerodha · Groww · CAMS · KFintech</p>
      <span className="inline-flex items-center gap-1 text-xs font-bold text-brand mt-3">
        Import investments <ArrowRight className="w-3.5 h-3.5" />
      </span>
    </button>
  </div>
)
