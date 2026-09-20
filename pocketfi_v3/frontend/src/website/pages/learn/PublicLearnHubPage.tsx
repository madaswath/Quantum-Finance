import React, { useEffect, useState } from 'react'
import { fetchPublicLearnLessons } from '../../../services/publicLearnApi'
import { PublicLink as Link } from '../../../routing/PublicLink'
import type { NavigateFn } from '../../../routing/navigation'

interface PublicLearnHubPageProps {
  navigate: NavigateFn
}

export const PublicLearnHubPage: React.FC<PublicLearnHubPageProps> = ({ navigate }) => {
  const [lessons, setLessons] = useState<any[]>([])

  useEffect(() => {
    fetchPublicLearnLessons().then((res) => setLessons(res.lessons || [])).catch(() => {})
  }, [])

  return (
    <div className="mx-auto max-w-4xl px-4 py-12">
      <h1 className="text-3xl font-bold text-white">PocketFi Learn</h1>
      <p className="mt-2 text-slate-400">Guides linked to free calculators and in-app goal setup.</p>
      <div className="mt-8 grid gap-4">
        {lessons.map((lesson) => (
          <Link
            key={lesson.slug}
            href={`/learn/${lesson.slug}`}
            navigate={navigate}
            className="block rounded-2xl border border-white/10 bg-white/5 p-5 hover:border-emerald-500/30"
          >
            <p className="text-xs uppercase tracking-wide text-emerald-400">{lesson.category}</p>
            <h2 className="mt-1 text-lg font-semibold text-white">{lesson.title}</h2>
            <p className="mt-2 text-sm text-slate-400">{lesson.summary}</p>
          </Link>
        ))}
      </div>
    </div>
  )
}
