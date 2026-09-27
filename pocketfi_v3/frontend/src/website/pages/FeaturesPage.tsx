import React from 'react'
import { APP_PATHS } from '../../routing/paths'
import type { NavigateFn } from '../../routing/navigation'
import { FinalCtaBand, PrimaryCta, PublicHero, PublicSection } from '../components/PublicUi'
import { FEATURE_GROUPS } from '../publicContent'
import { publicInsetCard } from '../publicPageClasses'

export const FeaturesPage: React.FC<{ navigate: NavigateFn }> = ({ navigate }) => (
  <>
    <PublicHero
      title="Everything you need to understand and plan your money."
      subtitle="PocketFi combines tracking, budgeting, goals, wealth views, learning, and Arthur AI in one workspace."
    >
      <PrimaryCta navigate={navigate} />
    </PublicHero>

    {FEATURE_GROUPS.map((group) => (
      <PublicSection key={group.id} id={group.id} title={group.title}>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {group.items.map((item) => (
            <article key={item} className={`${publicInsetCard} text-sm pf-text-secondary`}>
              ✓ {item}
            </article>
          ))}
        </div>
      </PublicSection>
    ))}

    <PublicSection title="Ready to get started?" subtitle="Create your account to use these features inside PocketFi.">
      <PrimaryCta navigate={navigate} label="Start Using PocketFi" />
      <p className="mt-4 text-sm pf-text-muted">
        Already using PocketFi?{' '}
        <a href={APP_PATHS.login} className="text-brand font-medium hover:text-brand-hover">
          Sign in
        </a>
      </p>
    </PublicSection>

    <FinalCtaBand navigate={navigate} />
  </>
)
