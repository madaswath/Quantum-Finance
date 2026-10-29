# ADR 0002 — Budgets live under Money

## Status

Accepted (29 Oct 2026)

## Context

The migration prompt put budgets under Plan, next to goals and FIRE. The experience blueprint puts them under Money, next to transactions and the review inbox. The prompt was inconsistent. Budgets describe spending, which is the same job as the transaction list.

## Decision

The Next route for `/app/budget` is `/money/budgets`. Goals, FIRE, Monte Carlo, portfolio, and the monthly review stay under Plan.

## Consequences

`docs/PARITY.md` follows this. UAT sheet `06_Budget` is still the budget checklist. Auto-allocate stays on the existing budget API.
