# Implementation Plan — Repo Structure Cleanup

**Date:** 2026-09-05  
**Status:** In progress

## Problem

The working tree had **duplicate folders** at the repo root (`backend/`, `frontend/`, `db/`, `scripts/`) alongside the canonical `pocketfi_v2/` tree. Git tracks only `pocketfi_v2/**` on `feature/pocketfi-v2`; root copies were untracked leftovers from a partial flatten and caused confusion about which code is active.

## Decision

- **Single source of truth:** `pocketfi_v2/` only
- **Remove:** untracked root duplicates (not git history; legacy remains on `main`)
- **Add:** `pocketfi_v2/README.md` with correct paths and quick start

## Verification

- `ls` at repo root shows only `.git` and `pocketfi_v2/`
- `docker compose` run from `pocketfi_v2/`
- No duplicate `backend/` or `frontend/` at root

---

# Implementation Plan — Portfolio Cash/Account Routing & Duplicate Guards

**Date:** 2026-09-04  
**Status:** Approved (user confirmed)

## Problem

- Cash/bank items added via "+ Add Asset" create orphan `Asset` rows (no `Account`).
- Accounts tab shows 0; Assets tab shows "0 + N other".
- Duplicate names allowed (frontend-only, weak check; no backend constraint).
- `handleOpenAddAccountModal` exists but is not wired to any button.

## Changes

### Frontend (`taxonomy.ts`, `portfolioAggregation.ts`, `PortfolioPage.tsx`)

1. Add `isCashSavingsAssetClass()` and `accountTypeForAssetClass()` helpers.
2. In asset wizard save: route Cash & Savings subcategories to `createAccount()` with holding payload.
3. Strengthen duplicate checks (trim + cross-check assets ↔ accounts).
4. Wire **"+ Add New Account"** on Accounts tab and empty state.

### Backend (`portfolio_aggregation_service.py`, `accounts.py`, `portfolio.py`)

1. `assert_unique_portfolio_name()` — reject duplicate account/asset names per user.
2. Reject standalone cash-class assets via `POST /portfolio/assets` (must use accounts).
3. Extend cleanup: dedupe orphan assets by name; remove orphans that mirror an existing account name.

## Verification

- `npm run build` (frontend)
- `pytest -q` or targeted backend import checks
- Manual: add Cash in Hand → appears in Accounts & Cash + Assets (linked); duplicate name blocked
