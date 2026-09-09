import React from 'react'
import { Bot, Calculator, Info, ShieldCheck } from 'lucide-react'
import { FormattedMarkdown } from '../FormattedMarkdown'

type BlockType = 'fact' | 'calculation' | 'assumption' | 'guardrail'

const BLOCK_META: Record<
  BlockType,
  { label: string; icon: React.ElementType; border: string; text: string }
> = {
  fact: { label: 'Fact', icon: Bot, border: 'border-l-brand', text: 'text-brand' },
  calculation: { label: 'Calculation', icon: Calculator, border: 'border-l-info', text: 'text-info' },
  assumption: { label: 'Assumption', icon: Info, border: 'border-l-warning', text: 'text-warning' },
  guardrail: { label: 'Guardrail', icon: ShieldCheck, border: 'border-l-expense', text: 'text-expense' },
}

const BLOCK_PATTERN =
  /^(FACT|CALCULATION|ASSUMPTION|GUARDRAIL)\s*[:\-–]\s*(.+)$/gim

function parseStructuredBlocks(text: string): Array<{ type: BlockType; body: string }> | null {
  const matches = [...text.matchAll(BLOCK_PATTERN)]
  if (matches.length === 0) return null
  return matches.map((m) => ({
    type: m[1].toLowerCase() as BlockType,
    body: m[2].trim(),
  }))
}

export const ArthurStructuredMessage: React.FC<{ text: string; className?: string }> = ({
  text,
  className = '',
}) => {
  const blocks = parseStructuredBlocks(text)
  if (!blocks) {
    return (
      <div className={className}>
        <FormattedMarkdown content={text} />
      </div>
    )
  }

  return (
    <div className={`space-y-2 ${className}`}>
      {blocks.map((block, i) => {
        const meta = BLOCK_META[block.type]
        const Icon = meta.icon
        return (
          <div
            key={i}
            className={`pl-3 border-l-2 ${meta.border} py-1`}
          >
            <div className={`flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wide ${meta.text}`}>
              <Icon className="w-3 h-3" />
              {meta.label}
            </div>
            <div className="mt-0.5 text-xs pf-text-secondary leading-relaxed">
              <FormattedMarkdown content={block.body} />
            </div>
          </div>
        )
      })}
    </div>
  )
}

export function getFireProbabilityBand(probabilityPct: number): {
  label: string
  tone: 'expense' | 'warning' | 'brand'
  disclaimer: string
} {
  if (probabilityPct < 50) {
    return { label: 'High risk', tone: 'expense', disclaimer: 'Simulation estimate — not a guarantee.' }
  }
  if (probabilityPct < 75) {
    return { label: 'Needs attention', tone: 'warning', disclaimer: 'Simulation estimate — not a guarantee.' }
  }
  return { label: 'On track', tone: 'brand', disclaimer: 'Simulation estimate — not a guarantee.' }
}
