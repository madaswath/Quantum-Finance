import React, { useState } from 'react'
import {
  LayoutDashboard,
  ArrowUpDown,
  PieChart,
  Target,
  Bot,
  Menu,
  Sliders,
  Settings,
  ShieldCheck,
  X,
  type LucideIcon,
} from 'lucide-react'
import { cn } from '../utils/cn'
import { ThemePreset, UserProfile } from '../types'
import { PocketFiLogoMark } from './PocketFiLogo'
import { openArthurChat } from '../utils/arthurEvents'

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
  action?: 'arthur'
}

const PRIMARY_TABS: TabItem[] = [
  { path: '/overview', label: 'Home', icon: LayoutDashboard, match: (p) => p === '/overview' },
  { path: '/ledger', label: 'Ledger', icon: ArrowUpDown, match: (p) => p === '/ledger' },
  { path: '/assets', label: 'Portfolio', icon: PieChart, match: (p) => p === '/assets' },
  { path: '/goals', label: 'Goals', icon: Target, match: (p) => p === '/goals' },
  { path: '/overview', label: 'Arthur', icon: Bot, match: () => false, action: 'arthur' },
]

const MORE_PATHS = ['/budget', '/settings', '/admin']

export const MobileNav: React.FC<MobileNavProps> = ({
  currentPath,
  navigate,
  profile,
  theme = 'dark',
}) => {
  const [moreOpen, setMoreOpen] = useState(false)
  const isLight = theme === 'light'
  const isAdmin = profile?.is_admin || false
  const moreActive = MORE_PATHS.some((path) => currentPath === path)

  const shellClass = isLight
    ? 'bg-white/95 border-slate-200 text-slate-600'
    : 'bg-[#121215]/95 border-white/[0.08] text-[#86868b]'

  const activeClass = isLight ? 'text-[#2d5a41]' : 'text-cyanAccent'
  const sheetClass = isLight
    ? 'bg-white border-slate-200 text-slate-900'
    : 'bg-[#1c1c1e] border-white/15 text-white'

  const go = (path: string) => {
    navigate(path)
    setMoreOpen(false)
  }

  const handleTab = (item: TabItem) => {
    if (item.action === 'arthur') {
      openArthurChat()
      return
    }
    go(item.path)
  }

  const moreItems: { path: string; label: string; icon: LucideIcon; adminOnly?: boolean }[] = [
    { path: '/budget', label: 'Budget & Rules', icon: Sliders },
    { path: '/settings', label: 'Settings', icon: Settings },
    { path: '/admin', label: 'Admin Console', icon: ShieldCheck, adminOnly: true },
  ]

  return (
    <>
      {moreOpen && (
        <button
          type="button"
          aria-label="Close menu"
          className="lg:hidden fixed inset-0 z-40 bg-black/50 backdrop-blur-[2px]"
          onClick={() => setMoreOpen(false)}
        />
      )}

      <button
        type="button"
        aria-label="More navigation"
        className={cn(
          'lg:hidden fixed z-[45] p-2.5 rounded-full border shadow-lg touch-manipulation mobile-more-fab',
          isLight
            ? 'bg-white border-slate-200 text-slate-700'
            : 'bg-[#1c1c1e] border-white/15 text-white',
          moreActive || moreOpen ? 'ring-2 ring-primary/40' : '',
        )}
        onClick={() => setMoreOpen((open) => !open)}
      >
        <Menu className="w-5 h-5" />
      </button>

      {moreOpen && (
        <div
          className={cn(
            'lg:hidden fixed inset-x-3 z-50 rounded-2xl border shadow-2xl p-3 space-y-1 mobile-more-sheet',
            sheetClass,
          )}
        >
          <div className="flex items-center justify-between px-2 pb-2 border-b border-white/10">
            <div className="flex items-center gap-2">
              <PocketFiLogoMark size="sm" />
              <span className="text-sm font-bold">More</span>
            </div>
            <button
              type="button"
              onClick={() => setMoreOpen(false)}
              className="p-2 rounded-xl hover:bg-white/10 touch-manipulation min-h-[44px] min-w-[44px]"
              aria-label="Close"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          {moreItems.map((item) => {
            if (item.adminOnly && !isAdmin) return null
            const Icon = item.icon
            const active = currentPath === item.path
            return (
              <button
                key={item.path}
                type="button"
                onClick={() => go(item.path)}
                className={cn(
                  'w-full flex items-center gap-3 px-3 py-3 rounded-xl text-sm font-medium transition-colors touch-manipulation min-h-[48px]',
                  active
                    ? isLight
                      ? 'bg-[#2d5a41]/10 text-[#2d5a41] font-bold'
                      : 'bg-white/[0.08] text-white font-bold'
                    : isLight
                      ? 'hover:bg-slate-100'
                      : 'hover:bg-white/[0.04]',
                )}
              >
                <Icon className={cn('w-5 h-5', active && activeClass)} />
                {item.label}
              </button>
            )
          })}
        </div>
      )}

      <nav
        className={cn(
          'lg:hidden fixed bottom-0 left-0 right-0 z-50 backdrop-blur-2xl border-t px-0.5 flex items-stretch justify-around mobile-bottom-nav',
          shellClass,
        )}
        aria-label="Primary navigation"
      >
        {PRIMARY_TABS.map((item) => {
          const Icon = item.icon
          const isActive = item.action !== 'arthur' && item.match(currentPath)
          return (
            <button
              key={item.label}
              type="button"
              onClick={() => handleTab(item)}
              className={cn(
                'flex flex-1 flex-col items-center justify-center gap-0.5 py-1.5 min-h-[3.25rem] rounded-lg transition-colors touch-manipulation',
                isActive ? activeClass : '',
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
