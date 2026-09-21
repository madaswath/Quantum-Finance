/**
 * Canonical authenticated app navigation — desktop sidebar, mobile hubs, and deep links.
 * URLs stay flat (/app/*); section focus uses hash or sessionStorage where needed.
 */

import {
  ArrowUpDown,
  BookOpen,
  Flame,
  LayoutDashboard,
  Lightbulb,
  PieChart,
  Settings,
  ShieldCheck,
  Sliders,
  Sparkles,
  Target,
  Wallet,
  type LucideIcon,
} from 'lucide-react'
import { APP_PATHS } from './paths'

export type AppNavItem = {
  id: string
  label: string
  icon: LucideIcon
  path: string
  adminOnly?: boolean
  premiumGated?: boolean
  /** Paths that should mark this item active (defaults to [path]) */
  activePaths?: string[]
}

export type AppNavSection = {
  id: 'overview' | 'my_money' | 'wealth' | 'intelligence' | 'learn'
  label: string
  items: AppNavItem[]
}

const PORTFOLIO_TAB_KEY = 'pocketfi_portfolio_tab'

export function navigateToPortfolioTab(
  tab: 'assets' | 'liabilities' | 'accounts',
  navigate: (path: string) => void,
): void {
  if (tab === 'accounts') {
    sessionStorage.setItem(PORTFOLIO_TAB_KEY, 'accounts')
  } else {
    sessionStorage.removeItem(PORTFOLIO_TAB_KEY)
  }
  const hash = tab === 'accounts' ? '#accounts' : tab === 'liabilities' ? '#liabilities' : ''
  navigate(`${APP_PATHS.assets}${hash}`)
}

export function navigateToFire(navigate: (path: string) => void): void {
  sessionStorage.setItem('pocketfi_goals_focus', 'fire')
  navigate(`${APP_PATHS.goals}#fire`)
}

export function navigateToInsights(navigate: (path: string) => void): void {
  navigate(`${APP_PATHS.overview}#insights`)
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
    label: 'Wealth',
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
        premiumGated: true,
        activePaths: [APP_PATHS.goals],
      },
      {
        id: 'fire',
        label: 'FIRE',
        icon: Flame,
        path: APP_PATHS.goals,
        premiumGated: true,
        activePaths: [APP_PATHS.goals],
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
      {
        id: 'insights',
        label: 'Insights',
        icon: Lightbulb,
        path: APP_PATHS.overview,
        activePaths: [APP_PATHS.overview],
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
  { id: 'settings', label: 'Settings', icon: Settings, path: APP_PATHS.settings },
  { id: 'admin', label: 'Admin', icon: ShieldCheck, path: APP_PATHS.admin, adminOnly: true },
]

export const MOBILE_PRIMARY_TABS = [
  { id: 'home', label: 'Home', icon: LayoutDashboard, path: APP_PATHS.overview },
  { id: 'money', label: 'Money', icon: Wallet, hub: 'money' as const },
  { id: 'wealth', label: 'Wealth', icon: PieChart, hub: 'wealth' as const },
  { id: 'arthur', label: 'Arthur', icon: Sparkles, path: APP_PATHS.arthur },
]

export const MOBILE_MONEY_HUB: AppNavItem[] = [
  { id: 'ledger', label: 'Transactions', icon: ArrowUpDown, path: APP_PATHS.ledger },
  { id: 'accounts', label: 'Accounts', icon: Wallet, path: APP_PATHS.assets },
  { id: 'budget', label: 'Budget', icon: Sliders, path: APP_PATHS.budget },
]

export const MOBILE_WEALTH_HUB: AppNavItem[] = [
  { id: 'portfolio', label: 'Portfolio', icon: PieChart, path: APP_PATHS.assets },
  { id: 'goals', label: 'Goals', icon: Target, path: APP_PATHS.goals, premiumGated: true },
  { id: 'fire', label: 'FIRE', icon: Flame, path: APP_PATHS.goals, premiumGated: true },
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
  if (item.id === 'insights') {
    navigateToInsights(navigate)
    return
  }
  navigate(item.path)
}

export function isNavItemActive(item: AppNavItem, pathname: string, locationHash: string): boolean {
  const hash = (locationHash || '').replace(/^#/, '').toLowerCase()
  const paths = item.activePaths || [item.path]

  if (item.id === 'accounts') {
    return pathname === APP_PATHS.assets && (hash === 'accounts' || sessionStorage.getItem(PORTFOLIO_TAB_KEY) === 'accounts')
  }
  if (item.id === 'portfolio') {
    return pathname === APP_PATHS.assets && hash !== 'accounts' && sessionStorage.getItem(PORTFOLIO_TAB_KEY) !== 'accounts'
  }
  if (item.id === 'fire') {
    return pathname === APP_PATHS.goals && (hash === 'fire' || sessionStorage.getItem('pocketfi_goals_focus') === 'fire')
  }
  if (item.id === 'goals') {
    return pathname === APP_PATHS.goals && hash !== 'fire' && sessionStorage.getItem('pocketfi_goals_focus') !== 'fire'
  }
  if (item.id === 'insights') {
    return pathname === APP_PATHS.overview && hash === 'insights'
  }
  if (item.id === 'dashboard') {
    return pathname === APP_PATHS.overview && hash !== 'insights'
  }

  return paths.includes(pathname)
}

export function mobileHubActive(
  hub: 'money' | 'wealth',
  pathname: string,
  locationHash: string,
): boolean {
  const items = hub === 'money' ? MOBILE_MONEY_HUB : MOBILE_WEALTH_HUB
  return items.some((item) => isNavItemActive(item, pathname, locationHash))
}
