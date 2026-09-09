import React from 'react'
import { APP_PATHS, PUBLIC_PATHS } from '../../routing/paths'
import type { NavigateFn } from '../../routing/navigation'
import { AnchorLink, LegalSectionList, PrimaryCta, PublicHero, PublicSection, SecondaryCta } from '../components/PublicUi'
import {
  CANCELLATION_SECTIONS,
  PRIVACY_SECTIONS,
  REFUND_SECTIONS,
  TERMS_SECTIONS,
} from '../publicContent'

export const TermsPage = () => (
  <>
    <PublicHero title="Terms & Conditions" subtitle="Have legal counsel review final language before production launch." />
    <LegalSectionList sections={TERMS_SECTIONS} />
  </>
)

export const PrivacyPage = () => (
  <>
    <PublicHero title="Privacy Policy" subtitle="How PocketFi collects, uses, and protects your information." />
    <LegalSectionList sections={PRIVACY_SECTIONS} />
  </>
)

export const RefundPolicyPage = () => (
  <>
    <PublicHero title="Refund Policy" subtitle="Subscription refund eligibility and process." />
    <LegalSectionList sections={REFUND_SECTIONS} />
  </>
)

export const CancellationPolicyPage: React.FC<{ navigate: NavigateFn }> = ({ navigate }) => (
  <>
    <PublicHero title="Cancellation Policy" subtitle="How to cancel your PocketFi subscription and what happens next." />
    <LegalSectionList sections={CANCELLATION_SECTIONS} />
    <PublicSection title="Manage your subscription">
      <p className="text-sm text-slate-400 max-w-2xl">
        Signed-in users can manage billing from{' '}
        <a href={APP_PATHS.settings} className="text-emerald-400 font-semibold">
          Settings → PocketFi Wealth
        </a>
        . Payment confirmation pages live at{' '}
        <a href={APP_PATHS.billingSuccess} className="text-emerald-400 font-semibold">
          /app/billing/success
        </a>
        .
      </p>
      <div className="mt-4">
        <SecondaryCta navigate={navigate} href={APP_PATHS.login} label="Sign In to Manage Subscription" />
      </div>
    </PublicSection>
  </>
)

export const NotFoundPage: React.FC<{ navigate: NavigateFn }> = ({ navigate }) => (
  <section className="mx-auto max-w-xl px-4 py-24 sm:px-6 text-center">
    <h1 className="text-3xl font-bold">We couldn&apos;t find that page.</h1>
    <p className="mt-3 text-slate-400">
      The page you&apos;re looking for may have moved or the address may be incorrect.
    </p>
    <div className="mt-8 flex flex-wrap justify-center gap-3">
      <SecondaryCta navigate={navigate} href={PUBLIC_PATHS.home} label="Go to PocketFi" />
      <SecondaryCta navigate={navigate} href={PUBLIC_PATHS.features} label="Explore Features" />
      <SecondaryCta navigate={navigate} href={APP_PATHS.login} label="Sign In" />
    </div>
  </section>
)

export const ServerErrorPage: React.FC<{ navigate: NavigateFn; onRetry?: () => void }> = ({ navigate, onRetry }) => (
  <section className="mx-auto max-w-xl px-4 py-24 sm:px-6 text-center">
    <h1 className="text-3xl font-bold">Something went wrong.</h1>
    <p className="mt-3 text-slate-400">Please try again. If the problem persists, contact support.</p>
    <div className="mt-8 flex flex-wrap justify-center gap-3">
      {onRetry && (
        <button type="button" onClick={onRetry} className="rounded-xl border border-white/15 px-5 py-3 text-sm font-semibold">
          Try Again
        </button>
      )}
      <PrimaryCta navigate={navigate} label="Go to PocketFi" />
      <SecondaryCta navigate={navigate} href={PUBLIC_PATHS.contact} label="Contact Support" />
    </div>
  </section>
)

export const OfflinePage: React.FC<{ onRetry?: () => void }> = ({ onRetry }) => (
  <div className="border-b border-amber-500/30 bg-amber-500/10 px-4 py-3 text-center text-sm text-amber-100">
    You&apos;re offline. Some PocketFi website features may be unavailable until your connection is restored.{' '}
    {onRetry && (
      <button type="button" onClick={onRetry} className="font-bold underline">
        Try Again
      </button>
    )}
  </div>
)
