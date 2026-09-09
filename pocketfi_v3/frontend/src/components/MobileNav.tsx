import React, { useState } from 'react'
import {
  LayoutDashboard,
  ArrowUpDown,
  PieChart,
  Menu,
  Sliders,
  Target,
  ShieldCheck,
  Settings,
  X,
  type LucideIcon,
} from 'lucide-react'
import { cn } from '../utils/cn'
import { ThemePreset, UserProfile } from '../types'
import { PocketFiLogoMark } from './PocketFiLogo'
import { APP_PATHS } from '../routing/paths'

interface MobileNavProps {
  currentPath: string
  navigate: (path: string) => void
  profile?: UserProfile | null
  theme?: ThemePreset
}

type TabItem = {
  path: string
  label: string
  icon: LucideIcon
  match: (path: string) => boolean
}

/** Primary bottom nav — Arthur is the floating chat FAB; Budget/Goals live under More. */
const PRIMARY_TABS: TabItem[] = [
  { path: APP_PATHS.overview, label: 'Home', icon: LayoutDashboard, match: (p) => p === APP_PATHS.overview },
  { path: APP_PATHS.assets, label: 'Portfolio', icon: PieChart, match: (p) => p === APP_PATHS.assets },
  { path: APP_PATHS.ledger, label: 'Ledger', icon: ArrowUpDown, match: (p) => p === APP_PATHS.ledger },
]

const MORE_PATHS = [APP_PATHS.budget, APP_PATHS.goals, APP_PATHS.settings, APP_PATHS.admin]

export const MobileNav: React.FC<MobileNavProps> = ({
  currentPath,
  navigate,
  profile,
}) => {
  const [moreOpen, setMoreOpen] = useState(false)
  const isAdmin = profile?.is_admin || false
  const moreActive = MORE_PATHS.some((path) => currentPath === path)

  const go = (path: string) => {
    navigate(path)
    setMoreOpen(false)
  }

  const handleTab = (item: TabItem) => {
    go(item.path)
  }

  const moreItems: { path: string; label: string; icon: LucideIcon; adminOnly?: boolean }[] = [
    { path: APP_PATHS.budget, label: 'Budget', icon: Sliders },
    { path: APP_PATHS.goals, label: 'Goals & FIRE', icon: Target },
    { path: APP_PATHS.settings, label: 'Settings', icon: Settings },
    { path: APP_PATHS.admin, label: 'Admin', icon: ShieldCheck, adminOnly: true },
  ]
  const visibleMoreItems = moreItems.filter((item) => !item.adminOnly || isAdmin)

  return (
    <>
      {moreOpen && (
        <button
          type="button"
          aria-label="Close menu"
          className="lg:hidden fixed inset-0 z-[var(--z-navigation)] bg-surface-overlay backdrop-blur-[2px]"
          onClick={() => setMoreOpen(false)}
        />
      )}

      {moreOpen && (
        <div
          className={cn(
            'lg:hidden fixed inset-x-3 z-[var(--z-navigation)] rounded-2xl border shadow-modal p-3 space-y-1 mobile-more-sheet',
            'bg-surface-elevated border-border pf-text',
          )}
        >
          <div className="flex items-center justify-between px-2 pb-2 border-b border-border-subtle">
            <div className="flex items-center gap-2">
              <PocketFiLogoMark size="sm" />
              <span className="text-sm font-bold">More</span>
            </div>
            <button
              type="button"
              onClick={() => setMoreOpen(false)}
              className="p-2 rounded-xl hover:bg-surface-muted touch-manipulation min-h-[44px] min-w-[44px]"
              aria-label="Close"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          {visibleMoreItems.map((item) => {
            const Icon = item.icon
            const active = currentPath === item.path
            return (
              <button
                key={item.path}
                type="button"
                onClick={() => go(item.path)}
                className={cn(
                  'w-full flex items-center gap-3 px-3 py-3 rounded-xl text-sm font-medium transition-colors touch-manipulation min-h-[48px]',
                  active ? 'pf-nav-active font-bold' : 'hover:bg-surface-muted pf-text-muted hover:pf-text',
                )}
              >
                <Icon className={cn('w-5 h-5', active && 'text-brand')} />
                {item.label}
              </button>
            )
          })}
        </div>
      )}

      <nav
        className={cn(
          'lg:hidden fixed bottom-0 left-0 right-0 z-[var(--z-navigation)] backdrop-blur-2xl border-t px-0.5 flex items-stretch justify-around mobile-bottom-nav',
        )}
        aria-label="Primary navigation"
      >
        {PRIMARY_TABS.map((item) => {
          const Icon = item.icon
          const isActive = item.match(currentPath)
          return (
            <button
              key={item.label}
              type="button"
              onClick={() => handleTab(item)}
              className={cn(
                'flex flex-1 flex-col items-center justify-center gap-0.5 py-1.5 min-h-[3.25rem] rounded-lg transition-colors touch-manipulation',
                isActive ? 'text-brand' : 'pf-text-muted',
              )}
            >
              <Icon className="w-5 h-5" />
              <span className="text-[10px] font-semibold leading-none">{item.label}</span>
            </button>
          )
        })}

        <button
          type="button"
          onClick={() => setMoreOpen((open) => !open)}
          className={cn(
            'flex flex-1 flex-col items-center justify-center gap-0.5 py-1.5 min-h-[3.25rem] rounded-lg transition-colors touch-manipulation',
            moreActive || moreOpen ? 'text-brand' : 'pf-text-muted',
          )}
          aria-expanded={moreOpen}
          aria-label="More navigation"
        >
          <Menu className="w-5 h-5" />
          <span className="text-[10px] font-semibold leading-none">More</span>
        </button>
      </nav>
    </>
  )
}
