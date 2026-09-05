import React from 'react'
import { useSignIn, useClerk } from '@clerk/clerk-react'
import { clearAuthSession } from '../services/api'
import { getSsoCallbackUrl } from '../services/clerkSso'

const GoogleIcon = () => (
  <svg className="w-4 h-4" viewBox="0 0 24 24">
    <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
    <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
    <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z" />
    <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z" />
  </svg>
)

const AppleIcon = () => (
  <svg className="w-4 h-4 fill-current text-white" viewBox="0 0 170 170">
    <path d="M150.37 130.25c-2.45 5.66-5.35 10.87-8.71 15.66-4.58 6.53-8.33 11.05-11.22 13.56-4.48 4.12-9.28 6.23-14.42 6.35-3.69 0-8.14-1.05-13.32-3.18-5.19-2.12-9.97-3.17-14.34-3.17-4.58 0-9.49 1.05-14.75 3.17-5.26 2.13-9.5 3.24-12.74 3.35-4.34.13-9.16-1.9-14.48-6.08-3.32-2.77-7.22-7.46-11.71-14.07-6.73-9.92-12-21.28-15.82-34.09-3.82-12.8-5.73-24.96-5.73-36.46 0-14.65 3.73-26.65 11.19-36 7.46-9.35 16.85-14.15 28.16-14.4 5.35 0 11.19 1.38 17.5 4.14 6.31 2.76 10.66 4.14 13.06 4.14 1.84 0 6.24-1.44 13.2-4.32 6.96-2.88 12.63-4.2 17.02-3.96 12.01.63 21.65 5.09 28.91 13.38-10.74 6.5-16.01 15.44-15.8 26.83.21 8.94 3.74 16.5 10.59 22.68 6.85 6.18 15.02 9.77 24.51 10.77-2.31 6.83-5.28 13.78-8.91 20.85zM119.22 31.08c0-7.39 2.65-14.42 7.95-21.09 5.3-6.67 11.96-10.45 19.98-11.34.22 1.08.33 2.11.33 3.09 0 7.33-2.73 14.47-8.19 21.41-5.46 6.94-12.16 10.74-20.1 11.41-.11-1.09-.16-2.01-.16-2.77z" />
  </svg>
)

interface LoginSsoSectionProps {
  onLoginSuccess: (profile?: any) => void
  setErrorMsg: (msg: string) => void
  setInfoMsg: (msg: string) => void
  setLoading: (loading: boolean) => void
  loading: boolean
}

export const LoginSsoSection: React.FC<LoginSsoSectionProps> = ({
  setErrorMsg,
  setInfoMsg,
  setLoading,
  loading,
}) => {
  const { signIn, isLoaded: isSignInLoaded } = useSignIn()
  const clerk = useClerk()
  const callbackUrl = getSsoCallbackUrl()

  const beginOAuthRedirect = async (strategy: 'oauth_google' | 'oauth_apple') => {
    if (!isSignInLoaded || !signIn) {
      setErrorMsg('Single sign-on is not ready yet. Please wait a moment or use email/password.')
      return
    }

    setErrorMsg('')
    setInfoMsg('Redirecting to Google…')
    setLoading(true)

    try {
      clearAuthSession()

      if (clerk.session) {
        try {
          await clerk.signOut()
        } catch {
          // ignore — continue with fresh OAuth
        }
      }

      await signIn.authenticateWithRedirect({
        strategy,
        redirectUrl: callbackUrl,
        redirectUrlComplete: callbackUrl,
      })
    } catch (err: any) {
      setLoading(false)
      setInfoMsg('')
      const clerkMsg = err?.errors?.[0]?.longMessage || err?.errors?.[0]?.message
      setErrorMsg(
        clerkMsg ||
          err?.message ||
          'Google sign-in could not start. Check Clerk redirect URLs in the dashboard.',
      )
    }
  }

  return (
    <div className="space-y-2.5 mb-5">
      <button
        type="button"
        onClick={() => beginOAuthRedirect('oauth_google')}
        disabled={loading}
        className="w-full py-2.5 px-4 rounded-xl bg-white text-slate-900 font-bold text-xs hover:bg-slate-100 transition-all shadow-md flex items-center justify-center gap-3 border border-slate-200 cursor-pointer disabled:opacity-60"
      >
        <GoogleIcon />
        <span>{loading ? 'Redirecting…' : 'Continue with Google'}</span>
      </button>

      <button
        type="button"
        onClick={() => beginOAuthRedirect('oauth_apple')}
        disabled={loading}
        className="w-full py-2.5 px-4 rounded-xl bg-black text-white font-bold text-xs hover:bg-slate-900 transition-all shadow-md flex items-center justify-center gap-3 border border-white/20 cursor-pointer disabled:opacity-60"
      >
        <AppleIcon />
        <span>{loading ? 'Redirecting…' : 'Continue with Apple'}</span>
      </button>
    </div>
  )
}
