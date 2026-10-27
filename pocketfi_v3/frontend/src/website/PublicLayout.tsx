import React, { useEffect, useId, useState } from 'react'
import { Menu, Moon, Sun, X } from 'lucide-react'
import { PublicLink as Link } from '../routing/PublicLink'
import { APP_PATHS, PUBLIC_PATHS } from '../routing/paths'
import type { NavigateFn } from '../routing/navigation'
import { PocketFiLogo } from '../components/PocketFiLogo'
import { PUBLIC_SUPPORT_EMAIL } from './siteContext'
import { persistAppearanceMode, readStoredTheme, syncThemeDocument } from '../utils/themeDocument'
import type { ThemePreset } from '../types'
import { OfflinePage } from './pages/LegalAndErrorPages'

const HEADER_NAV = [
  { label: 'Product', href: PUBLIC_PATHS.features },
  { label: 'Tools', href: PUBLIC_PATHS.tools },
  { label: 'Learn', href: PUBLIC_PATHS.learn },
  { label: 'Pricing', href: PUBLIC_PATHS.pricing },
] as const

function isHeaderActive(pathname: string, href: string): boolean {
  if (href === PUBLIC_PATHS.tools) return pathname === href || pathname.startsWith(`${href}/`)
  if (href === PUBLIC_PATHS.learn) return pathname === href || pathname.startsWith(`${href}/`)
  return pathname === href
}

interface PublicLayoutProps {
  children: React.ReactNode
  navigate: NavigateFn
  pathname: string
}

export const PublicLayout: React.FC<PublicLayoutProps> = ({ children, navigate, pathname }) => {
  const [offline, setOffline] = useState(() => typeof navigator !== 'undefined' && !navigator.onLine)
  const [mobileNavOpen, setMobileNavOpen] = useState(false)
  const [theme, setTheme] = useState<ThemePreset>(() => readStoredTheme())
  const mobileNavId = useId()

  const toggleTheme = () => {
    const next: ThemePreset = theme === 'light' ? 'dark' : 'light'
    persistAppearanceMode(next)
    syncThemeDocument(next)
    setTheme(next)
  }

  useEffect(() => {
    const onOnline = () => setOffline(false)
    const onOffline = () => setOffline(true)
    window.addEventListener('online', onOnline)
    window.addEventListener('offline', onOffline)
    return () => {
      window.removeEventListener('online', onOnline)
      window.removeEventListener('offline', onOffline)
    }
  }, [])

  useEffect(() => {
    if (!mobileNavOpen) return
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileNavOpen(false)
    }
    document.body.style.overflow = 'hidden'
    window.addEventListener('keydown', onKeyDown)
    return () => {
      document.body.style.overflow = ''
      window.removeEventListener('keydown', onKeyDown)
    }
  }, [mobileNavOpen])

  const closeMobileNav = () => setMobileNavOpen(false)

  return (
    <div className="min-h-screen min-h-[100dvh] bg-page pf-text font-sans">
      {offline && <OfflinePage onRetry={() => window.location.reload()} />}
      <header className="pf-site-header sticky top-0 z-40 border-b border-border-subtle bg-surface">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-5 py-4 sm:px-8">
          <Link href={PUBLIC_PATHS.home} navigate={navigate} className="shrink-0">
            <PocketFiLogo size="sm" showWordmark />
          </Link>
          <nav className="hidden items-center gap-6 lg:flex" aria-label="Primary">
            {HEADER_NAV.map((item) => {
              const active = isHeaderActive(pathname, item.href)
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  navigate={navigate}
                  aria-current={active ? 'page' : undefined}
                  className={`text-sm transition-colors ${
                    active ? 'font-semibold text-brand' : 'pf-text-secondary hover:pf-text'
                  }`}
                >
                  {item.label}
                </Link>
              )
            })}
          </nav>
          <div className="flex items-center gap-2 sm:gap-3">
            <button
              type="button"
              onClick={toggleTheme}
              aria-pressed={theme === 'dark'}
              aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
              className="inline-flex items-center justify-center min-h-[44px] min-w-[44px] pf-text-secondary hover:pf-text"
            >
              {theme === 'dark' ? <Sun className="h-5 w-5" aria-hidden /> : <Moon className="h-5 w-5" aria-hidden />}
            </button>
            <Link
              href={APP_PATHS.login}
              navigate={navigate}
              className="hidden sm:inline-flex min-h-[44px] items-center text-sm pf-text-secondary hover:pf-text"
            >
              Sign In
            </Link>
            <Link
              href={APP_PATHS.signup}
              navigate={navigate}
              className="hidden sm:inline-flex min-h-[44px] items-center rounded-full bg-brand px-4 py-2 text-sm font-semibold text-brand-900 hover:bg-brand-hover"
            >
              Start Using PocketFi
            </Link>
            <button
              type="button"
              className="inline-flex lg:hidden min-h-[44px] min-w-[44px] items-center justify-center pf-text-secondary hover:pf-text"
              aria-expanded={mobileNavOpen}
              aria-controls={mobileNavId}
              aria-label={mobileNavOpen ? 'Close menu' : 'Open menu'}
              onClick={() => setMobileNavOpen((open) => !open)}
            >
              {mobileNavOpen ? <X className="h-5 w-5" aria-hidden /> : <Menu className="h-5 w-5" aria-hidden />}
            </button>
          </div>
        </div>
      </header>

      {mobileNavOpen && (
        <div className="fixed inset-0 z-50 lg:hidden" role="presentation">
          <button
            type="button"
            className="absolute inset-0 bg-[var(--pf-surface-overlay)]"
            aria-label="Close menu"
            onClick={closeMobileNav}
          />
          <nav
            id={mobileNavId}
            aria-label="Primary mobile"
            className="absolute right-0 top-0 flex h-full w-[min(100%,20rem)] flex-col border-l border-border-subtle bg-surface-elevated shadow-elevated pt-[max(0.75rem,env(safe-area-inset-top))] pb-[max(1rem,env(safe-area-inset-bottom))]"
          >
            <div className="flex items-center justify-between px-4 py-3 border-b border-border-subtle">
              <span className="text-sm font-semibold pf-text">Menu</span>
              <button
                type="button"
                className="inline-flex items-center justify-center rounded-lg p-2 min-h-[44px] min-w-[44px] pf-text-secondary hover:bg-surface-muted"
                aria-label="Close menu"
                onClick={closeMobileNav}
              >
                <X className="h-5 w-5" aria-hidden />
              </button>
            </div>
            <ul className="flex-1 overflow-y-auto px-3 py-3 space-y-1">
              {HEADER_NAV.map((item) => {
                const active = isHeaderActive(pathname, item.href)
                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      navigate={navigate}
                      aria-current={active ? 'page' : undefined}
                      className={`flex min-h-[44px] items-center rounded-xl px-3 text-sm font-medium hover:bg-surface-muted ${
                        active ? 'bg-brand-muted text-brand' : 'pf-text-secondary hover:pf-text'
                      }`}
                      onClick={closeMobileNav}
                    >
                      {item.label}
                    </Link>
                  </li>
                )
              })}
            </ul>
            <div className="border-t border-border-subtle px-4 py-4 space-y-2">
              <button
                type="button"
                onClick={toggleTheme}
                className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-border-subtle text-sm font-semibold pf-text-secondary hover:bg-surface-muted"
              >
                {theme === 'dark' ? <Sun className="h-4 w-4" aria-hidden /> : <Moon className="h-4 w-4" aria-hidden />}
                {theme === 'dark' ? 'Light theme' : 'Dark theme'}
              </button>
              <Link
                href={APP_PATHS.login}
                navigate={navigate}
                className="flex min-h-[44px] items-center justify-center rounded-xl border border-border-subtle text-sm font-semibold pf-text-secondary hover:bg-surface-muted"
                onClick={closeMobileNav}
              >
                Sign In
              </Link>
              <Link
                href={APP_PATHS.signup}
                navigate={navigate}
                className="flex min-h-[44px] items-center justify-center rounded-xl bg-brand text-sm font-semibold text-brand-900 hover:bg-brand-hover"
                onClick={closeMobileNav}
              >
                Start Using PocketFi
              </Link>
            </div>
          </nav>
        </div>
      )}

      <main>{children}</main>

      <footer className="border-t border-border-subtle">
        <div className="mx-auto max-w-5xl px-5 py-10 sm:px-8">
          <div className="flex flex-wrap gap-x-5 gap-y-2 text-sm">
            <Link href={PUBLIC_PATHS.features} navigate={navigate} className="pf-text-secondary hover:pf-text">Product</Link>
            <Link href={PUBLIC_PATHS.tools} navigate={navigate} className="pf-text-secondary hover:pf-text">Tools</Link>
            <Link href={PUBLIC_PATHS.learn} navigate={navigate} className="pf-text-secondary hover:pf-text">Learn</Link>
            <Link href={PUBLIC_PATHS.pricing} navigate={navigate} className="pf-text-secondary hover:pf-text">Pricing</Link>
            <Link href={PUBLIC_PATHS.security} navigate={navigate} className="pf-text-secondary hover:pf-text">Security</Link>
            <Link href={PUBLIC_PATHS.about} navigate={navigate} className="pf-text-secondary hover:pf-text">About</Link>
            <Link href={PUBLIC_PATHS.faq} navigate={navigate} className="pf-text-secondary hover:pf-text">FAQ</Link>
            <Link href={PUBLIC_PATHS.contact} navigate={navigate} className="pf-text-secondary hover:pf-text">Contact</Link>
            <Link href={PUBLIC_PATHS.privacy} navigate={navigate} className="pf-text-secondary hover:pf-text">Privacy</Link>
            <Link href={PUBLIC_PATHS.terms} navigate={navigate} className="pf-text-secondary hover:pf-text">Terms</Link>
            <Link href={PUBLIC_PATHS.refundPolicy} navigate={navigate} className="pf-text-secondary hover:pf-text">Refunds</Link>
            <Link href={PUBLIC_PATHS.cancellationPolicy} navigate={navigate} className="pf-text-secondary hover:pf-text">Cancellation</Link>
          </div>
          <div className="mt-6 flex flex-wrap items-center justify-between gap-3 text-sm">
            <a href={`mailto:${PUBLIC_SUPPORT_EMAIL}`} className="font-medium text-brand hover:underline">{PUBLIC_SUPPORT_EMAIL}</a>
            <p className="pf-text-muted">© {new Date().getFullYear()} PocketFi</p>
          </div>
        </div>
      </footer>
    </div>
  )
}
