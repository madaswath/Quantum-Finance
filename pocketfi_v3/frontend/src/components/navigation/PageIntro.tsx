import React from 'react'

export const PageIntro: React.FC<{ title: string; subtitle?: string }> = ({ title, subtitle }) => (
  <header className="pf-page-title">
    <h1 className="text-lg font-semibold pf-text">{title}</h1>
    {subtitle ? <p className="mt-0.5 text-sm pf-text-muted">{subtitle}</p> : null}
  </header>
)
