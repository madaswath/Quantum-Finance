/** Production hostnames — always use HTTPS for OAuth/payment redirects. */
const PRODUCTION_HOSTS = new Set(['pocketfi.in', 'www.pocketfi.in'])

/**
 * Canonical browser origin for redirects (Clerk SSO, billing success, etc.).
 * Never returns localhost when the user is on pocketfi.in.
 */
export function getAppOrigin(): string {
  if (typeof window === 'undefined' || !window.location?.hostname) {
    return import.meta.env.VITE_APP_URL?.replace(/\/$/, '') || ''
  }

  const hostname = window.location.hostname
  if (PRODUCTION_HOSTS.has(hostname)) {
    return `https://${hostname}`
  }

  return window.location.origin.replace(/\/$/, '')
}

export function appUrl(path: string): string {
  const normalized = path.startsWith('/') ? path : `/${path}`
  const origin = getAppOrigin()
  return origin ? `${origin}${normalized}` : normalized
}
