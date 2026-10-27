import React from 'react'
import { CheckCircle2, Calculator, Compass, ShieldAlert } from 'lucide-react'

interface FormattedMarkdownProps {
  content: string
  className?: string
}

function parseInlineFormatting(text: string): React.ReactNode[] {
  const parts: React.ReactNode[] = []
  // Split bold (**text** or __text__)
  const boldRegex = /(\*\*|__)(.*?)\1/g
  let lastIndex = 0
  let match: RegExpExecArray | null

  while ((match = boldRegex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      parts.push(parseItalic(text.slice(lastIndex, match.index)))
    }
    parts.push(
      <strong key={`b-${match.index}`} className="font-semibold text-brand">
        {match[2]}
      </strong>
    )
    lastIndex = match.index + match[0].length
  }

  if (lastIndex < text.length) {
    parts.push(parseItalic(text.slice(lastIndex)))
  }

  return parts
}

function parseItalic(text: string): React.ReactNode {
  const italicRegex = /(\*|_)(.*?)\1/g
  const parts: React.ReactNode[] = []
  let lastIndex = 0
  let match: RegExpExecArray | null

  while ((match = italicRegex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      parts.push(text.slice(lastIndex, match.index))
    }
    parts.push(
      <em key={`i-${match.index}`} className="italic text-text-muted">
        {match[2]}
      </em>
    )
    lastIndex = match.index + match[0].length
  }

  if (lastIndex < text.length) {
    parts.push(text.slice(lastIndex))
  }

  return <React.Fragment key={text}>{parts}</React.Fragment>
}

export const FormattedMarkdown: React.FC<FormattedMarkdownProps> = ({ content, className = '' }) => {
  if (!content) return null

  const lines = content.split('\n')
  const elements: React.ReactNode[] = []
  let i = 0

  while (i < lines.length) {
    const line = lines[i]
    const trimmed = line.trim()

    // 0. Arthur Structured Blocks: FACT, CALCULATION, ASSUMPTION, GUARDRAIL
    const factMatch = trimmed.match(/^(\*\*FACT:?\*\*|FACT:?)\s*(.*)/i)
    if (factMatch) {
      elements.push(
        <div
          key={`fact-${i}`}
          className="my-2.5 p-3 rounded-xl border-l-4 border-info bg-info-bg/40 text-text text-xs space-y-1"
        >
          <div className="flex items-center gap-1.5 font-bold text-info text-[11px] uppercase tracking-wider">
            <CheckCircle2 className="w-3.5 h-3.5" />
            <span>Fact</span>
          </div>
          <div className="leading-relaxed">{parseInlineFormatting(factMatch[2] || lines[++i] || '')}</div>
        </div>
      )
      i++
      continue
    }

    const calcMatch = trimmed.match(/^(\*\*CALCULATION:?\*\*|CALCULATION:?)\s*(.*)/i)
    if (calcMatch) {
      elements.push(
        <div
          key={`calc-${i}`}
          className="my-2.5 p-3 rounded-xl border-l-4 border-brand bg-brand-bg/40 text-text text-xs space-y-1"
        >
          <div className="flex items-center gap-1.5 font-bold text-brand text-[11px] uppercase tracking-wider">
            <Calculator className="w-3.5 h-3.5" />
            <span>Calculation</span>
          </div>
          <div className="leading-relaxed font-mono">{parseInlineFormatting(calcMatch[2] || lines[++i] || '')}</div>
        </div>
      )
      i++
      continue
    }

    const assumptionMatch = trimmed.match(/^(\*\*ASSUMPTION:?\*\*|ASSUMPTION:?)\s*(.*)/i)
    if (assumptionMatch) {
      elements.push(
        <div
          key={`assumption-${i}`}
          className="my-2.5 p-3 rounded-xl border-l-4 border-warning bg-warning-bg/40 text-text text-xs space-y-1"
        >
          <div className="flex items-center gap-1.5 font-bold text-warning text-[11px] uppercase tracking-wider">
            <Compass className="w-3.5 h-3.5" />
            <span>Assumption</span>
          </div>
          <div className="leading-relaxed">{parseInlineFormatting(assumptionMatch[2] || lines[++i] || '')}</div>
        </div>
      )
      i++
      continue
    }

    const guardrailMatch = trimmed.match(/^(\*\*GUARDRAIL:?\*\*|GUARDRAIL:?)\s*(.*)/i)
    if (guardrailMatch) {
      elements.push(
        <div
          key={`guardrail-${i}`}
          className="my-2.5 p-3 rounded-xl border-l-4 border-border-strong bg-surface-muted text-text-muted text-xs space-y-1"
        >
          <div className="flex items-center gap-1.5 font-bold text-text-muted text-[11px] uppercase tracking-wider">
            <ShieldAlert className="w-3.5 h-3.5" />
            <span>Guardrail</span>
          </div>
          <div className="leading-relaxed italic">{parseInlineFormatting(guardrailMatch[2] || lines[++i] || '')}</div>
        </div>
      )
      i++
      continue
    }

    // 1. Table Detection (| col | col |)
    if (trimmed.startsWith('|') && trimmed.endsWith('|')) {
      const tableLines: string[] = []
      while (i < lines.length && lines[i].trim().startsWith('|') && lines[i].trim().endsWith('|')) {
        tableLines.push(lines[i].trim())
        i++
      }

      const rows = tableLines.map((row) =>
        row
          .split('|')
          .slice(1, -1)
          .map((c) => c.trim())
      )

      // Filter out separator rows (|---|---|)
      const headerRow = rows[0]
      const dataRows = rows.slice(1).filter((r) => !r.every((cell) => /^[:\-\s]+$/.test(cell)))

      elements.push(
        <div key={`table-${i}`} className="my-2.5 overflow-x-auto rounded-xl border border-border bg-surface-muted">
          <table className="w-full text-left text-xs border-collapse">
            {headerRow && (
              <thead>
                <tr className="border-b border-border bg-surface-muted">
                  {headerRow.map((cell, cellIdx) => (
                    <th key={cellIdx} className="p-2 font-mono font-bold text-brand text-[11px]">
                      {parseInlineFormatting(cell)}
                    </th>
                  ))}
                </tr>
              </thead>
            )}
            <tbody>
              {dataRows.map((row, rowIdx) => (
                <tr key={rowIdx} className="border-b border-border/50 hover:bg-surface-muted transition-colors">
                  {row.map((cell, cellIdx) => (
                    <td key={cellIdx} className="p-2 text-text text-[11px] leading-snug">
                      {parseInlineFormatting(cell)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )
      continue
    }

    // 2. Horizontal Divider (--- or ***)
    if (/^(---|---|\*\*\*)$/.test(trimmed)) {
      elements.push(<hr key={`hr-${i}`} className="my-3 border-t border-border" />)
      i++
      continue
    }

    // 3. Headings (###, ##, #)
    if (line.startsWith('### ')) {
      elements.push(
        <h4 key={`h3-${i}`} className="text-xs font-bold text-brand mt-2 mb-1">
          {parseInlineFormatting(line.slice(4))}
        </h4>
      )
      i++
      continue
    }

    if (line.startsWith('## ')) {
      elements.push(
        <h3 key={`h2-${i}`} className="text-sm font-extrabold text-text mt-3 mb-1.5 border-b border-border pb-1">
          {parseInlineFormatting(line.slice(3))}
        </h3>
      )
      i++
      continue
    }

    if (line.startsWith('# ')) {
      elements.push(
        <h2 key={`h1-${i}`} className="text-base font-extrabold text-text mt-3 mb-2">
          {parseInlineFormatting(line.slice(2))}
        </h2>
      )
      i++
      continue
    }

    // 4. Blockquotes (> quote)
    if (trimmed.startsWith('> ')) {
      const quoteLines: string[] = []
      while (i < lines.length && lines[i].trim().startsWith('> ')) {
        quoteLines.push(lines[i].trim().slice(2))
        i++
      }
      elements.push(
        <blockquote
          key={`quote-${i}`}
          className="my-2 p-2.5 rounded-r-xl border-l-2 border-brand bg-brand-bg/50 text-text text-xs italic font-sans"
        >
          {quoteLines.map((ql, qIdx) => (
            <p key={qIdx}>{parseInlineFormatting(ql)}</p>
          ))}
        </blockquote>
      )
      continue
    }

    // 5. Bullet Lists (- item or * item)
    if (/^[\*\-]\s+/.test(trimmed)) {
      const listItems: string[] = []
      while (i < lines.length && /^[\*\-]\s+/.test(lines[i].trim())) {
        listItems.push(lines[i].trim().replace(/^[\*\-]\s+/, ''))
        i++
      }
      elements.push(
        <ul key={`ul-${i}`} className="my-1.5 space-y-1 pl-4 list-disc text-text">
          {listItems.map((li, lIdx) => (
            <li key={lIdx} className="text-xs leading-relaxed">
              {parseInlineFormatting(li)}
            </li>
          ))}
        </ul>
      )
      continue
    }

    // 6. Numbered Lists (1. item)
    if (/^\d+\.\s+/.test(trimmed)) {
      const listItems: string[] = []
      while (i < lines.length && /^\d+\.\s+/.test(lines[i].trim())) {
        listItems.push(lines[i].trim().replace(/^\d+\.\s+/, ''))
        i++
      }
      elements.push(
        <ol key={`ol-${i}`} className="my-1.5 space-y-1 pl-4 list-decimal text-text">
          {listItems.map((li, lIdx) => (
            <li key={lIdx} className="text-xs leading-relaxed">
              {parseInlineFormatting(li)}
            </li>
          ))}
        </ol>
      )
      continue
    }

    // 7. Regular Paragraphs
    if (trimmed) {
      elements.push(
        <p key={`p-${i}`} className="my-1 leading-relaxed text-text">
          {parseInlineFormatting(line)}
        </p>
      )
    }

    i++
  }

  return <div className={`formatted-markdown space-y-1 font-sans ${className}`}>{elements}</div>
}
