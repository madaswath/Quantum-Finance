import { ssoLogin, setAuthSession, clearAuthSession } from './api'
import { APP_PATHS } from '../routing/paths'
import { appUrl, getAppOrigin } from '../routing/appOrigin'

export { getAppOrigin, appUrl } from '../routing/appOrigin'

type ClerkSessionLike = {
  id?: string
  getToken: (opts?: { skipCache?: boolean }) => Promise<string | null>
} | null | undefined

type ClerkLike = {
  session?: ClerkSessionLike
  load?: () => Promise<void>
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

/** Clerk publishable keys are pk_test_/pk_live_ plus a base64 frontend API host. */
export function isUsableClerkPublishableKey(key: string | undefined | null): boolean {
  const value = (key || '').trim()
  const match = value.match(/^pk_(test|live)_([A-Za-z0-9+/]+=*)$/)
  if (!match) return false
  try {
    const decoded = atob(match[2])
    return decoded.includes('$')
  } catch {
    return false
  }
}

export const getClerkProviderUrls = () => ({
  signInUrl: appUrl(APP_PATHS.login),
  signUpUrl: appUrl(APP_PATHS.signup),
  // Google OAuth uses redirectUrlComplete on /app/sso/callback (LoginSsoSection).
  afterSignInUrl: appUrl(APP_PATHS.login),
  afterSignUpUrl: appUrl(APP_PATHS.signup),
})

export const getSsoCallbackUrl = (): string => appUrl(APP_PATHS.ssoCallback)

export const getAppLoginUrl = (): string => appUrl(APP_PATHS.login)

export const getAppSignupUrl = (): string => appUrl(APP_PATHS.signup)

export const getAppHomeUrl = (): string => appUrl(APP_PATHS.overview)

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

/** Generic OAuth params without Clerk markers — likely tampered or wrong provider. */
export const isSuspiciousOAuthCallback = (): boolean => {
  const params = new URLSearchParams(window.location.search)
  const hasGenericOAuth =
    params.has('code') || params.has('state') || params.has('error') || params.has('session_state')
  return hasGenericOAuth && !hasClerkOAuthCallbackParams()
}

const clerkSessionToken = async (clerk: ClerkLike): Promise<string | null> => {
  try {
    return (await clerk.session?.getToken?.({ skipCache: true })) ?? null
  } catch {
    try {
      return (await clerk.session?.getToken?.()) ?? null
    } catch {
      return null
    }
  }
}

/** Poll until Clerk exposes a session JWT (custom FAPI often has no __clerk_* hash on callback). */
export const waitForClerkSession = async (
  clerk: ClerkLike,
  attempts = 60,
  delayMs = 200,
): Promise<boolean> => {
  for (let i = 0; i < attempts; i++) {
    try {
      await clerk.load?.()
    } catch {
      /* ignore */
    }
    if (clerk.session?.id) {
      const token = await clerkSessionToken(clerk)
      if (token) return true
    } else {
      const token = await clerkSessionToken(clerk)
      if (token) return true
    }
    await new Promise((resolve) => setTimeout(resolve, delayMs))
  }
  return !!(clerk.session?.id && (await clerkSessionToken(clerk)))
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
  const sessionReady = await waitForClerkSession(clerk, 40, 200)
  if (!sessionReady) {
    throw new Error('SSO session is not active. Return to the login page and try again.')
  }

  let token = await clerkSessionToken(clerk)
  let clerkUser = clerk.user

  if (!token || !clerkUser?.primaryEmailAddress?.emailAddress) {
    await clerk.user?.reload?.()
    token = await clerkSessionToken(clerk)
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
    throw new Error('Google sign-in did not return a PocketFi profile. Please try again.')
  }

  setAuthSession(res.profile.user_id, res.profile.email || email)
  return res.profile
}
