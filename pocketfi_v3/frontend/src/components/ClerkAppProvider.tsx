import React, { useMemo } from 'react'
import { ClerkProvider } from '@clerk/clerk-react'
import { getAppOrigin, getClerkProviderUrls, isUsableClerkPublishableKey } from '../services/clerkSso'

const clerkPublishableKey = import.meta.env.VITE_CLERK_PUBLISHABLE_KEY?.trim() || ''
const clerkReady = isUsableClerkPublishableKey(clerkPublishableKey)

interface ClerkAppProviderProps {
  children: React.ReactNode
}

/**
 * Resolve Clerk URLs at render time from the current browser origin so production
 * never inherits localhost from a stale module init or build-time fallback.
 * An empty or placeholder key must not replace the site with Clerk's error screen.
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

  if (!clerkReady) {
    return <>{children}</>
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
