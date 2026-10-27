import {
  APP_PATHS,
  DEFAULT_AUTHENTICATED_PATH,
  DEFAULT_UNAUTHENTICATED_PATH,
  isAppPath,
  isPublicPath,
  normalizePathname,
} from './paths'

export type RouteArea =
  | 'PUBLIC'
  | 'APP_SSO'
  | 'APP_AUTH'
  | 'APP_ENTRY'
  | 'APP_AUTHENTICATED'
  | 'UNKNOWN'

export function resolveRouteArea(pathname: string): RouteArea {
  const path = normalizePathname(pathname)

  if (isPublicPath(path)) return 'PUBLIC'

  if (path === APP_PATHS.ssoCallback) return 'APP_SSO'

  if (!isAppPath(path)) return 'UNKNOWN'

  if (path === APP_PATHS.root || path === APP_PATHS.login || path === APP_PATHS.signup) {
    if (path === APP_PATHS.root) return 'APP_ENTRY'
    return 'APP_AUTH'
  }

  return 'APP_AUTHENTICATED'
}

export function redirectForAppEntry(isAuthenticated: boolean): string {
  return isAuthenticated ? DEFAULT_AUTHENTICATED_PATH : DEFAULT_UNAUTHENTICATED_PATH
}
