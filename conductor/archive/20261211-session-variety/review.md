# Review: Session Variety

- **Track:** `20261211-session-variety`
- **Type:** `feature`
- **Branch:** `feat/20261211-session-variety`
- **Range:** `580f93073675dd2a4f914330f902ac5793b08e27..0bf15b4`
- **Date:** `2026-12-11`
- **Verdict:** `PASS`

## Summary

The implementation matches the approved spec on every surface: one total-safe
session seed per boot, independently derived sub-seeds for wanderers, parked
cars, dressing and pond ducks, explicit-seed replay everywhere, and the FR-6
stability lock (grid, layout outside the seeded surfaces, textures and mission
geometry byte-identical; zero visible text added). Round 1 produced one Medium
finding — seeded parked-car art diverges from the runtime collision footprint
the grid publishes for the authored kind — and one Low test-strength finding.
Both are fixed in review round 1 (see History). No Critical or High findings;
per phase: Phase 1 none, Phase 2 F-01/F-02, Phase 3 none, Phase 4 none.

## Verification

Freshness reuse (review skill §3.1): `verification/integrated.md` at `7d40804`
passed every layer on the final code tree; the only later change is `plan.md`
(conductor state), and the primary re-ran the fallback coverage command on the
same tree. Rows cite that record.

| Layer | Command | Result | Evidence |
| --- | --- | --- | --- |
| test | `pnpm test:coverage` | pass — 76 files, 1023 tests | `verification/integrated.md` at `7d40804`; primary fallback rerun `--maxWorkers=4 --testTimeout=20000` also 1023 passed |
| coverage | `pnpm test:coverage` | pass — statements 93.96% | `verification/integrated.md` |
| lint | `pnpm check` | pass — 197 files | `verification/integrated.md` (primary rerun after metrics format) |
| typecheck | `pnpm typecheck` | pass | `verification/integrated.md` |
| build | `pnpm build` | pass — precache 50 entries | `verification/integrated.md`; budgets report-only 4307.67 KiB |

## Requirements

| ID | Implemented by | Verified by | Status |
| --- | --- | --- | --- |
| FR-1 | P1 (`sessionSeed.ts`, mounting resolution) | `sessionSeed.test.ts` (15 tests) | covered |
| FR-2 | P1 (wanderer salt 1) | `trafficSystem.test.ts` same/different seed; Phase 4 live pin | covered |
| FR-3 | P2 (parked salt 2) + review round 1 (runtime footprint) | `parkedCarsPlacement.test.ts` sweep; round-1 `collision.test.ts` assertion | covered (after round-1 fix) |
| FR-4 | P2 (dressing salt 3) | `townLayout.test.ts` seeded sweep incl. yaw-aware clearance | covered |
| FR-5 | P3 (duck salt 4, edge band 0.22–0.38) | `pondDucks.test.ts` sweep | covered |
| FR-6 | P3 stability lock + P4 audit | masked-plan equality test; zero-text audit in `integrated.md`; Phase 4 same-town hashes | covered |
| NFR-1 | P1–P3 (fixed stream consumption order) | same-seed replay tests per surface | covered |
| NFR-2 | P1 (`normalizeSessionSeed`) | hostile-input tests per surface | covered |
| NFR-3 | P2/P3 (no added mounts/assets) | placement count 199 both seeds (Phase 4 metrics) | covered |
| AC-1 | P1 | as FR-2 | covered |
| AC-2 | P2 + round 1 | as FR-3 | covered (after round-1 fix) |
| AC-3 | P2 | as FR-4 | covered |
| AC-4 | P3 | as FR-5/FR-6 | covered |
| AC-5 | P1 | `sessionSeed.test.ts` source tests | covered |
| AC-6 | P4 | two-seed contact sheet + metrics; full gate; zero-text audit | covered (owner look remains the human merge bar) |

## Findings

### Critical

- <none>

### High

- <none>

### Medium

- **F-01 — Seeded parked-car art diverges from the runtime collision footprint**
  - **File:** `src/game/town/townLayout.ts:393`, `src/game/town/townGrid.ts:195`, `src/game/collision/collision.ts:131`
  - **What:** The seeded plan swaps only the mounted model URL per spot; collision
    keeps sweeping the footprint the grid derived from the authored kind.
    Fitted half-length is identical for all kinds (0.275) but fitted half-width
    ranges from hatchback ≈0.1254 to sedan ≈0.1618 — up to ~0.036 units of
    visual clip or bonk-against-air side-on at production tile size.
  - **Why:** Breaks the pre-existing contract that the art the kid sees is the
    box collision sweeps. Bounded (kerb/lane/house invariants hold for the
    widest kind at every spot; end-on approaches unaffected), hence Medium.
  - **Fix:** Publish seeded parked footprints to the collision layer mirroring
    `houseFootprints`: `collectObstacles` gains an optional parked-footprint
    map keyed by prop id; mounting builds it from the seeded plan
    (placement name → URL → kind → `parkedCarFootprint(kind, yaw) × tileSize`).
    Grid stays seed-independent (FR-6).
  - **Requirement:** FR-3, NFR-1
  - **Test gap:** Assert across the seed sweep that the runtime
    `collectObstacles` box equals the seeded kind's footprint.

### Low

- **F-02 — Dressing "same-or-smaller" test asserts max-axis only, not per-axis**
  - **File:** `src/game/town/townLayout.test.ts:463`
  - **What:** `Math.max(...chosenHalf) ≤ Math.max(...authoredHalf)` passes under
    the comment claiming "no larger on either axis", but would not catch a
    per-axis violation. The implementation choice sets are in fact per-axis
    never-larger — test-strength gap, not a product bug.
  - **Fix:** Per-axis assertions (`chosenHalf[0] ≤ authoredHalf[0]` and
    `[1] ≤ [1]`).
  - **Requirement:** FR-4, AC-3
  - **Test gap:** This finding is the test gap.

## Overrides

- <none>

## Plan compliance

Every planned phase and task is implemented and verified; all four phase guards
passed (Phase 4's guard false-positive on its own in-Touches verification
artifacts is dispositioned in `plan.md`). Accepted deviations, scrutinized by
the reviewer and agreed: session-seed threading via `GameDeps` with the
`game.test.ts` fixture pin restoring the pre-track wanderer seed exactly;
Phase 3 stability tests placed in `townLayout.test.ts`; grid identity asserted
via data payload plus per-tile method equality; Phase 4 metrics labelled as
headless recomputes from the pure modules with genuine live frames/probe;
coverage fallback used in Phases 1–3 (plain coverage passed first run in
Phase 4).

## Out of scope

- Duck bodywork can extend ~0.12 world units past the group origin and graze
  the pond tile edge at extreme seeded radius/facing — cosmetic only; no
  placement invariant in the spec covers bodywork extent (reviewer note, not a
  finding).

## Debt

- <none — both findings fixed in round 1>

## Doc sync

`none` — assessed post-review at archive time: no product or tech doc contradicts the shipped behavior (docs describe seeded wanderers/parked cars generically; nothing states authored-kind collision), and the round-1 fix is internal behavior alignment, so no doc edits were needed.

## History

| Round | Verdict | Critical | High | Medium | Low | Fixed |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | PASS WITH FINDINGS | 0 | 0 | 1 | 1 | 2 — fixed in `0bf15b4`; delta re-review PASS, final verdict PASS |
