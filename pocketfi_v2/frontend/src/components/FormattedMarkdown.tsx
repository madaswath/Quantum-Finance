import React from 'react'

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
      <em key={`i-${match.index}`} className="italic text-slate-300">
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

    // 1. Table Detection (| col | col |)
    if (line.trim().startsWith('|') && line.trim().endsWith('|')) {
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
        <div key={`table-${i}`} className="my-2.5 overflow-x-auto rounded-xl border border-border-subtle bg-surface-muted">
          <table className="w-full text-left text-xs border-collapse">
            {headerRow && (
              <thead>
                <tr className="border-b border-border-subtle bg-surface-muted">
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
                <tr key={rowIdx} className="border-b border-border-subtle hover:bg-surface-muted transition-colors">
                  {row.map((cell, cellIdx) => (
                    <td key={cellIdx} className="p-2 text-slate-200 text-[11px] leading-snug">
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
    if (/^(---|---|\*\*\*)$/.test(line.trim())) {
      elements.push(<hr key={`hr-${i}`} className="my-3 border-t border-border-subtle" />)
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
        <h3 key={`h2-${i}`} className="text-sm font-extrabold pf-text mt-3 mb-1.5 border-b border-border-subtle pb-1">
          {parseInlineFormatting(line.slice(3))}
        </h3>
      )
      i++
      continue
    }

    if (line.startsWith('# ')) {
      elements.push(
        <h2 key={`h1-${i}`} className="text-base font-extrabold pf-text mt-3 mb-2">
          {parseInlineFormatting(line.slice(2))}
        </h2>
      )
      i++
      continue
    }

    // 4. Blockquotes (> quote)
    if (line.trim().startsWith('> ')) {
      const quoteLines: string[] = []
      while (i < lines.length && lines[i].trim().startsWith('> ')) {
        quoteLines.push(lines[i].trim().slice(2))
        i++
      }
      elements.push(
        <blockquote
          key={`quote-${i}`}
          className="my-2 p-2.5 rounded-r-xl border-l-2 border-brand bg-brand-muted text-brand text-xs italic font-sans"
        >
          {quoteLines.map((ql, qIdx) => (
            <p key={qIdx}>{parseInlineFormatting(ql)}</p>
          ))}
        </blockquote>
      )
      continue
    }

    // 5. Bullet Lists (- item or * item)
    if (/^[\*\-]\s+/.test(line.trim())) {
      const listItems: string[] = []
      while (i < lines.length && /^[\*\-]\s+/.test(lines[i].trim())) {
        listItems.push(lines[i].trim().replace(/^[\*\-]\s+/, ''))
        i++
      }
      elements.push(
        <ul key={`ul-${i}`} className="my-1.5 space-y-1 pl-4 list-disc text-slate-200">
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
    if (/^\d+\.\s+/.test(line.trim())) {
      const listItems: string[] = []
      while (i < lines.length && /^\d+\.\s+/.test(lines[i].trim())) {
        listItems.push(lines[i].trim().replace(/^\d+\.\s+/, ''))
        i++
      }
      elements.push(
        <ol key={`ol-${i}`} className="my-1.5 space-y-1 pl-4 list-decimal text-slate-200">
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
    if (line.trim()) {
      elements.push(
        <p key={`p-${i}`} className="my-1 leading-relaxed text-slate-200">
          {parseInlineFormatting(line)}
        </p>
      )
    }

    i++
  }

  return <div className={`formatted-markdown space-y-1 font-sans ${className}`}>{elements}</div>
}
