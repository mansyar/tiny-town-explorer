## Summary

Fidelity Pass 1 is a visual-only enrichment pass over the whole town: rebalanced daylight with neutral tone mapping and soft shadows, crafted procedural ground surfaces and per-instance material finishing for town/vehicles/creatures, and richer FX and mission-marker treatment. Gameplay, physics, FSM, input, routing, timing, camera behavior and visible text are unchanged, and no new asset was added (precache still 49 entries).

## Track

- **ID:** `20261210-fidelity-pass-1`
- **Type:** `feature`
- **Spec:** [`conductor/archive/20261210-fidelity-pass-1/spec.md`](conductor/archive/20261210-fidelity-pass-1/spec.md)
- **Plan:** [`conductor/archive/20261210-fidelity-pass-1/plan.md`](conductor/archive/20261210-fidelity-pass-1/plan.md)
- **Review:** [`conductor/archive/20261210-fidelity-pass-1/review.md`](conductor/archive/20261210-fidelity-pass-1/review.md)

## What happened

| Phase | Goal | Result | Checkpoint | Notes |
| --- | --- | --- | --- | --- |
| 1: Lighting & Render Foundation | Daylight volume/grounding improves; pastel readability stays | verified | `90eb76f` | Deviation: renderer settings (`PCFSoftShadowMap`, `NeutralToneMapping` 1.15) set in `src/main.ts` — only place they can be set |
| 2: Town Surfacing & Props | Roads/ground/buildings/shop/park/pond/props gain crafted variation | verified | `a8e798e` | Seeded procedural ground textures + per-instance material clones; no new assets |
| 3: Vehicles & Ambient Actors | Hero/ambient fleet and creatures richer; silhouettes/fit/seating unchanged | verified | `4898912` | Deviation: one-line clone-dispose calls in `game.ts`/`townMounting.ts` |
| 4: FX & Mission Markers | Flames/splash/sparkle/rings/markers richer; timing/intensity unchanged | verified | `29cca74` | Material/colour only; pre-existing timing pins unmodified |

## Requirements

- [x] `FR-1` — Daylight richness (test: `src/game/scene.test.ts`)
- [x] `FR-2` — Town surfacing and prop craft (test: `src/game/town/townRenderer.test.ts`)
- [x] `FR-3` — Vehicle and ambient actor craft (test: `src/game/vehicle/vehicleActor.test.ts`, `src/game/traffic/trafficActors.test.ts`)
- [x] `FR-4` — FX and mission marker craft (test: `src/game/feedback/abilityFx.test.ts`, `src/game/mission/*.test.ts`)
- [x] `FR-5` — Asset contract held (no new assets; precache unchanged at 49 entries)
- [x] `FR-7` — Behavior lock: visual-only diff, no gameplay/physics/FSM/input/routing/timing/camera/text change
- [x] `NFR-1` — Budgets reported per phase, never gated (final: precache 49 / 4265 KiB, dist-total 4283 KiB)
- [x] `NFR-2` — Pastel readability preserved in all before/after views
- [x] `AC-1` — Daylight/owner-look criterion (visual evidence met; owner look pending)
- [x] `AC-2` — Town surfacing criterion (visual evidence met; owner look pending)
- [x] `AC-3` — Vehicle/actor criterion (visual evidence met; owner look pending)
- [x] `AC-4` — FX/marker criterion (visual/test evidence met; owner look pending)
- [x] `AC-5` — Asset contract (vacuous: no new assets)
- [x] `AC-6` — Evidence pack with named before/after views and report-only costs
- [x] `AC-7` — Full gate green; diff confirms the behavior lock

## Verification

| Layer | Command | Result | Evidence |
| --- | --- | --- | --- |
| lint | `pnpm check` | pass (182 files) | `conductor/archive/20261210-fidelity-pass-1/verification/integrated.md` |
| typecheck | `pnpm typecheck` | pass | `conductor/archive/20261210-fidelity-pass-1/verification/integrated.md` |
| unit | `pnpm test:coverage` | pass (72 files, 965 tests; 94.39% statements) | `conductor/archive/20261210-fidelity-pass-1/verification/integrated.md` |
| build | `pnpm build` | pass (precache 49 entries) | `conductor/archive/20261210-fidelity-pass-1/verification/integrated.md` |
| budgets (report-only) | `pnpm check:budgets` | pass (reported, not gated) | `conductor/archive/20261210-fidelity-pass-1/verification/integrated.md` |

Rework (owner-look): every fake/blob shadow plane is removed — parked-car and traffic blob modules deleted, all grounding vehicles/actors/creatures/props cast real shadow-mapped shadows (2048px map, normalBias 0.01, PCFSoft feel kept). The full gate was re-run green on the rework tree (939 tests, precache still 49 entries). Evidence: `conductor/archive/20261210-fidelity-pass-1/verification/rework-real-shadows.md`.

## Media

![Wide junction after rework: real shadow-mapped shadows, no blob planes](https://github.com/user-attachments/assets/b53b9da5-3a33-42b0-8b4a-b2eedbcd69c0)

![Spawn view after rework: real shadow-mapped shadows](https://github.com/user-attachments/assets/d81a3435-b5e9-4f5c-948d-b4e3e5ea7859)

Final-tree views captured after the real-shadows rework with the identical script used for the before-views (rectangular blob shadows under cars/creatures visible in the before frames). Full per-phase before/after packs are committed under `conductor/archive/20261210-fidelity-pass-1/verification/`.

## Review

- **Verdict:** `PASS`
- **Rounds:** 1 review round + 1 fix round (low findings only)
- **Fixed:** 3 findings (failed-swap clone dispose, Lambert emissive preservation, AC label alignment)
- **Accepted/deferred:** 1 (traffic actors have no teardown seam by design; clones live for the app lifetime — see `review.md`)

## Deviations and risks

- `src/main.ts` (Phase 1): `PCFSoftShadowMap` + `NeutralToneMapping` exposure 1.15 live in `createRenderer` because renderer properties cannot be set from `scene.ts`. No behavior risk.
- `src/game/game.ts` / `src/game/town/townMounting.ts` (Phase 3 + review fix): one-line `dispose?.()` calls so discarded actors' per-instance material clones are freed. Shared templates are never mutated or disposed.
- Owner-look approval for AC-1..AC-4 remains outstanding by design and is the final pre-merge bar; it is not claimed anywhere in the evidence.
- Phase 4 fire/order/puppy-marker views could not be captured headlessly (internal-only mission starters); treatments are pinned by 21 new unit assertions and documented in `phase-4.md`.

## Follow-ups

- none

## Rollback

```bash
# Merge commit
git revert --no-edit -m 1 <merge-commit>

# Squash commit
git revert --no-edit <squash-commit>
```

Visual-only change: reverting restores the previous materials/lighting exactly; no data migration or feature flag involved.
