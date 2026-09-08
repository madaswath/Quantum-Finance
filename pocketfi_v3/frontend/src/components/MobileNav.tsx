import React, { useState } from 'react'
import {
  LayoutDashboard,
  ArrowUpDown,
  PieChart,
  Target,
  Menu,
  Sliders,
  ShieldCheck,
  X,
  type LucideIcon,
} from 'lucide-react'
import { cn } from '../utils/cn'
import { ThemePreset, UserProfile } from '../types'
import { PocketFiLogoMark } from './PocketFiLogo'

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

const PRIMARY_TABS: TabItem[] = [
  { path: '/overview', label: 'Home', icon: LayoutDashboard, match: (p) => p === '/overview' },
  { path: '/ledger', label: 'Ledger', icon: ArrowUpDown, match: (p) => p === '/ledger' },
  { path: '/assets', label: 'Portfolio', icon: PieChart, match: (p) => p === '/assets' },
  { path: '/goals', label: 'Goals', icon: Target, match: (p) => p === '/goals' },
  { path: '/budget', label: 'Budget', icon: Sliders, match: (p) => p === '/budget' },
]

const MORE_PATHS = ['/admin']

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
    { path: '/admin', label: 'Admin', icon: ShieldCheck, adminOnly: true },
  ]
  const visibleMoreItems = moreItems.filter((item) => !item.adminOnly || isAdmin)

  return (
    <>
      {moreOpen && (
        <button
          type="button"
          aria-label="Close menu"
          className="lg:hidden fixed inset-0 z-40 bg-surface-overlay backdrop-blur-[2px]"
          onClick={() => setMoreOpen(false)}
        />
      )}

      {visibleMoreItems.length > 0 && (
        <button
          type="button"
          aria-label="More navigation"
          className={cn(
            'lg:hidden fixed z-[45] p-2.5 rounded-full border shadow-elevated touch-manipulation mobile-more-fab',
            'bg-surface-elevated border-border pf-text',
            moreActive || moreOpen ? 'ring-2 ring-brand/40' : '',
          )}
          onClick={() => setMoreOpen((open) => !open)}
        >
          <Menu className="w-5 h-5" />
        </button>
      )}

      {moreOpen && visibleMoreItems.length > 0 && (
        <div
          className={cn(
            'lg:hidden fixed inset-x-3 z-50 rounded-2xl border shadow-modal p-3 space-y-1 mobile-more-sheet',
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
          'lg:hidden fixed bottom-0 left-0 right-0 z-50 backdrop-blur-2xl border-t px-0.5 flex items-stretch justify-around mobile-bottom-nav',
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
      </nav>
    </>
  )
}
