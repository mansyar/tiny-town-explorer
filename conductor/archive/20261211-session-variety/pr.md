## Summary

Every boot now deals a fresh-but-fair town: one total-safe session seed (crypto-backed with a `Math.random` fallback, injectable for tests) derives independent sub-seeds for wanderer routes, parked-car kinds, park/pond dressing, and pond-duck spots, so each surface varies per session without coupling to the others. Tile layout, ground textures, and mission geometry stay byte-identical across sessions (FR-6), explicit seeds replay every surface exactly, and zero kid-facing text, prefs, or toggles were added. Review round 1 additionally aligned parked-car collision boxes with the seeded art a kid sees.

## Track

- **ID:** `20261211-session-variety`
- **Type:** `feature`
- **Spec:** [`conductor/archive/20261211-session-variety/spec.md`](conductor/archive/20261211-session-variety/spec.md)
- **Plan:** [`conductor/archive/20261211-session-variety/plan.md`](conductor/archive/20261211-session-variety/plan.md)
- **Review:** [`conductor/archive/20261211-session-variety/review.md`](conductor/archive/20261211-session-variety/review.md)

## What happened

| Phase | Goal | Result | Checkpoint | Notes |
| --- | --- | --- | --- | --- |
| 1: Session Seed & Wanderer Variety | Total-safe session seed; wanderers seeded per session | verified | `94e86e8` | Seed threaded via `GameDeps`; `game.test.ts` fixture pin restores the pre-track wanderer seed exactly |
| 2: Parked Cars & Dressing | Seeded kinds/dressing among valid placements | verified | `e2235e3` | Seeded choice sets validity-neutral by measurement; unseeded plan byte-identical |
| 3: Pond Duck & Stability Lock | Seeded ducks; FR-6 cross-seed stability tests | verified | `5465ede` | Duck seeded band 0.22–0.38 tile-local radius; mounting threads seeded plan + duck sub-seed |
| 4: Integrated Verification & Evidence | Two-seed live frames, zero-text audit, full gate | verified | `7d40804` | Live CDP captures (seeds 42 / 20261211); same-town grid + masked-plan hashes identical |
| R1: Review fixes | Resolve F-01/F-02 | verified | `0bf15b4` | Seeded parked footprints published to collision; per-axis dressing assertion |

## Requirements

- [x] `FR-1` — One total-safe session seed per boot, injectable, with independent per-surface sub-seeds (test: `src/game/town/sessionSeed.test.ts`)
- [x] `FR-2` — Wanderer routes vary per session; explicit seed replays exactly (test: `src/game/traffic/trafficSystem.test.ts`)
- [x] `FR-3` — Parked-car kinds chosen per seed from placements valid for every seed (tests: `src/game/town/parkedCarsPlacement.test.ts`, `src/game/collision/collision.test.ts`)
- [x] `FR-4` — Dressing chosen per seed from placements passing existing validity rules (test: `src/game/town/townLayout.test.ts`)
- [x] `FR-5` — Pond ducks gain an optional seed; unseeded behavior unchanged (test: `src/game/town/pondDucks.test.ts`)
- [x] `FR-6` — Town layout, textures, and mission geometry byte-identical across sessions; zero visible text; no new prefs/UI (tests: `townLayout.test.ts` stability lock; Phase 4 zero-text audit)
- [x] `NFR-1` — Explicit-seed determinism preserved on every surface (same-seed replay tests per surface)
- [x] `NFR-2` — Seed handling never throws and never degenerates (hostile-input tests: 0, negative, float, huge, NaN, ±Infinity)
- [x] `NFR-3` — No new mounts, assets, or per-frame cost (placement count 199 on both seeds, Phase 4 metrics)
- [x] `AC-1` — Different session seeds traverse different wanderer starts; same seed identical
- [x] `AC-2` — Seeded parked choices satisfy kerb/lane invariants for every seed in sweep
- [x] `AC-3` — Seeded dressing satisfies clearance for every seed in sweep; arrangements differ across seeds
- [x] `AC-4` — Seeded duck spots differ across seeds; grid/texture equality holds
- [x] `AC-5` — Seed source unit tests cover crypto path shape, fallback, and normalization
- [x] `AC-6` — Full gate green; two-seed spawn evidence captured (owner look remains the human merge bar)

## Verification

| Layer | Command | Result | Evidence |
| --- | --- | --- | --- |
| unit + coverage | `pnpm test:coverage` (Phases 1–3 + round 1 via workflow fallback `--maxWorkers=4 --testTimeout=20000` after v8 worker timeouts; plain run passed first-try in Phase 4) | pass — 1025 tests, 76 files; statements 94.39% on final tree | `conductor/archive/20261211-session-variety/verification/integrated.md` |
| lint | `pnpm check` | pass — 197 files, no warnings | `verification/integrated.md` |
| typecheck | `pnpm typecheck` | pass | `verification/integrated.md` |
| build | `pnpm build` | pass — precache 50 entries | `verification/integrated.md` |
| budgets | `pnpm check:budgets` | report-only — dist-total 4308.02 KiB, precache 50 | `verification/integrated.md` |

## Media

![Two-seed spawn frames: identical town, different parked cars, greenery, and wanderers](https://github.com/user-attachments/assets/4a1bdb96-b8db-493c-8134-476ae60579b4)

Two labelled spawn frames (seeds 42 and 20261211) captured live at `7d40804`; same town geometry and UI, visibly different seeded surfaces. Full evidence: `conductor/archive/20261211-session-variety/verification/phase-4.md`.

## Review

- **Verdict:** `PASS`
- **Rounds:** 1
- **Fixed:** 2 findings (F-01 Medium, F-02 Low) in `0bf15b4`; delta re-review PASS
- **Accepted/deferred:** 0 (see `review.md`)

## Deviations and risks

- Session seed threaded through `GameDeps` into town mounting (the deps type that reaches the traffic system); the `game.test.ts` fixture pins the seed that reproduces the pre-track wanderer arrangement exactly, so boot-default variety in production costs no existing coverage.
- Phase 3's FR-6 stability assertions live in `townLayout.test.ts` beside the seeded-plan tests (plan listed a separate touch; guard outside-touch justified in `plan.md`).
- Grid identity across seeds is asserted via full data-payload equality plus per-tile method outputs — whole-object equality cannot hold across distinct method closures.
- Phase 4 guard flagged its own in-Touches deliverables (`integrated.md`, sheet, metrics) as state violations; dispositioned in `plan.md` after primary inspection.
- Coverage fallback command used in Phases 1–3 and round 1 after v8 coverage-worker timeouts on this machine; plain `pnpm test:coverage` passed first-try in Phase 4.

## Follow-ups

- none

## Rollback

```bash
# Merge commit
git revert --no-edit -m 1 <merge-commit>

# Squash commit
git revert --no-edit <squash-commit>
```

No migrations, persisted state, or feature flags: reverting restores the fixed-seed town exactly.

