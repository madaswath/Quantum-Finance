import React from 'react'
import { PUBLIC_TOOL_PATHS } from '../../../routing/paths'
import { PublicLink as Link } from '../../../routing/PublicLink'
import type { NavigateFn } from '../../../routing/navigation'
import { publicPageTitle, publicToolLinkCard } from '../../publicPageClasses'

const TOOLS = [
  { href: PUBLIC_TOOL_PATHS.fire, title: 'FIRE Calculator', blurb: 'Retirement corpus and timeline using PocketFi’s FIRE engine.' },
  { href: PUBLIC_TOOL_PATHS.retirement, title: 'Retirement Calculator', blurb: 'Same FIRE engine with retirement-focused defaults.' },
  { href: PUBLIC_TOOL_PATHS.sip, title: 'SIP Calculator', blurb: 'Project wealth from monthly SIPs with compounding.' },
  { href: PUBLIC_TOOL_PATHS.stepUpSip, title: 'Step-up SIP', blurb: 'Model annual SIP increases.' },
  { href: PUBLIC_TOOL_PATHS.goal, title: 'Goal Calculator', blurb: 'Monthly SIP for inflation-adjusted goals.' },
  { href: PUBLIC_TOOL_PATHS.emi, title: 'EMI Calculator', blurb: 'Loan EMI and total interest.' },
  { href: PUBLIC_TOOL_PATHS.emergencyFund, title: 'Emergency Fund', blurb: 'Target liquid safety net size.' },
  { href: PUBLIC_TOOL_PATHS.netWorth, title: 'Net Worth', blurb: 'Assets minus liabilities.' },
  { href: PUBLIC_TOOL_PATHS.assetAllocation, title: 'Asset Allocation', blurb: 'Age and risk-based allocation guide.' },
  { href: PUBLIC_TOOL_PATHS.health, title: 'Financial Health Check', blurb: 'Quick score on savings, emergency fund, and debt.' },
] as const

interface ToolsHubPageProps {
  navigate: NavigateFn
}

export const ToolsHubPage: React.FC<ToolsHubPageProps> = ({ navigate }) => (
  <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6">
    <h1 className={publicPageTitle}>Free financial tools</h1>
    <p className="mt-3 max-w-2xl pf-text-secondary">
      Same calculation engines as PocketFi — built for SEO, sharing, and signup conversion.
    </p>
    <div className="mt-10 grid gap-4 sm:grid-cols-2">
      {TOOLS.map((tool) => (
        <Link key={tool.href} href={tool.href} navigate={navigate} className={publicToolLinkCard}>
          <h2 className="text-lg font-semibold pf-text">{tool.title}</h2>
          <p className="mt-2 text-sm pf-text-muted">{tool.blurb}</p>
        </Link>
      ))}
    </div>
  </div>
)
