import { APP_BASE, PUBLIC_PATHS } from '../routing/paths'

/** Current site hostname (e.g. pocketfi.in, staging.example.com). */
export function getSiteHost(): string {
  if (typeof window !== 'undefined' && window.location?.hostname) {
    return window.location.hostname
  }
  return 'localhost'
}

/** Current site origin without trailing slash. */
export function getSiteOrigin(): string {
  if (typeof window !== 'undefined' && window.location?.origin) {
    return window.location.origin.replace(/\/$/, '')
  }
  return ''
}

/** Domain-specific mailbox for public pages (support@current-host). */
export function siteEmail(localPart: 'support' | 'billing'): string {
  return `${localPart}@${getSiteHost()}`
}

/** Resolve {siteHost}, {appPath}, {pricingPath}, {supportEmail}, {billingEmail} in public copy. */
export function formatPublicCopy(text: string): string {
  const replacements: Record<string, string> = {
    '{siteHost}': getSiteHost(),
    '{appPath}': `${APP_BASE}/`,
    '{pricingPath}': PUBLIC_PATHS.pricing,
    '{supportEmail}': siteEmail('support'),
    '{billingEmail}': siteEmail('billing'),
  }
  let out = text
  for (const [token, value] of Object.entries(replacements)) {
    out = out.split(token).join(value)
  }
  return out
}
