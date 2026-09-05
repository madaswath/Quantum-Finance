import React, { useState, useEffect, useCallback } from 'react'
import { useClerk } from '@clerk/clerk-react'
import { Sidebar } from './components/Sidebar'
import { MobileNav } from './components/MobileNav'
import { TopBar } from './components/TopBar'
import { DashboardPage } from './pages/DashboardPage'
import { PortfolioPage } from './pages/PortfolioPage'
import { LedgerPage } from './pages/LedgerPage'
import { BudgetPage } from './pages/BudgetPage'
import { GoalsPage } from './pages/GoalsPage'
import { AdminPage } from './pages/AdminPage'
import { SettingsPage } from './pages/SettingsPage'
import { LoginPage } from './pages/LoginPage'
import { SsoCallbackPage, isClerkOAuthReturn } from './pages/SsoCallbackPage'
import { hasClerkOAuthCallbackParams } from './services/clerkSso'
import { OnboardingWizard } from './components/OnboardingWizard'
import { UserProfile, ThemePreset, DensityMode } from './types'
import {
  fetchCurrentProfile,
  clearAuthSession,
  setAuthSession,
  savePendingOtp,
  clearPendingOtp,
  PROFILE_CACHE_KEY,
} from './services/api'
import { ArthurAIChatbotWidget } from './components/ArthurAIChatbotWidget'
import { GlobalQuickActionsFab } from './components/GlobalQuickActionsFab'
import { BillingShell, openUpgradeModal } from './components/billing/BillingShell'
import { BillingResultPage } from './pages/BillingResultPage'
import { PocketFiLogo } from './components/PocketFiLogo'
import { refreshBilling, resetBillingStore } from './core/billing/billingStore'

const LOGIN_UPGRADE_KEY = 'pocketfi_login_upgrade_prompted'

const getInitialPath = (): string => {
  const saved = sessionStorage.getItem('pocketfi_current_path')
  if (saved && saved !== '/login') return saved
  return '/overview'
}

const readCachedProfile = (): UserProfile | null => {
  try {
    const raw = sessionStorage.getItem(PROFILE_CACHE_KEY)
    if (!raw) return null
    const prof = JSON.parse(raw) as UserProfile
    const storedUserId = localStorage.getItem('pocketfi_user_id')
    if (!storedUserId || prof.user_id !== storedUserId) return null
    return prof
  } catch {
    return null
  }
}

export const App: React.FC = () => {
  const clerk = useClerk()
  const cachedProfile = readCachedProfile()
  const [currentPath, setCurrentPath] = useState<string>(getInitialPath)
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(
    () => !!cachedProfile && !!localStorage.getItem('pocketfi_user_id'),
  )
  const [userProfile, setUserProfile] = useState<UserProfile | null>(cachedProfile)
  const [loading, setLoading] = useState<boolean>(() => !cachedProfile && !isClerkOAuthReturn())
  const [showOnboarding, setShowOnboarding] = useState<boolean>(false)
  const [theme, setTheme] = useState<ThemePreset>(() => {
    const saved = localStorage.getItem('pocketfi_theme')
    return saved === 'light' ? 'light' : 'dark'
  })
  const [density, setDensity] = useState<DensityMode>(() => {
    const saved = localStorage.getItem('pocketfi_density')
    return saved === 'compact' ? 'compact' : 'cozy'
  })
  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(false)
  const [authError, setAuthError] = useState<string>('')
  const [ssoSuspendedInfo, setSsoSuspendedInfo] = useState<{ email: string; message: string } | null>(null)

  const isSsoCallback = isClerkOAuthReturn()

  const navigate = useCallback((path: string) => {
    setCurrentPath(path)
    sessionStorage.setItem('pocketfi_current_path', path)
  }, [])

  const loadProfileData = async () => {
    const storedUserId = localStorage.getItem('pocketfi_user_id')
    if (!storedUserId) {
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
    } catch {
      clearAuthSession()
      setIsAuthenticated(false)
      setUserProfile(null)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    const search = window.location.search
    const hash = window.location.hash
    if (
      hasClerkOAuthCallbackParams() &&
      window.location.pathname !== '/sso-callback'
    ) {
      window.location.replace(`/sso-callback${search}${hash}`)
      return
    }
    if (isClerkOAuthReturn()) {
      return
    }
    loadProfileData()
  }, [])

  useEffect(() => {
    if (userProfile && !userProfile.onboarding_completed) {
      const prompted = sessionStorage.getItem('pocketfi_onboarding_prompted')
      setShowOnboarding(!prompted)
    } else {
      setShowOnboarding(false)
    }
  }, [userProfile])

  useEffect(() => {
    localStorage.setItem('pocketfi_theme', theme)
  }, [theme])

  useEffect(() => {
    localStorage.setItem('pocketfi_density', density)
  }, [density])

  useEffect(() => {
    if (isAuthenticated) {
      refreshBilling()
        .then((billing) => {
          if (billing.premium || billing.plan === 'wealth') return
          if (sessionStorage.getItem(LOGIN_UPGRADE_KEY)) return
          sessionStorage.setItem(LOGIN_UPGRADE_KEY, '1')
          openUpgradeModal()
        })
        .catch(() => null)
    } else {
      resetBillingStore()
    }
  }, [isAuthenticated, userProfile?.user_id])

  const handleLoginSuccess = (prof?: UserProfile) => {
    sessionStorage.removeItem('pocketfi_onboarding_prompted')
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
    navigate('/overview')
  }

  const handleSignOut = async () => {
    clearAuthSession()
    resetBillingStore()
    sessionStorage.removeItem('pocketfi_onboarding_prompted')
    sessionStorage.removeItem(LOGIN_UPGRADE_KEY)
    sessionStorage.removeItem('pocketfi_current_path')
    setIsAuthenticated(false)
    setUserProfile(null)
    setShowOnboarding(false)
    setCurrentPath('/login')
    setAuthError('')
    try {
      if (clerk.loaded) {
        await clerk.signOut()
      }
    } catch {
      // Clerk may already be signed out for email/password-only users
    }
  }

  const handleOnboardingComplete = (updatedProf: UserProfile) => {
    setUserProfile(updatedProf)
    setShowOnboarding(false)
    sessionStorage.setItem('pocketfi_onboarding_prompted', '1')
  }

  const handleProfileSaved = (updated: UserProfile) => {
    setUserProfile(updated)
  }

  if (isSsoCallback) {
    return (
      <SsoCallbackPage
        onLoginSuccess={handleLoginSuccess}
        onSuspendedOtpRequired={(res) => {
          savePendingOtp({
            purpose: 'reactivate',
            email: res.email,
            message: res.message,
          })
          setSsoSuspendedInfo(res)
          setLoading(false)
          setIsAuthenticated(false)
        }}
        onError={(msg) => {
          setAuthError(msg)
          setLoading(false)
          setIsAuthenticated(false)
        }}
      />
    )
  }

  if (loading) {
    return (
      <div className="min-h-screen min-h-[100dvh] bg-[#09090b] text-white flex flex-col items-center justify-center gap-4 font-sans safe-top">
        <PocketFiLogo size="lg" showWordmark tagline="financial operating system" />
        <p className="text-sm text-[#86868b]">Loading PocketFi…</p>
      </div>
    )
  }

  if (!isAuthenticated) {
    return (
      <LoginPage
        onLoginSuccess={handleLoginSuccess}
        initialError={authError}
        initialInfo={ssoSuspendedInfo?.message || ''}
        initialMode={ssoSuspendedInfo ? 'otp' : 'login'}
        initialEmail={ssoSuspendedInfo?.email || ''}
        initialOtpPurpose={ssoSuspendedInfo ? 'reactivate' : 'signup'}
      />
    )
  }

  const sessionKey = userProfile?.user_id || 'anonymous'

  const renderContent = () => {
    switch (currentPath) {
      case '/overview':
        return <DashboardPage key={sessionKey} profile={userProfile} theme={theme} onNavigate={navigate} />
      case '/assets':
        return <PortfolioPage key={sessionKey} />
      case '/ledger':
        return <LedgerPage key={sessionKey} />
      case '/budget':
        return <BudgetPage key={sessionKey} profile={userProfile} />
      case '/goals':
        return <GoalsPage key={sessionKey} profile={userProfile} />
      case '/admin':
        return <AdminPage key={sessionKey} />
      case '/settings':
        return (
          <SettingsPage
            key={sessionKey}
            currentTheme={theme}
            setTheme={setTheme}
            density={density}
            setDensity={setDensity}
            onProfileSaved={handleProfileSaved}
          />
        )
      case '/billing/success':
        return <BillingResultPage mode="success" onNavigate={navigate} />
      case '/billing/failure':
        return <BillingResultPage mode="failure" onNavigate={navigate} />
      default:
        return <DashboardPage key={sessionKey} profile={userProfile} theme={theme} onNavigate={navigate} />
    }
  }

  return (
    <div
      className={`min-h-screen flex flex-col font-sans ${
        theme === 'light' ? 'light-mode pf-text bg-[#f8fafc]' : 'theme-dark bg-[#121212] pf-text'
      } ${density === 'compact' ? 'density-compact' : 'density-cozy'}`}
    >
      {showOnboarding && userProfile && (
        <OnboardingWizard
          profile={userProfile}
          onComplete={handleOnboardingComplete}
          onDismiss={() => {
            setShowOnboarding(false)
            sessionStorage.setItem('pocketfi_onboarding_prompted', '1')
          }}
        />
      )}

      <Sidebar
        collapsed={sidebarCollapsed}
        currentPath={currentPath}
        navigate={navigate}
        profile={userProfile}
      />

      <div
        className={`flex flex-1 flex-col min-w-0 transition-all duration-300 ml-0 ${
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
          currentPath={currentPath}
          onNavigate={navigate}
        />

        <main
          className={`flex-1 min-w-0 overflow-x-hidden app-main-shell ${
            density === 'compact' ? 'p-4 lg:p-4' : 'p-4 lg:p-6'
          }`}
        >
          {renderContent()}
        </main>
      </div>

      <MobileNav
        currentPath={currentPath}
        navigate={navigate}
        profile={userProfile}
        theme={theme}
      />
      <ArthurAIChatbotWidget key={sessionKey} theme={theme} />
      <GlobalQuickActionsFab navigate={navigate} currentPath={currentPath} />
      <BillingShell />
    </div>
  )
}

export default App
