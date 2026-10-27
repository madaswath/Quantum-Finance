import React from 'react'
import { APP_PATHS, PUBLIC_PATHS } from '../../routing/paths'
import type { NavigateFn } from '../../routing/navigation'
import { AnchorLink, FinalCtaBand, PrimaryCta, PublicHero, PublicSection } from '../components/PublicUi'
import { PLAN_FEATURE_MATRIX, PLAN_SUMMARY, cellLabel } from '../publicPricing'

export const PricingPage: React.FC<{ navigate: NavigateFn }> = ({ navigate }) => (
  <>
    <PublicHero
      title="Choose the PocketFi plan that fits your financial journey."
      subtitle="Prices in INR. Amounts shown here match checkout on the server and Razorpay."
    />

    <PublicSection title="Plans">
      <div className="grid gap-6 lg:grid-cols-2 max-w-3xl">
        {(['free', 'pro'] as const).map((key) => {
          const plan = PLAN_SUMMARY[key]
          return (
            <article
              key={key}
              className={`rounded-2xl border p-6 ${key === 'pro' ? 'border-brand bg-surface' : 'border-border-subtle bg-surface'}`}
            >
              <h3 className="text-sm font-semibold uppercase tracking-[0.14em] pf-text-muted">{plan.name}</h3>
              <p className="mt-2 text-4xl font-semibold tabular-nums pf-text">{key === 'free' ? plan.price : plan.monthlyFrom}</p>
              <p className="mt-1 text-sm pf-text-muted">{plan.tagline}</p>
              {key === 'free' && (
                <p className="mt-3 text-xs leading-relaxed pf-text-secondary">
                  First week: 5 statement uploads, a budget from take-home, the FIRE number, 2 goals, and up to 2 more when 100 credit points fill.
                </p>
              )}
              {key === 'pro' && (
                <ul className="mt-4 space-y-1 text-xs pf-text-muted">
                  <li>{PLAN_SUMMARY.pro.quarterly}</li>
                  <li>{PLAN_SUMMARY.pro.semiannual}</li>
                  <li>{PLAN_SUMMARY.pro.annual}</li>
                </ul>
              )}
              <div className="mt-6">
                <PrimaryCta navigate={navigate} label={key === 'free' ? 'Start free' : `Get ${plan.name}`} />
              </div>
            </article>
          )
        })}
      </div>
    </PublicSection>

    <PublicSection title="Feature comparison">
      <div className="overflow-x-auto border-t border-border-subtle">
        <table className="min-w-full text-left text-sm">
          <thead>
            <tr className="border-b border-border-subtle pf-text-muted">
              <th className="p-3 font-semibold">Feature</th>
              <th className="p-3 font-semibold">Free</th>
              <th className="p-3 font-semibold">Pro</th>
            </tr>
          </thead>
          <tbody>
            {PLAN_FEATURE_MATRIX.map((row) => (
              <tr key={row.label} className="border-b border-border-subtle">
                <td className="p-3 pf-text-secondary">{row.label}</td>
                <td className="p-3 pf-text-muted">{cellLabel(row.free)}</td>
                <td className="p-3 pf-text-muted">{cellLabel(row.pro)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </PublicSection>

    <PublicSection title="Billing & policies">
      <ul className="space-y-3 text-sm pf-text-muted max-w-3xl">
        <li>
          <strong className="pf-text-secondary">Billing frequency:</strong> Pro supports monthly, quarterly,
          half-year, and yearly billing cycles selected at checkout.
        </li>
        <li>
          <strong className="pf-text-secondary">Renewals:</strong> Your subscription renews according to the billing
          frequency selected at checkout unless cancelled before renewal.
        </li>
        <li>
          <strong className="pf-text-secondary">Cancellation:</strong>{' '}
          <AnchorLink navigate={navigate} href={PUBLIC_PATHS.cancellationPolicy}>
            Cancellation Policy
          </AnchorLink>
        </li>
        <li>
          <strong className="pf-text-secondary">Refunds:</strong>{' '}
          <AnchorLink navigate={navigate} href={PUBLIC_PATHS.refundPolicy}>
            Refund Policy
          </AnchorLink>
        </li>
        <li>
          <strong className="pf-text-secondary">Questions:</strong>{' '}
          <AnchorLink navigate={navigate} href={PUBLIC_PATHS.faq}>
            FAQ
          </AnchorLink>
        </li>
      </ul>
      <p className="mt-6 text-sm pf-text-muted">
        Manage an active subscription inside the app:{' '}
        <a href={APP_PATHS.settings} className="text-brand font-medium hover:text-brand-hover">
          Settings → PocketFi Pro
        </a>
      </p>
    </PublicSection>

    <FinalCtaBand navigate={navigate} />
  </>
)
