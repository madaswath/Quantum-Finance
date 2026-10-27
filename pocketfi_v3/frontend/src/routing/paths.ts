/** Canonical URL paths for the public marketing site and /app application. */

export const APP_BASE = '/app'

export const PUBLIC_PATHS = {
  home: '/',
  pricing: '/pricing',
  features: '/features',
  security: '/security',
  about: '/about',
  contact: '/contact',
  faq: '/faq',
  terms: '/terms',
  privacy: '/privacy',
  refundPolicy: '/refund-policy',
  cancellationPolicy: '/cancellation-policy',
  tools: '/tools',
  learn: '/learn',
} as const

export const PUBLIC_TOOL_PATHS = {
  hub: '/tools',
  fire: '/tools/fire-calculator',
  sip: '/tools/sip-calculator',
  stepUpSip: '/tools/step-up-sip-calculator',
  health: '/tools/financial-health-check',
  goal: '/tools/goal-calculator',
  emi: '/tools/emi-calculator',
  netWorth: '/tools/net-worth-calculator',
  emergencyFund: '/tools/emergency-fund-calculator',
  assetAllocation: '/tools/asset-allocation-calculator',
  retirement: '/tools/retirement-calculator',
} as const

export const PUBLIC_LEARN_PATHS = {
  hub: '/learn',
  articlePrefix: '/learn/',
} as const

export type PublicPath = (typeof PUBLIC_PATHS)[keyof typeof PUBLIC_PATHS]

export const APP_PATHS = {
  root: '/app',
  login: '/app/login',
  signup: '/app/signup',
  ssoCallback: '/app/sso/callback',
  overview: '/app/overview',
  assets: '/app/assets',
  ledger: '/app/ledger',
  budget: '/app/budget',
  goals: '/app/goals',
  fire: '/app/fire',
  settings: '/app/settings',
  feedback: '/app/feedback',
  import: '/app/import',
  calculators: '/app/calculators',
  arthur: '/app/arthur',
  learning: '/app/learning',
  admin: '/app/admin',
  billingSuccess: '/app/billing/success',
  billingFailure: '/app/billing/failure',
  billingPending: '/app/billing/pending',
} as const

export type AppPath = (typeof APP_PATHS)[keyof typeof APP_PATHS]

/** Map legacy pre-/app routes to canonical /app paths. */
export const LEGACY_APP_REDIRECTS: Record<string, string> = {
  '/sso-callback': APP_PATHS.ssoCallback,
  '/login': APP_PATHS.login,
  '/signup': APP_PATHS.signup,
  '/overview': APP_PATHS.overview,
  '/assets': APP_PATHS.assets,
  '/ledger': APP_PATHS.ledger,
  '/budget': APP_PATHS.budget,
  '/goals': APP_PATHS.goals,
  '/fire': APP_PATHS.fire,
  '/settings': APP_PATHS.settings,
  '/feedback': APP_PATHS.feedback,
  '/import': APP_PATHS.import,
  '/calculators': APP_PATHS.calculators,
  '/arthur': APP_PATHS.arthur,
  '/learning': APP_PATHS.learning,
  '/admin': APP_PATHS.admin,
  '/billing/success': APP_PATHS.billingSuccess,
  '/billing/failure': APP_PATHS.billingFailure,
  '/billing/pending': APP_PATHS.billingPending,
}

const PUBLIC_PATH_SET = new Set<string>([
  ...Object.values(PUBLIC_PATHS),
  ...Object.values(PUBLIC_TOOL_PATHS),
])

export function isPublicPath(pathname: string): boolean {
  if (PUBLIC_PATH_SET.has(pathname)) return true
  return pathname.startsWith('/tools/') || pathname.startsWith('/learn/')
}

export function isAppPath(pathname: string): boolean {
  return pathname === APP_BASE || pathname.startsWith(`${APP_BASE}/`)
}

/** Normalize pathname and apply legacy redirects for old app URLs. */
export function normalizePathname(pathname: string): string {
  const trimmed = pathname.replace(/\/+$/, '') || '/'
  const legacy = LEGACY_APP_REDIRECTS[trimmed]
  if (legacy) return legacy
  if (trimmed === APP_BASE) return APP_PATHS.root
  return trimmed
}

/** Resolve backend or relative engagement routes into /app/* paths. */
export function resolveAppRoute(route: string): string {
  if (!route) return APP_PATHS.overview
  if (route.startsWith(`${APP_BASE}/`) || route === APP_BASE) return route
  if (route.startsWith('/')) return `${APP_BASE}${route}`
  return `${APP_BASE}/${route}`
}

export const DEFAULT_AUTHENTICATED_PATH = APP_PATHS.overview
export const DEFAULT_UNAUTHENTICATED_PATH = APP_PATHS.login
