export const ARTHUR_QUICK_PROMPTS = [
  'Analyze my monthly surplus and investment plan',
  'How close am I to my Standard FIRE target?',
  'Review my budget vs actual spending',
  'Suggest tax-saving optimizations',
] as const

/** @username handle for Arthur welcome (spec: Hi @username, …). */
export function arthurUsernameGreeting(
  profile: { name?: string | null; email?: string | null; username?: string | null } | null | undefined,
): string {
  const name = String(profile?.name || profile?.username || '').trim()
  if (name) {
    const first = name.split(/\s+/)[0].replace(/^@/, '')
    if (first) return `@${first}`
  }
  const email = String(profile?.email || '').trim()
  if (email.includes('@')) {
    const local = email.split('@')[0]
    if (local) return `@${local}`
  }
  return '@there'
}

export function getMissingArthurProfileFields(profile: Record<string, unknown> | null | undefined): string[] {
  if (!profile) {
    return ['your name', 'monthly take-home income', 'date of birth', 'planned retirement age']
  }
  const missing: string[] = []
  if (!String(profile.name || '').trim()) missing.push('your name')
  const takeHome = parseFloat(String(profile.monthly_take_home ?? 0))
  if (!takeHome || takeHome <= 0) missing.push('monthly take-home income')
  if (!profile.dob) missing.push('date of birth')
  if (!profile.planned_retirement_age) missing.push('planned retirement age')
  return missing
}

export function buildArthurWelcomeText(profile: Record<string, unknown> | null | undefined): string {
  const username = arthurUsernameGreeting(profile as { name?: string; email?: string; username?: string } | null)
  let text = `Hi ${username}, I am Arthur, your Financial Assistant. How can I help you today?`
  const missing = getMissingArthurProfileFields(profile)
  if (missing.length > 0) {
    text += `\n\nI don't have your ${missing.join(', ')} yet. Share them here or update Settings → Profile so I can tailor answers.`
  }
  return text
}

export type ArthurParsedProposal = {
  type: string
  title?: string
  summary?: string
  changes?: Record<string, unknown>
  entity_id?: string
  requires_user_approval?: boolean
}

export function normalizeArthurProposals(raw: unknown[]): Array<ArthurParsedProposal | Record<string, unknown>> {
  if (!Array.isArray(raw)) return []
  return raw.filter((p) => p && typeof p === 'object')
}

export function isLedgerStagedProposal(
  p: Record<string, unknown>,
): p is { proposal_id: string; proposal_type?: string } {
  return typeof p.proposal_id === 'string' && p.proposal_id.length > 0
}

export function isParsedArthurProposal(p: Record<string, unknown>): p is ArthurParsedProposal {
  return typeof p.type === 'string' && !isLedgerStagedProposal(p)
}
