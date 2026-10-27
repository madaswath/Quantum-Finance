import React from 'react'
import { APP_PATHS, PUBLIC_PATHS } from '../../routing/paths'
import type { NavigateFn } from '../../routing/navigation'
import {
  AnchorLink,
  FeatureCard,
  FinalCtaBand,
  PrimaryCta,
  PublicSection,
  SecondaryCta,
  SignInLink,
  TrustCard,
  PricingTeaserCard,
  FaqItem,
} from '../components/PublicUi'
import { HOME_FAQ_TEASER, HOW_IT_WORKS_STEPS, PRODUCT_PILLARS } from '../publicContent'
import { PLAN_SUMMARY } from '../publicPricing'

const SAMPLE_ROWS = [
  { label: 'Assets', value: '₹50,00,000' },
  { label: 'Liabilities', value: '₹12,00,000' },
  { label: 'Monthly cash flow', value: '+₹40,000' },
  { label: 'Financial health', value: '80 / 100' },
]

export const HomePage: React.FC<{ navigate: NavigateFn }> = ({ navigate }) => (
  <>
    <section className="mx-auto grid max-w-5xl items-center gap-10 px-5 pb-4 pt-12 sm:px-8 sm:pt-16 lg:grid-cols-[1.05fr_0.95fr]">
      <div>
        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-brand">PocketFi</p>
        <h1 className="mt-3 max-w-xl text-4xl font-semibold leading-[1.08] tracking-tight pf-text sm:text-5xl">
          Your money, in one place.
        </h1>
        <p className="mt-5 max-w-xl text-lg leading-relaxed pf-text-secondary">
          PocketFi brings your spending, savings, assets, liabilities, goals and long-term financial plans into one personal finance app.
        </p>
        <div className="mt-8 flex flex-wrap gap-3">
          <PrimaryCta navigate={navigate} label="Start free" />
          <SecondaryCta navigate={navigate} href={PUBLIC_PATHS.features} label="See the product" />
        </div>
        <div className="mt-6">
          <SignInLink navigate={navigate} />
        </div>
      </div>
      <aside className="pf-balance-card" aria-label="Sample household">
        <p className="text-[11px] font-semibold uppercase tracking-[0.16em] pf-balance-muted">Sample household · Net worth</p>
        <p className="mt-3 text-4xl font-semibold tabular-nums sm:text-5xl">₹38,00,000</p>
        <dl className="mt-6">
          {SAMPLE_ROWS.map((item) => (
            <div key={item.label} className="flex items-baseline justify-between gap-4 border-t border-white/15 py-3">
              <dt className="text-sm pf-balance-muted">{item.label}</dt>
              <dd className="text-base font-semibold tabular-nums">{item.value}</dd>
            </div>
          ))}
        </dl>
        <p className="mt-2 text-xs pf-balance-muted">Illustrative figures, not a live account.</p>
        <ol className="mt-4 space-y-2 text-sm">
          <li>1. One statement uploaded</li>
          <li>2. Money left this month after the budget and EMI</li>
          <li>3. A retirement target built from that budget</li>
        </ol>
      </aside>
    </section>

    <PublicSection title="What PocketFi does" subtitle="Track, budget, plan, understand, and learn in one workspace.">
      <div className="grid gap-4 md:grid-cols-2">
        {PRODUCT_PILLARS.map((pillar) => (
          <FeatureCard key={pillar.title} title={pillar.title} description={pillar.tagline} items={[...pillar.items]} />
        ))}
        <article className="rounded-2xl border border-border-subtle bg-surface p-5">
          <h3 className="text-lg font-semibold pf-text">Ask Arthur</h3>
          <p className="mt-2 text-sm leading-relaxed pf-text-secondary">
            Arthur explains your numbers and walks through planning questions. He does not give regulated advice, and he does not move money.
          </p>
          <p className="mt-3">
            <AnchorLink navigate={navigate} href={`${PUBLIC_PATHS.features}#learn`}>
              Meet Arthur
            </AnchorLink>
          </p>
        </article>
      </div>
    </PublicSection>

    <PublicSection title="How PocketFi works">
      <ol className="grid gap-4 md:grid-cols-2">
        {HOW_IT_WORKS_STEPS.map((step) => (
          <li key={step.step} className="grid grid-cols-[3rem_1fr] gap-4 rounded-2xl border border-border-subtle bg-surface p-5">
            <p className="text-xl font-semibold text-brand">{step.step}</p>
            <div>
              <h3 className="font-medium pf-text">{step.title}</h3>
              <p className="mt-1 text-sm pf-text-secondary">{step.body}</p>
            </div>
          </li>
        ))}
      </ol>
      <div className="mt-8">
        <PrimaryCta navigate={navigate} />
      </div>
    </PublicSection>

    <PublicSection title="Built around trust.">
      <div className="grid gap-4 md:grid-cols-2">
        <TrustCard title="Your data" body="Your financial information belongs to you." />
        <TrustCard title="Security" body="PocketFi is designed with authentication, authorization, encrypted transport, and controlled data access." />
        <TrustCard title="Privacy" body="Understand what information is collected, why it is used, and how you can manage your data." href={PUBLIC_PATHS.privacy} navigate={navigate} linkLabel="Privacy Policy" />
        <TrustCard title="Control" body="Financial actions require clear user intent. AI does not independently move money or modify financial records." />
        <TrustCard title="Transparency" body="Calculations and AI explanations distinguish facts, assumptions, and educational guidance." href={PUBLIC_PATHS.security} navigate={navigate} linkLabel="Learn about security" />
      </div>
    </PublicSection>

    <PublicSection title="PocketFi wherever you manage your money." subtitle={`Install PocketFi on your phone for a focused app-like experience. The installed PWA opens at ${APP_PATHS.root}/ — not the marketing homepage.`}>
      <div className="flex flex-wrap gap-3">
        <SecondaryCta navigate={navigate} href={APP_PATHS.root} label="Open PocketFi" />
        <p className="self-center text-sm pf-text-muted">Install from your browser while using the app.</p>
      </div>
    </PublicSection>

    <PublicSection title="Start free. Upgrade when you need more.">
      <div className="grid gap-4 md:grid-cols-2 max-w-3xl">
        <PricingTeaserCard name="Free" price={PLAN_SUMMARY.free.price} blurb={PLAN_SUMMARY.free.tagline} />
        <PricingTeaserCard name="Pro" price={`From ${PLAN_SUMMARY.pro.monthlyFrom}`} blurb={PLAN_SUMMARY.pro.tagline} />
      </div>
      <div className="mt-6">
        <SecondaryCta navigate={navigate} href={PUBLIC_PATHS.pricing} label="View Plans & Pricing" />
      </div>
    </PublicSection>

    <PublicSection title="Common questions">
      <div>
        {HOME_FAQ_TEASER.map((item) => (
          <FaqItem key={item.q} question={item.q} answer={item.a} />
        ))}
      </div>
      <div className="mt-6">
        <SecondaryCta navigate={navigate} href={PUBLIC_PATHS.faq} label="View All FAQs" />
      </div>
    </PublicSection>

    <FinalCtaBand navigate={navigate} />
  </>
)
