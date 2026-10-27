import React, { useEffect, useState } from 'react'
import { fetchPublicLearnLessons } from '../../../services/publicLearnApi'
import { PublicLink as Link } from '../../../routing/PublicLink'
import type { NavigateFn } from '../../../routing/navigation'
import { publicPageTitle, publicToolLinkCard } from '../../publicPageClasses'

interface PublicLearnHubPageProps {
  navigate: NavigateFn
}

export const PublicLearnHubPage: React.FC<PublicLearnHubPageProps> = ({ navigate }) => {
  const [lessons, setLessons] = useState<any[]>([])

  useEffect(() => {
    fetchPublicLearnLessons().then((res) => setLessons(res.lessons || [])).catch(() => {})
  }, [])

  return (
    <div className="mx-auto max-w-5xl px-5 py-16 sm:px-8">
      <h1 className={publicPageTitle}>PocketFi Learn</h1>
      <p className="mt-2 pf-text-muted">Guides linked to free calculators and in-app goal setup.</p>
      <div className="mt-10 grid gap-4 sm:grid-cols-2">
        {lessons.map((lesson) => (
          <Link key={lesson.slug} href={`/learn/${lesson.slug}`} navigate={navigate} className={publicToolLinkCard}>
            <p className="text-xs uppercase tracking-wide text-brand">{lesson.category}</p>
            <h2 className="mt-1 text-lg font-semibold pf-text">{lesson.title}</h2>
            <p className="mt-2 text-sm pf-text-muted">{lesson.summary}</p>
          </Link>
        ))}
      </div>
    </div>
  )
}
