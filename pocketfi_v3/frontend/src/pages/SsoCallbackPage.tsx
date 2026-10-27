import React, { useEffect, useRef, useState } from 'react'
import { useClerk, useSignIn, useSignUp } from '@clerk/clerk-react'
import { clearAuthSession, formatApiErrorDetail, hasStoredSession } from '../services/api'
import { APP_PATHS } from '../routing/paths'
import { appUrl } from '../routing/appOrigin'
import {
  activateClerkOAuthSession,
  getSsoCallbackUrl,
  hasClerkOAuthCallbackParams,
  isSuspiciousOAuthCallback,
  syncPocketFiFromClerk,
  waitForClerkSession,
} from '../services/clerkSso'
import { UserProfile } from '../types'
import { PocketFiLogo } from '../components/PocketFiLogo'
import { LoadingState } from '../components/ui/LoadingState'
import { ErrorState } from '../components/ui/ErrorState'

const SSO_TIMEOUT_MS = 25_000
const CLERK_READY_TIMEOUT_MS = 20_000
/** Shown on login after failed SSO (full-page redirect clears React state). */
export const SSO_ERROR_STORAGE_KEY = 'pocketfi_sso_error'
/** Legacy key — cleared on mount so a prior reload cannot block the callback forever. */
const SSO_CALLBACK_INFLIGHT_KEY = 'pocketfi_sso_callback_inflight'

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
    try {
      sessionStorage.removeItem(SSO_CALLBACK_INFLIGHT_KEY)
    } catch {
      /* ignore */
    }
  }, [])

  useEffect(() => {
    if (clerk.loaded && signInLoaded && signUpLoaded) return
    const t = window.setTimeout(() => setTimedOut(true), CLERK_READY_TIMEOUT_MS)
    return () => window.clearTimeout(t)
  }, [clerk.loaded, signInLoaded, signUpLoaded])

  useEffect(() => {
    if (!clerk.loaded || !signInLoaded || !signUpLoaded || startedRef.current) return
    startedRef.current = true

    const timeout = window.setTimeout(() => setTimedOut(true), SSO_TIMEOUT_MS)

    const failAndReturnToLogin = async (err: unknown) => {
      startedRef.current = false
      if (!hasStoredSession()) {
        clearAuthSession()
      }
      try {
        if (clerk.loaded) {
          await clerk.signOut()
        }
      } catch {
        /* ignore */
      }
      const message = formatApiErrorDetail(
        (err as { response?: { data?: { detail?: unknown } } })?.response?.data?.detail,
        (err as Error)?.message ||
          'Google sign-in failed. Please sign up with email/password first, then retry Google.',
      )
      try {
        sessionStorage.setItem(SSO_ERROR_STORAGE_KEY, String(message))
        localStorage.setItem('pocketfi_last_sso_error', String(message))
      } catch {
        /* ignore */
      }
      window.location.replace(appUrl(APP_PATHS.login))
      onError(message)
    }

    const completeOAuth = async () => {
      const callbackUrl = getSsoCallbackUrl()
      const loginUrl = appUrl(APP_PATHS.login)

      try {
        if (isSuspiciousOAuthCallback()) {
          throw new Error('Invalid sign-in callback. Please start again from the login page.')
        }

        if (!hasClerkOAuthCallbackParams() && !(await waitForClerkSession(clerk, 8, 150))) {
          throw new Error('No active Google sign-in session. Start again from the login page.')
        }

        setStatusMessage('Verifying your secure session…')

        if (hasClerkOAuthCallbackParams()) {
          try {
            await clerk.handleRedirectCallback({
              signInForceRedirectUrl: loginUrl,
              signUpForceRedirectUrl: loginUrl,
              signInFallbackRedirectUrl: loginUrl,
              signUpFallbackRedirectUrl: loginUrl,
              redirectUrl: callbackUrl,
            })
          } catch {
            throw new Error('Could not finalize Google sign-in. Please try again from the login page.')
          }
        }

        if (!(await waitForClerkSession(clerk, 60, 200))) {
          throw new Error(
            'Could not establish a secure SSO session. Confirm clerk.pocketfi.in DNS/SSL and try again from the login page.',
          )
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

        try {
          localStorage.removeItem('pocketfi_last_sso_error')
        } catch {
          /* ignore */
        }
        onLoginSuccess(res as UserProfile)
      } catch (err: unknown) {
        await failAndReturnToLogin(err)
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

  const returnToLogin = () => {
    window.location.replace(appUrl(APP_PATHS.login))
  }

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
          onClick={returnToLogin}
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
