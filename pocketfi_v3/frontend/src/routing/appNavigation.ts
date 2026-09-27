/**
 * Canonical authenticated app navigation — desktop sidebar, mobile hubs, and deep links.
 * URLs stay flat (/app/*); section focus uses URL hash fragments defined here only.
 */

import {
  ArrowUpDown,
  BookOpen,
  Calculator,
  Flame,
  LifeBuoy,
  Upload,
  LayoutDashboard,
  LayoutGrid,
  PieChart,
  Plus,
  Settings,
  ShieldCheck,
  Sliders,
  Sparkles,
  Target,
  Wallet,
  type LucideIcon,
} from 'lucide-react'
import { APP_PATHS } from './paths'

/** Canonical hash fragments — do not duplicate string literals in pages. */
export const APP_ROUTE_HASH = {
  accounts: 'accounts',
  liabilities: 'liabilities',
  assets: 'assets',
  insights: 'insights',
  goals: 'goals',
  fire: 'fire',
} as const

export type AppRouteHash = (typeof APP_ROUTE_HASH)[keyof typeof APP_ROUTE_HASH]

export type PortfolioSubTab = 'assets' | 'liabilities' | 'accounts'

export function normalizeRouteHash(locationHash: string): string {
  return (locationHash || '').replace(/^#/, '').trim().toLowerCase()
}

export function resolvePortfolioSubTab(pathname: string, locationHash: string): PortfolioSubTab | null {
  if (pathname !== APP_PATHS.assets) return null
  const hash = normalizeRouteHash(locationHash)
  if (hash === APP_ROUTE_HASH.accounts) return 'accounts'
  if (hash === APP_ROUTE_HASH.liabilities) return 'liabilities'
  if (hash === APP_ROUTE_HASH.assets) return 'assets'
  return 'assets'
}

export function isAccountsRoute(pathname: string, locationHash: string): boolean {
  return pathname === APP_PATHS.assets && normalizeRouteHash(locationHash) === APP_ROUTE_HASH.accounts
}

export function isPortfolioRoute(pathname: string, locationHash: string): boolean {
  return pathname === APP_PATHS.assets && !isAccountsRoute(pathname, locationHash)
}

export function isFireRoute(pathname: string, _locationHash = ''): boolean {
  return pathname === APP_PATHS.fire
}

export function isGoalsRoute(pathname: string, locationHash: string): boolean {
  return pathname === APP_PATHS.goals && !isFireRoute(pathname, locationHash)
}

export function isInsightsRoute(pathname: string, locationHash: string): boolean {
  return pathname === APP_PATHS.overview && normalizeRouteHash(locationHash) === APP_ROUTE_HASH.insights
}

export function isOverviewRoute(pathname: string, locationHash: string): boolean {
  return pathname === APP_PATHS.overview && !isInsightsRoute(pathname, locationHash)
}

export function scrollTargetForLocation(pathname: string, locationHash: string): AppRouteHash | null {
  const hash = normalizeRouteHash(locationHash)
  if (pathname === APP_PATHS.overview && hash === APP_ROUTE_HASH.insights) return APP_ROUTE_HASH.insights
  if (pathname === APP_PATHS.goals && hash === APP_ROUTE_HASH.fire) return APP_ROUTE_HASH.fire
  if (pathname === APP_PATHS.goals && hash === APP_ROUTE_HASH.goals) return APP_ROUTE_HASH.goals
  return null
}

export function domIdForScrollTarget(target: AppRouteHash): string {
  return target
}

export function navigateToPortfolioTab(
  tab: PortfolioSubTab,
  navigate: (path: string) => void,
): void {
  const hash =
    tab === APP_ROUTE_HASH.accounts
      ? `#${APP_ROUTE_HASH.accounts}`
      : tab === APP_ROUTE_HASH.liabilities
        ? `#${APP_ROUTE_HASH.liabilities}`
        : ''
  navigate(`${APP_PATHS.assets}${hash}`)
}

export function navigateToFire(navigate: (path: string) => void): void {
  navigate(APP_PATHS.fire)
}

export function navigateToGoals(navigate: (path: string) => void): void {
  navigate(APP_PATHS.goals)
}

export function navigateToInsights(navigate: (path: string) => void): void {
  navigate(`${APP_PATHS.overview}#${APP_ROUTE_HASH.insights}`)
}

export type AppNavItem = {
  id: string
  label: string
  icon: LucideIcon
  path: string
  adminOnly?: boolean
  premiumGated?: boolean
  activePaths?: string[]
}

/** Pro-only nav entries are omitted entirely on the free plan (no lock teasers). */
export function filterNavItemsForPlan(
  items: AppNavItem[],
  opts: { isPremium: boolean; isAdmin?: boolean },
): AppNavItem[] {
  return items.filter((item) => {
    if (item.adminOnly && !opts.isAdmin) return false
    if (item.premiumGated && !opts.isPremium) return false
    return true
  })
}

export type AppNavSection = {
  id: 'overview' | 'my_money' | 'wealth' | 'intelligence' | 'learn'
  label: string
  items: AppNavItem[]
}

export const DESKTOP_NAV_SECTIONS: AppNavSection[] = [
  {
    id: 'overview',
    label: 'Overview',
    items: [
      {
        id: 'dashboard',
        label: 'Overview',
        icon: LayoutDashboard,
        path: APP_PATHS.overview,
      },
    ],
  },
  {
    id: 'my_money',
    label: 'My Money',
    items: [
      {
        id: 'accounts',
        label: 'Accounts',
        icon: Wallet,
        path: APP_PATHS.assets,
        activePaths: [APP_PATHS.assets],
      },
      {
        id: 'ledger',
        label: 'Transactions',
        icon: ArrowUpDown,
        path: APP_PATHS.ledger,
      },
      {
        id: 'budget',
        label: 'Budget',
        icon: Sliders,
        path: APP_PATHS.budget,
      },
    ],
  },
  {
    id: 'wealth',
    label: 'Pro',
    items: [
      {
        id: 'portfolio',
        label: 'Portfolio',
        icon: PieChart,
        path: APP_PATHS.assets,
        activePaths: [APP_PATHS.assets],
      },
      {
        id: 'goals',
        label: 'Goals',
        icon: Target,
        path: APP_PATHS.goals,
        activePaths: [APP_PATHS.goals],
      },
      {
        id: 'fire',
        label: 'FIRE',
        icon: Flame,
        path: APP_PATHS.fire,
        premiumGated: true,
        activePaths: [APP_PATHS.fire],
      },
    ],
  },
  {
    id: 'intelligence',
    label: 'Intelligence',
    items: [
      {
        id: 'arthur',
        label: 'Arthur',
        icon: Sparkles,
        path: APP_PATHS.arthur,
      },
    ],
  },
  {
    id: 'learn',
    label: 'Learn',
    items: [
      {
        id: 'learning',
        label: 'Learning',
        icon: BookOpen,
        path: APP_PATHS.learning,
      },
    ],
  },
]

export const FOOTER_NAV_ITEMS: AppNavItem[] = [
  { id: 'feedback', label: 'Feedback', icon: LifeBuoy, path: APP_PATHS.feedback },
  { id: 'settings', label: 'Settings', icon: Settings, path: APP_PATHS.settings },
  { id: 'admin', label: 'Admin', icon: ShieldCheck, path: APP_PATHS.admin, adminOnly: true },
]

export type MobilePrimaryTab =
  | { id: string; label: string; icon: LucideIcon; path: string }
  | { id: 'quick'; label: string; icon: LucideIcon; action: 'quick' }
  | { id: 'more'; label: string; icon: LucideIcon; action: 'more' }

/** Bottom bar: Home · Transactions · (+) · Portfolio · More */
export const MOBILE_PRIMARY_TABS: MobilePrimaryTab[] = [
  { id: 'home', label: 'Home', icon: LayoutDashboard, path: APP_PATHS.overview },
  { id: 'ledger', label: 'Transactions', icon: ArrowUpDown, path: APP_PATHS.ledger },
  { id: 'quick', label: 'Add', icon: Plus, action: 'quick' },
  { id: 'portfolio', label: 'Portfolio', icon: PieChart, path: APP_PATHS.assets },
  { id: 'more', label: 'More', icon: LayoutGrid, action: 'more' },
]

/** Grid sheet (Finboom-style) — secondary destinations; Arthur is not a primary tab. */
export const MOBILE_MORE_ITEMS: AppNavItem[] = [
  { id: 'budget', label: 'Budget', icon: Sliders, path: APP_PATHS.budget },
  { id: 'accounts', label: 'Accounts', icon: Wallet, path: APP_PATHS.assets },
  { id: 'goals', label: 'Goals', icon: Target, path: APP_PATHS.goals },
  { id: 'fire', label: 'FIRE', icon: Flame, path: APP_PATHS.fire, premiumGated: true },
  { id: 'arthur', label: 'Arthur AI', icon: Sparkles, path: APP_PATHS.arthur },
  { id: 'learning', label: 'Learning', icon: BookOpen, path: APP_PATHS.learning },
  { id: 'import', label: 'Import', icon: Upload, path: APP_PATHS.import },
  { id: 'calculators', label: 'Calculators', icon: Calculator, path: APP_PATHS.calculators },
  { id: 'feedback', label: 'Feedback', icon: LifeBuoy, path: APP_PATHS.feedback },
  { id: 'settings', label: 'Settings', icon: Settings, path: APP_PATHS.settings },
  { id: 'admin', label: 'Admin', icon: ShieldCheck, path: APP_PATHS.admin, adminOnly: true },
]

export function resolveNavClick(item: AppNavItem, navigate: (path: string) => void): void {
  if (item.id === 'accounts') {
    navigateToPortfolioTab('accounts', navigate)
    return
  }
  if (item.id === 'portfolio') {
    navigateToPortfolioTab('assets', navigate)
    return
  }
  if (item.id === 'fire') {
    navigateToFire(navigate)
    return
  }
  if (item.id === 'goals') {
    navigate(APP_PATHS.goals)
    return
  }
  if (item.id === 'insights') {
    navigateToInsights(navigate)
    return
  }
  navigate(item.path)
}

export function isNavItemActive(item: AppNavItem, pathname: string, locationHash: string): boolean {
  switch (item.id) {
    case 'accounts':
      return isAccountsRoute(pathname, locationHash)
    case 'portfolio':
      return isPortfolioRoute(pathname, locationHash)
    case 'fire':
      return isFireRoute(pathname, locationHash)
    case 'goals':
      return isGoalsRoute(pathname, locationHash)
    case 'insights':
      return isInsightsRoute(pathname, locationHash)
    case 'dashboard':
      return isOverviewRoute(pathname, locationHash)
    default:
      return (item.activePaths || [item.path]).includes(pathname)
  }
}

export function mobileMoreActive(pathname: string, locationHash: string): boolean {
  return MOBILE_MORE_ITEMS.some((item) => isNavItemActive(item, pathname, locationHash))
}
