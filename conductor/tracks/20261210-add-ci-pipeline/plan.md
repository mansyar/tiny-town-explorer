# Add CI Pipeline — Implementation Plan

> **Branch:** `chore/20261210-add-ci-pipeline`
> **Base:** `main` @ `888d9615b0e9413faac81387634fc2fa38210761`
>
> Phase states are `pending`, `in_progress`, `verified`, `failed`, or `blocked`.
> Only the primary agent writes this file. Phase subagents report results and the
> primary records them.

## Phase 1: CI workflow + budget gate

- **Goal:** PRs and `main` pushes run the full local gate plus budget asserts in GitHub Actions, proven green on first use.
- **Depends on:** none
- **Covers:** FR-1, FR-2, FR-3, FR-4, FR-5, AC-1, AC-2, AC-3, AC-4, AC-5, AC-6
- **Touches:** `.github/workflows/ci.yml`, `scripts/check-budgets.mjs`, `package.json`
- **Verification:** `pnpm check && pnpm typecheck && pnpm test:coverage && pnpm build && pnpm check:budgets`
- **Status:** verified
- **Result:** verified
- **Checkpoint:** 15ff233
- **Evidence:** conductor/tracks/20261210-add-ci-pipeline/verification/phase-1.md

- [x] **P1.T1: Author `.github/workflows/ci.yml`** — covers: FR-1, FR-2, FR-5
  - [x] **P1.T1.1: Triggers on PRs to `main` + pushes to `main`; concurrency cancel-in-progress per ref**
  - [x] **P1.T1.2: Setup Node 24 + pnpm 12.4.1, `pnpm install --frozen-lockfile`**
  - [x] **P1.T1.3: Gate steps in order: check → typecheck → test:coverage → build → budget check**
- [x] **P1.T2: Budget check script + wiring** — covers: FR-3, FR-4
  - [x] **P1.T2.1: Measure current `dist`/precache on `main`; commit budgets with ≤10% headroom in `scripts/check-budgets.mjs`**
  - [x] **P1.T2.2: Add `check:budgets` to `package.json`; fail with message naming the exceeded budget**
- [x] **P1.T3: Verify end-to-end** — covers: AC-1, AC-2, AC-3, AC-4, AC-5, AC-6
  - [x] **P1.T3.1: Run the full verification command locally; record evidence in `verification/phase-1.md`**
  - [x] **P1.T3.2: Negative proofs: breaking change fails gate; over-budget asset fails budget check (then reverted)**
