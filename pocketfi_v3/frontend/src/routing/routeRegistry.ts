/**
 * Canonical route & screen registry — single source of truth for docs, nav, and CI.
 * Documentation must derive from this file, not duplicate inventories manually.
 *
 * PocketFi 4.0 target hierarchy (logical; flat URLs until migration):
 *   /app/overview · /app/money/{accounts,ledger,portfolio} · /app/plan/{budget,goals,fire}
 *   /app/intelligence/{arthur,analytics} · learning · billing · settings · admin
 * See POCKETFI_4_UI.md §10.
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

/** VS 3.0 sidebar / More grouping — see VISUAL_SYSTEM_3.md §3 */
export type NavGroup = 'overview' | 'money' | 'plan' | 'intelligence' | 'more' | 'auth' | 'billing' | 'none'

export interface RouteRegistryEntry {
  id: string
  title: string
  /** VS 3.0 nav label when different from title (e.g. Wealth) */
  navLabel?: string
  path: AppPath | PublicPath
  surface: RouteSurface
  page: string
  viewKind: ViewKind
  nav: NavPlacement[]
  navGroup?: NavGroup
  parentId?: string
  premiumGated?: boolean
  adminOnly?: boolean
  notes?: string
}

export const APP_ROUTE_REGISTRY: RouteRegistryEntry[] = [
  {
    id: 'dashboard',
    title: 'Overview / Dashboard',
    navLabel: 'Home',
    path: APP_PATHS.overview,
    surface: 'app-authenticated',
    page: 'DashboardPage',
    viewKind: 'page',
    nav: ['sidebar', 'mobile-primary'],
    navGroup: 'overview',
    notes: 'VS 3.0 narrative wealth cockpit; embeds analytics (no /analytics route).',
  },
  {
    id: 'ledger',
    title: 'Transaction Ledger',
    navLabel: 'Transactions',
    path: APP_PATHS.ledger,
    surface: 'app-authenticated',
    page: 'LedgerPage',
    viewKind: 'page',
    nav: ['sidebar', 'mobile-primary'],
    navGroup: 'money',
  },
  {
    id: 'portfolio',
    title: 'Portfolio & Debt',
    navLabel: 'Portfolio',
    path: APP_PATHS.assets,
    surface: 'app-authenticated',
    page: 'PortfolioPage',
    viewKind: 'page',
    nav: ['sidebar', 'mobile-primary'],
    navGroup: 'money',
    notes: 'UI copy: Portfolio. Mobile VS3: move to More tab.',
  },
  {
    id: 'accounts',
    title: 'Accounts & AA Banking',
    navLabel: 'Accounts',
    path: APP_PATHS.assets,
    surface: 'app-authenticated',
    page: 'PortfolioPage',
    viewKind: 'tab',
    parentId: 'portfolio',
    nav: [],
    navGroup: 'money',
    notes: 'Tab within PortfolioPage — deep link /app/assets#accounts (see appNavigation.ts).',
  },
  {
    id: 'budget',
    title: 'Budgeting & Rules',
    navLabel: 'Budget',
    path: APP_PATHS.budget,
    surface: 'app-authenticated',
    page: 'BudgetPage',
    viewKind: 'page',
    nav: ['sidebar', 'mobile-more'],
    navGroup: 'plan',
  },
  {
    id: 'goals',
    title: 'Goals & FIRE',
    navLabel: 'Goals',
    path: APP_PATHS.goals,
    surface: 'app-authenticated',
    page: 'GoalsPage',
    viewKind: 'page',
    nav: ['sidebar', 'mobile-more'],
    navGroup: 'plan',
    notes: 'FIRE target for every plan. Monte Carlo and investment allocation render here for Pro.',
  },
  {
    id: 'fire',
    title: 'FIRE Intelligence',
    navLabel: 'FIRE',
    path: APP_PATHS.fire,
    surface: 'app-authenticated',
    page: 'FirePage',
    viewKind: 'page',
    nav: ['none'],
    navGroup: 'plan',
    parentId: 'goals',
    premiumGated: true,
    notes: 'Opens Goals. Monte Carlo and allocation stay on that page for Pro.',
  },
  {
    id: 'analytics',
    title: 'Cash Flow & Analytics',
    navLabel: 'Analytics',
    path: APP_PATHS.overview,
    surface: 'app-authenticated',
    page: 'DashboardPage',
    viewKind: 'embedded',
    parentId: 'dashboard',
    nav: [],
    navGroup: 'intelligence',
  },
  {
    id: 'arthur',
    title: 'Arthur AI',
    navLabel: 'Arthur',
    path: APP_PATHS.arthur,
    surface: 'app-authenticated',
    page: 'ArthurAIPage',
    viewKind: 'page',
    nav: ['sidebar', 'fab', 'mobile-more'],
    navGroup: 'intelligence',
    notes: 'VS 3.0: Financial Intelligence layer; Review & apply proposals.',
  },
  {
    id: 'settings',
    title: 'Settings & Profile',
    path: APP_PATHS.settings,
    surface: 'app-authenticated',
    page: 'SettingsPage',
    viewKind: 'page',
    nav: ['sidebar', 'mobile-more', 'top-bar'],
    navGroup: 'more',
  },
  {
    id: 'feedback',
    title: 'Feedback & Support',
    navLabel: 'Feedback',
    path: APP_PATHS.feedback,
    surface: 'app-authenticated',
    page: 'FeedbackPage',
    viewKind: 'page',
    nav: ['sidebar', 'mobile-more'],
    navGroup: 'more',
  },
  {
    id: 'import',
    title: 'Import CSV',
    navLabel: 'Import',
    path: APP_PATHS.import,
    surface: 'app-authenticated',
    page: 'ImportPage',
    viewKind: 'page',
    nav: ['sidebar', 'mobile-more'],
    navGroup: 'more',
  },
  {
    id: 'calculators',
    title: 'Financial Calculators',
    navLabel: 'Calculators',
    path: APP_PATHS.calculators,
    surface: 'app-authenticated',
    page: 'CalculatorsPage',
    viewKind: 'page',
    nav: ['sidebar', 'mobile-more'],
    navGroup: 'more',
  },
  {
    id: 'learning',
    title: 'Financial Learning',
    navLabel: 'Learning',
    path: APP_PATHS.learning,
    surface: 'app-authenticated',
    page: 'LearningPage',
    viewKind: 'page',
    nav: ['sidebar', 'mobile-more'],
    navGroup: 'more',
    notes: 'Full-page learning center — micro-lessons and trivia XP.',
  },
  {
    id: 'admin',
    title: 'Admin Console',
    path: APP_PATHS.admin,
    surface: 'app-authenticated',
    page: 'AdminPage',
    viewKind: 'page',
    nav: ['sidebar', 'mobile-more'],
    navGroup: 'more',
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

/** VS 3.0 sidebar sections — derive nav from registry, not hardcoded Sidebar lists */
export const NAV_GROUP_ORDER: NavGroup[] = ['overview', 'money', 'plan', 'intelligence', 'more']

export const NAV_GROUP_LABELS: Record<NavGroup, string> = {
  overview: 'Overview',
  money: 'My Money',
  plan: 'Pro',
  intelligence: 'Intelligence',
  more: 'More',
  auth: 'Auth',
  billing: 'Billing',
  none: '',
}

export const routesByNavGroup = (group: NavGroup): RouteRegistryEntry[] =>
  APP_ROUTE_REGISTRY.filter(
    (e) =>
      e.navGroup === group
      && e.viewKind === 'page'
      && e.surface === 'app-authenticated'
      && e.nav.some((place) => place !== 'none'),
  )

export const ROUTED_APP_PATHS: AppPath[] = [
  APP_PATHS.overview,
  APP_PATHS.assets,
  APP_PATHS.ledger,
  APP_PATHS.budget,
  APP_PATHS.goals,
  APP_PATHS.fire,
  APP_PATHS.arthur,
  APP_PATHS.learning,
  APP_PATHS.feedback,
  APP_PATHS.import,
  APP_PATHS.calculators,
  APP_PATHS.settings,
  APP_PATHS.admin,
  APP_PATHS.billingSuccess,
  APP_PATHS.billingFailure,
  APP_PATHS.billingPending,
]
