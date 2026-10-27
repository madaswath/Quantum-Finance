import React from 'react'
import { PublicLink } from '../../routing/PublicLink'
import { APP_PATHS, PUBLIC_PATHS } from '../../routing/paths'
import type { NavigateFn } from '../../routing/navigation'
import { publicPageTitle, publicSectionTitle } from '../publicPageClasses'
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
  <section id={id} className="mx-auto max-w-5xl px-5 py-12 sm:px-8 sm:py-16">
    <h2 className={publicSectionTitle}>{title}</h2>
    {subtitle && <p className="mt-3 max-w-2xl text-base pf-text-secondary leading-relaxed">{subtitle}</p>}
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
  <section className="mx-auto max-w-5xl px-5 pb-6 pt-16 sm:px-8 sm:pt-24">
    {eyebrow && <p className="text-xs font-semibold uppercase tracking-[0.18em] text-brand">{eyebrow}</p>}
    <h1 className={`${eyebrow ? 'mt-4' : ''} max-w-4xl ${publicPageTitle}`}>{title}</h1>
    <p className="mt-6 max-w-xl text-lg leading-relaxed pf-text-secondary">{subtitle}</p>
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
    className="inline-flex items-center rounded-full bg-brand px-5 py-3 text-sm font-semibold text-brand-900 hover:bg-brand-hover"
  >
    {label}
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
    className="inline-flex items-center rounded-full border border-border-strong px-5 py-3 text-sm font-semibold pf-text hover:border-brand hover:text-brand"
  >
    {label}
  </PublicLink>
)

export const SignInLink = ({ navigate }: { navigate: NavigateFn }) => (
  <p className="text-sm pf-text-muted">
    Already have an account?{' '}
    <PublicLink href={APP_PATHS.login} navigate={navigate} className="font-medium text-brand hover:underline">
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
  <article className="rounded-2xl border border-border-subtle bg-surface p-5">
    <h3 className="text-lg font-semibold pf-text">{title}</h3>
    <p className="mt-2 max-w-xl text-sm leading-relaxed pf-text-secondary">{description}</p>
    {items && items.length > 0 && (
      <p className="mt-3 text-sm pf-text-muted">{items.join('  ·  ')}</p>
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
  <article className="rounded-2xl border border-border-subtle bg-surface p-5">
    <h3 className="text-base font-semibold pf-text">{title}</h3>
    <p className="mt-2 text-sm leading-relaxed pf-text-secondary">{body}</p>
    {href && navigate && linkLabel && (
      <PublicLink href={href} navigate={navigate} className="mt-3 inline-block text-sm font-medium text-brand hover:underline">
        {linkLabel}
      </PublicLink>
    )}
  </article>
)

export const FaqItem = ({ question, answer }: { question: string; answer: React.ReactNode }) => (
  <article className="border-t border-border-subtle py-5">
    <h3 className="font-medium pf-text">{question}</h3>
    <div className="mt-2 max-w-2xl text-sm leading-relaxed pf-text-secondary">{answer}</div>
  </article>
)

export const LegalSectionList = ({
  sections,
}: {
  sections: ReadonlyArray<{ heading: string; paragraphs: readonly string[] }>
}) => (
  <div className="mx-auto max-w-3xl px-5 py-16 sm:px-8">
    {sections.map((section) => (
      <section key={section.heading} className="border-t border-border-subtle py-6">
        <h2 className="text-lg font-semibold pf-text">{section.heading}</h2>
        <div className="mt-3 space-y-3 text-sm leading-relaxed pf-text-secondary">
          {section.paragraphs.map((paragraph) => (
            <p key={paragraph.slice(0, 48)}>{formatPublicCopy(paragraph)}</p>
          ))}
        </div>
      </section>
    ))}
  </div>
)

export const FinalCtaBand = ({ navigate }: { navigate: NavigateFn }) => (
  <section className="border-t border-border-subtle">
    <div className="mx-auto max-w-5xl px-5 py-16 sm:px-8">
      <h2 className="max-w-xl text-3xl font-semibold tracking-tight pf-text sm:text-4xl">Take control of your financial picture.</h2>
      <p className="mt-4 max-w-md pf-text-secondary">
        Start with where you are. The plan comes after the picture is clear.
      </p>
      <div className="mt-8 flex flex-wrap items-center gap-6">
        <PrimaryCta navigate={navigate} />
        <SecondaryCta navigate={navigate} href={APP_PATHS.login} label="Sign in" />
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
  <article className="rounded-2xl border border-border-subtle bg-surface p-5">
    <h3 className="text-sm font-semibold uppercase tracking-[0.14em] pf-text-muted">{name}</h3>
    <p className="mt-2 text-4xl font-semibold tabular-nums pf-text">{price}</p>
    <p className="mt-2 text-sm pf-text-secondary">{blurb}</p>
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
  <PublicLink href={href} navigate={navigate} className="font-medium text-brand hover:underline">
    {children}
  </PublicLink>
)

/** Internal public links only — never deep-link unauthenticated users into /app feature routes. */
export const featureExploreLink = (_navigate: NavigateFn, anchor?: string) =>
  `${PUBLIC_PATHS.features}${anchor ? `#${anchor}` : ''}`
