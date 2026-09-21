import React from 'react'
import { Lock } from 'lucide-react'
import { UserProfile } from '../types'
import { PocketFiLogo, PocketFiLogoMark } from './PocketFiLogo'
import { useIsPremium } from '../core/billing/usePremiumAccess'
import { SidebarPlanFooter } from './navigation/SidebarPlanFooter'
import {
  DESKTOP_NAV_SECTIONS,
  FOOTER_NAV_ITEMS,
  isNavItemActive,
  resolveNavClick,
} from '../routing/appNavigation'

interface SidebarProps {
  currentPath: string
  locationHash?: string
  navigate: (path: string) => void
  profile?: UserProfile | null
  collapsed?: boolean
}

export const Sidebar: React.FC<SidebarProps> = ({
  currentPath,
  locationHash = '',
  navigate,
  profile,
  collapsed = false,
}) => {
  const isAdmin = profile?.is_admin || false
  const isPremium = useIsPremium()

  return (
    <aside
      className={`hidden lg:flex ${
        collapsed ? 'w-[4.5rem]' : 'w-60'
      } h-screen fixed left-0 top-0 z-[var(--z-sidebar)] flex-col border-r border-border-subtle bg-surface transition-all duration-300 overflow-hidden font-sans`}
    >
      <div className={`flex items-center ${collapsed ? 'justify-center' : 'px-4'} py-5`}>
        {collapsed ? (
          <PocketFiLogoMark size="sm" />
        ) : (
          <PocketFiLogo size="sm" tagline="Calm wealth OS" />
        )}
      </div>

      <nav className="flex-1 overflow-y-auto px-2 pb-4 space-y-5" aria-label="Main navigation">
        {DESKTOP_NAV_SECTIONS.map((section) => (
          <div key={section.id}>
            {!collapsed && <p className="pf-sidebar-group-label px-3 mb-1.5">{section.label}</p>}
            <div className="space-y-0.5">
              {section.items.map((item) => {
                const isActive = isNavItemActive(item, currentPath, locationHash)
                const Icon = item.icon
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => resolveNavClick(item, navigate)}
                    title={collapsed ? item.label : undefined}
                    aria-current={isActive ? 'page' : undefined}
                    className={`w-full flex items-center pf-nav-item ${
                      collapsed ? 'justify-center px-0' : 'gap-3 px-3'
                    } py-2.5 rounded-xl text-sm font-medium transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand ${
                      isActive ? 'pf-nav-active' : 'pf-text-muted hover:pf-text hover:bg-surface-muted'
                    }`}
                  >
                    <Icon className={`w-4 h-4 flex-shrink-0 ${isActive ? 'text-brand' : ''}`} />
                    {!collapsed && (
                      <span className="flex items-center gap-1.5 truncate">
                        {item.label}
                        {!isPremium && item.premiumGated && (
                          <Lock className="w-3 h-3 text-warning/80 shrink-0" aria-hidden />
                        )}
                      </span>
                    )}
                  </button>
                )
              })}
            </div>
          </div>
        ))}
      </nav>

      <div className="px-2 pb-2 space-y-0.5 border-t border-border-subtle pt-2">
        {FOOTER_NAV_ITEMS.filter((i) => !i.adminOnly || isAdmin).map((item) => {
          const isActive = currentPath === item.path
          const Icon = item.icon
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => navigate(item.path)}
              title={collapsed ? item.label : undefined}
              className={`w-full flex items-center pf-nav-item ${
                collapsed ? 'justify-center px-0' : 'gap-3 px-3'
              } py-2.5 rounded-xl text-sm font-medium transition-colors ${
                isActive ? 'pf-nav-active' : 'pf-text-muted hover:pf-text hover:bg-surface-muted'
              }`}
            >
              <Icon className={`w-4 h-4 flex-shrink-0 ${isActive ? 'text-brand' : ''}`} />
              {!collapsed && <span className="truncate">{item.label}</span>}
            </button>
          )
        })}
      </div>

      <SidebarPlanFooter collapsed={collapsed} onNavigate={navigate} />
    </aside>
  )
}
