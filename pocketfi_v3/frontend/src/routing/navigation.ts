import { normalizePathname } from './paths'

export type NavigateFn = (path: string, options?: { replace?: boolean }) => void

export function readCurrentPathname(): string {
  return normalizePathname(window.location.pathname)
}

export function createNavigator(onPathChange: (path: string) => void): NavigateFn {
  return (path, options) => {
    const normalized = normalizePathname(path)
    if (options?.replace) {
      window.history.replaceState({}, '', normalized)
    } else {
      window.history.pushState({}, '', normalized)
    }
    sessionStorage.setItem('pocketfi_current_path', normalized)
    onPathChange(normalized)
  }
}

export function subscribeToPathChanges(onPathChange: (path: string) => void): () => void {
  const handler = () => onPathChange(readCurrentPathname())
  window.addEventListener('popstate', handler)
  return () => window.removeEventListener('popstate', handler)
}

/** Apply legacy + canonical redirects on first load without adding history entries. */
export function applyInitialPathRedirect(): string {
  const { pathname, search, hash } = window.location
  const normalized = normalizePathname(pathname)
  if (normalized !== pathname) {
    window.history.replaceState({}, '', `${normalized}${search}${hash}`)
  }
  return normalized
}
