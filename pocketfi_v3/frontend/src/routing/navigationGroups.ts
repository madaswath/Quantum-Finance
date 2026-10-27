import {
  ArrowUpDown,
  BookOpen,
  Calculator,
  LifeBuoy,
  Upload,
  LayoutDashboard,
  PieChart,
  Settings,
  ShieldCheck,
  Sliders,
  Sparkles,
  Target,
  type LucideIcon,
} from 'lucide-react'
import { APP_PATHS } from './paths'
import {
  NAV_GROUP_LABELS,
  NAV_GROUP_ORDER,
  routesByNavGroup,
  type NavGroup,
  type RouteRegistryEntry,
} from './routeRegistry'

export type NavLinkItem = {
  id: string
  label: string
  path: string
  icon: LucideIcon
  adminOnly?: boolean
  premiumGated?: boolean
  action?: never
}

const ICON_BY_ID: Record<string, LucideIcon> = {
  dashboard: LayoutDashboard,
  ledger: ArrowUpDown,
  portfolio: PieChart,
  budget: Sliders,
  goals: Target,
  arthur: Sparkles,
  learning: BookOpen,
  feedback: LifeBuoy,
  import: Upload,
  calculators: Calculator,
  settings: Settings,
  admin: ShieldCheck,
}

export function registryItemToNavLink(entry: RouteRegistryEntry): NavLinkItem {
  return {
    id: entry.id,
    label: entry.navLabel || entry.title.split('/')[0].trim(),
    path: entry.path as string,
    icon: ICON_BY_ID[entry.id] || LayoutDashboard,
    adminOnly: entry.adminOnly,
    premiumGated: entry.premiumGated,
  }
}

export function getGroupedNavLinks(isAdmin: boolean): { group: NavGroup; label: string; items: NavLinkItem[] }[] {
  const groups = NAV_GROUP_ORDER.filter((g) => ['overview', 'money', 'plan', 'intelligence', 'more'].includes(g))

  return groups
    .map((group) => {
      const items = routesByNavGroup(group).map(registryItemToNavLink)
      return { group, label: NAV_GROUP_LABELS[group], items: items.filter((i) => !i.adminOnly || isAdmin) }
    })
    .filter((g) => g.items.length > 0)
}

/** VS 3.0 mobile More sheet — includes items not in bottom bar */
export function getMobileMoreLinks(isAdmin: boolean): NavLinkItem[] {
  const pathsInBar = new Set<string>([APP_PATHS.overview, APP_PATHS.ledger, APP_PATHS.goals])
  const all: NavLinkItem[] = []

  for (const group of ['money', 'plan', 'intelligence', 'more'] as NavGroup[]) {
    let items = routesByNavGroup(group).map(registryItemToNavLink)
    if (group === 'intelligence') {
      items = [
        ...items.filter((i) => i.id !== 'arthur'),
        { id: 'arthur', label: 'Arthur', path: APP_PATHS.arthur, icon: Sparkles },
        {
          id: 'analytics',
          label: 'Analytics',
          path: APP_PATHS.overview,
          icon: PieChart,
        },
      ]
    }
    all.push(...items)
  }

  return all.filter((i) => !pathsInBar.has(i.path) && (!i.adminOnly || isAdmin))
}
