import React, { useState, useEffect, useLayoutEffect, useCallback, useRef, Suspense, lazy } from 'react'
import { useClerk } from '@clerk/clerk-react'
import { isUsableClerkPublishableKey } from '../services/clerkSso'
import { Sidebar } from '../components/Sidebar'
import { MobileNav } from '../components/MobileNav'
import { TopBar } from '../components/TopBar'
import { DashboardPage } from '../pages/DashboardPage'
import { LoginPage } from '../pages/LoginPage'
import { UserProfile, ThemePreset, DensityMode, AppearanceMode } from '../types'
import axios from 'axios'
import {
  fetchCurrentProfile,
  clearAuthSession,
  logoutUser,
  setAuthSession,
  clearPendingOtp,
  PROFILE_CACHE_KEY,
  isSessionInvalid401,
  POCKETFI_AUTH_SESSION_EVENT,
  hasStoredSession,
  type AuthSessionEventDetail,
} from '../services/api'
import { CommandPalette } from '../components/overlays/CommandPalette'
import { GlobalQuickActionsFab } from '../components/GlobalQuickActionsFab'
import { BillingShell, openUpgradeModal } from '../components/billing/BillingShell'
import { refreshBilling, resetBillingStore } from '../core/billing/billingStore'
import { ToastProvider } from '../components/ui/Toast'
import { Loader2 } from 'lucide-react'
import { SSO_ERROR_STORAGE_KEY } from '../pages/SsoCallbackPage'
import { DailyLoginPanel, shouldShowDailyCheckin } from '../components/engagement/DailyLoginPanel'
import { postDailyCheckin, type DailyCheckinResponse } from '../services/engagementApi'
import { OPEN_LEARNING_EVENT, RESUME_ONBOARDING_EVENT, ONBOARDING_PROMPTED_KEY } from '../utils/engagementEvents'
import {
  APP_PATHS,
  DEFAULT_AUTHENTICATED_PATH,
  DEFAULT_UNAUTHENTICATED_PATH,
} from '../routing/paths'
import type { NavigateFn } from '../routing/navigation'
import { redirectForAppEntry } from '../routing/routeArea'
import { readStoredTheme, syncThemeDocument, readAppearanceMode, persistAppearanceMode, resolveTheme, subscribeSystemAppearance } from '../utils/themeDocument'
import { flushOfflineMutationQueue } from '../services/offlineQueue'
import { ConversionIntentPrompt } from '../components/conversion/ConversionIntentPrompt'
import { OfflineSyncBanner } from '../components/OfflineSyncBanner'
import { applyTextScale } from '../utils/settingsPreferences'

const PortfolioPage = lazy(() => import('../pages/PortfolioPage').then((m) => ({ default: m.PortfolioPage })))
const LedgerPage = lazy(() => import('../pages/LedgerPage').then((m) => ({ default: m.LedgerPage })))
const BudgetPage = lazy(() => import('../pages/BudgetPage').then((m) => ({ default: m.BudgetPage })))
const GoalsPage = lazy(() => import('../pages/GoalsPage').then((m) => ({ default: m.GoalsPage })))
const FirePage = lazy(() => import('../pages/FirePage').then((m) => ({ default: m.FirePage })))
const AdminPage = lazy(() => import('../pages/AdminPage').then((m) => ({ default: m.AdminPage })))
const SettingsPage = lazy(() => import('../pages/SettingsPage').then((m) => ({ default: m.SettingsPage })))
const BillingResultPage = lazy(() => import('../pages/BillingResultPage').then((m) => ({ default: m.BillingResultPage })))
const ArthurAIPage = lazy(() => import('../pages/ArthurAIPage').then((m) => ({ default: m.ArthurAIPage })))
const LearningPage = lazy(() => import('../pages/LearningPage').then((m) => ({ default: m.LearningPage })))
const FeedbackPage = lazy(() => import('../pages/FeedbackPage').then((m) => ({ default: m.FeedbackPage })))
const ImportPage = lazy(() => import('../pages/ImportPage').then((m) => ({ default: m.ImportPage })))
const CalculatorsPage = lazy(() => import('../pages/CalculatorsPage').then((m) => ({ default: m.CalculatorsPage })))
const ArthurAIChatbotWidget = lazy(() =>
  import('../components/ArthurAIChatbotWidget').then((m) => ({ default: m.ArthurAIChatbotWidget })),
)
const OnboardingWizard = lazy(() => import('../components/OnboardingWizard').then((m) => ({ default: m.OnboardingWizard })))

const PageLoaderFallback = () => (
  <div className="flex flex-col items-center justify-center min-h-[400px] w-full gap-3 py-16">
    <Loader2 className="w-8 h-8 animate-spin text-accent" />
    <span className="text-xs text-muted-foreground font-medium tracking-wide">Loading module?</span>
  </div>
)

const LOGIN_UPGRADE_KEY = 'pocketfi_login_upgrade_prompted'
const clerkReady = isUsableClerkPublishableKey(import.meta.env.VITE_CLERK_PUBLISHABLE_KEY)

const ClerkSignOutBridge: React.FC<{
  signOutRef: React.MutableRefObject<(() => Promise<void>) | null>
}> = ({ signOutRef }) => {
  const clerk = useClerk()
  useEffect(() => {
    signOutRef.current = async () => {
      if (clerk.loaded) await clerk.signOut()
    }
    return () => {
      signOutRef.current = null
    }
  }, [clerk, signOutRef])
  return null
}

const readCachedProfile = (): UserProfile | null => {
  try {
    const raw = sessionStorage.getItem(PROFILE_CACHE_KEY)
    if (!raw) return null
    const prof = JSON.parse(raw) as UserProfile
    const storedUserId = localStorage.getItem('pocketfi_user_id')
    if (storedUserId && prof.user_id !== storedUserId) return null
    return prof
  } catch {
    return null
  }
}

interface PocketFiAppProps {
  pathname: string
  locationHash?: string
  navigate: NavigateFn
}

export const PocketFiApp: React.FC<PocketFiAppProps> = ({ pathname, locationHash = '', navigate }) => {
  const clerkSignOutRef = useRef<(() => Promise<void>) | null>(null)
  const cachedProfile = readCachedProfile()
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(
    () => !!cachedProfile && hasStoredSession(),
  )
  const [userProfile, setUserProfile] = useState<UserProfile | null>(cachedProfile)
  const [loading, setLoading] = useState<boolean>(() => hasStoredSession() && !cachedProfile)
  const [showOnboarding, setShowOnboarding] = useState<boolean>(false)
  const [theme, setTheme] = useState<ThemePreset>(() => readStoredTheme())
  const [appearanceMode, setAppearanceMode] = useState<AppearanceMode>(() => readAppearanceMode())
  const [density, setDensity] = useState<DensityMode>(() => {
    const saved = localStorage.getItem('pocketfi_density')
    return saved === 'compact' ? 'compact' : 'cozy'
  })
  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(() => {
    try {
      return localStorage.getItem('pocketfi.sidebar.state.v1') === 'compact'
    } catch {
      return false
    }
  })
  const [authError, setAuthError] = useState<string>('')
  const [ssoSuspendedInfo, setSsoSuspendedInfo] = useState<{ email: string; message: string } | null>(null)
  const [dailyCheckin, setDailyCheckin] = useState<DailyCheckinResponse | null>(null)
  const [commandPaletteOpen, setCommandPaletteOpen] = useState(false)

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setCommandPaletteOpen(true)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  useEffect(() => {
    const openLearning = () => navigate(APP_PATHS.learning)
    window.addEventListener(OPEN_LEARNING_EVENT, openLearning)
    return () => window.removeEventListener(OPEN_LEARNING_EVENT, openLearning)
  }, [navigate])

  useEffect(() => {
    const onOnline = () => {
      void flushOfflineMutationQueue()
    }
    window.addEventListener('online', onOnline)
    return () => window.removeEventListener('online', onOnline)
  }, [])

  useEffect(() => {
    applyTextScale()
  }, [])

  const runDailyCheckin = async () => {
    try {
      const checkin = await postDailyCheckin()
      if (shouldShowDailyCheckin(checkin.date, { alreadyAnswered: checkin.daily_trivia.already_answered })) {
        setDailyCheckin(checkin)
      }
    } catch {
      /* optional */
    }
  }

  const loadProfileData = async () => {
    if (!hasStoredSession()) {
      setIsAuthenticated(false)
      setLoading(false)
      return
    }
    try {
      const prof = await fetchCurrentProfile()
      const storedEmail = localStorage.getItem('pocketfi_user_email')
      if (storedEmail && prof.email.toLowerCase() !== storedEmail.toLowerCase()) {
        clearAuthSession()
        setIsAuthenticated(false)
        setUserProfile(null)
        setAuthError('Session mismatch. Please sign in again.')
        return
      }
      setUserProfile(prof)
      setIsAuthenticated(true)
      setAuthSession(prof.user_id, prof.email)
      sessionStorage.setItem(PROFILE_CACHE_KEY, JSON.stringify(prof))
      await refreshBilling()
      await runDailyCheckin()
      void flushOfflineMutationQueue()
    } catch (err) {
      const status = axios.isAxiosError(err) ? err.response?.status : undefined
      const url = axios.isAxiosError(err) ? err.config?.url || '/auth/me' : '/auth/me'
      const cached = readCachedProfile()
      if (isSessionInvalid401(url, status)) {
        const detail = axios.isAxiosError(err) ? err.response?.data?.detail : undefined
        const msg =
          typeof detail === 'string'
            ? detail
            : 'Your session expired or was signed out. Please sign in again.'
        clearAuthSession(msg)
        setIsAuthenticated(false)
        setUserProfile(null)
        setAuthError(msg)
      } else if (cached && hasStoredSession()) {
        // Backend unreachable or transient error ? keep local session; don't force logout.
        setIsAuthenticated(true)
        setUserProfile(cached)
      } else if (!hasStoredSession()) {
        setIsAuthenticated(false)
        setUserProfile(null)
      }
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    try {
      const ssoErr =
        sessionStorage.getItem(SSO_ERROR_STORAGE_KEY) ||
        localStorage.getItem('pocketfi_last_sso_error')
      if (ssoErr) {
        sessionStorage.removeItem(SSO_ERROR_STORAGE_KEY)
        localStorage.removeItem('pocketfi_last_sso_error')
        setAuthError(ssoErr)
      }
    } catch {
      /* ignore */
    }
    loadProfileData()
  }, [])

  useEffect(() => {
    const onAuthSessionChange = (event: Event) => {
      const detail = (event as CustomEvent<AuthSessionEventDetail>).detail
      if (!detail || detail.reason === 'updated') return
      // Explicit sign-out already navigates; avoid double redirect.
      if (detail.reason === 'cleared' && !detail.message) return
      resetBillingStore()
      setIsAuthenticated(false)
      setUserProfile(null)
      setShowOnboarding(false)
      if (detail.message) {
        setAuthError(detail.message)
      }
      navigate(DEFAULT_UNAUTHENTICATED_PATH, { replace: true })
    }
    window.addEventListener(POCKETFI_AUTH_SESSION_EVENT, onAuthSessionChange)
    return () => window.removeEventListener(POCKETFI_AUTH_SESSION_EVENT, onAuthSessionChange)
  }, [navigate])

  useEffect(() => {
    if (userProfile && !userProfile.onboarding_completed) {
      const prompted = sessionStorage.getItem(ONBOARDING_PROMPTED_KEY)
      setShowOnboarding(!prompted)
    } else {
      setShowOnboarding(false)
    }
  }, [userProfile])

  useEffect(() => {
    const reopen = () => {
      if (userProfile && !userProfile.onboarding_completed) setShowOnboarding(true)
    }
    window.addEventListener(RESUME_ONBOARDING_EVENT, reopen)
    return () => window.removeEventListener(RESUME_ONBOARDING_EVENT, reopen)
  }, [userProfile])

  useLayoutEffect(() => {
    syncThemeDocument(theme)
  }, [theme])

  useEffect(() => subscribeSystemAppearance(setTheme), [])

  const handleAppearanceChange = (mode: AppearanceMode) => {
    persistAppearanceMode(mode)
    setAppearanceMode(mode)
    setTheme(resolveTheme(mode))
  }

  useEffect(() => {
    localStorage.setItem('pocketfi_theme', theme)
  }, [theme])

  useEffect(() => {
    localStorage.setItem('pocketfi_density', density)
  }, [density])

  useEffect(() => {
    try {
      localStorage.setItem('pocketfi.sidebar.state.v1', sidebarCollapsed ? 'compact' : 'expanded')
    } catch {
      // ignore
    }
  }, [sidebarCollapsed])

  useEffect(() => {
    if (!isAuthenticated || loading) return
    if (pathname !== APP_PATHS.overview) return
    refreshBilling()
      .then((billing) => {
        if (billing.premium || billing.plan === 'wealth') return
        if (sessionStorage.getItem(LOGIN_UPGRADE_KEY)) return
        sessionStorage.setItem(LOGIN_UPGRADE_KEY, '1')
        window.setTimeout(() => openUpgradeModal(), 400)
      })
      .catch(() => null)
  }, [isAuthenticated, userProfile?.user_id, pathname, loading])

  useEffect(() => {
    if (!isAuthenticated) {
      resetBillingStore()
    }
  }, [isAuthenticated])

  useEffect(() => {
    if (loading) return
    if (pathname === APP_PATHS.root) {
      navigate(redirectForAppEntry(isAuthenticated), { replace: true })
      return
    }
    if (!isAuthenticated) {
      const onAuthScreen = pathname === APP_PATHS.login || pathname === APP_PATHS.signup
      if (!onAuthScreen) {
        navigate(DEFAULT_UNAUTHENTICATED_PATH, { replace: true })
      }
      return
    }
    if (pathname === APP_PATHS.login || pathname === APP_PATHS.signup) {
      navigate(DEFAULT_AUTHENTICATED_PATH, { replace: true })
    }
  }, [pathname, isAuthenticated, loading, navigate, authError])

  const handleLoginSuccess = (prof?: UserProfile) => {
    sessionStorage.removeItem(ONBOARDING_PROMPTED_KEY)
    clearPendingOtp()
    if (prof?.user_id) {
      setAuthSession(prof.user_id, prof.email)
      setUserProfile(prof)
      sessionStorage.setItem(PROFILE_CACHE_KEY, JSON.stringify(prof))
    } else {
      loadProfileData()
    }
    setIsAuthenticated(true)
    setLoading(false)
    setAuthError('')
    void refreshBilling().then(() => runDailyCheckin())
    navigate(DEFAULT_AUTHENTICATED_PATH)
  }

  const handleSignOut = async () => {
    try {
      await logoutUser()
    } catch {
      // Still clear local session if network fails
    }
    clearAuthSession()
    resetBillingStore()
    sessionStorage.removeItem(ONBOARDING_PROMPTED_KEY)
    sessionStorage.removeItem(LOGIN_UPGRADE_KEY)
    sessionStorage.removeItem('pocketfi_current_path')
    setIsAuthenticated(false)
    setUserProfile(null)
    setShowOnboarding(false)
    setAuthError('')
    navigate(DEFAULT_UNAUTHENTICATED_PATH, { replace: true })
    try {
      await clerkSignOutRef.current?.()
    } catch {
      // Clerk may already be signed out for email/password-only users
    }
  }

  const handleOnboardingComplete = (updatedProf: UserProfile) => {
    setUserProfile(updatedProf)
    setShowOnboarding(false)
    sessionStorage.setItem(ONBOARDING_PROMPTED_KEY, '1')
  }

  const handleProfileSaved = (updated: UserProfile) => {
    setUserProfile(updated)
  }

  if (loading) {
    return (
      <div className="min-h-screen min-h-[100dvh] bg-page pf-text flex flex-col items-center justify-center gap-4 font-sans safe-top">
        <p className="text-sm pf-text-muted">Loading PocketFi?</p>
      </div>
    )
  }

  if (!isAuthenticated) {
    const signupMode = pathname === APP_PATHS.signup
    return (
      <LoginPage
        onLoginSuccess={handleLoginSuccess}
        initialError={authError}
        initialInfo={ssoSuspendedInfo?.message || ''}
        initialMode={ssoSuspendedInfo ? 'otp' : signupMode ? 'signup' : 'login'}
        initialEmail={ssoSuspendedInfo?.email || ''}
        initialOtpPurpose={ssoSuspendedInfo ? 'reactivate' : 'signup'}
      />
    )
  }

  const sessionKey = userProfile?.user_id || 'anonymous'

  const renderContent = () => {
    switch (pathname) {
      case APP_PATHS.overview:
        return (
          <DashboardPage
            key={sessionKey}
            profile={userProfile}
            theme={theme}
            onNavigate={navigate}
            locationHash={locationHash}
          />
        )
      case APP_PATHS.assets:
        return <PortfolioPage key={sessionKey} locationHash={locationHash} />
      case APP_PATHS.ledger:
        return <LedgerPage key={sessionKey} />
      case APP_PATHS.budget:
        return <BudgetPage key={sessionKey} profile={userProfile} />
      case APP_PATHS.goals:
        return (
          <GoalsPage key={sessionKey} profile={userProfile} navigate={navigate} />
        )
      case APP_PATHS.fire:
        return (
          <Suspense fallback={<PageLoaderFallback />}>
            <FirePage key={sessionKey} navigate={navigate} />
          </Suspense>
        )
      case APP_PATHS.arthur:
        return <ArthurAIPage key={sessionKey} theme={theme} />
      case APP_PATHS.learning:
        return (
          <Suspense fallback={<PageLoaderFallback />}>
            <LearningPage key={sessionKey} />
          </Suspense>
        )
      case APP_PATHS.feedback:
        return (
          <Suspense fallback={<PageLoaderFallback />}>
            <FeedbackPage key={sessionKey} />
          </Suspense>
        )
      case APP_PATHS.import:
        return (
          <Suspense fallback={<PageLoaderFallback />}>
            <ImportPage key={sessionKey} />
          </Suspense>
        )
      case APP_PATHS.calculators:
        return (
          <Suspense fallback={<PageLoaderFallback />}>
            <CalculatorsPage key={sessionKey} navigate={navigate} />
          </Suspense>
        )
      case APP_PATHS.admin:
        return <AdminPage key={sessionKey} />
      case APP_PATHS.settings:
        return (
          <SettingsPage
            key={sessionKey}
            currentTheme={theme}
            setTheme={setTheme}
            appearanceMode={appearanceMode}
            setAppearanceMode={handleAppearanceChange}
            density={density}
            setDensity={setDensity}
            onProfileSaved={handleProfileSaved}
          />
        )
      case APP_PATHS.billingSuccess:
        return <BillingResultPage mode="success" onNavigate={navigate} />
      case APP_PATHS.billingFailure:
        return <BillingResultPage mode="failure" onNavigate={navigate} />
      case APP_PATHS.billingPending:
        return <BillingResultPage mode="pending" onNavigate={navigate} />
      default:
        return <DashboardPage key={sessionKey} profile={userProfile} theme={theme} onNavigate={navigate} />
    }
  }

  return (
    <ToastProvider>
      {clerkReady ? <ClerkSignOutBridge signOutRef={clerkSignOutRef} /> : null}
      <div
        className={`pf-authenticated-shell min-h-screen flex flex-col font-sans bg-page ${
          theme === 'light' ? 'light-mode pf-text' : 'theme-dark pf-text'
        } ${density === 'compact' ? 'density-compact' : 'density-cozy'}`}
      >
        {showOnboarding && userProfile && (
          <Suspense fallback={null}>
            <OnboardingWizard
              profile={userProfile}
              onComplete={handleOnboardingComplete}
              onDismiss={() => {
                setShowOnboarding(false)
                sessionStorage.setItem(ONBOARDING_PROMPTED_KEY, '1')
              }}
            />
          </Suspense>
        )}

        <Sidebar
          collapsed={sidebarCollapsed}
          currentPath={pathname}
          locationHash={locationHash}
          navigate={navigate}
          profile={userProfile}
        />

        <div
          className={`pf-app-column flex flex-1 flex-col min-w-0 min-h-0 transition-all duration-300 ml-0 ${
            sidebarCollapsed ? 'lg:ml-20' : 'lg:ml-64'
          }`}
        >
          <TopBar
            profile={userProfile}
            theme={theme}
            setTheme={setTheme}
            onSignOut={handleSignOut}
            sidebarCollapsed={sidebarCollapsed}
            onSidebarToggle={() => setSidebarCollapsed(!sidebarCollapsed)}
            currentPath={pathname}
            onNavigate={navigate}
            onOpenCommandPalette={() => setCommandPaletteOpen(true)}
          />

          <OfflineSyncBanner />

          <main
            className={`flex-1 min-w-0 min-h-0 app-main-shell ${
              density === 'compact' ? 'p-4 lg:p-4' : 'p-4 lg:p-6'
            }`}
          >
            <Suspense fallback={<PageLoaderFallback />}>{renderContent()}</Suspense>
          </main>
        </div>

        <MobileNav
          currentPath={pathname}
          locationHash={locationHash}
          navigate={navigate}
          profile={userProfile}
        />
        <div className="pocketfi-fab-column fixed z-[var(--z-fab)] flex flex-col-reverse items-end gap-2.5 right-4 sm:right-6 font-sans pointer-events-none [&>*]:pointer-events-auto">
          <Suspense fallback={null}>
            <div className="lg:hidden">
              <ArthurAIChatbotWidget key={sessionKey} theme={theme} />
            </div>
          </Suspense>
          <div className="hidden lg:block">
            <GlobalQuickActionsFab navigate={navigate} currentPath={pathname} />
          </div>
        </div>
        {dailyCheckin && (
          <DailyLoginPanel
            data={dailyCheckin}
            onClose={() => setDailyCheckin(null)}
            onOpenRoute={(route) => {
              setDailyCheckin(null)
              navigate(route)
            }}
          />
        )}
        <BillingShell />
        {isAuthenticated && <ConversionIntentPrompt />}
        <CommandPalette
          open={commandPaletteOpen}
          onClose={() => setCommandPaletteOpen(false)}
          onNavigate={navigate}
        />
      </div>
    </ToastProvider>
  )
}