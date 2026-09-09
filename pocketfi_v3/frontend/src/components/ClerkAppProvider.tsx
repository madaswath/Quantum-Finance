import React, { useMemo } from 'react'
import { ClerkProvider } from '@clerk/clerk-react'
import { getAppOrigin, getClerkProviderUrls } from '../services/clerkSso'

const DEFAULT_CLERK_KEY = 'pk_test_cGxlYXNpbmctb2N0b3B1cy03MS5jbGVyay5hY2NvdW50cy5kZXYk'

const clerkPublishableKey =
  import.meta.env.VITE_CLERK_PUBLISHABLE_KEY || DEFAULT_CLERK_KEY

interface ClerkAppProviderProps {
  children: React.ReactNode
}

/**
 * Resolve Clerk URLs at render time from the current browser origin so production
 * never inherits localhost from a stale module init or build-time fallback.
 */
export const ClerkAppProvider: React.FC<ClerkAppProviderProps> = ({ children }) => {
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

  if (
    typeof window !== 'undefined' &&
    (window.location.hostname === 'pocketfi.in' ||
      window.location.hostname === 'www.pocketfi.in') &&
    clerkPublishableKey === DEFAULT_CLERK_KEY
  ) {
    console.warn(
      '[PocketFi] VITE_CLERK_PUBLISHABLE_KEY was not baked into the production build. ' +
        'Rebuild frontend with your Clerk key and set Clerk Dashboard Paths to https://pocketfi.in.',
    )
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
