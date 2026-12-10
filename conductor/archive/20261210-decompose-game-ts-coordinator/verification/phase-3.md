# Phase 3 Verification — Mission Wiring Seam

- Track: 20261210-decompose-game-ts-coordinator — Decompose `game.ts` Coordinator
- Phase: 3 — Mission Wiring Seam
- Date: 2026-12-10
- Branch: `t3/complete-decompose-game-ts-coordinator`
- Base commit: `27f0fe51996f862543f06b9bd1aa92951f3a293c`
- Head commit (code under verification): `469c9cdab769dbb8a1add39077575f07389241b4`
  (`refactor(game): extract mission wiring seam`; this evidence
  file is committed on top as a docs-only follow-up)
- Result: **verified**

## Summary

The four-mission setup moved out of `createGame` in `src/game/game.ts` into
the new module `src/game/mission/missionWiring.ts`, behind the narrow
`MissionWiringDeps` port (grid, scene add/remove, calm gap, the fleet's
`activeId`/`setActive`/`requestAbility` slice, the audio
`play`/`playAbility`/`ding` slice, the HUD
`setActive`/`setAbilityVisible`/`setPolicePulse`/`setErrandAvailable` slice,
the Phase 2 `fxAudio` seam, a `Pick<AbilityFx, 'burst'>` slice, the target
ring's `show`, the sun's `hide`, `vehicleRequests.requestVehicle`, the
coordinator's `spawn`, and `carPosition()`/`heading()` accessors). Behind
that seam now live: the four mission constructions (fire, ice-cream, park,
puppy) with their FX, markers, spots, and pups; pacer selection
(`createFirePacer`, `createIceCreamPacer`); the shared calm-gap mission
rotation (`createMissionRotation` over `['fire', 'iceCream', 'park',
'puppy']`); the four celebrations (built on `fxAudio.celebrationDeps`); the
session state (`fireTotal`, `abilityVisible`, `serveArmed`, litter,
litterField, puppyPending, puppySpot, puppyOwnerHouseId, doorRun,
frameCarPosition) as a single `MissionSessionState` object; the registry
contribution — one `createMissionRegistry([...four entries...],
missionFocusResolver)` call whose resolver and taps read the car position
and spot through the session at call time; and the mission behaviours the
coordinator used to close over: the per-mission tick helpers
(`tickFireMission`, `tickOrderMission`, `tickParkMission`, `absorb`,
`tickPuppyMission`, `advanceDoorRun`, `clearPuppyStage`, `deliverPuppy`),
the start/light entry points (`startPark`, `startPuppy`, `lightFire`,
`lightOrder`, `headToGarbageTruck`), `tickPacers` (rotation dispatch plus
the errand-available HUD note), `serveArmedNow`, `distanceToFire`,
`activate`, and — completing Phase 2's deferral — `pressAbility` (jingle →
`serveGate.noteJingle`, spray → `mission.spray()` when the hose is ready),
`sweepGulpCluster`, and `onSirenCast`. The coordinator injects the objects
it already owns and calls the seam: `missionsTick` ticks
`missionWiring.missions`, `answerMissions` taps it, `tickHelperHand` reads
its focus/busy, `demoSiren` presses through it, `tickMissions` dispatches
`missionWiring.tickPacers`, `advance` ticks `missionWiring.fire` and
`missionWiring.orderMarker`, and the returned rule handles delegate to the
seam. `src/game/game.ts` dropped from 1,552 to 964 lines; the new module
is 910 lines. Public interfaces in `game.ts` (`Game`, `GameDeps`,
`GameWorld`, `GameCalmGap`, etc.) and `src/main.ts` are unchanged, and no
test files were modified.

Behavior-preserving details carried over verbatim: construction happens in
the same order with the same arguments, scene adds in the same order; the
rotation still receives `...calmGap` and the same four mission ids in the
same order; the registry still registers fire, ice-cream, park, puppy in
that order and still resolves focus through `missionFocus` over the same
inputs; every transplanted function body is byte-identical apart from the
mechanical bindings (`world.X` session reads became `session.X`, the
coordinator's `carPosition()` became `deps.carPosition()`,
`motor?.heading() ?? 0` became `deps.heading()`). The session object is
the single source of truth: the `world` literal's session fields are
getter/setter accessors delegating to `missionWiring.session.*`, so
`world.frameCarPosition = …` (the registry frame record in `missionsTick`)
still lands in the same place the wiring reads, and tests reading
`world.litter`/`world.puppyPending`/etc. observe the live state. The seam
calls methods through the injected objects and through its own mission
objects on every invocation (never destructured copies), so the suite's
post-construction `vi.spyOn(game.world.mission, …)` / `world.missions.tap`
/ `world.fx.burst` interception still observes every tick and tap — the
reason the 935 unmodified tests passing is meaningful evidence here.

One ordering subtlety: the celebrations are built from
`fxAudio.celebrationDeps`, so the wiring is constructed after the FX seam;
the FX seam's two mission callbacks (`onGulpSweep`, `onSirenCast`) are
therefore late-bound delegations (`missionWiring.sweepGulpCluster()` /
`missionWiring.onSirenCast()`) over a `let` declared before the seam. No
cast can fire before `createMissionWiring` returns, so the delegation is
indistinguishable from the direct callbacks Phase 2 injected.

## Commands

| Layer | Command | Exit | Summary |
| --- | --- | --- | --- |
| Static | `pnpm check` (`biome check .`) | 1 (first attempt) | 18 errors: `useImportType` on the type-only factory imports retained in `game.ts` for the unchanged `GameWorld` `ReturnType<typeof …>` fields, plus formatting preferences in `missionWiring.ts`. Fixed by `pnpm exec biome check --write` on the two Touches files (retry 1 of 2). |
| Gate (exact) | `pnpm check && pnpm typecheck && pnpm test:coverage && pnpm build` | 0 | Full chain run synchronously in the foreground after the Biome fix: Biome 169 files clean; `tsc --noEmit` clean; 70 test files / 935 tests passed, unmodified; production build succeeded. |
| Unit + coverage | `pnpm test:coverage` (`vitest run --coverage`, within the gate) | 0 | Overall lines 91.97% (2867/3117); `missionWiring.ts` lines 97.09%; `game.ts` lines 88.23%. No coverage thresholds are configured, so the gate is the suite exit code. |
| Build | `pnpm build` (`tsc --noEmit && vite build`, within the gate) | 0 | Production build succeeded (118 modules transformed; only the pre-existing >500 kB chunk-size advice warning). |

## Acceptance criteria

| ID | Criterion | Evidence | Status |
| --- | --- | --- | --- |
| FR-2 | Four-mission setup, pacers, calm gap, and registry contribution live in one module behind a narrow seam, with the registry seam intact (missions join without new tick/tap blocks in the coordinator) and zero behavior change. | `src/game/mission/missionWiring.ts` created with `createMissionWiring(deps)`, owning the four mission constructions, both pacers, the shared rotation, the celebrations, the session state, and the single `createMissionRegistry` call; `src/game/game.ts` delegates through `missionWiring.missions.tick/tap/focus/isBusy` — no per-mission tick or tap block remains in the coordinator. All 935 existing tests pass unmodified, including the spies on `world.mission`/`orders`/`park`/`puppy.update`, `world.rotation.update`, and `world.missions.tap`. The new module imports nothing from `game.ts`. | Pass |
| NFR-4 | The phase verification gate is green end-to-end (static checks, typecheck, tests with coverage, production build) with the suite passing unmodified. | Exact gate command `pnpm check && pnpm typecheck && pnpm test:coverage && pnpm build` exited 0 after one Biome safe-fix pass (see Commands). No test file was edited; the only files changed by the code commit are within the phase Touches. | Pass |
| P3.T1.1 | Move mission construction, pacer selection, shared calm gap, and registry/`missionFocus` handoff. | The seam constructs fire/ice-cream/park/puppy (with `fireFx`, `orderMarker`, `orderBeats`, `serveGate`, `parkPickup`, `puppySpots`, `pawMarker`, `heartMarker`, `spotPup`, `riderPup`), selects both pacers, builds the rotation from `...calmGap` over the four ids in order, builds the celebrations on `fxAudio.celebrationDeps`, and contributes all four to one registry whose focus resolver is `missionFocus` over `frameCarPosition`/litter/`puppyPending`/`puppySpot` read from the session at call time. | Pass |
| P3.T1.2 | Keep the registry seam (missions join without new tick/tap blocks) intact. | `createMissionRegistry` is called exactly once, inside the seam, with the four entries in registration order; the coordinator reaches missions only through `missionWiring.missions` (tick/tap/focus/isBusy) and the seam's own tick helpers. A fifth mission would join by adding one entry and one tick helper in the seam — no coordinator block. | Pass |
| P3.T2.1 | Replace the closure blocks with seam calls; delete moved code. | Deleted from `game.ts`: the inline mission/pacer/rotation/park/puppy construction block and the inline `createMissionRegistry` call; the session locals (`fireTotal`, `abilityVisible`, `serveArmed`); `activate`, `headToGarbageTruck`, `firePoint`, `distanceToFire`, `orderPoint`, `distanceToOrder`, `serveArmedNow`, `tickFireMission`, `tickOrderMission`, `tickParkMission`, `absorb`, `tickPuppyMission`, `advanceDoorRun`, `clearPuppyStage`, `deliverPuppy`, `startPark`, `startPuppy`, `nearestLitterPoint`, `distanceToLitter`, `ownerPoint`, `lightFire`, `lightOrder`, `tickPacers`, `pressAbility`, `sweepGulpCluster`, `onSirenCast`; and the module constants `RIDE_HEIGHT`/`DOOR_RUN_SECONDS`. Coordinator callsites now delegate (`missionWiring.activate` from `restoreVehicleActor`/`commitVehicleActor`, `missionWiring.pressAbility` from `demoSiren`, `missionWiring.tickPacers` from `tickMissions`, `missionWiring.rotation.callNow()` from `callErrandNow`, `missionWiring.fire.update`/`orderMarker.update` from `advance`, rule handles in the returned `Game`). | Pass |

## Evidence paths

- `src/game/mission/missionWiring.ts` — the extracted seam (`createMissionWiring`, `MissionWiring`, `MissionWiringDeps`, `MissionSessionState`).
- `src/game/game.ts` — rewired coordinator: seam construction with injected ports, `world` literal delegating mission objects and session accessors, seam call sites, deletion of the mission closures.
- This file: `conductor/tracks/20261210-decompose-game-ts-coordinator/verification/phase-3.md`.
- Code commit: `469c9cdab769dbb8a1add39077575f07389241b4` on `t3/complete-decompose-game-ts-coordinator` (2 files changed, 1121 insertions, 787 deletions).

## Deviations

None. No files outside the phase Touches (`src/game/game.ts`,
`src/game/mission/missionWiring.ts`) were changed by the code commit; no
test edits were needed; public interfaces in `game.ts` and `src/main.ts`
are untouched. The only write outside Touches is this evidence file, as
the brief requires. The first `pnpm check` run failed on Biome
`useImportType`/format preferences in the two Touches files; applying
Biome's safe fixes was a fix within the retry allowance, not a scope
deviation.

## Notes

- The seam must not import `game.ts` (brief constraint): its ports are
  structural slices (`Pick<AbilityFx, 'burst'>`, `{ add, remove }` for the
  scene, the fleet/audio/HUD slices), so the coordinator's own objects
  satisfy them without any import of the coordinator. The fleet itself
  stays coordinator-owned (built before the FX seam, and `VehicleRequests`
  wraps it); the wiring receives only the three-method slice it uses.
- The helper hand and its trace stay coordinator-side in this phase
  (`tickHelperHand`, `demoSiren`, `pendingDemo`): the hand is a Phase 4
  surface, and it now reads focus/busy through `missionWiring.missions`
  and presses through `missionWiring.pressAbility()`. The sun is built
  coordinator-side because the Phase 2 FX seam needs it before the wiring
  exists; `world.sun` still references the coordinator's object, and the
  wiring receives the same object for its `hide` slice.
- `GameWorld`'s mission fields are unchanged `ReturnType<typeof …>`
  declarations, so `game.ts` retains type-only imports of the mission
  factories (`import type { createFireMission } …` after the Biome fix);
  the runtime values now live in the seam.
- Session state has a single source of truth in the seam
  (`missionWiring.session`); the `world` literal mirrors it through
  accessors rather than copying values at construction, because the
  contract suite reads and writes `world.litter`, `world.puppyPending`,
  `world.puppySpot`, and `world.frameCarPosition` directly.
- Coverage: `missionWiring.ts` lines 97.09% under the unmodified suite;
  the uncovered remainder is the same pre-existing defensive branches the
  deleted closures carried. Overall lines 91.97%, no thresholds
  configured. Coverage fallback recorded in `conductor/workflow.md` was
  not needed.
- Working tree was clean of unrelated changes after the code commit
  (`git status --porcelain` showed only the two Touches files before
  staging); build output under `dist/` is untracked/ignored as before.
