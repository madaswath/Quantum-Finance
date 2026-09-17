import React, { useEffect, useRef, useState } from 'react'
import { useClerk, useSignIn, useSignUp } from '@clerk/clerk-react'
import { clearAuthSession, PROFILE_CACHE_KEY } from '../services/api'
import { APP_PATHS } from '../routing/paths'
import { appUrl } from '../routing/appOrigin'
import {
  activateClerkOAuthSession,
  getSsoCallbackUrl,
  hasClerkOAuthCallbackParams,
  isSuspiciousOAuthCallback,
  syncPocketFiFromClerk,
} from '../services/clerkSso'
import { UserProfile } from '../types'
import { PocketFiLogo } from '../components/PocketFiLogo'
import { LoadingState } from '../components/ui/LoadingState'
import { ErrorState } from '../components/ui/ErrorState'

const SSO_TIMEOUT_MS = 10_000

interface SsoCallbackPageProps {
  onLoginSuccess: (profile: UserProfile) => void
  onError: (message: string) => void
  onSuspendedOtpRequired?: (res: { email: string; message: string }) => void
}

export const isClerkOAuthReturn = (): boolean =>
  window.location.pathname === APP_PATHS.ssoCallback ||
  window.location.pathname === '/sso-callback'

export const SsoCallbackPage: React.FC<SsoCallbackPageProps> = ({
  onLoginSuccess,
  onError,
  onSuspendedOtpRequired,
}) => {
  const clerk = useClerk()
  const { signIn, isLoaded: signInLoaded } = useSignIn()
  const { signUp, isLoaded: signUpLoaded } = useSignUp()
  const [statusMessage, setStatusMessage] = useState('Signing you in…')
  const [timedOut, setTimedOut] = useState(false)
  const startedRef = useRef(false)

  useEffect(() => {
    if (!clerk.loaded || !signInLoaded || !signUpLoaded || startedRef.current) return
    startedRef.current = true

    const timeout = window.setTimeout(() => setTimedOut(true), SSO_TIMEOUT_MS)

    const completeOAuth = async () => {
      const callbackUrl = getSsoCallbackUrl()

      try {
        if (isSuspiciousOAuthCallback()) {
          throw new Error('Invalid sign-in callback. Please start again from the login page.')
        }

        if (hasClerkOAuthCallbackParams()) {
          setStatusMessage('Verifying your secure session…')
          // Stay on this origin's callback until PocketFi sync completes — do not use
          // Clerk Dashboard "Home URL" (often localhost) via relative redirect paths.
          await clerk.handleRedirectCallback({
            signInForceRedirectUrl: callbackUrl,
            signUpForceRedirectUrl: callbackUrl,
            signInFallbackRedirectUrl: callbackUrl,
            signUpFallbackRedirectUrl: callbackUrl,
          })
        } else if (!clerk.session?.id) {
          throw new Error('SSO session expired. Return to the login page and try again.')
        }

        if (!clerk.session?.id) {
          throw new Error('Could not establish a secure SSO session. Please try again.')
        }

        setStatusMessage('Activating session…')
        await activateClerkOAuthSession(clerk, signIn, signUp)

        setStatusMessage('Linking your PocketFi account…')
        const res = await syncPocketFiFromClerk(clerk)

        if (res && res.status === 'suspended_otp_required') {
          clearAuthSession()
          window.location.replace(appUrl(APP_PATHS.login))
          if (onSuspendedOtpRequired) {
            onSuspendedOtpRequired({ email: res.email, message: res.message })
          } else {
            onError(res.message || 'Account suspended. Verification code sent to your email.')
          }
          return
        }

        sessionStorage.setItem(PROFILE_CACHE_KEY, JSON.stringify(res))
        window.location.replace(appUrl(APP_PATHS.overview))
      } catch (err: any) {
        startedRef.current = false
        clearAuthSession()
        const message =
          err?.response?.data?.detail ||
          err?.message ||
          'Google sign-in failed. Please sign up with email/password first, then retry Google.'
        window.location.replace(appUrl(APP_PATHS.login))
        onError(message)
      } finally {
        window.clearTimeout(timeout)
      }
    }

    void completeOAuth()
  }, [
    clerk,
    clerk.loaded,
    onLoginSuccess,
    onError,
    onSuspendedOtpRequired,
    signIn,
    signInLoaded,
    signUp,
    signUpLoaded,
  ])

  if (timedOut) {
    return (
      <div className="min-h-screen min-h-[100dvh] bg-page pf-text flex flex-col items-center justify-center gap-4 font-sans p-6">
        <PocketFiLogo size="lg" />
        <ErrorState
          compact
          title="This is taking longer than expected"
          message="Your sign-in is still processing, or the connection may have stalled."
          onRetry={() => window.location.reload()}
          retryLabel="Try again"
        />
        <button
          type="button"
          onClick={() => onError('Sign-in timed out. Please try again from the login page.')}
          className="text-xs font-bold text-brand min-h-[44px]"
        >
          Return to login
        </button>
      </div>
    )
  }

  return (
    <div className="min-h-screen min-h-[100dvh] bg-page pf-text flex flex-col items-center justify-center gap-4 font-sans p-6">
      <PocketFiLogo size="lg" />
      <LoadingState label={statusMessage} />
      <p className="text-xs pf-text-muted text-center max-w-sm">Verifying your secure session with PocketFi.</p>
    </div>
  )
}
