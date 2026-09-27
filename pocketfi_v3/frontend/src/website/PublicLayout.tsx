import React, { useEffect, useId, useState } from 'react'
import { Menu, X } from 'lucide-react'
import { PublicLink as Link } from '../routing/PublicLink'
import { APP_PATHS, PUBLIC_PATHS } from '../routing/paths'
import type { NavigateFn } from '../routing/navigation'
import { PocketFiLogo } from '../components/PocketFiLogo'
import { OfflinePage } from './pages/LegalAndErrorPages'

const HEADER_NAV = [
  { label: 'Product', href: PUBLIC_PATHS.features },
  { label: 'Tools', href: PUBLIC_PATHS.tools },
  { label: 'Learn', href: PUBLIC_PATHS.learn },
  { label: 'Pricing', href: PUBLIC_PATHS.pricing },
  { label: 'Security', href: PUBLIC_PATHS.security },
  { label: 'About', href: PUBLIC_PATHS.about },
  { label: 'FAQ', href: PUBLIC_PATHS.faq },
  { label: 'Contact', href: PUBLIC_PATHS.contact },
]

interface PublicLayoutProps {
  children: React.ReactNode
  navigate: NavigateFn
}

export const PublicLayout: React.FC<PublicLayoutProps> = ({ children, navigate }) => {
  const [offline, setOffline] = useState(() => typeof navigator !== 'undefined' && !navigator.onLine)
  const [mobileNavOpen, setMobileNavOpen] = useState(false)
  const mobileNavId = useId()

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
    <div className="dark min-h-screen min-h-[100dvh] bg-page pf-text font-sans">
      {offline && <OfflinePage onRetry={() => window.location.reload()} />}
      <header className="sticky top-0 z-40 border-b border-border-subtle bg-page/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <Link href={PUBLIC_PATHS.home} navigate={navigate} className="shrink-0">
            <PocketFiLogo size="sm" showWordmark />
          </Link>
          <nav className="hidden items-center gap-5 lg:flex" aria-label="Primary">
            {HEADER_NAV.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                navigate={navigate}
                className="text-sm font-medium pf-text-secondary hover:pf-text transition-colors"
              >
                {item.label}
              </Link>
            ))}
          </nav>
          <div className="flex items-center gap-2 sm:gap-3">
            <Link
              href={APP_PATHS.login}
              navigate={navigate}
              className="hidden sm:inline-flex text-sm font-semibold pf-text-secondary hover:pf-text px-3 py-2 min-h-[44px] items-center"
            >
              Sign In
            </Link>
            <Link
              href={APP_PATHS.signup}
              navigate={navigate}
              className="hidden sm:inline-flex items-center rounded-xl bg-brand px-3.5 py-2 text-sm font-semibold text-brand-900 hover:bg-brand-hover transition-colors min-h-[44px]"
            >
              Start Using PocketFi
            </Link>
            <button
              type="button"
              className="inline-flex lg:hidden items-center justify-center rounded-xl border border-border-subtle p-2.5 min-h-[44px] min-w-[44px] pf-text-secondary hover:bg-surface-muted transition-colors"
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
              {HEADER_NAV.map((item) => (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    navigate={navigate}
                    className="flex min-h-[44px] items-center rounded-xl px-3 text-sm font-medium pf-text-secondary hover:bg-surface-muted hover:pf-text"
                    onClick={closeMobileNav}
                  >
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
            <div className="border-t border-border-subtle px-4 py-4 space-y-2">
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

      <footer className="mt-16 border-t border-border-subtle bg-surface">
        <div className="mx-auto grid max-w-6xl gap-8 px-4 py-12 sm:grid-cols-2 lg:grid-cols-5 sm:px-6">
          <div className="sm:col-span-2 lg:col-span-1">
            <p className="text-xs font-semibold uppercase tracking-wider pf-text-muted">PocketFi</p>
            <p className="mt-2 text-sm pf-text-muted">Your money, clearly understood.</p>
          </div>
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider pf-text-muted">Product</p>
            <ul className="mt-3 space-y-2 text-sm">
              <li><Link href={PUBLIC_PATHS.features} navigate={navigate} className="pf-text-secondary hover:pf-text">Features</Link></li>
              <li><Link href={PUBLIC_PATHS.pricing} navigate={navigate} className="pf-text-secondary hover:pf-text">Pricing</Link></li>
              <li><Link href={PUBLIC_PATHS.faq} navigate={navigate} className="pf-text-secondary hover:pf-text">FAQ</Link></li>
            </ul>
          </div>
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider pf-text-muted">Trust</p>
            <ul className="mt-3 space-y-2 text-sm">
              <li><Link href={PUBLIC_PATHS.security} navigate={navigate} className="pf-text-secondary hover:pf-text">Security</Link></li>
              <li><Link href={PUBLIC_PATHS.privacy} navigate={navigate} className="pf-text-secondary hover:pf-text">Privacy</Link></li>
            </ul>
          </div>
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider pf-text-muted">Company</p>
            <ul className="mt-3 space-y-2 text-sm">
              <li><Link href={PUBLIC_PATHS.about} navigate={navigate} className="pf-text-secondary hover:pf-text">About</Link></li>
              <li><Link href={PUBLIC_PATHS.contact} navigate={navigate} className="pf-text-secondary hover:pf-text">Contact</Link></li>
            </ul>
          </div>
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider pf-text-muted">Legal</p>
            <ul className="mt-3 space-y-2 text-sm">
              <li><Link href={PUBLIC_PATHS.terms} navigate={navigate} className="pf-text-secondary hover:pf-text">Terms & Conditions</Link></li>
              <li><Link href={PUBLIC_PATHS.privacy} navigate={navigate} className="pf-text-secondary hover:pf-text">Privacy Policy</Link></li>
              <li><Link href={PUBLIC_PATHS.refundPolicy} navigate={navigate} className="pf-text-secondary hover:pf-text">Refund Policy</Link></li>
              <li><Link href={PUBLIC_PATHS.cancellationPolicy} navigate={navigate} className="pf-text-secondary hover:pf-text">Cancellation Policy</Link></li>
            </ul>
          </div>
          <div className="lg:col-span-5 border-t border-border-subtle pt-6 flex flex-wrap gap-4 text-sm">
            <Link href={APP_PATHS.login} navigate={navigate} className="pf-text-secondary hover:pf-text font-semibold">Sign In</Link>
            <Link href={APP_PATHS.signup} navigate={navigate} className="text-brand hover:text-brand-hover font-semibold">Start Using PocketFi</Link>
          </div>
        </div>
        <div className="border-t border-border-subtle px-4 py-6 text-center text-xs pf-text-muted sm:px-6">
          © {new Date().getFullYear()} PocketFi
        </div>
      </footer>
    </div>
  )
}
