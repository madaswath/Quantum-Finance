import { PUBLIC_PATHS, PUBLIC_TOOL_PATHS } from '../routing/paths'
import { getSiteOrigin } from './siteContext'

export const PUBLIC_PAGE_SEO: Record<string, { title: string; description: string }> = {
  [PUBLIC_PATHS.home]: {
    title: 'PocketFi — Personal Finance Management & Planning',
    description:
      'Track spending, budget smarter, plan goals, and understand your complete financial picture with PocketFi.',
  },
  [PUBLIC_PATHS.features]: {
    title: 'PocketFi Features — Track, Budget & Plan Your Money',
    description: 'Explore PocketFi ledger, budgeting, goals, FIRE planning, portfolio tracking, and Arthur AI.',
  },
  [PUBLIC_PATHS.pricing]: {
    title: 'PocketFi Pricing — Plans for Personal Finance',
    description: 'Free and Pro plans with transparent INR pricing. Start free and upgrade when you need more.',
  },
  [PUBLIC_PATHS.security]: {
    title: 'PocketFi Security & Privacy',
    description: 'How PocketFi protects your account, financial data, payments, and AI-assisted features.',
  },
  [PUBLIC_PATHS.about]: {
    title: 'About PocketFi',
    description: 'Why PocketFi exists and how we help Indians understand and plan their personal finances.',
  },
  [PUBLIC_PATHS.contact]: {
    title: 'Contact PocketFi',
    description: 'Reach PocketFi support for account, billing, technical, and privacy questions.',
  },
  [PUBLIC_PATHS.faq]: {
    title: 'PocketFi FAQ',
    description: 'Answers about PocketFi features, subscriptions, Arthur AI, security, and data.',
  },
  [PUBLIC_PATHS.terms]: {
    title: 'PocketFi Terms & Conditions',
    description: 'Terms governing use of the PocketFi personal finance platform.',
  },
  [PUBLIC_PATHS.privacy]: {
    title: 'PocketFi Privacy Policy',
    description: 'How PocketFi collects, uses, and protects your personal and financial information.',
  },
  [PUBLIC_PATHS.refundPolicy]: {
    title: 'PocketFi Refund Policy',
    description: 'Refund eligibility and process for PocketFi subscription payments.',
  },
  [PUBLIC_PATHS.cancellationPolicy]: {
    title: 'PocketFi Cancellation Policy',
    description: 'How to cancel your PocketFi subscription and what happens after cancellation.',
  },
  [PUBLIC_PATHS.tools]: {
    title: 'Free Financial Calculators — PocketFi Tools',
    description: 'FIRE, SIP, and financial health calculators powered by PocketFi’s backend engines.',
  },
  [PUBLIC_TOOL_PATHS.fire]: {
    title: 'FIRE Calculator India — PocketFi',
    description: 'Calculate your Financial Independence number, timeline, and required monthly investment.',
  },
  [PUBLIC_TOOL_PATHS.sip]: {
    title: 'SIP Calculator — PocketFi',
    description: 'Project mutual fund SIP wealth with compounding returns.',
  },
  [PUBLIC_TOOL_PATHS.stepUpSip]: {
    title: 'Step-up SIP Calculator — PocketFi',
    description: 'See how raising a monthly SIP each year changes the corpus.',
  },
  [PUBLIC_TOOL_PATHS.goal]: {
    title: 'Goal Calculator — PocketFi',
    description: 'Monthly SIP needed for an inflation-adjusted goal.',
  },
  [PUBLIC_TOOL_PATHS.emi]: {
    title: 'EMI Calculator — PocketFi',
    description: 'Loan EMI, total interest, and the balance left each year.',
  },
  [PUBLIC_TOOL_PATHS.netWorth]: {
    title: 'Net Worth Calculator — PocketFi',
    description: 'Add what you own and what you owe.',
  },
  [PUBLIC_TOOL_PATHS.emergencyFund]: {
    title: 'Emergency Fund Calculator — PocketFi',
    description: 'Months of spending a cash buffer should cover.',
  },
  [PUBLIC_TOOL_PATHS.assetAllocation]: {
    title: 'Asset Allocation Calculator — PocketFi',
    description: 'A starting mix of equity, debt, and gold from age and risk.',
  },
  [PUBLIC_TOOL_PATHS.retirement]: {
    title: 'Retirement Calculator — PocketFi',
    description: 'Corpus needed by the age you plan to stop working.',
  },
  [PUBLIC_PATHS.learn]: {
    title: 'PocketFi Learn — Personal Finance Guides',
    description: 'Articles on FIRE, budgeting, and investing with linked calculators and in-app goals.',
  },
  [PUBLIC_TOOL_PATHS.health]: {
    title: 'Financial Health Check — PocketFi',
    description: 'Quick savings, emergency fund, and debt health snapshot.',
  },
  notFound: {
    title: 'Page Not Found — PocketFi',
    description: 'The page you requested could not be found.',
  },
}

export function applyPublicPageSeo(pathname: string): void {
  const meta = PUBLIC_PAGE_SEO[pathname] || PUBLIC_PAGE_SEO.notFound
  document.title = meta.title
  let desc = document.querySelector('meta[name="description"]')
  if (!desc) {
    desc = document.createElement('meta')
    desc.setAttribute('name', 'description')
    document.head.appendChild(desc)
  }
  desc.setAttribute('content', meta.description)

  const origin = getSiteOrigin()
  if (origin) {
    const canonicalUrl = `${origin}${pathname}`
    let canonical = document.querySelector('link[rel="canonical"]')
    if (!canonical) {
      canonical = document.createElement('link')
      canonical.setAttribute('rel', 'canonical')
      document.head.appendChild(canonical)
    }
    canonical.setAttribute('href', canonicalUrl)
  }
}
