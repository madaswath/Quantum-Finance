import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

const CSS_PATH = resolve(__dirname, '../../index.css')
const css = readFileSync(CSS_PATH, 'utf8')

const BRAND_BG_PATTERNS = [
  /background(?:-color)?:\s*var\(--pf-brand\)/g,
  /bg-brand\b/g,
]

const REQUIRED_FG_NEAR_BRAND = ['--pf-brand-fg', 'text-brand-fg', 'color: var(--pf-brand-fg)']

describe('design token pairing (brand surfaces)', () => {
  it('documents brand foreground token for hero/KPI surfaces', () => {
    expect(css).toMatch(/--pf-brand-fg/)
    expect(css).toMatch(/\.pf-hero-wealth/)
  })

  it('flags raw brand background blocks missing paired foreground in same rule', () => {
    const ruleBlocks = css.split('}')
    const offenders: string[] = []

    for (const block of ruleBlocks) {
      const hasBrandBg = BRAND_BG_PATTERNS.some((re) => {
        re.lastIndex = 0
        return re.test(block)
      })
      if (!hasBrandBg) continue

      const hasFg = REQUIRED_FG_NEAR_BRAND.some((token) => block.includes(token))
      const isDecorativePseudo = block.includes('::before') || block.includes('::after')
      if (!hasFg && block.includes('{') && !block.includes('pf-hero-wealth') && !isDecorativePseudo) {
        offenders.push(block.trim().slice(0, 120))
      }
    }

    expect(offenders, `Unpaired brand backgrounds:\n${offenders.join('\n')}`).toHaveLength(0)
  })
})
