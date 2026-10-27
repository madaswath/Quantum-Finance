import React, { createContext, useContext } from 'react'
import { ArrowLeft } from 'lucide-react'
import { PublicLink as Link } from '../../routing/PublicLink'
import { PUBLIC_PATHS } from '../../routing/paths'
import type { NavigateFn } from '../../routing/navigation'

export const PublicNavigateContext = createContext<NavigateFn | undefined>(undefined)

export const ToolBackLink: React.FC<{ href?: string; label?: string }> = ({
  href = PUBLIC_PATHS.tools,
  label = 'All tools',
}) => {
  const navigate = useContext(PublicNavigateContext)
  if (!navigate) return null
  return (
    <Link
      href={href}
      navigate={navigate}
      className="mb-4 inline-flex items-center gap-1.5 text-sm font-semibold text-brand hover:underline"
    >
      <ArrowLeft className="h-4 w-4" aria-hidden />
      {label}
    </Link>
  )
}
