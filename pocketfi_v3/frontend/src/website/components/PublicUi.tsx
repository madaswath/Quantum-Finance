import React from 'react'
import { ArrowRight } from 'lucide-react'
import { PublicLink } from '../../routing/PublicLink'
import { APP_PATHS, PUBLIC_PATHS } from '../../routing/paths'
import type { NavigateFn } from '../../routing/navigation'
import { formatPublicCopy } from '../siteContext'

export const PublicSection = ({
  title,
  subtitle,
  children,
  id,
}: {
  title: string
  subtitle?: string
  children: React.ReactNode
  id?: string
}) => (
  <section id={id} className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
    <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl pf-text">{title}</h2>
    {subtitle && <p className="mt-2 max-w-3xl pf-text-muted leading-relaxed">{subtitle}</p>}
    <div className="mt-8">{children}</div>
  </section>
)

export const PublicHero = ({
  eyebrow,
  title,
  subtitle,
  children,
}: {
  eyebrow?: string
  title: React.ReactNode
  subtitle: string
  children?: React.ReactNode
}) => (
  <section className="mx-auto max-w-6xl px-4 pb-4 pt-12 sm:px-6 sm:pt-16">
    {eyebrow && <p className="text-sm font-medium uppercase tracking-wider text-brand">{eyebrow}</p>}
    <h1 className="mt-3 max-w-4xl text-4xl font-semibold tracking-tight pf-text sm:text-5xl">{title}</h1>
    <p className="mt-5 max-w-3xl text-lg pf-text-muted leading-relaxed">{subtitle}</p>
    {children && <div className="mt-8">{children}</div>}
  </section>
)

export const PrimaryCta = ({
  navigate,
  label = 'Start Using PocketFi',
}: {
  navigate: NavigateFn
  label?: string
}) => (
  <PublicLink
    href={APP_PATHS.signup}
    navigate={navigate}
    className="inline-flex items-center gap-2 rounded-xl bg-brand px-5 py-3 text-sm font-semibold text-brand-900 hover:bg-brand-hover transition-colors"
  >
    {label} <ArrowRight className="h-4 w-4" />
  </PublicLink>
)

export const SecondaryCta = ({
  navigate,
  href,
  label,
}: {
  navigate: NavigateFn
  href: string
  label: string
}) => (
  <PublicLink
    href={href}
    navigate={navigate}
    className="inline-flex items-center gap-2 rounded-xl border border-border-subtle px-5 py-3 text-sm font-medium pf-text-secondary hover:bg-surface-muted transition-colors"
  >
    {label}
  </PublicLink>
)

export const SignInLink = ({ navigate }: { navigate: NavigateFn }) => (
  <p className="text-sm pf-text-muted">
    Already have an account?{' '}
    <PublicLink href={APP_PATHS.login} navigate={navigate} className="font-medium text-brand hover:text-brand-hover">
      Sign in
    </PublicLink>
  </p>
)

export const FeatureCard = ({
  title,
  description,
  items,
}: {
  title: string
  description: string
  items?: string[]
}) => (
  <article className="rounded-2xl border border-border-subtle bg-surface-muted/40 p-5 h-full">
    <h3 className="font-semibold text-brand-300">{title}</h3>
    <p className="mt-2 text-sm pf-text-muted leading-relaxed">{description}</p>
    {items && items.length > 0 && (
      <ul className="mt-4 space-y-1.5 text-sm pf-text-secondary">
        {items.map((item) => (
          <li key={item}>• {item}</li>
        ))}
      </ul>
    )}
  </article>
)

export const TrustCard = ({
  title,
  body,
  href,
  navigate,
  linkLabel,
}: {
  title: string
  body: string
  href?: string
  navigate?: NavigateFn
  linkLabel?: string
}) => (
  <article className="rounded-2xl border border-border-subtle p-5">
    <h3 className="font-semibold pf-text">{title}</h3>
    <p className="mt-2 text-sm pf-text-muted leading-relaxed">{body}</p>
    {href && navigate && linkLabel && (
      <PublicLink href={href} navigate={navigate} className="mt-3 inline-block text-sm font-medium text-brand hover:text-brand-hover">
        {linkLabel} →
      </PublicLink>
    )}
  </article>
)

export const FaqItem = ({ question, answer }: { question: string; answer: React.ReactNode }) => (
  <article className="rounded-xl border border-border-subtle p-5">
    <h3 className="font-semibold pf-text">{question}</h3>
    <div className="mt-2 text-sm pf-text-muted leading-relaxed">{answer}</div>
  </article>
)

export const LegalSectionList = ({
  sections,
}: {
  sections: ReadonlyArray<{ heading: string; paragraphs: readonly string[] }>
}) => (
  <div className="mx-auto max-w-3xl space-y-8 px-4 py-14 sm:px-6">
    {sections.map((section) => (
      <section key={section.heading}>
        <h2 className="text-lg font-semibold pf-text">{section.heading}</h2>
        <div className="mt-3 space-y-3 text-sm pf-text-muted leading-relaxed">
          {section.paragraphs.map((p) => (
            <p key={p.slice(0, 48)}>{formatPublicCopy(p)}</p>
          ))}
        </div>
      </section>
    ))}
  </div>
)

export const FinalCtaBand = ({ navigate }: { navigate: NavigateFn }) => (
  <section className="border-t border-border-subtle bg-brand-muted/30">
    <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 text-center">
      <h2 className="text-2xl font-semibold sm:text-3xl pf-text">Take control of your financial picture.</h2>
      <p className="mx-auto mt-3 max-w-2xl pf-text-muted">
        Start understanding where you are, where you&apos;re going, and what you can do next.
      </p>
      <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
        <PrimaryCta navigate={navigate} />
        <SecondaryCta navigate={navigate} href={APP_PATHS.login} label="Sign In" />
      </div>
    </div>
  </section>
)

export const PricingTeaserCard = ({
  name,
  price,
  blurb,
}: {
  name: string
  price: string
  blurb: string
}) => (
  <article className="rounded-2xl border border-border-subtle p-5 text-left">
    <h3 className="font-semibold pf-text">{name}</h3>
    <p className="mt-1 text-2xl font-semibold text-brand">{price}</p>
    <p className="mt-2 text-sm pf-text-muted">{blurb}</p>
  </article>
)

export const AnchorLink = ({
  navigate,
  href,
  children,
}: {
  navigate: NavigateFn
  href: string
  children: React.ReactNode
}) => (
  <PublicLink href={href} navigate={navigate} className="font-medium text-brand hover:text-brand-hover">
    {children}
  </PublicLink>
)

/** Internal public links only — never deep-link unauthenticated users into /app feature routes. */
export const featureExploreLink = (navigate: NavigateFn, anchor?: string) =>
  `${PUBLIC_PATHS.features}${anchor ? `#${anchor}` : ''}`
