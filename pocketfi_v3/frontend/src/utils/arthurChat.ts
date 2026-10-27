import type { UserProfile } from '../types'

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

export function getMissingArthurProfileFields(profile: UserProfile | null | undefined): string[] {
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

export function buildArthurWelcomeText(profile: UserProfile | null | undefined): string {
  const username = arthurUsernameGreeting(profile)
  let text = `Hi ${username}, I am Arthur, your Financial Assistant. How can I help you today?`
  const missing = getMissingArthurProfileFields(profile)
  const onlyDob = missing.length === 1 && missing[0] === 'date of birth'
  if (onlyDob) {
    text += '\n\nI can use the ledger you already have. A date of birth makes the retirement age more precise.'
  } else if (missing.length > 0) {
    text += `\n\nI don't have your ${missing.join(', ')} yet. Add them in Settings. Date of birth and retirement age change Goals. Take-home pay changes Budget.`
  }
  if (!profile?.monthly_take_home) {
    text += '\n\nNext step: finish setup, upload one file, or log today’s spending for 10 XP and 5 credits.'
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

export function normalizeArthurProposals(raw: unknown): Array<ArthurParsedProposal | Record<string, unknown>> {
  if (!Array.isArray(raw)) return []
  return raw.filter((p): p is Record<string, unknown> => !!p && typeof p === 'object')
}

export function isLedgerStagedProposal(
  p: Record<string, unknown>,
): p is { proposal_id: string; proposal_type?: string } {
  return typeof p.proposal_id === 'string' && p.proposal_id.length > 0
}

export function isParsedArthurProposal(p: Record<string, unknown>): p is ArthurParsedProposal {
  return typeof p.type === 'string' && !isLedgerStagedProposal(p)
}
