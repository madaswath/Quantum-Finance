import React, { useEffect, useRef, useState } from 'react'
import { useClerk, useSignIn, useSignUp } from '@clerk/clerk-react'
import { clearAuthSession } from '../services/api'
import {
  activateClerkOAuthSession,
  getAppHomeUrl,
  hasClerkOAuthCallbackParams,
  syncPocketFiFromClerk,
} from '../services/clerkSso'
import { UserProfile } from '../types'
import { PocketFiLogo } from '../components/PocketFiLogo'

interface SsoCallbackPageProps {
  onLoginSuccess: (profile: UserProfile) => void
  onError: (message: string) => void
  onSuspendedOtpRequired?: (res: { email: string; message: string }) => void
}

export const isClerkOAuthReturn = (): boolean =>
  window.location.pathname === '/sso-callback'

export const SsoCallbackPage: React.FC<SsoCallbackPageProps> = ({
  onLoginSuccess,
  onError,
  onSuspendedOtpRequired,
}) => {
  const clerk = useClerk()
  const { signIn, isLoaded: signInLoaded } = useSignIn()
  const { signUp, isLoaded: signUpLoaded } = useSignUp()
  const [statusMessage, setStatusMessage] = useState('Completing secure sign-in…')
  const startedRef = useRef(false)

  useEffect(() => {
    if (!clerk.loaded || !signInLoaded || !signUpLoaded || startedRef.current) return
    startedRef.current = true

    const completeOAuth = async () => {
      const homeUrl = getAppHomeUrl()

      try {
        if (hasClerkOAuthCallbackParams()) {
          setStatusMessage('Verifying Google sign-in…')
          await clerk.handleRedirectCallback({
            signInForceRedirectUrl: homeUrl,
            signUpForceRedirectUrl: homeUrl,
            signInFallbackRedirectUrl: homeUrl,
            signUpFallbackRedirectUrl: homeUrl,
          })
        } else if (!clerk.session?.id) {
          throw new Error('SSO session expired. Return to the login page and try Google again.')
        }

        setStatusMessage('Activating session…')
        await activateClerkOAuthSession(clerk, signIn, signUp)

        setStatusMessage('Linking your PocketFi account…')
        const res = await syncPocketFiFromClerk(clerk)

        if (res && res.status === 'suspended_otp_required') {
          clearAuthSession()
          window.history.replaceState({}, '', '/')
          if (onSuspendedOtpRequired) {
            onSuspendedOtpRequired({ email: res.email, message: res.message })
          } else {
            onError(res.message || 'Account suspended. Verification code sent to your email.')
          }
          return
        }

        window.history.replaceState({}, '', '/')
        onLoginSuccess(res)
      } catch (err: any) {
        startedRef.current = false
        clearAuthSession()
        const message =
          err?.response?.data?.detail ||
          err?.message ||
          'Google sign-in failed. Please sign up with email/password first, then retry Google.'
        window.history.replaceState({}, '', '/')
        onError(message)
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

  return (
    <div className="min-h-screen bg-[#09090b] text-white flex flex-col items-center justify-center gap-4 font-sans">
      <PocketFiLogo size="lg" />
      <p className="text-sm text-[#86868b]">{statusMessage}</p>
    </div>
  )
}
