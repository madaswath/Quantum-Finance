import React, { useEffect, useState } from 'react'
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

  return (
    <div className="min-h-screen min-h-[100dvh] bg-[#111827] text-slate-100 font-sans">
      {offline && <OfflinePage onRetry={() => window.location.reload()} />}
      <header className="sticky top-0 z-40 border-b border-white/10 bg-[#111827]/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
          <Link href={PUBLIC_PATHS.home} navigate={navigate} className="shrink-0">
            <PocketFiLogo size="sm" showWordmark />
          </Link>
          <nav className="hidden items-center gap-5 lg:flex">
            {HEADER_NAV.map((item) => (
              <Link key={item.href} href={item.href} navigate={navigate} className="text-sm font-medium text-slate-300 hover:text-white transition-colors">
                {item.label}
              </Link>
            ))}
          </nav>
          <div className="flex items-center gap-2 sm:gap-3">
            <Link href={APP_PATHS.login} navigate={navigate} className="hidden sm:inline-flex text-sm font-semibold text-slate-300 hover:text-white px-3 py-2">
              Sign In
            </Link>
            <Link href={APP_PATHS.signup} navigate={navigate} className="inline-flex items-center rounded-xl bg-emerald-500 px-3.5 py-2 text-sm font-bold text-[#052e1a] hover:bg-emerald-400 transition-colors">
              Start Using PocketFi
            </Link>
          </div>
        </div>
        <div className="flex gap-2 overflow-x-auto px-4 pb-3 lg:hidden">
          {HEADER_NAV.map((item) => (
            <Link key={item.href} href={item.href} navigate={navigate} className="shrink-0 rounded-full border border-white/10 px-3 py-1 text-xs font-semibold text-slate-300">
              {item.label}
            </Link>
          ))}
        </div>
      </header>

      <main>{children}</main>

      <footer className="mt-16 border-t border-white/10 bg-[#050506]">
        <div className="mx-auto grid max-w-6xl gap-8 px-4 py-12 sm:grid-cols-2 lg:grid-cols-5 sm:px-6">
          <div className="sm:col-span-2 lg:col-span-1">
            <p className="text-xs font-bold uppercase tracking-wider text-slate-500">PocketFi</p>
            <p className="mt-2 text-sm text-slate-400">Your money, clearly understood.</p>
          </div>
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-slate-500">Product</p>
            <ul className="mt-3 space-y-2 text-sm">
              <li><Link href={PUBLIC_PATHS.features} navigate={navigate} className="text-slate-300 hover:text-white">Features</Link></li>
              <li><Link href={PUBLIC_PATHS.pricing} navigate={navigate} className="text-slate-300 hover:text-white">Pricing</Link></li>
              <li><Link href={PUBLIC_PATHS.faq} navigate={navigate} className="text-slate-300 hover:text-white">FAQ</Link></li>
            </ul>
          </div>
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-slate-500">Trust</p>
            <ul className="mt-3 space-y-2 text-sm">
              <li><Link href={PUBLIC_PATHS.security} navigate={navigate} className="text-slate-300 hover:text-white">Security</Link></li>
              <li><Link href={PUBLIC_PATHS.privacy} navigate={navigate} className="text-slate-300 hover:text-white">Privacy</Link></li>
            </ul>
          </div>
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-slate-500">Company</p>
            <ul className="mt-3 space-y-2 text-sm">
              <li><Link href={PUBLIC_PATHS.about} navigate={navigate} className="text-slate-300 hover:text-white">About</Link></li>
              <li><Link href={PUBLIC_PATHS.contact} navigate={navigate} className="text-slate-300 hover:text-white">Contact</Link></li>
            </ul>
          </div>
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-slate-500">Legal</p>
            <ul className="mt-3 space-y-2 text-sm">
              <li><Link href={PUBLIC_PATHS.terms} navigate={navigate} className="text-slate-300 hover:text-white">Terms & Conditions</Link></li>
              <li><Link href={PUBLIC_PATHS.privacy} navigate={navigate} className="text-slate-300 hover:text-white">Privacy Policy</Link></li>
              <li><Link href={PUBLIC_PATHS.refundPolicy} navigate={navigate} className="text-slate-300 hover:text-white">Refund Policy</Link></li>
              <li><Link href={PUBLIC_PATHS.cancellationPolicy} navigate={navigate} className="text-slate-300 hover:text-white">Cancellation Policy</Link></li>
            </ul>
          </div>
          <div className="lg:col-span-5 border-t border-white/5 pt-6 flex flex-wrap gap-4 text-sm">
            <Link href={APP_PATHS.login} navigate={navigate} className="text-slate-300 hover:text-white font-semibold">Sign In</Link>
            <Link href={APP_PATHS.signup} navigate={navigate} className="text-emerald-400 hover:text-emerald-300 font-semibold">Start Using PocketFi</Link>
          </div>
        </div>
        <div className="border-t border-white/5 px-4 py-6 text-center text-xs text-slate-500 sm:px-6">
          © {new Date().getFullYear()} PocketFi
        </div>
      </footer>
    </div>
  )
}
