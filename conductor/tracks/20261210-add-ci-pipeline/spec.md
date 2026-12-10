# Add CI Pipeline — Specification

> Requirements are stable. Once an `FR`, `NFR`, or `AC` ID is approved, do not
> renumber it. If a requirement is removed, mark it `Withdrawn` instead of
> deleting it.

## Overview

Add a GitHub Actions pipeline that runs this project's verification gate — lint, typecheck, the combined test+coverage run, and build — on every pull request to `main` and every push to `main`, plus automated assertions on build-size budgets (dist total and PWA precache). This gives the workflow's `watch_ci` something real to watch and lets parallel tower tracks merge against machine-checked gates instead of local discipline.

## Problem / Motivation

There is no `.github/` directory today: PRs are verified only if the author remembered to run the gate locally, and bundle/precache growth is silent (a single 710 KB chunk and a 353 KB uncompressed WAV arrived unnoticed). With the control tower able to run 3 tracks in parallel, local-only verification doesn't scale.

## Goals & Success Metrics

- **Goal:** Every PR and `main` push is automatically gated on the same commands used locally, and build budgets fail the job when exceeded.
- **Metric:** Workflow runs and is green on the first PR and on `main` after merge; a deliberately broken commit (lint/type/test) and a deliberately over-budget build each fail the job with a message naming the cause.

## Scope

### In Scope

- `.github/workflows/ci.yml` — triggers on PRs to `main` and pushes to `main`; frozen-lockfile pnpm install (pnpm 12.4.1, Node ≥24 per `package.json`).
- Gate steps mirroring `conductor/workflow.md`: `pnpm check`, `pnpm typecheck`, `pnpm test:coverage`, `pnpm build`.
- A committed budget check (repo script, also wired into CI after build) asserting total `dist` size and PWA precache entries/KiB against budgets initialized from current `main` + ≤10% headroom.

### Out of Scope

- Deploy/preview automation; coverage-publishing services; GitHub branch-protection settings (repo settings, not code — recommended follow-up).
- Any `src/` changes; RM-5 test backfill and RM-7 load slimming (CI budgets will pressure both, but they're separate tracks).

## Functional Requirements

| ID | Requirement | Priority |
|---|---|---|
| FR-1 | Pipeline triggers on PRs targeting `main` and pushes to `main` | must |
| FR-2 | Job runs the workflow gate in order — `check`, `typecheck`, `test:coverage`, `build` — after a frozen-lockfile install with pinned pnpm/Node | must |
| FR-3 | Build budgets (dist size; precache entries + KiB) are asserted in CI; exceeding one fails the job naming the budget | must |
| FR-4 | Budget check is runnable locally via a `package.json` script | should |
| FR-5 | Coverage summary from the combined run is visible in job logs | should |

## Non-Functional Requirements

| ID | Requirement |
|---|---|
| NFR-1 | End-to-end pipeline completes in under 10 minutes (935 tests run in ~4s locally) |
| NFR-2 | No secrets or credentials required; safe on a public repo |
| NFR-3 | Touches only `.github/**`, the budget script, and a `package.json` script entry — no `src/` changes |

## Acceptance Criteria

| ID | Criterion | Verifies |
|---|---|---|
| AC-1 | A PR to `main` triggers the workflow and executes all gate steps | FR-1, FR-2 |
| AC-2 | A commit breaking lint, types, or tests fails the job | FR-2 |
| AC-3 | An over-budget build (e.g. temporary large asset) fails the job naming the exceeded budget; removing it passes | FR-3 |
| AC-4 | `pnpm check:budgets` locally reproduces the CI budget verdict on the same `dist` | FR-4 |
| AC-5 | A push to `main` runs the same workflow and is green post-merge | FR-1 |
| AC-6 | No files under `src/` are modified | NFR-3 |

## Edge Cases

- Lockfile drift → frozen install fails loudly (desired).
- pnpm version must come from `packageManager` (12.4.1), not the runner default.
- Precache manifest format depends on the workbox config; the budget script must read the actual generated output and be verified against a real build.
- Red CI doesn't block merge by itself (no branch protection in-repo) — documented limitation, follow-up recommended.

## Dependencies

- **Tracks:** none
- **External:** GitHub Actions hosted runners; no credentials

## Open Questions & Assumptions

- **Assumption:** Coverage policy = the combined run's exit status governs (test failures fail the job); no separate coverage-threshold gate in CI v1.
- **Assumption:** Budgets initialize from `main` @ `888d961` (49 precache entries / 4,252.45 KiB; dist ≈4.2 MB) with ≤10% headroom, stored in the budget script.
- **Assumption:** Node 24 via `actions/setup-node`, pnpm 12.4.1 via `pnpm/action-setup` (or corepack).
- **Assumption:** Deployment is unchanged by this track: Cloudflare Pages auto-deploys on push to `main` (GitHub CI runs alongside, not in front of, the Pages build). Gating deploys via required status checks on `main` is a recommended follow-up, out of scope here.

## References

- Roadmap RM-1 (`conductor/roadmap.md`); `conductor/workflow.md` Workflow Config + verification gate; product critique, 2026-12-10.
