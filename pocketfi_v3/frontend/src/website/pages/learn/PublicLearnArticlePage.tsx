import React, { useEffect, useState } from 'react'
import { APP_PATHS } from '../../../routing/paths'
import { PublicLink as Link } from '../../../routing/PublicLink'
import type { NavigateFn } from '../../../routing/navigation'
import { fetchPublicLearnLesson } from '../../../services/publicLearnApi'
import { saveConversionIntent } from '../../../services/conversionIntent'
import { trackPublicAnalyticsEvent } from '../../../services/productAnalytics'
import { publicCalcButton } from '../../publicPageClasses'

interface PublicLearnArticlePageProps {
  slug: string
  navigate: NavigateFn
}

export const PublicLearnArticlePage: React.FC<PublicLearnArticlePageProps> = ({ slug, navigate }) => {
  const [lesson, setLesson] = useState<any>(null)

  useEffect(() => {
    fetchPublicLearnLesson(slug).then(setLesson).catch(() => setLesson(null))
  }, [slug])

  if (!lesson) return <div className="p-10 pf-text-muted">Loading article…</div>

  const toolPath = lesson.linked_tool_path || '/tools'
  const intent = lesson.signup_intent || 'goal'

  return (
    <article className="mx-auto max-w-3xl px-4 py-10 prose prose-invert prose-headings:pf-text prose-p:pf-text-secondary">
      <p className="text-sm text-brand not-prose">{lesson.category}</p>
      <h1 className="text-3xl font-semibold pf-text not-prose">{lesson.title}</h1>
      <p className="pf-text-secondary not-prose">{lesson.summary}</p>
      <div className="mt-6 whitespace-pre-wrap pf-text-secondary not-prose">{lesson.content_md}</div>
      <div className="mt-8 flex flex-wrap gap-3 not-prose">
        <Link href={toolPath} navigate={navigate} className={publicCalcButton}>
          {lesson.conversion_cta || 'Open calculator'}
        </Link>
        <Link
          href={APP_PATHS.signup}
          navigate={navigate}
          onClick={() => {
            saveConversionIntent(intent, { source: 'learn', slug: lesson.slug })
            trackPublicAnalyticsEvent('tools_cta_clicked', { source: 'learn', slug: lesson.slug })
          }}
          className="rounded-xl border border-border-subtle px-4 py-2.5 text-sm font-medium pf-text-secondary hover:bg-surface-muted"
        >
          Create your plan in PocketFi
        </Link>
      </div>
      <p className="mt-6 text-xs pf-text-muted not-prose">{lesson.disclaimer}</p>
    </article>
  )
}
