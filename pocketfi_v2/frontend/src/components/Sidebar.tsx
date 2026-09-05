import React from 'react'
import {
  LayoutDashboard,
  PieChart,
  ArrowUpDown,
  Sliders,
  Target,
  Settings,
  ShieldCheck,
  Lock,
  type LucideIcon,
} from 'lucide-react'
import { UserProfile } from '../types'
import { PocketFiLogo, PocketFiLogoMark } from './PocketFiLogo'
import { useIsPremium } from '../core/billing/usePremiumAccess'

interface SidebarProps {
  currentPath: string
  navigate: (path: string) => void
  profile?: UserProfile | null
  collapsed?: boolean
}

type NavItem = {
  label: string
  path: string
  icon: LucideIcon
  adminOnly?: boolean
  wealthSections?: boolean
}

export const Sidebar: React.FC<SidebarProps> = ({
  currentPath,
  navigate,
  profile,
  collapsed = false,
}) => {
  const isAdmin = profile?.is_admin || false
  const isPremium = useIsPremium()

  const navItems: NavItem[] = [
    { label: 'Overview', path: '/overview', icon: LayoutDashboard },
    { label: 'Portfolio & Debt', path: '/assets', icon: PieChart, wealthSections: true },
    { label: 'Transaction Ledger', path: '/ledger', icon: ArrowUpDown },
    { label: 'Budgeting & Rules', path: '/budget', icon: Sliders },
    { label: 'Goals & FIRE', path: '/goals', icon: Target, wealthSections: true },
    { label: 'Admin Console', path: '/admin', icon: ShieldCheck, adminOnly: true },
    { label: 'System Settings', path: '/settings', icon: Settings },
  ]

  return (
    <aside
      className={`hidden lg:flex ${
        collapsed ? 'w-20' : 'w-64'
      } h-screen fixed left-0 top-0 z-30 flex-col p-4 bg-[#09090b]/90 backdrop-blur-2xl border-r border-white/[0.08] transition-all duration-300 overflow-hidden font-sans`}
    >
      {/* Brand Header */}
      <div className={`flex items-center ${collapsed ? 'justify-center' : 'px-1'} py-4 mb-4`}>
        {collapsed ? (
          <PocketFiLogoMark size="sm" />
        ) : (
          <PocketFiLogo size="sm" tagline="financial operating system" />
        )}
      </div>

      {/* Navigation Menu */}
      <nav className="flex-1 space-y-1.5 overflow-y-auto pr-1">
        {navItems.map((item) => {
          if (item.adminOnly && !isAdmin) return null

          const isActive = currentPath === item.path
          const Icon = item.icon

          return (
            <button
              key={item.path}
              onClick={() => navigate(item.path)}
              title={collapsed ? item.label : undefined}
              className={`w-full flex items-center ${
                collapsed ? 'justify-center px-0' : 'gap-3 px-3.5'
              } py-3 rounded-2xl text-xs font-medium transition-all duration-200 group relative ${
                isActive
                  ? 'bg-white/[0.08] text-white font-bold border border-white/10 shadow-inner'
                  : 'text-[#86868b] hover:text-white hover:bg-white/[0.04]'
              }`}
            >
              <Icon className={`w-4 h-4 flex-shrink-0 ${isActive ? 'text-cyanAccent' : 'group-hover:text-cyanAccent transition-colors'}`} />
              {!collapsed && (
                <span className="flex items-center gap-1.5">
                  {item.label}
                  {!isPremium && item.wealthSections && (
                    <Lock className="w-3 h-3 text-amber-400/80" aria-hidden />
                  )}
                </span>
              )}
            </button>
          )
        })}
      </nav>
    </aside>
  )
}
