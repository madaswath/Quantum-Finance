import { useEffect } from 'react'
import { domIdForScrollTarget, scrollTargetForLocation } from '../routing/appNavigation'

/** Scroll to hash target section when pathname/hash changes (refresh, back/forward, nav). */
export function useRouteScrollTarget(pathname: string, locationHash: string, ready = true): void {
  useEffect(() => {
    if (!ready) return
    const target = scrollTargetForLocation(pathname, locationHash)
    if (!target) return
    const id = domIdForScrollTarget(target)
    const el = document.getElementById(id)
    if (!el) return
    requestAnimationFrame(() => {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' })
    })
  }, [pathname, locationHash, ready])
}
