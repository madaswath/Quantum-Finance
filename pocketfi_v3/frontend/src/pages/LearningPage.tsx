import React, { useState } from 'react'
import { LearningCenterContent } from '../components/learning/LearningCenterContent'

const TABS = ['Challenges', 'Topics', 'Posts', 'Newsletter'] as const

export const LearningPage: React.FC = () => {
  const [tab, setTab] = useState<(typeof TABS)[number]>('Challenges')
  return (
    <div className="mobile-page max-w-6xl mx-auto pb-8 space-y-4 font-sans">
      <div>
        <h1 className="text-lg font-extrabold pf-text">Learn</h1>
        <p className="text-xs pf-text-muted mt-0.5">Challenges, topics, and financial education</p>
      </div>
      <div className="flex flex-wrap gap-2 border-b border-border-subtle pb-2">
        {TABS.map((name) => (
          <button
            key={name}
            type="button"
            onClick={() => setTab(name)}
            className={`px-3 py-2 rounded-xl text-xs font-bold min-h-[44px] transition-all ${
              tab === name ? 'bg-brand text-brand-fg shadow-sm' : 'bg-surface-muted pf-text-muted hover:pf-text'
            }`}
          >
            {name}
          </button>
        ))}
      </div>
      {tab === 'Challenges' ? <LearningCenterContent /> : null}
      {tab === 'Topics' ? <p className="text-sm pf-text-muted">More financial topics will be added in a later release.</p> : null}
      {tab === 'Posts' ? <p className="text-sm pf-text-muted">Blogs and community posts will be added in a later release.</p> : null}
      {tab === 'Newsletter' ? <p className="text-sm pf-text-muted">Daily financial news will be added in a later release.</p> : null}
    </div>
  )
}
