/**
 * Canonical route & screen registry — single source of truth for docs, nav, and CI.
 * Documentation must derive from this file, not duplicate inventories manually.
 *
 * Terminology:
 * - **Route** — URL path (APP_PATHS / PUBLIC_PATHS)
 * - **Page** — React page component mounted at a route
 * - **View** — user-facing screen; may be a tab/section inside a page (no dedicated route)
 */

import { APP_PATHS, PUBLIC_PATHS, type AppPath, type PublicPath } from './paths'

export type RouteSurface = 'public' | 'app-auth' | 'app-authenticated' | 'app-billing-result'

export type NavPlacement =
  | 'sidebar'
  | 'mobile-primary'
  | 'mobile-more'
  | 'top-bar'
  | 'fab'
  | 'public-header'
  | 'none'

export type ViewKind = 'page' | 'tab' | 'modal' | 'embedded'

export interface RouteRegistryEntry {
  id: string
  title: string
  path: AppPath | PublicPath
  surface: RouteSurface
  page: string
  viewKind: ViewKind
  nav: NavPlacement[]
  parentId?: string
  premiumGated?: boolean
  adminOnly?: boolean
  notes?: string
}

export const APP_ROUTE_REGISTRY: RouteRegistryEntry[] = [
  {
    id: 'dashboard',
    title: 'Overview / Dashboard',
    path: APP_PATHS.overview,
    surface: 'app-authenticated',
    page: 'DashboardPage',
    viewKind: 'page',
    nav: ['sidebar', 'mobile-primary'],
    notes: 'Executive wealth cockpit; embeds analytics charts (no separate /analytics route).',
  },
  {
    id: 'ledger',
    title: 'Transaction Ledger',
    path: APP_PATHS.ledger,
    surface: 'app-authenticated',
    page: 'LedgerPage',
    viewKind: 'page',
    nav: ['sidebar', 'mobile-primary'],
  },
  {
    id: 'portfolio',
    title: 'Portfolio & Debt',
    path: APP_PATHS.assets,
    surface: 'app-authenticated',
    page: 'PortfolioPage',
    viewKind: 'page',
    nav: ['sidebar', 'mobile-primary'],
  },
  {
    id: 'accounts',
    title: 'Accounts & AA Banking',
    path: APP_PATHS.assets,
    surface: 'app-authenticated',
    page: 'PortfolioPage',
    viewKind: 'tab',
    parentId: 'portfolio',
    nav: [],
    notes: 'Tab within PortfolioPage — sessionStorage pocketfi_portfolio_tab=accounts.',
  },
  {
    id: 'budget',
    title: 'Budgeting & Rules',
    path: APP_PATHS.budget,
    surface: 'app-authenticated',
    page: 'BudgetPage',
    viewKind: 'page',
    nav: ['sidebar', 'mobile-more'],
  },
  {
    id: 'goals',
    title: 'Goals & FIRE',
    path: APP_PATHS.goals,
    surface: 'app-authenticated',
    page: 'GoalsPage',
    viewKind: 'page',
    nav: ['sidebar', 'mobile-more'],
    premiumGated: true,
  },
  {
    id: 'fire',
    title: 'Monte Carlo FIRE',
    path: APP_PATHS.goals,
    surface: 'app-authenticated',
    page: 'GoalsPage',
    viewKind: 'embedded',
    parentId: 'goals',
    nav: [],
    notes: 'Panel inside GoalsPage; simulation authoritative on backend.',
  },
  {
    id: 'analytics',
    title: 'Cash Flow & Analytics',
    path: APP_PATHS.overview,
    surface: 'app-authenticated',
    page: 'DashboardPage',
    viewKind: 'embedded',
    parentId: 'dashboard',
    nav: [],
  },
  {
    id: 'arthur',
    title: 'Arthur AI',
    path: APP_PATHS.arthur,
    surface: 'app-authenticated',
    page: 'ArthurAIPage',
    viewKind: 'page',
    nav: ['fab'],
    notes: 'Full page + ArthurAIChatbotWidget FAB; proposals use Review & apply flow.',
  },
  {
    id: 'settings',
    title: 'Settings & Profile',
    path: APP_PATHS.settings,
    surface: 'app-authenticated',
    page: 'SettingsPage',
    viewKind: 'page',
    nav: ['sidebar', 'mobile-more', 'top-bar'],
  },
  {
    id: 'admin',
    title: 'Admin Console',
    path: APP_PATHS.admin,
    surface: 'app-authenticated',
    page: 'AdminPage',
    viewKind: 'page',
    nav: ['sidebar', 'mobile-more'],
    adminOnly: true,
  },
  {
    id: 'login',
    title: 'Login',
    path: APP_PATHS.login,
    surface: 'app-auth',
    page: 'LoginPage',
    viewKind: 'page',
    nav: ['none'],
  },
  {
    id: 'signup',
    title: 'Sign up',
    path: APP_PATHS.signup,
    surface: 'app-auth',
    page: 'LoginPage',
    viewKind: 'page',
    nav: ['none'],
  },
  {
    id: 'sso-callback',
    title: 'SSO Callback',
    path: APP_PATHS.ssoCallback,
    surface: 'app-auth',
    page: 'SsoCallbackPage',
    viewKind: 'page',
    nav: ['none'],
  },
  {
    id: 'billing-success',
    title: 'Billing Success',
    path: APP_PATHS.billingSuccess,
    surface: 'app-billing-result',
    page: 'BillingResultPage',
    viewKind: 'page',
    nav: ['none'],
  },
  {
    id: 'billing-failure',
    title: 'Billing Failure',
    path: APP_PATHS.billingFailure,
    surface: 'app-billing-result',
    page: 'BillingResultPage',
    viewKind: 'page',
    nav: ['none'],
  },
  {
    id: 'billing-pending',
    title: 'Billing Pending',
    path: APP_PATHS.billingPending,
    surface: 'app-billing-result',
    page: 'BillingResultPage',
    viewKind: 'page',
    nav: ['none'],
  },
]

export const PUBLIC_ROUTE_REGISTRY: RouteRegistryEntry[] = [
  {
    id: 'public-home',
    title: 'Marketing Home',
    path: PUBLIC_PATHS.home,
    surface: 'public',
    page: 'website/HomePage',
    viewKind: 'page',
    nav: ['public-header'],
  },
  {
    id: 'public-pricing',
    title: 'Pricing',
    path: PUBLIC_PATHS.pricing,
    surface: 'public',
    page: 'website/PricingPage',
    viewKind: 'page',
    nav: ['public-header'],
    notes: 'Public plan matrix; in-app upgrades via Settings + PaywallModal.',
  },
  {
    id: 'public-features',
    title: 'Features',
    path: PUBLIC_PATHS.features,
    surface: 'public',
    page: 'website/FeaturesPage',
    viewKind: 'page',
    nav: ['public-header'],
  },
  {
    id: 'public-security',
    title: 'Security',
    path: PUBLIC_PATHS.security,
    surface: 'public',
    page: 'website/SecurityPage',
    viewKind: 'page',
    nav: ['public-header'],
  },
  {
    id: 'public-about',
    title: 'About',
    path: PUBLIC_PATHS.about,
    surface: 'public',
    page: 'website/AboutPage',
    viewKind: 'page',
    nav: ['public-header'],
  },
  {
    id: 'public-contact',
    title: 'Contact',
    path: PUBLIC_PATHS.contact,
    surface: 'public',
    page: 'website/ContactPage',
    viewKind: 'page',
    nav: ['public-header'],
  },
  {
    id: 'public-faq',
    title: 'FAQ',
    path: PUBLIC_PATHS.faq,
    surface: 'public',
    page: 'website/FaqPage',
    viewKind: 'page',
    nav: ['public-header'],
  },
]

export const AUTHENTICATED_PAGE_COUNT = APP_ROUTE_REGISTRY.filter(
  (e) => e.surface === 'app-authenticated' && e.viewKind === 'page',
).length

export const ROUTE_REGISTRY_BY_ID = Object.fromEntries(
  [...APP_ROUTE_REGISTRY, ...PUBLIC_ROUTE_REGISTRY].map((e) => [e.id, e]),
) as Record<string, RouteRegistryEntry>

export const ROUTED_APP_PATHS: AppPath[] = [
  APP_PATHS.overview,
  APP_PATHS.assets,
  APP_PATHS.ledger,
  APP_PATHS.budget,
  APP_PATHS.goals,
  APP_PATHS.arthur,
  APP_PATHS.settings,
  APP_PATHS.admin,
  APP_PATHS.billingSuccess,
  APP_PATHS.billingFailure,
  APP_PATHS.billingPending,
]
