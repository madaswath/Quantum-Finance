import React, { useState } from 'react'
import { LayoutDashboard, ArrowUpDown, Target, Menu, Plus, type LucideIcon } from 'lucide-react'
import { cn } from '../utils/cn'
import { UserProfile } from '../types'
import { PocketFiLogoMark } from './PocketFiLogo'
import { APP_PATHS } from '../routing/paths'
import { getMobileMoreLinks, type NavLinkItem } from '../routing/navigationGroups'
import { MutationSheet } from './ui/MutationSheet'

interface MobileNavProps {
  currentPath: string
  navigate: (path: string) => void
  profile?: UserProfile | null
}

type TabDef = {
  kind: 'route' | 'mutation' | 'more'
  label: string
  icon?: LucideIcon
  path?: string
  match?: (path: string) => boolean
}

const TABS: TabDef[] = [
  { kind: 'route', label: 'Home', icon: LayoutDashboard, path: APP_PATHS.overview, match: (p) => p === APP_PATHS.overview },
  { kind: 'route', label: 'Ledger', icon: ArrowUpDown, path: APP_PATHS.ledger, match: (p) => p === APP_PATHS.ledger },
  { kind: 'mutation', label: 'Add' },
  { kind: 'route', label: 'Goals', icon: Target, path: APP_PATHS.goals, match: (p) => p === APP_PATHS.goals },
  { kind: 'more', label: 'More' },
]

export const MobileNav: React.FC<MobileNavProps> = ({ currentPath, navigate, profile }) => {
  const [moreOpen, setMoreOpen] = useState(false)
  const [mutationOpen, setMutationOpen] = useState(false)
  const isAdmin = profile?.is_admin || false
  const moreItems = getMobileMoreLinks(isAdmin)
  const moreActive = moreItems.some((i) => i.path === currentPath && i.id !== 'analytics')

  const runMoreItem = (item: NavLinkItem) => {
    navigate(item.path)
    setMoreOpen(false)
  }

  return (
    <>
      <MutationSheet
        open={mutationOpen}
        onClose={() => setMutationOpen(false)}
        navigate={navigate}
        currentPath={currentPath}
      />

      {moreOpen && (
        <button
          type="button"
          aria-label="Close menu"
          className="lg:hidden fixed inset-0 z-[var(--z-navigation)] bg-surface-overlay"
          onClick={() => setMoreOpen(false)}
        />
      )}

      {moreOpen && (
        <div className="lg:hidden fixed inset-x-3 bottom-[calc(4.5rem+env(safe-area-inset-bottom))] z-[var(--z-navigation)] rounded-2xl border border-border-subtle shadow-modal p-3 space-y-1 bg-surface max-h-[min(60vh,420px)] overflow-y-auto">
          <div className="flex items-center justify-between px-2 pb-2 border-b border-border-subtle sticky top-0 bg-surface">
            <div className="flex items-center gap-2">
              <PocketFiLogoMark size="sm" />
              <span className="text-sm font-bold pf-text">More</span>
            </div>
          </div>
          {moreItems.map((item) => {
            const Icon = item.icon
            const active = currentPath === item.path
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => runMoreItem(item)}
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
        {TABS.map((tab) => {
          if (tab.kind === 'mutation') {
            return (
              <button
                key="mutation"
                type="button"
                onClick={() => setMutationOpen(true)}
                className="flex flex-1 flex-col items-center justify-center gap-0.5 py-1 min-h-[3.25rem] touch-manipulation"
                aria-label="Add to money"
              >
                <span className="flex h-11 w-11 items-center justify-center rounded-full bg-brand text-brand-fg shadow-sm">
                  <Plus className="w-5 h-5" strokeWidth={2.5} />
                </span>
                <span className="text-[10px] font-semibold pf-text-muted">{tab.label}</span>
              </button>
            )
          }

          if (tab.kind === 'more') {
            return (
              <button
                key="more"
                type="button"
                onClick={() => setMoreOpen((o) => !o)}
                className={cn(
                  'flex flex-1 flex-col items-center justify-center gap-0.5 py-1.5 min-h-[3.25rem] touch-manipulation',
                  moreActive || moreOpen ? 'text-brand' : 'pf-text-muted',
                )}
                aria-expanded={moreOpen}
              >
                <Menu className="w-5 h-5" />
                <span className="text-[10px] font-semibold">{tab.label}</span>
              </button>
            )
          }

          const Icon = tab.icon!
          const isActive = tab.match!(currentPath)
          return (
            <button
              key={tab.label}
              type="button"
              onClick={() => navigate(tab.path!)}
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
