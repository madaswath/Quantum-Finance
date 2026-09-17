# PocketFi v3 — Onboarding UAT

Generated: 2026-09-11 | App: `pocketfi_v3` | Launch-readiness UAT revision

## Test matrix

| Test Case ID | Category | Test Case Title | Preconditions | Priority | Status (sheet) | Code change |
|---|---|---|---|---|---|---|
| OB-001 | Wizard | Onboarding wizard displays for first-time verified user | `onboarding_completed=false` | High | Partial | Mobile full-viewport shell; skip/close always visible |
| OB-002 | Step 1: Profile | Currency and country configuration | Onboarding Step 1 | High | Passed | Mobile layout + validation on income |
| OB-003 | Step 2: Accounts | Add initial bank account in wizard | Step 2 | High | Passed | Step 2 idempotent if `steps_completed.accounts` |
| OB-004 | Step 3: Budget | Initialize monthly budget baseline | Step 3 (product: snapshot in app) | Medium | Passed | No change |
| OB-005 | Step 4: Goals | Set primary financial goal | Step 4 (product: tour + complete) | High | Passed | No change |
| OB-006 | Skip / Dismiss | Skip onboarding wizard | Wizard open | Medium | Passed | Label: **Skip setup** (mobile) / **Skip for now** (desktop) |
| OB-007 | UI Desktop | Desktop onboarding modal layout | 1280×800 | Medium | Partial | Centered card `max-h: 92dvh`, internal scroll |
| OB-008 | UI Mobile | Mobile onboarding full-screen step view | 390×844 | High | Partial | `100dvh` shell, sticky footer, 16px fields |
| OB-009 | Recovery | Refresh does not duplicate onboarding data | Mid-onboarding | High | Failed → **fixed** | `GET/PATCH /auth/onboarding-state` resume + skip re-persist |
| OB-010 | Validation | Rejects invalid financial inputs | Amount fields | High | Failed → **fixed** | Client + Pydantic `ProfileUpdate` validators |

---

## Full retest commands

### Prerequisites

```bash
# Terminal 1 — backend (from repo root)
cd /Users/aswath/Quantum-Finance/pocketfi_v3/backend
/opt/anaconda3/bin/python -m alembic upgrade head
/opt/anaconda3/bin/python main.py

# Terminal 2 — frontend
cd /Users/aswath/Quantum-Finance/pocketfi_v3/frontend
npm install
npm run dev
```

Open app: `http://localhost:5173/app/login` (or your Vite port).

### OB-009 — Onboarding state API (after login)

Replace `YOUR_JWT` with token from browser `localStorage.pocketfi_token`.

```bash
export API=http://localhost:8000/api/v1
export TOKEN="YOUR_JWT"

# Read saved step
curl -sS -H "Authorization: Bearer $TOKEN" \
  "$API/auth/onboarding-state" | python3 -m json.tool

# Simulate completing profile step
curl -sS -X PATCH -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"current_step":2,"steps_completed":{"profile":true},"primary_goal":"fire"}' \
  "$API/auth/onboarding-state" | python3 -m json.tool

# After finishing Step 2 in UI once, accounts flag should be true
curl -sS -H "Authorization: Bearer $TOKEN" \
  "$API/auth/onboarding-state" | python3 -m json.tool
```

**Pass criteria:** After refresh on Step 2+, wizard opens on the same step; calling Step 2 save again when `steps_completed.accounts` is true must **not** create duplicate accounts.

### OB-010 — Server validation (422)

```bash
export API=http://localhost:8000/api/v1
export TOKEN="YOUR_JWT"

curl -sS -w "\nHTTP %{http_code}\n" -X PUT -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"monthly_take_home": -1}' \
  "$API/auth/profile"

curl -sS -w "\nHTTP %{http_code}\n" -X PUT -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"monthly_take_home": 99999999999999999}' \
  "$API/auth/profile"
```

**Pass criteria:** HTTP **422** with a clear validation message (not 200).

### Automated backend checks

```bash
cd /Users/aswath/Quantum-Finance/pocketfi_v3/backend
/opt/anaconda3/bin/python -m pytest tests/test_backend_release_contracts.py::test_profile_update_rejects_invalid_monthly_income -q
/opt/anaconda3/bin/python -m pytest tests/test_backend_release_contracts.py::test_onboarding_state_completion -q
```

### Manual mobile checklist (OB-001, OB-008)

1. DevTools → device **390×844**, hard refresh.
2. Complete signup + OTP → wizard appears.
3. Confirm **Skip setup** and **X** are visible without scrolling.
4. Step 1: DOB field fits width; keyboard does not hide **Continue** (sticky footer).
5. Enter **-1000** in monthly income → inline error; cannot continue.
6. Complete Step 2 → refresh → wizard resumes at Step 3 (or later), no duplicate HDFC account.

---

## Implementation notes (2026-09-15)

| Area | Files |
|---|---|
| Mobile shell + sticky footer + resume | `frontend/src/components/OnboardingWizard.tsx` |
| Client amount validation | `frontend/src/utils/onboardingValidation.ts` |
| Server profile validation | `backend/app/schemas/user.py` (`ProfileUpdate`) |
| Styles (16px fields, safe area) | `frontend/src/index.css` (`.pf-onboarding-*`) |

**Note:** UAT sheet Step 3 “Budget” / Step 4 “Goals” map to product steps **Financial Snapshot** (3) and **Tour + complete** (4). Budget/goal seeding may be done outside the wizard via Dashboard/Goals; align UAT wording with `OnboardingWizard` copy when updating the spreadsheet.
