/** Shared Tailwind classes for marketing / public tool pages (uses --pf-* tokens). */

export const publicPageTitle = 'text-3xl font-semibold pf-text sm:text-4xl'

export const publicInput =
  'rounded-xl border border-border-subtle bg-surface-muted px-3 py-2 text-sm pf-text placeholder:pf-text-muted focus:outline-none focus:ring-2 focus:ring-[var(--pf-control-focus-ring)]'

export const publicInputBlock = `mt-1 w-full ${publicInput}`

export const publicCalcButton =
  'rounded-xl bg-brand px-5 py-2.5 text-sm font-semibold text-brand-900 hover:bg-brand-hover disabled:opacity-60 transition-colors'

export const publicResultPanel =
  'mt-6 rounded-2xl border border-border-subtle bg-surface-muted/50 p-5 pf-text-secondary'

export const publicToolLinkCard =
  'block rounded-2xl border border-border-subtle bg-surface-muted/40 p-5 hover:border-brand-border transition-colors'

export const publicInsetCard = 'rounded-xl border border-border-subtle bg-surface-muted/40 p-4'
