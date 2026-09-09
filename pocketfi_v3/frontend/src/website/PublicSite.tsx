import React from 'react'
import { ArrowRight, Brain, LineChart, Shield, Sparkles, Target, Wallet } from 'lucide-react'
import { APP_PATHS, PUBLIC_PATHS } from '../routing/paths'
import type { NavigateFn } from '../routing/navigation'
import { PublicLink } from '../routing/PublicLink'
import { PRICING_OPTIONS, PRO_BENEFITS, WEALTH_BENEFITS } from '../core/billing/featureMeta'
import { PublicLayout } from './PublicLayout'

const CTA = ({ navigate }: { navigate: NavigateFn }) => (
  <div className="flex flex-wrap gap-3">
    <PublicLink
      href={APP_PATHS.signup}
      navigate={navigate}
      className="inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-5 py-3 text-sm font-bold text-[#052e1a] hover:bg-emerald-400"
    >
      Start Using PocketFi <ArrowRight className="h-4 w-4" />
    </PublicLink>
    <PublicLink
      href={PUBLIC_PATHS.features}
      navigate={navigate}
      className="inline-flex items-center gap-2 rounded-xl border border-white/15 px-5 py-3 text-sm font-semibold text-slate-200 hover:bg-white/5"
    >
      Explore Features
    </PublicLink>
  </div>
)

const Section = ({
  title,
  children,
  subtitle,
}: {
  title: string
  subtitle?: string
  children: React.ReactNode
}) => (
  <section className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
    <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">{title}</h2>
    {subtitle && <p className="mt-2 max-w-2xl text-slate-400">{subtitle}</p>}
    <div className="mt-8">{children}</div>
  </section>
)

const HomePage = ({ navigate }: { navigate: NavigateFn }) => (
  <>
    <section className="mx-auto max-w-6xl px-4 pb-8 pt-12 sm:px-6 sm:pt-16">
      <div className="grid gap-10 lg:grid-cols-2 lg:items-center">
        <div>
          <p className="text-sm font-semibold uppercase tracking-wider text-emerald-400">PocketFi</p>
          <h1 className="mt-3 text-4xl font-bold tracking-tight sm:text-5xl">
            Understand your money.
            <span className="block text-slate-300">Build wealth with confidence.</span>
          </h1>
          <p className="mt-5 max-w-xl text-lg text-slate-400 leading-relaxed">
            One intelligent workspace for tracking, budgeting, planning, and understanding your finances — with Arthur,
            your AI financial planning and education assistant.
          </p>
          <div className="mt-8">
            <CTA navigate={navigate} />
          </div>
          <p className="mt-6 text-sm text-slate-500">
            Already have an account?{' '}
            <PublicLink href={APP_PATHS.login} navigate={navigate} className="font-semibold text-emerald-400 hover:text-emerald-300">
              Sign In
            </PublicLink>
          </p>
        </div>
        <div className="rounded-2xl border border-white/10 bg-gradient-to-br from-emerald-500/10 via-transparent to-violet-500/10 p-6">
          <div className="grid grid-cols-2 gap-3">
            {[
              { label: 'Net worth', value: '₹42.8L', icon: Wallet },
              { label: 'Monthly surplus', value: '₹38,200', icon: LineChart },
              { label: 'FIRE progress', value: '34%', icon: Target },
              { label: 'Arthur credits', value: '100/mo', icon: Brain },
            ].map((item) => (
              <div key={item.label} className="rounded-xl border border-white/10 bg-black/30 p-4">
                <item.icon className="h-5 w-5 text-emerald-400" />
                <p className="mt-3 text-xs text-slate-400">{item.label}</p>
                <p className="text-lg font-bold">{item.value}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>

    <Section title="Track · Plan · Understand · Learn" subtitle="Built around how Indians actually manage money.">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[
          { title: 'Track', body: 'Accounts, transactions, categories, CSV/SMS imports, and cash flow visibility.' },
          { title: 'Plan', body: 'Budgets, goals, debt, savings, FIRE planning, and scenario exploration.' },
          { title: 'Understand', body: 'Net worth, portfolio, liabilities, health score, and monthly reviews.' },
          { title: 'Learn', body: 'Daily money quest, trivia XP, learning center, and educational guidance.' },
        ].map((card) => (
          <article key={card.title} className="rounded-2xl border border-white/10 bg-white/[0.02] p-5">
            <h3 className="font-bold text-emerald-400">{card.title}</h3>
            <p className="mt-2 text-sm text-slate-400 leading-relaxed">{card.body}</p>
          </article>
        ))}
      </div>
    </Section>

    <Section title="Ask Arthur" subtitle="AI financial planning & education assistant — not regulated investment advice.">
      <div className="rounded-2xl border border-violet-500/20 bg-violet-500/5 p-6 sm:p-8">
        <div className="flex items-start gap-4">
          <Sparkles className="h-8 w-8 shrink-0 text-violet-300" />
          <div>
            <p className="text-slate-300 leading-relaxed">
              Arthur helps explain your financial information, explore what-if scenarios, and provide educational
              guidance grounded in your PocketFi data.
            </p>
            <PublicLink href={APP_PATHS.signup} navigate={navigate} className="mt-4 inline-flex text-sm font-bold text-violet-300 hover:text-violet-200">
              Try PocketFi with Arthur →
            </PublicLink>
          </div>
        </div>
      </div>
    </Section>
  </>
)

const FeaturesPage = () => (
  <Section title="Everything in one financial workspace" subtitle="From daily tracking to long-term FIRE planning.">
    <div className="grid gap-4 md:grid-cols-2">
      {[
        ['Ledger & accounts', 'Manual accounts, CSV imports, categories, and reconciliation workflows.'],
        ['Budget & goals', '503020 budgeting, goal tracking, debt payoff, and savings plans.'],
        ['Portfolio & FIRE', 'Holdings, net worth, Monte Carlo FIRE, and investment allocation views.'],
        ['Arthur AI', 'Structured responses, quota-aware credits, and scenario planning for Premium & Pro.'],
        ['Engagement', 'Daily check-in, trivia, XP, quests, and learning center for better habits.'],
        ['Privacy-first', 'Your data stays yours — insights for you, not sold to third parties.'],
      ].map(([title, body]) => (
        <article key={title} className="rounded-2xl border border-white/10 p-5">
          <h3 className="font-bold">{title}</h3>
          <p className="mt-2 text-sm text-slate-400">{body}</p>
        </article>
      ))}
    </div>
  </Section>
)

const PricingPage = ({ navigate }: { navigate: NavigateFn }) => {
  const premiumPlans = PRICING_OPTIONS.filter((p) => p.tier === 'premium')
  const proPlans = PRICING_OPTIONS.filter((p) => p.tier === 'pro')

  return (
    <Section title="Start free. Upgrade when you need more." subtitle="Prices in INR. Verified on the server at checkout.">
      <div className="grid gap-6 lg:grid-cols-3">
        <article className="rounded-2xl border border-white/10 p-6">
          <h3 className="text-lg font-bold">Free</h3>
          <p className="mt-2 text-3xl font-bold">₹0</p>
          <ul className="mt-4 space-y-2 text-sm text-slate-400">
            <li>✓ Ledger & budget basics</li>
            <li>✓ Daily quest & trivia</li>
            <li>✓ Limited Arthur chats</li>
          </ul>
          <PublicLink href={APP_PATHS.signup} navigate={navigate} className="mt-6 inline-flex w-full justify-center rounded-xl border border-white/15 py-2.5 text-sm font-bold hover:bg-white/5">
            Start free
          </PublicLink>
        </article>

        <article className="rounded-2xl border border-emerald-500/30 bg-emerald-500/5 p-6">
          <h3 className="text-lg font-bold text-emerald-300">Premium</h3>
          <p className="mt-2 text-sm text-slate-400">From {premiumPlans[0]?.price}{premiumPlans[0]?.cycle}</p>
          <ul className="mt-4 space-y-1 text-sm text-slate-300">
            {WEALTH_BENEFITS.slice(0, 5).map((b) => (
              <li key={b}>✓ {b}</li>
            ))}
          </ul>
          <div className="mt-4 grid grid-cols-2 gap-2 text-xs text-slate-400">
            {premiumPlans.map((p) => (
              <span key={p.id} className="rounded-lg bg-black/20 px-2 py-1">{p.label}: {p.price}{p.cycle}</span>
            ))}
          </div>
          <PublicLink href={APP_PATHS.signup} navigate={navigate} className="mt-6 inline-flex w-full justify-center rounded-xl bg-emerald-500 py-2.5 text-sm font-bold text-[#052e1a]">
            Upgrade in app
          </PublicLink>
        </article>

        <article className="rounded-2xl border border-violet-500/30 bg-violet-500/5 p-6">
          <h3 className="text-lg font-bold text-violet-300">Pro</h3>
          <p className="mt-2 text-sm text-slate-400">From {proPlans[0]?.price}{proPlans[0]?.cycle}</p>
          <ul className="mt-4 space-y-1 text-sm text-slate-300">
            {PRO_BENEFITS.slice(0, 5).map((b) => (
              <li key={b}>✓ {b}</li>
            ))}
          </ul>
          <div className="mt-4 grid grid-cols-2 gap-2 text-xs text-slate-400">
            {proPlans.map((p) => (
              <span key={p.id} className="rounded-lg bg-black/20 px-2 py-1">{p.label}: {p.price}{p.cycle}</span>
            ))}
          </div>
          <PublicLink href={APP_PATHS.signup} navigate={navigate} className="mt-6 inline-flex w-full justify-center rounded-xl bg-violet-500 py-2.5 text-sm font-bold text-white">
            Go Pro in app
          </PublicLink>
        </article>
      </div>
    </Section>
  )
}

const SecurityPage = () => (
  <Section title="Security & privacy" subtitle="Built for sensitive financial data.">
    <div className="grid gap-4 md:grid-cols-2">
      {[
        ['Encryption in transit', 'HTTPS everywhere with modern TLS on pocketfi.in.'],
        ['Session security', 'JWT-based API auth with Clerk SSO support.'],
        ['Data minimization', 'Insights use your activity — not sold to third parties.'],
        ['DPDP-aware controls', 'Export, consent, and account deletion flows in Settings.'],
      ].map(([title, body]) => (
        <article key={title} className="flex gap-3 rounded-2xl border border-white/10 p-5">
          <Shield className="h-5 w-5 shrink-0 text-emerald-400" />
          <div>
            <h3 className="font-bold">{title}</h3>
            <p className="mt-1 text-sm text-slate-400">{body}</p>
          </div>
        </article>
      ))}
    </div>
  </Section>
)

const AboutPage = () => (
  <Section title="About PocketFi">
    <p className="max-w-3xl text-slate-300 leading-relaxed">
      PocketFi is a personal finance management and financial planning platform that helps you understand your cash
      flow, budgets, goals, assets, liabilities, and long-term financial scenarios. We combine structured product
      workflows with Arthur, an AI financial planning and education assistant.
    </p>
    <p className="mt-4 max-w-3xl text-sm text-slate-500 leading-relaxed">
      PocketFi does not provide regulated investment, tax, legal, or financial advisory services. Information and
      scenarios are for educational and informational purposes only.
    </p>
  </Section>
)

const ContactPage = () => (
  <Section title="Contact">
    <div className="rounded-2xl border border-white/10 p-6 max-w-xl">
      <p className="text-slate-300">Support & general enquiries:</p>
      <a href="mailto:support@pocketfi.in" className="mt-2 inline-block text-lg font-bold text-emerald-400 hover:text-emerald-300">
        support@pocketfi.in
      </a>
      <p className="mt-4 text-sm text-slate-500">We typically respond within 1–2 business days.</p>
    </div>
  </Section>
)

const FaqPage = () => (
  <Section title="Frequently asked questions">
    <div className="space-y-4 max-w-3xl">
      {[
        ['Is PocketFi free?', 'Yes. Core tracking and budgeting are free. Premium and Pro unlock advanced planning and Arthur credits.'],
        ['Where is the app?', 'Sign up at pocketfi.in/app — you can install PocketFi as a PWA from inside the app.'],
        ['How do payments work?', 'Upgrades use Razorpay checkout. Your plan activates after server confirmation — not just the browser redirect.'],
        ['Can I cancel?', 'Yes. Manage subscription in Settings → PocketFi Wealth. See our cancellation and refund policies.'],
      ].map(([q, a]) => (
        <article key={q} className="rounded-xl border border-white/10 p-5">
          <h3 className="font-bold">{q}</h3>
          <p className="mt-2 text-sm text-slate-400">{a}</p>
        </article>
      ))}
    </div>
  </Section>
)

const LegalPage = ({ title, body }: { title: string; body: readonly string[] }) => (
  <Section title={title}>
    <div className="prose prose-invert max-w-3xl space-y-4 text-sm text-slate-400 leading-relaxed">
      {body.map((paragraph) => (
        <p key={paragraph.slice(0, 40)}>{paragraph}</p>
      ))}
    </div>
  </Section>
)

const LEGAL = {
  terms: {
    title: 'Terms & Conditions',
    body: [
      'By using PocketFi you agree to these terms. PocketFi provides personal finance management and educational tools — not regulated investment, tax, legal, or financial advisory services.',
      'You are responsible for the accuracy of data you enter and for decisions you make. Subscription fees are billed according to the plan selected at checkout.',
      'We may update these terms; continued use after changes constitutes acceptance. Contact support@pocketfi.in for questions.',
    ],
  },
  privacy: {
    title: 'Privacy Policy',
    body: [
      'PocketFi processes account, transaction, and usage data to provide the service and personalized insights. We do not sell your personal financial data to third parties.',
      'Authentication may use Clerk; payments use Razorpay. You can export data and request account deletion from Settings.',
      'For privacy requests contact support@pocketfi.in.',
    ],
  },
  refund: {
    title: 'Refund Policy',
    body: [
      'Subscription refunds are handled case-by-case for billing errors or duplicate charges reported within 7 days of payment.',
      'Contact support@pocketfi.in with your registered email and Razorpay payment ID. Approved refunds are processed to the original payment method within 5–10 business days.',
    ],
  },
  cancellation: {
    title: 'Cancellation Policy',
    body: [
      'You may cancel renewal at any time from Settings → PocketFi Wealth → Subscription. Cancellation stops future charges; access continues until the end of the paid period unless cancelled immediately (where supported).',
      'Founding member lifetime plans follow separate terms shown at purchase.',
    ],
  },
} as const

interface PublicSiteProps {
  pathname: string
  navigate: NavigateFn
}

export const PublicSite: React.FC<PublicSiteProps> = ({ pathname, navigate }) => {
  let content: React.ReactNode

  switch (pathname) {
    case PUBLIC_PATHS.home:
      content = <HomePage navigate={navigate} />
      break
    case PUBLIC_PATHS.features:
      content = <FeaturesPage />
      break
    case PUBLIC_PATHS.pricing:
      content = <PricingPage navigate={navigate} />
      break
    case PUBLIC_PATHS.security:
      content = <SecurityPage />
      break
    case PUBLIC_PATHS.about:
      content = <AboutPage />
      break
    case PUBLIC_PATHS.contact:
      content = <ContactPage />
      break
    case PUBLIC_PATHS.faq:
      content = <FaqPage />
      break
    case PUBLIC_PATHS.terms:
      content = <LegalPage {...LEGAL.terms} />
      break
    case PUBLIC_PATHS.privacy:
      content = <LegalPage {...LEGAL.privacy} />
      break
    case PUBLIC_PATHS.refundPolicy:
      content = <LegalPage {...LEGAL.refund} />
      break
    case PUBLIC_PATHS.cancellationPolicy:
      content = <LegalPage {...LEGAL.cancellation} />
      break
    default:
      content = (
        <Section title="Page not found">
          <PublicLink href={PUBLIC_PATHS.home} navigate={navigate} className="text-emerald-400 font-semibold">
            ← Back to home
          </PublicLink>
        </Section>
      )
  }

  return <PublicLayout>{content}</PublicLayout>
}
