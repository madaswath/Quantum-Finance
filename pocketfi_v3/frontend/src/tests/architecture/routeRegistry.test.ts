import { describe, expect, it } from 'vitest'
import { APP_PATHS } from '../../routing/paths'
import {
  APP_ROUTE_REGISTRY,
  ROUTE_REGISTRY_BY_ID,
  ROUTED_APP_PATHS,
} from '../../routing/routeRegistry'

describe('route registry consistency', () => {
  it('lists every authenticated page path exactly once', () => {
    const pagePaths = APP_ROUTE_REGISTRY.filter((e) => e.viewKind === 'page' && e.surface === 'app-authenticated').map(
      (e) => e.path,
    )
    expect(new Set(pagePaths).size).toBe(pagePaths.length)
  })

  it('ROUTED_APP_PATHS matches authenticated pages plus billing results', () => {
    const expected = new Set([
      ...APP_ROUTE_REGISTRY.filter((e) => e.surface === 'app-authenticated' && e.viewKind === 'page').map((e) => e.path),
      APP_PATHS.billingSuccess,
      APP_PATHS.billingFailure,
      APP_PATHS.billingPending,
    ])
    expect(new Set(ROUTED_APP_PATHS)).toEqual(expected)
  })

  it('nested views reference valid parent ids', () => {
    for (const entry of APP_ROUTE_REGISTRY) {
      if (entry.parentId) {
        expect(ROUTE_REGISTRY_BY_ID[entry.parentId], `${entry.id} parent`).toBeDefined()
      }
    }
  })

  it('authenticated pages declare VS 3.0 navGroup', () => {
    const pages = APP_ROUTE_REGISTRY.filter((e) => e.surface === 'app-authenticated' && e.viewKind === 'page')
    for (const page of pages) {
      expect(page.navGroup, `${page.id} navGroup`).toBeTruthy()
    }
  })
})
