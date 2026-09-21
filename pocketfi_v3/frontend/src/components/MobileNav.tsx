import React, { useState } from 'react'
import { type LucideIcon } from 'lucide-react'
import { cn } from '../utils/cn'
import { UserProfile } from '../types'
import { PocketFiLogoMark } from './PocketFiLogo'
import { useIsPremium } from '../core/billing/usePremiumAccess'
import { QUICK_ACTION_MENU } from './navigation/quickActionsMenu'
import { dispatchQuickAction } from '../utils/quickActions'
import {
  MOBILE_MORE_ITEMS,
  MOBILE_PRIMARY_TABS,
  mobileMoreActive,
  filterNavItemsForPlan,
  isNavItemActive,
  resolveNavClick,
  navigateToPortfolioTab,
  type AppNavItem,
  type MobilePrimaryTab,
} from '../routing/appNavigation'

interface MobileNavProps {
  currentPath: string
  locationHash?: string
  navigate: (path: string) => void
  profile?: UserProfile | null
}

export const MobileNav: React.FC<MobileNavProps> = ({
  currentPath,
  locationHash = '',
  navigate,
  profile,
}) => {
  const isPremium = useIsPremium()
  const isAdmin = profile?.is_admin || false
  const [moreOpen, setMoreOpen] = useState(false)
  const [quickOpen, setQuickOpen] = useState(false)

  const closeSheets = () => {
    setMoreOpen(false)
    setQuickOpen(false)
  }

  const sheetOpen = moreOpen || quickOpen

  const runMoreItem = (item: AppNavItem) => {
    resolveNavClick(item, navigate)
    closeSheets()
  }

  const runQuickAction = (path: string, action: (typeof QUICK_ACTION_MENU)[number]['id']) => {
    dispatchQuickAction(action)
    if (currentPath !== path) {
      navigate(path)
    }
    closeSheets()
  }

  const moreItems = filterNavItemsForPlan(MOBILE_MORE_ITEMS, { isPremium, isAdmin })
  const moreActive = mobileMoreActive(currentPath, locationHash)

  const tabActive = (tab: MobilePrimaryTab): boolean => {
    if ('action' in tab) {
      if (tab.action === 'more') return moreActive || moreOpen
      return quickOpen
    }
    if (tab.id === 'home') {
      return isNavItemActive(
        { id: 'dashboard', label: 'Home', icon: tab.icon, path: tab.path },
        currentPath,
        locationHash,
      )
    }
    if (tab.id === 'portfolio') {
      return isNavItemActive(
        { id: 'portfolio', label: 'Portfolio', icon: tab.icon, path: tab.path },
        currentPath,
        locationHash,
      )
    }
    return currentPath === tab.path
  }

  return (
    <>
      {sheetOpen && (
        <button
          type="button"
          aria-label="Close menu"
          className="lg:hidden fixed inset-0 z-[var(--z-navigation)] bg-surface-overlay"
          onClick={closeSheets}
        />
      )}

      {moreOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="More navigation"
          className="lg:hidden mobile-more-sheet fixed inset-x-3 z-[var(--z-navigation)] rounded-2xl border border-border-subtle shadow-modal p-4 overflow-y-auto overscroll-y-contain"
        >
          <div className="flex items-center gap-2 px-1 pb-3 border-b border-border-subtle">
            <PocketFiLogoMark size="sm" />
            <span className="text-sm font-bold pf-text">Explore PocketFi</span>
          </div>

          <div className="grid grid-cols-3 gap-2 pt-3">
            {moreItems.map((item) => {
              const Icon = item.icon
              const active = isNavItemActive(item, currentPath, locationHash)
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => runMoreItem(item)}
                  className={cn(
                    'flex flex-col items-center justify-center gap-2 p-3 rounded-2xl min-h-[88px] touch-manipulation text-center',
                    active ? 'bg-brand-bg pf-text font-semibold' : 'bg-surface-muted/60 pf-text-muted hover:bg-surface-muted',
                  )}
                >
                  <Icon className={cn('w-6 h-6', active && 'text-brand')} />
                  <span className="text-[11px] font-semibold leading-tight">{item.label}</span>
                </button>
              )
            })}
          </div>

          {profile?.email && (
            <div className="mt-4 pt-3 border-t border-border-subtle flex items-center gap-3 px-1">
              <div className="w-9 h-9 rounded-full bg-brand-bg flex items-center justify-center text-xs font-bold text-brand shrink-0">
                {(profile.name || profile.email || '?').charAt(0).toUpperCase()}
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-bold pf-text truncate">{profile.name || 'Account'}</p>
                <p className="text-[11px] pf-text-muted truncate">{profile.email}</p>
              </div>
            </div>
          )}
        </div>
      )}

      {quickOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Quick actions"
          className="lg:hidden mobile-quick-sheet fixed inset-x-8 z-[var(--z-navigation)] flex flex-col items-center gap-2 overflow-y-auto overscroll-y-contain"
        >
          {QUICK_ACTION_MENU.map((item) => {
            const Icon = item.icon
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => runQuickAction(item.path, item.id)}
                className="w-full max-w-xs flex items-center justify-center gap-2 px-4 py-3 rounded-2xl font-bold text-xs shadow-modal border bg-surface-elevated pf-text border-border"
              >
                <Icon className="w-4 h-4" />
                {item.label}
              </button>
            )
          })}
        </div>
      )}

      <nav
        className="lg:hidden fixed bottom-0 left-0 right-0 z-[var(--z-navigation)] border-t border-border-subtle bg-surface mobile-bottom-nav"
        aria-label="Primary navigation"
      >
        <div className="grid grid-cols-5 items-end px-0.5 pt-1">
          {MOBILE_PRIMARY_TABS.map((tab) => {
            if ('action' in tab && tab.action === 'quick') {
              const Icon = tab.icon as LucideIcon
              return (
                <div key={tab.id} className="flex flex-col items-center justify-end pb-0.5">
                  <button
                    type="button"
                    onClick={() => {
                      setMoreOpen(false)
                      setQuickOpen((o) => !o)
                    }}
                    className={cn(
                      'flex items-center justify-center w-[3.25rem] h-[3.25rem] -mt-5 rounded-full border shadow-modal touch-manipulation transition-transform',
                      quickOpen
                        ? 'bg-expense border-expense-border rotate-45'
                        : 'bg-brand border-brand-border',
                    )}
                    style={{ color: quickOpen ? 'var(--pf-expense-fg)' : 'var(--pf-brand-fg)' }}
                    aria-expanded={quickOpen}
                    aria-label="Quick actions"
                  >
                    <Icon className="w-6 h-6" />
                  </button>
                  <span className={cn('text-[10px] font-semibold mt-1', quickOpen ? 'text-brand' : 'pf-text-muted')}>
                    {tab.label}
                  </span>
                </div>
              )
            }

            if ('action' in tab && tab.action === 'more') {
              const Icon = tab.icon as LucideIcon
              const active = tabActive(tab)
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    setQuickOpen(false)
                    setMoreOpen((o) => !o)
                  }}
                  className={cn(
                    'flex flex-col items-center justify-center gap-0.5 py-2 min-h-[3.25rem] touch-manipulation',
                    active || moreOpen ? 'text-brand' : 'pf-text-muted',
                  )}
                  aria-expanded={moreOpen}
                >
                  <Icon className="w-5 h-5" />
                  <span className="text-[10px] font-semibold">{tab.label}</span>
                </button>
              )
            }

            const pathTab = tab as Extract<MobilePrimaryTab, { path: string }>
            const Icon = pathTab.icon as LucideIcon
            const active = tabActive(pathTab)
            return (
              <button
                key={pathTab.id}
                type="button"
                onClick={() => {
                  closeSheets()
                  if (pathTab.id === 'portfolio') {
                    navigateToPortfolioTab('assets', navigate)
                    return
                  }
                  navigate(pathTab.path)
                }}
                className={cn(
                  'flex flex-col items-center justify-center gap-0.5 py-2 min-h-[3.25rem] touch-manipulation',
                  active ? 'text-brand' : 'pf-text-muted',
                )}
              >
                <Icon className="w-5 h-5" />
                <span className="text-[10px] font-semibold">{pathTab.label}</span>
              </button>
            )
          })}
        </div>
      </nav>
    </>
  )
}
