import React, { useMemo } from 'react'
import { ClerkProvider } from '@clerk/clerk-react'
import { getAppOrigin, getClerkProviderUrls } from '../services/clerkSso'
import { isE2ePocketFiJwtMode } from '../hooks/usePocketFiClerk'

const clerkPublishableKey = import.meta.env.VITE_CLERK_PUBLISHABLE_KEY?.trim() || ''

interface ClerkAppProviderProps {
  children: React.ReactNode
}

const MissingClerkKey: React.FC = () => (
  <div className="min-h-screen min-h-[100dvh] bg-page pf-text flex flex-col items-center justify-center gap-3 p-6 text-center font-sans">
    <p className="text-lg font-bold">Clerk is not configured</p>
    <p className="text-sm pf-text-muted max-w-md">
      Set <code className="font-mono">VITE_CLERK_PUBLISHABLE_KEY</code> in{' '}
      <code className="font-mono">pocketfi_v3/.env</code> (local) or rebuild the frontend
      with production keys from <code className="font-mono">.env.production</code>.
    </p>
  </div>
)

/**
 * Resolve Clerk URLs at render time from the current browser origin so production
 * never inherits localhost from a stale module init or build-time fallback.
 */
export const ClerkAppProvider: React.FC<ClerkAppProviderProps> = ({ children }) => {
  if (isE2ePocketFiJwtMode()) {
    return <>{children}</>
  }

  const clerkUrls = useMemo(() => getClerkProviderUrls(), [])
  const allowedRedirectOrigins = useMemo(() => {
    const origin = getAppOrigin()
    if (!origin) return undefined
    const origins = new Set<string>([origin])
    if (origin.startsWith('https://')) {
      origins.add(origin.replace('https://', 'http://'))
    }
    return [...origins]
  }, [])

  if (!clerkPublishableKey) {
    return <MissingClerkKey />
  }

  return (
    <ClerkProvider
      publishableKey={clerkPublishableKey}
      {...clerkUrls}
      allowedRedirectOrigins={allowedRedirectOrigins}
    >
      {children}
    </ClerkProvider>
  )
}
