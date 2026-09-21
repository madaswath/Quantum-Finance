import React, { useCallback, useEffect, useMemo, useState } from 'react'
import { hasClerkOAuthCallbackParams, appUrl } from './services/clerkSso'
import { SsoCallbackPage, isClerkOAuthReturn } from './pages/SsoCallbackPage'
import { PocketFiLogo } from './components/PocketFiLogo'
import { PublicSite } from './website/PublicSite'
import { PocketFiApp } from './app/PocketFiApp'
import { APP_PATHS } from './routing/paths'
import {
  applyInitialPathRedirect,
  createNavigator,
} from './routing/navigation'
import { readAppLocation } from './routing/syncAppLocation'
import { resolveRouteArea } from './routing/routeArea'
import { UserProfile } from './types'
import { savePendingOtp, setAuthSession, PROFILE_CACHE_KEY } from './services/api'

export const App: React.FC = () => {
  const [pathname, setPathname] = useState(() => applyInitialPathRedirect())
  const [locationHash, setLocationHash] = useState(() => window.location.hash)

  const syncLocation = useCallback(() => {
    const loc = readAppLocation()
    setPathname(loc.pathname)
    setLocationHash(loc.locationHash)
  }, [])

  const navigate = useMemo(() => createNavigator(syncLocation), [syncLocation])

  useEffect(() => {
    const onPop = () => syncLocation()
    const onHash = () => setLocationHash(window.location.hash)
    window.addEventListener('popstate', onPop)
    window.addEventListener('hashchange', onHash)
    return () => {
      window.removeEventListener('popstate', onPop)
      window.removeEventListener('hashchange', onHash)
    }
  }, [syncLocation])

  useEffect(() => {
    const search = window.location.search
    const hash = window.location.hash
    if (hasClerkOAuthCallbackParams() && pathname !== APP_PATHS.ssoCallback) {
      window.location.replace(`${appUrl(APP_PATHS.ssoCallback)}${search}${hash}`)
    }
  }, [pathname])

  const area = resolveRouteArea(pathname)
  const onSsoPath = isClerkOAuthReturn()

  const handleLoginSuccess = (prof?: UserProfile) => {
    if (prof?.user_id) {
      setAuthSession(prof.user_id, prof.email, localStorage.getItem('pocketfi_token') || undefined)
      sessionStorage.setItem(PROFILE_CACHE_KEY, JSON.stringify(prof))
    }
    navigate(APP_PATHS.overview, { replace: true })
  }

  if (onSsoPath || area === 'APP_SSO') {
    return (
      <SsoCallbackPage
        onLoginSuccess={handleLoginSuccess}
        onSuspendedOtpRequired={(res) => {
          savePendingOtp({
            purpose: 'reactivate',
            email: res.email,
            message: res.message,
          })
          navigate(APP_PATHS.login, { replace: true })
        }}
        onError={() => {
          navigate(APP_PATHS.login, { replace: true })
        }}
      />
    )
  }

  if (area === 'PUBLIC' || area === 'UNKNOWN') {
    return <PublicSite pathname={pathname} navigate={navigate} />
  }

  return <PocketFiApp pathname={pathname} locationHash={locationHash} navigate={navigate} />
}

export default App
