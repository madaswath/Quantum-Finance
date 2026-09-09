import React from 'react'
import type { NavigateFn } from '../../routing/navigation'
import { PublicHero, PublicSection } from '../components/PublicUi'

const PHILOSOPHY = [
  'Trust before intelligence',
  'Clarity before complexity',
  'User control',
  'Transparent calculations',
  'Privacy by design',
  'Progressive disclosure',
  'Actionable financial understanding',
]

export const AboutPage: React.FC<{ navigate: NavigateFn }> = () => (
  <>
    <PublicHero
      title="PocketFi is built to make personal finance easier to understand."
      subtitle="We help you bring your financial picture together, understand it, plan around it, and build better habits."
    />
    <PublicSection title="The problem">
      <p className="max-w-3xl text-slate-400 leading-relaxed">
        Financial information is fragmented across bank accounts, cards, investment accounts, loans, spreadsheets, apps,
        and statements. PocketFi unifies the picture so you can act with clarity.
      </p>
    </PublicSection>
    <PublicSection title="The PocketFi approach">
      <p className="max-w-3xl text-slate-400 leading-relaxed">
        Bring the financial picture together, understand it, plan around it, and build better financial habits — with
        structured product workflows and Arthur, our AI financial planning and education assistant.
      </p>
    </PublicSection>
    <PublicSection title="Product philosophy">
      <ul className="grid gap-2 sm:grid-cols-2 max-w-3xl">
        {PHILOSOPHY.map((item) => (
          <li key={item} className="rounded-lg border border-white/10 px-4 py-3 text-sm text-slate-300">
            {item}
          </li>
        ))}
      </ul>
    </PublicSection>
    <PublicSection title="What PocketFi is">
      <p className="max-w-3xl text-slate-400 leading-relaxed">
        A personal finance management, planning, and financial education platform.
      </p>
    </PublicSection>
    <PublicSection title="What PocketFi isn't">
      <p className="max-w-3xl text-slate-400 leading-relaxed">
        PocketFi is not a bank, broker, lender, insurance provider, or regulated investment advisory service. Information
        and scenarios are for educational and informational purposes only.
      </p>
    </PublicSection>
  </>
)
