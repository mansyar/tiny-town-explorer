# Session Variety — Implementation Plan

> **Branch:** `feat/20261211-session-variety`
> **Base:** `main` @ `580f93073675dd2a4f914330f902ac5793b08e27`
>
> Phase states are `pending`, `in_progress`, `verified`, `failed`, or `blocked`.
> Only the primary agent writes this file. Phase subagents report results and the
> primary records them.
>
> Standard gate for every phase (budgets report-only, never a gate):
> `pnpm check && pnpm typecheck && pnpm test:coverage && pnpm build && pnpm check:budgets`

## Phase 1: Session Seed & Wanderer Variety

- **Goal:** One injectable, total-safe session seed is generated at boot and threaded through town mounting into `createTrafficSystem`, replacing hardcoded seed `20260923`; wanderers vary per session while explicit seeds still replay exactly.
- **Depends on:** none
- **Covers:** FR-1, FR-2, AC-1, AC-5
- **Touches:** `src/game/town/sessionSeed.ts`, `src/game/town/sessionSeed.test.ts`, `src/game/town/townMounting.ts`, `src/game/traffic/trafficSystem.test.ts`
- **Verification:** `pnpm check && pnpm typecheck && pnpm test:coverage && pnpm build && pnpm check:budgets`
- **Status:** verified

- [x] **P1.T1: Session seed source** — covers: FR-1
  - [x] **P1.T1.1: Injectable total-safe uint32 seed generator** (crypto path + fallback; per-surface sub-seed derivation)
  - [x] **P1.T1.2: Unit tests** (injectable source, unavailable-RNG fallback, always unsigned 32-bit integer, seed 0 non-degenerate)
- [x] **P1.T2: Wire seed through town mounting** — covers: FR-1, FR-2
  - [x] **P1.T2.1: Mounting deps accept the session seed** (default generates one at boot)
  - [x] **P1.T2.2: Pass session seed to `createTrafficSystem`** (remove hardcoded `20260923`)
- [x] **P1.T3: Wanderer seed behavior tests** — covers: FR-2
  - [x] **P1.T3.1: Different seeds → different starts/routes; same seed → identical** (extend trafficSystem determinism suite, keep existing assertions intact)

**Result:** verified — gate green (check, typecheck, coverage 1004 passed via workflow fallback `--maxWorkers=4 --testTimeout=20000` after v8 worker-timeout flake, build, budgets report-only). Primary addendum: `sessionSeed` threaded through `GameDeps`; `game.test.ts` pins seed `1485747962` (derives to old wanderer seed `20260923`) so booted test towns replay exactly.
**Evidence:** conductor/tracks/20261211-session-variety/verification/phase-1.md
**Checkpoint:** 94e86e8

## Phase 2: Parked Cars & Dressing Variety

- **Goal:** Parked-car spots/kinds and dressing placements are chosen from the session seed among currently-valid placements, with fit/kerb/placement invariants proven across a seed sweep.
- **Depends on:** Phase 1
- **Covers:** FR-3, FR-4, AC-2, AC-3
- **Touches:** `src/game/town/townLayout.ts`, `src/game/town/townLayout.test.ts`, `src/game/town/parkedCarsPlacement.test.ts`
- **Verification:** `pnpm check && pnpm typecheck && pnpm test:coverage && pnpm build && pnpm check:budgets`
- **Status:** verified

- [x] **P2.T1: Seeded parked-car selection** — covers: FR-3
  - [x] **P2.T1.1: Seeded choice among valid kerb spots/kinds** (per-surface sub-seed from session seed)
  - [x] **P2.T1.2: Seed-sweep invariant tests** (fit/kerb hold for every seed; ≥2 seeds differ)
- [x] **P2.T2: Seeded dressing selection** — covers: FR-4
  - [x] **P2.T2.1: Seeded choice among valid dressing placements** (validity rules unchanged)
  - [x] **P2.T2.2: Seed-sweep validity tests** (placement validity holds for every seed; ≥2 seeds differ)

**Result:** verified — guard `ok:true`, outside-touches none. Parked kinds seeded from all four kinds at authored spots (widest-kind kerb/lane measurements in evidence); dressing model+yaw seeded within never-larger choice sets at fixed offsets. Gate green: check, typecheck, coverage 1017 passed (workflow fallback), build, budgets report-only.
**Evidence:** conductor/tracks/20261211-session-variety/verification/phase-2.md
**Checkpoint:** e2235e3

## Phase 3: Pond Duck Variety & Stability Lock

- **Goal:** Pond ducks are seeded per session and vary; grid/layout/texture outputs are proven identical across seeds.
- **Depends on:** Phase 2
- **Covers:** FR-5, FR-6, AC-4
- **Touches:** `src/game/town/pondDucks.ts`, `src/game/town/pondDucks.test.ts`, `src/game/town/townMounting.ts`
- **Verification:** `pnpm check && pnpm typecheck && pnpm test:coverage && pnpm build && pnpm check:budgets`
- **Status:** verified

- [x] **P3.T1: Seeded pond ducks** — covers: FR-5
  - [x] **P3.T1.1: Optional seed parameter on `createPondDucks`** (unseeded behavior unchanged)
  - [x] **P3.T1.2: Mounting passes the session-derived duck seed**
- [x] **P3.T2: Duck variation tests** — covers: FR-5
  - [x] **P3.T2.1: Different seeds → different starts/paths; same seed → identical**
- [x] **P3.T3: Stability assertions** — covers: FR-6
  - [x] **P3.T3.1: Grid/layout and texture outputs identical across seeds** (equality assertions; existing golden suites green)

**Result:** verified — guard `ok:true`; outside-touches `townLayout.test.ts` justified (FR-6 lock lives beside the Phase 2 seeded describe). Ducks seeded in edge band radius 0.22–0.38; mounting threads seeded plan + duck salt 4; no existing test weakened. Gate green: check, typecheck, coverage 1023 passed (workflow fallback), build, budgets report-only.
**Evidence:** conductor/tracks/20261211-session-variety/verification/phase-3.md
**Checkpoint:** 5465ede

<!--
The primary appends after acceptance:
**Result:** verified
**Checkpoint:** <short-sha>
**Evidence:** conductor/tracks/20261211-session-variety/verification/phase-1.md
-->

## Phase 4: Integrated Verification & Evidence

- **Goal:** Whole-game proof: same town, different arrangements — zero-text audit, full gate, budget report recorded, two-seed spawn evidence captured.
- **Depends on:** Phase 3
- **Covers:** FR-6, AC-4, AC-6
- **Touches:** `conductor/tracks/20261211-session-variety/verification/**`
- **Verification:** `pnpm check && pnpm typecheck && pnpm test:coverage && pnpm build && pnpm check:budgets`
- **Status:** verified

- [x] **P4.T1: Two-seed spawn evidence** — covers: AC-4, AC-6
  - [x] **P4.T1.1: Capture spawn frames under two pinned seeds** (dev probe; contact sheet + metrics JSON recorded honestly, live-frame limits noted)
- [x] **P4.T2: Audits & gate record** — covers: FR-6, AC-6
  - [x] **P4.T2.1: Zero-text audit** (no new rendered strings in game UI)
  - [x] **P4.T2.2: Full gate + budgets report recorded** in verification/integrated.md

**Result:** verified — live two-seed captures (seeds 42 / 20261211 pinned via harness-only `crypto.getRandomValues` stub; sheet visually inspected by primary: same town, different parked/dressing/wanderers), zero-text audit PASS, full gate green (plain coverage first run by phase agent; primary fallback rerun 1023 passed, statements 93.96%). Guard disposition: `ok:false` solely on `state_violations` for `integrated.md`/sheet/metrics — the guard exempts only the single phase evidence file, so Phase 4's own in-Touches deliverables (`outside_touches` empty, no plan/tracks/metadata edits) trip it by construction; primary verified and corrected those artifacts directly and accepts them as primary-verified. Budgets report-only.
**Evidence:** conductor/tracks/20261211-session-variety/verification/phase-4.md, verification/integrated.md
**Checkpoint:** 7d40804

<!--
Review fixes are appended by `conductor-review` as:

## Phase R1: Review Fixes

- **Goal:** Resolve review findings ...
- **Depends on:** Phase 4
- **Covers:** review findings
- **Touches:** ...
- **Verification:** ...
- **Status:** pending

- [ ] **R1.T1: Resolve <finding ID>** — covers: <finding ID>
-->
