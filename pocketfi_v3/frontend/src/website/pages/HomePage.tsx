import React from 'react'
import { Brain, LineChart, Shield, Target, Wallet } from 'lucide-react'
import { APP_PATHS, PUBLIC_PATHS } from '../../routing/paths'
import type { NavigateFn } from '../../routing/navigation'
import {
  AnchorLink,
  FeatureCard,
  FinalCtaBand,
  PrimaryCta,
  PublicHero,
  PublicSection,
  SecondaryCta,
  SignInLink,
  TrustCard,
  PricingTeaserCard,
  FaqItem,
} from '../components/PublicUi'
import { HOME_FAQ_TEASER, HOW_IT_WORKS_STEPS, PRODUCT_PILLARS } from '../publicContent'
import { PLAN_SUMMARY } from '../publicPricing'
import { publicInsetCard } from '../publicPageClasses'

export const HomePage: React.FC<{ navigate: NavigateFn }> = ({ navigate }) => (
  <>
    <PublicHero
      eyebrow="PocketFi"
      title={
        <>
          Your money, clearly understood.
        </>
      }
      subtitle="PocketFi brings your spending, savings, assets, liabilities, goals and long-term financial plans into one intelligent personal finance workspace."
    >
      <div className="flex flex-wrap gap-3">
        <PrimaryCta navigate={navigate} />
        <SecondaryCta navigate={navigate} href={PUBLIC_PATHS.features} label="Explore Features" />
      </div>
      <div className="mt-6">
        <SignInLink navigate={navigate} />
      </div>
    </PublicHero>

    <PublicSection title="See your complete financial picture in one place.">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        {[
          { label: 'Net Worth', value: '₹XX,XX,XXX', icon: Wallet },
          { label: 'Assets', value: '₹XX,XX,XXX', icon: LineChart },
          { label: 'Liabilities', value: '₹XX,XX,XXX', icon: Target },
          { label: 'Monthly Cash Flow', value: '+₹XX,XXX', icon: LineChart },
          { label: 'Financial Health', value: 'XX / 100', icon: Shield },
        ].map((item) => (
          <div key={item.label} className={publicInsetCard}>
            <item.icon className="h-5 w-5 text-brand" />
            <p className="mt-3 text-xs pf-text-muted">{item.label}</p>
            <p className="text-lg font-bold pf-text tabular-nums">{item.value}</p>
          </div>
        ))}
      </div>
      <p className="mt-6 text-sm">
        <AnchorLink navigate={navigate} href={PUBLIC_PATHS.features}>
          Understand your financial health
        </AnchorLink>
      </p>
    </PublicSection>

    <PublicSection title="Track · Budget · Plan · Understand · Learn">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {PRODUCT_PILLARS.map((pillar) => (
          <FeatureCard key={pillar.title} title={pillar.title} description={pillar.tagline} items={[...pillar.items]} />
        ))}
        <article className="rounded-2xl border border-ai-border bg-ai-muted/30 p-5 sm:col-span-2 lg:col-span-1">
          <div className="flex items-start gap-3">
            <Brain className="h-6 w-6 shrink-0 text-[var(--pf-ai-muted)]" />
            <div>
              <h3 className="font-semibold text-[var(--pf-ai-text)]">Ask Arthur</h3>
              <p className="mt-2 text-sm pf-text-muted leading-relaxed">
                Arthur explains financial information, summarizes patterns, answers educational questions, and helps you
                explore planning scenarios — as an AI financial planning &amp; education assistant, not a regulated advisor.
              </p>
              <AnchorLink navigate={navigate} href={`${PUBLIC_PATHS.features}#intelligence`}>
                Meet Arthur
              </AnchorLink>
            </div>
          </div>
        </article>
      </div>
    </PublicSection>

    <PublicSection title="How PocketFi works">
      <ol className="grid gap-4 md:grid-cols-5">
        {HOW_IT_WORKS_STEPS.map((step) => (
          <li key={step.step} className={`${publicInsetCard} list-none`}>
            <p className="text-2xl font-bold text-brand">{step.step}</p>
            <h3 className="mt-2 font-semibold pf-text">{step.title}</h3>
            <p className="mt-2 text-sm pf-text-muted">{step.body}</p>
          </li>
        ))}
      </ol>
      <div className="mt-8">
        <PrimaryCta navigate={navigate} />
      </div>
    </PublicSection>

    <PublicSection title="Built around trust.">
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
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
      <div className="grid gap-4 md:grid-cols-3">
        <PricingTeaserCard name="Free" price={PLAN_SUMMARY.free.price} blurb={PLAN_SUMMARY.free.tagline} />
        <PricingTeaserCard name="Premium" price={`From ${PLAN_SUMMARY.premium.monthlyFrom}`} blurb={PLAN_SUMMARY.premium.tagline} />
        <PricingTeaserCard name="Pro" price={`From ${PLAN_SUMMARY.pro.monthlyFrom}`} blurb={PLAN_SUMMARY.pro.tagline} />
      </div>
      <div className="mt-6">
        <SecondaryCta navigate={navigate} href={PUBLIC_PATHS.pricing} label="View Plans & Pricing" />
      </div>
    </PublicSection>

    <PublicSection title="Common questions">
      <div className="grid gap-3 md:grid-cols-2">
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
