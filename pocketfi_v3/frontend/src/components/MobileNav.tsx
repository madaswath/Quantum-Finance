import React, { useState } from 'react'
import { type LucideIcon } from 'lucide-react'
import { cn } from '../utils/cn'
import { UserProfile } from '../types'
import { PocketFiLogoMark } from './PocketFiLogo'
import {
  MOBILE_MONEY_HUB,
  MOBILE_PRIMARY_TABS,
  MOBILE_WEALTH_HUB,
  mobileHubActive,
  isNavItemActive,
  resolveNavClick,
  type AppNavItem,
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
  profile: _profile,
}) => {
  const [moneyOpen, setMoneyOpen] = useState(false)
  const [wealthOpen, setWealthOpen] = useState(false)
  const closeHubs = () => {
    setMoneyOpen(false)
    setWealthOpen(false)
  }

  const runHubItem = (item: AppNavItem) => {
    resolveNavClick(item, navigate)
    closeHubs()
  }

  const hubOpen = moneyOpen || wealthOpen
  const hubItems = moneyOpen ? MOBILE_MONEY_HUB : wealthOpen ? MOBILE_WEALTH_HUB : []
  const hubTitle = moneyOpen ? 'Money' : 'Wealth'

  return (
    <>
      {hubOpen && (
        <button
          type="button"
          aria-label="Close menu"
          className="lg:hidden fixed inset-0 z-[var(--z-navigation)] bg-surface-overlay"
          onClick={closeHubs}
        />
      )}

      {hubOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`${hubTitle} navigation`}
          className="lg:hidden fixed inset-x-3 bottom-[calc(4.5rem+env(safe-area-inset-bottom))] z-[var(--z-navigation)] rounded-2xl border border-border-subtle shadow-modal p-3 space-y-1 bg-surface max-h-[min(60vh,420px)] overflow-y-auto"
        >
          <div className="flex items-center justify-between px-2 pb-2 border-b border-border-subtle sticky top-0 bg-surface">
            <div className="flex items-center gap-2">
              <PocketFiLogoMark size="sm" />
              <span className="text-sm font-bold pf-text">{hubTitle}</span>
            </div>
          </div>
          {hubItems.map((item) => {
            const Icon = item.icon
            const active = isNavItemActive(item, currentPath, locationHash)
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => runHubItem(item)}
                className={cn(
                  'w-full flex items-center gap-3 px-3 py-3 rounded-xl text-sm font-medium min-h-[48px]',
                  active ? 'bg-brand-bg pf-text font-semibold' : 'hover:bg-surface-muted pf-text-muted',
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
        className="lg:hidden fixed bottom-0 left-0 right-0 z-[var(--z-navigation)] border-t border-border-subtle bg-surface px-1 flex items-stretch mobile-bottom-nav pb-[env(safe-area-inset-bottom)]"
        aria-label="Primary navigation"
      >
        {MOBILE_PRIMARY_TABS.map((tab) => {
          if ('hub' in tab && tab.hub) {
            const open = tab.hub === 'money' ? moneyOpen : wealthOpen
            const active =
              tab.hub === 'money'
                ? mobileHubActive('money', currentPath, locationHash)
                : mobileHubActive('wealth', currentPath, locationHash)
            const Icon = tab.icon as LucideIcon
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  if (tab.hub === 'money') {
                    setWealthOpen(false)
                    setMoneyOpen((o) => !o)
                  } else {
                    setMoneyOpen(false)
                    setWealthOpen((o) => !o)
                  }
                }}
                className={cn(
                  'flex flex-1 flex-col items-center justify-center gap-0.5 py-1.5 min-h-[3.25rem] touch-manipulation',
                  active || open ? 'text-brand' : 'pf-text-muted',
                )}
                aria-expanded={open}
              >
                <Icon className="w-5 h-5" />
                <span className="text-[10px] font-semibold">{tab.label}</span>
              </button>
            )
          }

          const Icon = tab.icon as LucideIcon
          const path = tab.path!
          const isActive =
            tab.id === 'home'
              ? isNavItemActive(
                  { id: 'dashboard', label: 'Home', icon: Icon, path },
                  currentPath,
                  locationHash,
                )
              : currentPath === path
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                closeHubs()
                navigate(path)
              }}
              className={cn(
                'flex flex-1 flex-col items-center justify-center gap-0.5 py-1.5 min-h-[3.25rem] touch-manipulation',
                isActive ? 'text-brand' : 'pf-text-muted',
              )}
            >
              <Icon className="w-5 h-5" />
              <span className="text-[10px] font-semibold">{tab.label}</span>
            </button>
          )
        })}
      </nav>
    </>
  )
}
