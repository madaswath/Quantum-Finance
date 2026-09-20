import React, { useEffect, useState } from 'react'
import { APP_PATHS } from '../../../routing/paths'
import { PublicLink as Link } from '../../../routing/PublicLink'
import type { NavigateFn } from '../../../routing/navigation'
import { fetchPublicLearnLesson } from '../../../services/publicLearnApi'
import { saveConversionIntent } from '../../../services/conversionIntent'
import { trackPublicAnalyticsEvent } from '../../../services/productAnalytics'

interface PublicLearnArticlePageProps {
  slug: string
  navigate: NavigateFn
}

export const PublicLearnArticlePage: React.FC<PublicLearnArticlePageProps> = ({ slug, navigate }) => {
  const [lesson, setLesson] = useState<any>(null)

  useEffect(() => {
    fetchPublicLearnLesson(slug).then(setLesson).catch(() => setLesson(null))
  }, [slug])

  if (!lesson) return <div className="p-10 text-slate-400">Loading article…</div>

  const toolPath = lesson.linked_tool_path || '/tools'
  const intent = lesson.signup_intent || 'goal'

  return (
    <article className="mx-auto max-w-3xl px-4 py-10 prose prose-invert">
      <p className="text-sm text-emerald-400">{lesson.category}</p>
      <h1 className="text-3xl font-bold text-white not-prose">{lesson.title}</h1>
      <p className="text-slate-300 not-prose">{lesson.summary}</p>
      <div className="mt-6 whitespace-pre-wrap text-slate-200 not-prose">{lesson.content_md}</div>
      <div className="mt-8 flex flex-wrap gap-3 not-prose">
        <Link
          href={toolPath}
          navigate={navigate}
          className="rounded-xl bg-emerald-500 px-4 py-2 text-sm font-bold text-[#052e1a]"
        >
          {lesson.conversion_cta || 'Open calculator'}
        </Link>
        <Link
          href={APP_PATHS.signup}
          navigate={navigate}
          onClick={() => {
            saveConversionIntent(intent, { source: 'learn', slug: lesson.slug })
            trackPublicAnalyticsEvent('tools_cta_clicked', { source: 'learn', slug: lesson.slug })
          }}
          className="rounded-xl border border-white/20 px-4 py-2 text-sm font-semibold text-white"
        >
          Create in PocketFi
        </Link>
      </div>
      <p className="mt-6 text-xs text-slate-500 not-prose">{lesson.disclaimer}</p>
    </article>
  )
}
