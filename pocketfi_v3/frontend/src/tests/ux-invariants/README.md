# UX invariant tests

| Test | Tool | Status |
|------|------|--------|
| Route registry consistency | Vitest | ✅ `architecture/routeRegistry.test.ts` |
| Billing entitlement authority | Vitest | ✅ `core/billingStore.test.ts` |
| Token pairing (fg/bg) | Vitest | ✅ `ux-invariants/tokenPairing.test.ts` |
| Touch targets ≥ 44px | Playwright | ✅ `e2e/touch-targets.spec.ts` |
| Premium gate surfaces | Playwright | ✅ `e2e/entitlements.spec.ts` |
| Arthur not in primary nav | Registry test | ✅ via `routeRegistry` |

Run: `npm run test` and `npm run test:e2e`
