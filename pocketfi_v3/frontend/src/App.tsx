import React, { useCallback, useEffect, useMemo, useState } from 'react'
import { hasClerkOAuthCallbackParams } from './services/clerkSso'
import { SsoCallbackPage, isClerkOAuthReturn } from './pages/SsoCallbackPage'
import { PocketFiLogo } from './components/PocketFiLogo'
import { PublicSite } from './website/PublicSite'
import { PocketFiApp } from './app/PocketFiApp'
import { APP_PATHS } from './routing/paths'
import {
  applyInitialPathRedirect,
  createNavigator,
  subscribeToPathChanges,
} from './routing/navigation'
import { resolveRouteArea } from './routing/routeArea'
import { UserProfile } from './types'
import { savePendingOtp } from './services/api'

export const App: React.FC = () => {
  const [pathname, setPathname] = useState(() => applyInitialPathRedirect())
  const navigate = useMemo(() => createNavigator(setPathname), [])

  useEffect(() => subscribeToPathChanges(setPathname), [])

  useEffect(() => {
    const search = window.location.search
    const hash = window.location.hash
    if (hasClerkOAuthCallbackParams() && pathname !== APP_PATHS.ssoCallback) {
      window.location.replace(`${APP_PATHS.ssoCallback}${search}${hash}`)
    }
  }, [pathname])

  const area = resolveRouteArea(pathname)
  const onSsoPath = isClerkOAuthReturn()

  const handleLoginSuccess = (_prof?: UserProfile) => {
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

  return <PocketFiApp pathname={pathname} navigate={navigate} />
}

export default App
