import React from 'react'
import type { NavigateFn } from '../../routing/navigation'
import { AnchorLink, FaqItem, PublicHero, PublicSection } from '../components/PublicUi'
import { FAQ_SECTIONS } from '../publicContent'

export const FaqPage: React.FC<{ navigate: NavigateFn }> = ({ navigate }) => (
  <>
    <PublicHero title="Frequently asked questions" subtitle="Organized answers about PocketFi, your data, plans, and Arthur AI." />
    {FAQ_SECTIONS.map((section) => (
      <PublicSection key={section.title} title={section.title}>
        <div className="space-y-3">
          {section.items.map((item) => (
            <FaqItem
              key={item.q}
              question={item.q}
              answer={
                <>
                  {item.a}
                  {'link' in item && item.link && (
                    <>
                      {' '}
                      <AnchorLink navigate={navigate} href={item.link}>
                        {item.linkLabel}
                      </AnchorLink>
                    </>
                  )}
                </>
              }
            />
          ))}
        </div>
      </PublicSection>
    ))}
  </>
)
