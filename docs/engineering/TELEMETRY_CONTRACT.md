# PocketFi v1.0 — Telemetry Contract

**Created:** 2026-08-06  
**Status:** Specification (not fully implemented)  
**Baseline:** `TelemetryService` exists — in-memory logs + `EventBus` dispatch only  
**Release gate:** Section 15 in [`V1_RELEASE_CRITERIA.md`](./V1_RELEASE_CRITERIA.md)

---

## Purpose

Every important user action emits a structured analytics event. Events power:

- Product success metrics (Section 14)
- AI quality monitoring (Section 16)
- Operational debugging (Section 17)
- Release confidence (RC Readiness Board)

---

## Event Schema

```typescript
interface ProductEvent {
  name: string;           // snake_case, from catalog below
  timestamp: string;      // ISO 8601
  userId?: string;        // hashed or opaque ID
  sessionId: string;
  workspace?: string;     // dashboard | finances | arthur | …
  properties?: Record<string, string | number | boolean>;
  durationMs?: number;    // for timed events
}
```

**Transport:** `TelemetryService.track(event)` → `EventBus` → (v1.0) console + buffer → (post-v1) analytics backend.

---

## Required Events — Onboarding

| Event | When | Properties |
|-------|------|------------|
| `onboarding_started` | User lands on onboarding | `source` |
| `onboarding_step_completed` | Each step advance | `step`, `step_index` |
| `onboarding_step_abandoned` | User exits mid-flow | `step`, `step_index` |
| `onboarding_completed` | Final step submitted | `duration_ms` |
| `health_score_generated` | Post-onboarding score shown | `score`, `mock: boolean` |

---

## Required Events — Dashboard & Health

| Event | When | Properties |
|-------|------|------------|
| `dashboard_viewed` | Dashboard PageShell renders | `load_ms` |
| `health_score_viewed` | User sees health score | `score` |
| `health_metric_expanded` | User taps a health metric | `metric_id` |
| `workspace_switched` | Nav to different workspace | `from`, `to` |

---

## Required Events — Arthur

| Event | When | Properties |
|-------|------|------------|
| `arthur_workspace_viewed` | Arthur page load | `load_ms` |
| `arthur_insight_viewed` | Insight card visible / tapped | `insight_id`, `severity`, `category` |
| `arthur_insight_dismissed` | User dismisses insight | `insight_id` |
| `arthur_insight_completed` | User completes insight action | `insight_id`, `action_id` |
| `arthur_recommendation_viewed` | Recommendation panel interaction | `recommendation_id` |
| `arthur_conversation_started` | User opens chat (secondary) | `trigger` |

---

## Required Events — Ledger / Finances

| Event | When | Properties |
|-------|------|------------|
| `transaction_added` | New transaction saved | `flow`, `category` |
| `transaction_categorized` | Category assigned | `transaction_id`, `category` |
| `transaction_swiped` | Swipe action used | `action` |
| `inbox_filter_applied` | Smart filter chip tapped | `filter_id` |
| `spreadsheet_mode_toggled` | Legacy view opened | — |

---

## Required Events — Goals & Portfolio

| Event | When | Properties |
|-------|------|------------|
| `goal_created` | New goal saved | `goal_type` |
| `goal_milestone_reached` | Milestone hit | `goal_id`, `milestone_id` |
| `portfolio_account_added` | Asset account created | `account_type` |
| `scenario_simulated` | Portfolio scenario run | `years` |

---

## Required Events — Monthly Review & Achievements

| Event | When | Properties |
|-------|------|------------|
| `monthly_review_opened` | Review story viewed | `month`, `year` |
| `monthly_review_exported` | PDF export (future) | `month`, `year` |
| `achievement_unlocked` | Badge earned | `achievement_id` |
| `streak_maintained` | Streak continued | `streak_days` |

---

## Required Events — Trust & Settings

| Event | When | Properties |
|-------|------|------------|
| `privacy_mode_enabled` | Privacy toggle on | — |
| `privacy_mode_disabled` | Privacy toggle off | — |
| `settings_changed` | Setting saved | `setting_key` |
| `data_export_requested` | User exports data | `format` |
| `session_expired` | Auth timeout | — |

---

## Required Events — Errors & AI Ops

| Event | When | Properties |
|-------|------|------------|
| `error_boundary_triggered` | Unhandled UI error | `component`, `message` |
| `api_error` | API call failed | `endpoint`, `status` |
| `ai_prompt_failed` | Arthur/AI call failed | `provider`, `error_type` |
| `ai_token_usage` | AI call completed | `tokens`, `model`, `latency_ms` |
| `insight_generation_completed` | Backend insight pipeline | `count`, `latency_ms` |

---

## Implementation Rules

1. **Never** emit from components directly — use `TelemetryService` from services or workspace orchestrators.
2. **Never** include PII in `properties` (no raw account numbers, emails, or amounts > rounded buckets).
3. Timed events must use `performance.now()` or server-reported `latency_ms`.
4. Every event in this catalog must have at least one unit test or integration assertion by RC.

---

## Current Gap (Baseline 2026-08-06)

| Check | Status |
|-------|--------|
| `TelemetryService.track()` API | ❌ Not implemented |
| Product event catalog wired | ❌ 0 / 35 events |
| Session ID propagation | ❌ |
| Analytics backend sink | ❌ In-memory only |

**Target sprint:** Wire catalog during Sprints 1–2; complete by Sprint 10A.
