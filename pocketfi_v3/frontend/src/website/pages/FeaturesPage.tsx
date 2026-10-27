import React from 'react'
import type { NavigateFn } from '../../routing/navigation'
import { FinalCtaBand, PrimaryCta, PublicHero, PublicSection } from '../components/PublicUi'
import { FEATURE_GROUPS } from '../publicContent'

export const FeaturesPage: React.FC<{ navigate: NavigateFn }> = ({ navigate }) => (
  <>
    <PublicHero
      title="Five ways PocketFi holds your money."
      subtitle="Track what comes in and goes out. Budget it. Plan ahead. Understand the whole picture. Learn as you go."
    >
      <PrimaryCta navigate={navigate} />
    </PublicHero>

    <PublicSection title="What is included">
      <div className="grid gap-4 md:grid-cols-2">
        {FEATURE_GROUPS.map((group) => (
          <article id={group.id} key={group.id} className="rounded-2xl border border-border-subtle bg-surface p-5">
            <h3 className="text-xl font-semibold pf-text">{group.title}</h3>
            <p className="mt-3 max-w-2xl text-sm leading-relaxed pf-text-secondary">{group.items.join('  ·  ')}</p>
          </article>
        ))}
      </div>
    </PublicSection>

    <FinalCtaBand navigate={navigate} />
  </>
)
