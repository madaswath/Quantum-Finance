import { readCurrentPathname } from './navigation'

/** Sync pathname + hash from the browser URL (popstate, initial load). */
export function readAppLocation(): { pathname: string; locationHash: string } {
  return {
    pathname: readCurrentPathname(),
    locationHash: window.location.hash || '',
  }
}
