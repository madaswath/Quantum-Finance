import React from 'react'
import { PublicLink as Link } from '../routing/PublicLink'
import { APP_PATHS, PUBLIC_PATHS } from '../routing/paths'
import { PocketFiLogo } from '../components/PocketFiLogo'

const NAV = [
  { label: 'Features', href: PUBLIC_PATHS.features },
  { label: 'Pricing', href: PUBLIC_PATHS.pricing },
  { label: 'Security', href: PUBLIC_PATHS.security },
  { label: 'FAQ', href: PUBLIC_PATHS.faq },
]

export const PublicLayout: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <div className="min-h-screen min-h-[100dvh] bg-[#09090b] text-slate-100 font-sans">
    <header className="sticky top-0 z-40 border-b border-white/10 bg-[#09090b]/90 backdrop-blur-md">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
        <Link href={PUBLIC_PATHS.home} className="shrink-0">
          <PocketFiLogo size="sm" showWordmark />
        </Link>
        <nav className="hidden items-center gap-6 md:flex">
          {NAV.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="text-sm font-medium text-slate-300 hover:text-white transition-colors"
            >
              {item.label}
            </Link>
          ))}
        </nav>
        <div className="flex items-center gap-2 sm:gap-3">
          <Link
            href={APP_PATHS.login}
            className="hidden sm:inline-flex text-sm font-semibold text-slate-300 hover:text-white px-3 py-2"
          >
            Sign In
          </Link>
          <Link
            href={APP_PATHS.signup}
            className="inline-flex items-center rounded-xl bg-emerald-500 px-3.5 py-2 text-sm font-bold text-[#052e1a] hover:bg-emerald-400 transition-colors"
          >
            Start PocketFi
          </Link>
        </div>
      </div>
      <div className="flex gap-2 overflow-x-auto px-4 pb-3 md:hidden">
        {NAV.map((item) => (
          <Link
            key={item.href}
            href={item.href}
            className="shrink-0 rounded-full border border-white/10 px-3 py-1 text-xs font-semibold text-slate-300"
          >
            {item.label}
          </Link>
        ))}
      </div>
    </header>

    <main>{children}</main>

    <footer className="mt-16 border-t border-white/10 bg-[#050506]">
      <div className="mx-auto grid max-w-6xl gap-8 px-4 py-12 sm:grid-cols-2 lg:grid-cols-4 sm:px-6">
        <div className="sm:col-span-2 lg:col-span-1">
          <PocketFiLogo size="sm" showWordmark />
          <p className="mt-3 max-w-xs text-sm text-slate-400 leading-relaxed">
            Personal finance management, planning, and financial education — one intelligent workspace for India.
          </p>
        </div>
        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-slate-500">Product</p>
          <ul className="mt-3 space-y-2 text-sm">
            <li><Link href={PUBLIC_PATHS.features} className="text-slate-300 hover:text-white">Features</Link></li>
            <li><Link href={PUBLIC_PATHS.pricing} className="text-slate-300 hover:text-white">Pricing</Link></li>
            <li><Link href={PUBLIC_PATHS.security} className="text-slate-300 hover:text-white">Security</Link></li>
          </ul>
        </div>
        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-slate-500">Resources</p>
          <ul className="mt-3 space-y-2 text-sm">
            <li><Link href={PUBLIC_PATHS.faq} className="text-slate-300 hover:text-white">FAQ</Link></li>
            <li><Link href={PUBLIC_PATHS.about} className="text-slate-300 hover:text-white">About</Link></li>
            <li><Link href={PUBLIC_PATHS.contact} className="text-slate-300 hover:text-white">Contact</Link></li>
          </ul>
        </div>
        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-slate-500">Legal</p>
          <ul className="mt-3 space-y-2 text-sm">
            <li><Link href={PUBLIC_PATHS.terms} className="text-slate-300 hover:text-white">Terms</Link></li>
            <li><Link href={PUBLIC_PATHS.privacy} className="text-slate-300 hover:text-white">Privacy</Link></li>
            <li><Link href={PUBLIC_PATHS.cancellationPolicy} className="text-slate-300 hover:text-white">Cancellation</Link></li>
            <li><Link href={PUBLIC_PATHS.refundPolicy} className="text-slate-300 hover:text-white">Refund</Link></li>
          </ul>
        </div>
      </div>
      <div className="border-t border-white/5 px-4 py-6 text-center text-xs text-slate-500 sm:px-6">
        © {new Date().getFullYear()} PocketFi. For educational and informational purposes — not regulated investment advice.
      </div>
    </footer>
  </div>
)
