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
    <h2 className="text-2xl font-bold tracking-tight sm:text-3xl text-slate-100">{title}</h2>
    {subtitle && <p className="mt-2 max-w-3xl text-slate-400 leading-relaxed">{subtitle}</p>}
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
    {eyebrow && <p className="text-sm font-semibold uppercase tracking-wider text-emerald-400">{eyebrow}</p>}
    <h1 className="mt-3 max-w-4xl text-4xl font-bold tracking-tight text-slate-50 sm:text-5xl">{title}</h1>
    <p className="mt-5 max-w-3xl text-lg text-slate-400 leading-relaxed">{subtitle}</p>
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
    className="inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-5 py-3 text-sm font-bold text-[#052e1a] hover:bg-emerald-400 transition-colors"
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
    className="inline-flex items-center gap-2 rounded-xl border border-white/15 px-5 py-3 text-sm font-semibold text-slate-200 hover:bg-white/5 transition-colors"
  >
    {label}
  </PublicLink>
)

export const SignInLink = ({ navigate }: { navigate: NavigateFn }) => (
  <p className="text-sm text-slate-500">
    Already have an account?{' '}
    <PublicLink href={APP_PATHS.login} navigate={navigate} className="font-semibold text-emerald-400 hover:text-emerald-300">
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
  <article className="rounded-2xl border border-white/10 bg-white/[0.02] p-5 h-full">
    <h3 className="font-bold text-emerald-300">{title}</h3>
    <p className="mt-2 text-sm text-slate-400 leading-relaxed">{description}</p>
    {items && items.length > 0 && (
      <ul className="mt-4 space-y-1.5 text-sm text-slate-300">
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
  <article className="rounded-2xl border border-white/10 p-5">
    <h3 className="font-bold text-slate-100">{title}</h3>
    <p className="mt-2 text-sm text-slate-400 leading-relaxed">{body}</p>
    {href && navigate && linkLabel && (
      <PublicLink href={href} navigate={navigate} className="mt-3 inline-block text-sm font-semibold text-emerald-400 hover:text-emerald-300">
        {linkLabel} →
      </PublicLink>
    )}
  </article>
)

export const FaqItem = ({ question, answer }: { question: string; answer: React.ReactNode }) => (
  <article className="rounded-xl border border-white/10 p-5">
    <h3 className="font-bold text-slate-100">{question}</h3>
    <div className="mt-2 text-sm text-slate-400 leading-relaxed">{answer}</div>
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
        <h2 className="text-lg font-bold text-slate-100">{section.heading}</h2>
        <div className="mt-3 space-y-3 text-sm text-slate-400 leading-relaxed">
          {section.paragraphs.map((p) => (
            <p key={p.slice(0, 48)}>{formatPublicCopy(p)}</p>
          ))}
        </div>
      </section>
    ))}
  </div>
)

export const FinalCtaBand = ({ navigate }: { navigate: NavigateFn }) => (
  <section className="border-t border-white/10 bg-emerald-500/5">
    <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 text-center">
      <h2 className="text-2xl font-bold sm:text-3xl">Take control of your financial picture.</h2>
      <p className="mx-auto mt-3 max-w-2xl text-slate-400">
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
  <article className="rounded-2xl border border-white/10 p-5 text-left">
    <h3 className="font-bold text-slate-100">{name}</h3>
    <p className="mt-1 text-2xl font-bold text-emerald-400">{price}</p>
    <p className="mt-2 text-sm text-slate-400">{blurb}</p>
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
  <PublicLink href={href} navigate={navigate} className="font-semibold text-emerald-400 hover:text-emerald-300">
    {children}
  </PublicLink>
)

/** Internal public links only — never deep-link unauthenticated users into /app feature routes. */
export const featureExploreLink = (navigate: NavigateFn, anchor?: string) =>
  `${PUBLIC_PATHS.features}${anchor ? `#${anchor}` : ''}`
