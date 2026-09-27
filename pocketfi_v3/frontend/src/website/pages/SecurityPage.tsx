import React from 'react'
import { PUBLIC_PATHS } from '../../routing/paths'
import type { NavigateFn } from '../../routing/navigation'
import { AnchorLink, PublicHero, PublicSection } from '../components/PublicUi'
import { publicInsetCard } from '../publicPageClasses'

const BLOCKS = [
  {
    title: 'Account security',
    body: 'Authenticated access, session management, per-user authorization, and account isolation ensure your workspace is private to you.',
  },
  {
    title: 'Data protection',
    body: 'HTTPS/TLS in transit, controlled backend access, database access controls, and server-side secrets — payment keys never ship to the browser.',
  },
  {
    title: 'Financial data integrity',
    body: 'PocketFi uses structured financial records and validation controls designed to preserve consistency across transactions, balances, and calculations.',
  },
  {
    title: 'AI safety',
    body: 'Arthur provides planning and education assistance while financial state changes remain under application control and explicit user intent.',
  },
  {
    title: 'Payment security',
    body: 'Payment processing is handled through Razorpay. PocketFi does not store customers\' full card credentials.',
  },
  {
    title: 'Privacy controls',
    body: 'Consent toggles, data export, account deletion, and privacy requests are available from Settings inside the app.',
  },
]

export const SecurityPage: React.FC<{ navigate: NavigateFn }> = ({ navigate }) => (
  <>
    <PublicHero
      title="Security and privacy are foundational to PocketFi."
      subtitle="We design PocketFi to protect sensitive financial information at every layer."
    />
    <PublicSection title="Our security approach">
      <div className="grid gap-4 md:grid-cols-2">
        {BLOCKS.map((block) => (
          <article key={block.title} className={`${publicInsetCard} p-5`}>
            <h3 className="font-semibold pf-text">{block.title}</h3>
            <p className="mt-2 text-sm pf-text-muted leading-relaxed">{block.body}</p>
          </article>
        ))}
      </div>
      <p className="mt-8 text-sm pf-text-muted">
        <AnchorLink navigate={navigate} href={PUBLIC_PATHS.privacy}>
          Privacy Policy
        </AnchorLink>
        {' · '}
        <AnchorLink navigate={navigate} href={PUBLIC_PATHS.terms}>
          Terms & Conditions
        </AnchorLink>
      </p>
    </PublicSection>
  </>
)
