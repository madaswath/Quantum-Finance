import { useEffect } from 'react'
import { APP_PATHS } from '../routing/paths'
import type { NavigateFn } from '../routing/navigation'

interface FirePageProps {
  navigate: NavigateFn
}

/** Older links to /app/fire open Goals. Pro tools live on that page. */
export const FirePage = ({ navigate }: FirePageProps) => {
  useEffect(() => {
    navigate(APP_PATHS.goals, { replace: true })
  }, [navigate])

  return null
}
