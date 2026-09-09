import { ssoLogin, setAuthSession, clearAuthSession } from './api'
import { APP_PATHS } from '../routing/paths'

type ClerkSessionLike = { id?: string; getToken: () => Promise<string | null> } | null | undefined

type ClerkLike = {
  session?: ClerkSessionLike
  user?: {
    primaryEmailAddress?: { emailAddress?: string } | null
    emailAddresses?: Array<{ emailAddress?: string }> | null
    fullName?: string | null
    firstName?: string | null
    reload?: () => Promise<unknown>
  } | null
  setActive?: (params: { session: string }) => Promise<void>
}

type SignInLike = {
  status?: string
  createdSessionId?: string | null
  isTransferable?: boolean
} | null | undefined

type SignUpLike = {
  status?: string
  createdSessionId?: string | null
  create?: (params: { transfer: boolean }) => Promise<unknown>
} | null | undefined

/**
 * App origin for Clerk OAuth redirects.
 * Prefer the live browser origin so GCP (pocketfi.in) never inherits localhost from build args.
 */
export const getAppOrigin = (): string => {
  if (typeof window !== 'undefined' && window.location?.origin) {
    return window.location.origin.replace(/\/$/, '')
  }
  return import.meta.env.VITE_APP_URL?.replace(/\/$/, '') || 'http://localhost:3000'
}

export const getSsoCallbackUrl = (): string => `${getAppOrigin()}${APP_PATHS.ssoCallback}`

export const getAppLoginUrl = (): string => `${getAppOrigin()}${APP_PATHS.login}`

export const getAppSignupUrl = (): string => `${getAppOrigin()}${APP_PATHS.signup}`

export const getAppHomeUrl = (): string => `${getAppOrigin()}${APP_PATHS.overview}`

/** True when the browser URL carries Clerk OAuth redirect callback params. */
export const hasClerkOAuthCallbackParams = (): boolean => {
  const search = window.location.search
  const hash = window.location.hash
  return (
    search.includes('__clerk_status') ||
    search.includes('__clerk_ticket') ||
    search.includes('__clerk_redirect_url') ||
    search.includes('rotating_token') ||
    hash.includes('__clerk')
  )
}

export const waitForClerkSession = async (
  clerk: { session?: { id?: string } | null },
  attempts = 30,
  delayMs = 200,
): Promise<boolean> => {
  for (let i = 0; i < attempts; i++) {
    if (clerk.session?.id) return true
    await new Promise((resolve) => setTimeout(resolve, delayMs))
  }
  return !!clerk.session?.id
}

/**
 * Ensure Clerk session is active after OAuth redirect or popup completes.
 */
export const activateClerkOAuthSession = async (
  clerk: ClerkLike,
  signIn?: SignInLike,
  signUp?: SignUpLike,
): Promise<void> => {
  if (clerk.session?.id) return

  if (signIn?.createdSessionId && clerk.setActive) {
    await clerk.setActive({ session: signIn.createdSessionId })
    if (await waitForClerkSession(clerk, 10)) return
  }

  if (signIn?.isTransferable && signUp?.create) {
    await signUp.create({ transfer: true })
    if (signUp.createdSessionId && clerk.setActive) {
      await clerk.setActive({ session: signUp.createdSessionId })
      if (await waitForClerkSession(clerk, 10)) return
    }
  }

  if (signUp?.status === 'complete' && signUp.createdSessionId && clerk.setActive) {
    await clerk.setActive({ session: signUp.createdSessionId })
    if (await waitForClerkSession(clerk, 10)) return
  }

  if (await waitForClerkSession(clerk)) return

  const status = signIn?.status || signUp?.status || 'unknown'
  throw new Error(
    `Google sign-in did not complete (Clerk status: ${status}). ` +
      'In Clerk Dashboard → Domains, allow redirect URL: ' +
      `${getSsoCallbackUrl()}`,
  )
}

/**
 * After Clerk OAuth completes, link Clerk identity to PocketFi backend session.
 */
export const syncPocketFiFromClerk = async (clerk: ClerkLike) => {
  let token = await clerk.session?.getToken()
  let clerkUser = clerk.user

  if (!token || !clerkUser?.primaryEmailAddress?.emailAddress) {
    await clerk.user?.reload?.()
    token = await clerk.session?.getToken()
    clerkUser = clerk.user
  }

  if (!token) {
    throw new Error('SSO session token missing. Please try email/password login.')
  }

  const email =
    clerkUser?.primaryEmailAddress?.emailAddress ||
    clerkUser?.emailAddresses?.[0]?.emailAddress
  if (!email) {
    throw new Error('No email found on your Google account.')
  }

  clearAuthSession()

  const res = await ssoLogin({
    clerk_token: token,
    email,
    name: clerkUser?.fullName || clerkUser?.firstName || email.split('@')[0],
    provider: 'clerk',
  })

  if (res.status === 'suspended_otp_required') {
    return res
  }

  if (!res.profile?.user_id) {
    throw new Error(
      'No PocketFi account for this Google email. Please sign up with email + OTP first, then use Google.',
    )
  }

  setAuthSession(res.access_token || res.profile.user_id, res.profile.email || email, res.access_token)
  return res.profile
}
