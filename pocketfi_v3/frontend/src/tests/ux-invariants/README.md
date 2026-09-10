# UX invariant tests

| Test | Tool | Status |
|------|------|--------|
| Route registry consistency | Vitest | ✅ `architecture/routeRegistry.test.ts` |
| Billing entitlement authority | Vitest | ✅ `core/billingStore.test.ts` |
| Token pairing (fg/bg) | Vitest | ✅ `ux-invariants/tokenPairing.test.ts` |
| Touch targets ≥ 44px | Playwright | ✅ `e2e/touch-targets.spec.ts` |
| Premium gate surfaces | Playwright | ✅ `e2e/entitlements.spec.ts` |
| Public website routes | Playwright | ✅ `e2e/public-site.spec.ts` (WEB-001–022) |
| Arthur not in primary nav | Registry test | ✅ via `routeRegistry` |

Run: `npm run test` and `npm run test:e2e`

UAT workbook: `PocketFi_v3_UAT_Testcase.xlsx` — sheets 18–21 cover website testing.
