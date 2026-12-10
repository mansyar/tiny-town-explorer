# Phase 1 Verification — Vehicle-Request Serialization Seam

- Track: 20261210-decompose-game-ts-coordinator — Decompose `game.ts` Coordinator
- Phase: 1 — Vehicle-Request Serialization Seam
- Date: 2026-12-10
- Branch: `t3/complete-decompose-game-ts-coordinator`
- Base commit: `8dc5f42cf42de708018f82093b5eedd330bf8085`
- Head commit (code under verification): `06422aa211be6587386fb0a222f1b51d3a2477cb`
  (`refactor(game): extract vehicle-request serialization seam`; this evidence
  file is committed on top as a docs-only follow-up)
- Result: **verified**

## Summary

The serialized vehicle-replacement queue moved out of `createGame` in
`src/game/game.ts` into the new module `src/game/vehicle/vehicleRequests.ts`,
behind the narrow `VehicleRequestDeps<Actor>` port interface (`load`, `commit`,
`setPending`). The coordinator now injects three callbacks — `loadVehicleActor`,
`commitVehicleActor`, and `hud.setPending(key)` — and calls the seam for every
mission/selection request, the direct `swapVehicle`, and `waitForVehicleReady`.
The new module imports only types (`MissionTapContext`, `VehicleId`); it does
not import `game.ts`. Public interfaces in `game.ts` (`Game`, `GameDeps`, etc.)
and `src/main.ts` are unchanged, and no test files were modified.

Behavior-preserving details carried over verbatim: one replacement in flight at
a time; mission requests are never cancelled once accepted; queued HUD
selections are skipped only when a newer selection generation superseded them;
the pending HUD answer is raised synchronously on a selection tap and withdrawn
exactly once by the request that raised it (guarded by generation, including
the throw-safe catch around `setPending`); a failed morph still reports through
`MissionTapContext.morphFailed()`. `loadVehicleActor` / `commitVehicleActor` /
`restoreVehicleActor` deliberately stayed in `game.ts`: they read and write the
live actor, the world mirror, the scene, and fleet activation, so they are the
commit-side ports the seam calls, not part of the queue.

## Commands

| Layer | Command | Exit | Summary |
| --- | --- | --- | --- |
| Static | `pnpm check` (`biome check .`) | 1 (first attempt) | One formatting error in the new module: Biome wanted the `request.resolve(...)` call in `runVehicleRequest` on one line. Fixed by applying the formatter's layout (retry 1 of 2). |
| Static | `pnpm check` | 0 | 167 files checked, no errors. |
| Static (types) | `pnpm typecheck` (`tsc --noEmit`) | 0 | No type errors. |
| Unit + coverage | `pnpm test:coverage` (`vitest run --coverage`) | 0 | 70 test files / 935 tests passed, unmodified. Overall lines 92.15% (2842/3084); `vehicleRequests.ts` lines 96.42% (uncovered lines 76, 169 — the catch branches for throwing ports); `game.ts` lines 94.51%. |
| Build | `pnpm build` (`tsc --noEmit && vite build`) | 0 | Production build succeeded (116 modules transformed; only the pre-existing >500 kB chunk-size advice warning). |
| Gate (exact) | `pnpm check && pnpm typecheck && pnpm test:coverage && pnpm build` | 0 | Full chain re-run synchronously in the foreground after the format fix; every layer above passed in one run. |

## Acceptance criteria

| ID | Criterion | Evidence | Status |
| --- | --- | --- | --- |
| FR-1 | Serialized vehicle replacement (request modes, pending-request state, serialization logic) lives in its own module with behavior identical to the coordinator closure it replaces. | `src/game/vehicle/vehicleRequests.ts` created with `VehicleRequestMode`, the pending-request queue, generations, drain/run/settle logic, and `requestVehicle` / `swapVehicle` / `waitForVehicleReady`; `src/game/game.ts` rewire deletes the closures (157 deletions, 20 insertions in `game.ts`). All 935 existing tests pass unmodified, proving identical observable behavior (serialization order, stale-selection skip, pending-answer raise/withdraw, `morphFailed` reporting). | Pass |
| NFR-4 | The phase verification gate is green end-to-end (static checks, typecheck, tests with coverage, production build) with the suite passing unmodified. | Exact gate command `pnpm check && pnpm typecheck && pnpm test:coverage && pnpm build` exited 0 after one formatting fix (see Commands). No test file was edited; the only files changed by the code commit are within the phase Touches. | Pass |
| P1.T1.1 | Request modes, pending-request state, and serialization logic moved to `vehicle/vehicleRequests.ts`. | New module owns `latestVehicleRequest`, `latestSelectionGeneration`, `pendingSelectionGeneration`, `vehicleBusy`, `vehicleQueue`, and `vehicleReadyWaiters`; `VehicleRequestMode` is exported from the seam and imported by `game.ts` for the `commitVehicleActor` signature. | Pass |
| P1.T1.2 | A narrow deps/callback interface is exposed; the new module does not import `game.ts`. | `VehicleRequestDeps<Actor> { load, commit, setPending(id \| undefined) }` injected by `createVehicleRequests({...})` inside `createGame`; the module imports only `MissionTapContext` and `VehicleId` types. Verified by grep: no `game` import in `vehicleRequests.ts`, and no remaining references to the moved state/helpers in `game.ts`. | Pass |
| P1.T2.1 | The coordinator calls the seam and the moved closure code is deleted. | Call sites rewired: fire, iceCream, garbage (park), and police mission morphs; `tapAt` waits via `vehicleRequests.waitForVehicleReady()`; `selectVehicle` requests via the seam; the returned `Game` handle exposes `swapVehicle: vehicleRequests.swapVehicle`. `runVehicleRequest`, `settlePendingSelection`, `drainVehicleQueue`, `enqueueVehicleRequest`, the local `requestVehicle`/`swapVehicle`/`waitForVehicleReady`, the queue state variables, and `PendingVehicleRequest` are deleted from `game.ts`. | Pass |

## Evidence paths

- `src/game/vehicle/vehicleRequests.ts` — the extracted seam (`createVehicleRequests`, `VehicleRequests`, `VehicleRequestDeps`, `VehicleRequestMode`).
- `src/game/game.ts` — rewired coordinator: seam construction with injected ports, seam call sites, deletion of the queue closures.
- This file: `conductor/tracks/20261210-decompose-game-ts-coordinator/verification/phase-1.md`.
- Code commit: `06422aa211be6587386fb0a222f1b51d3a2477cb` on `t3/complete-decompose-game-ts-coordinator` (2 files changed, 221 insertions, 157 deletions).

## Deviations

None. No files outside the phase Touches (`src/game/game.ts`,
`src/game/vehicle/vehicleRequests.ts`) were changed by the code commit; no test
edits were needed; public interfaces in `game.ts` and `src/main.ts` are
untouched. The only write outside Touches is this evidence file, as the brief
requires. The first `pnpm check` run failed on one Biome formatting preference
in the new module; applying the formatter's one-line layout was a fix within
the retry allowance, not a scope deviation.

## Notes

- The seam is generic over the actor type (`VehicleRequestDeps<Actor>`) so it
  never needs to import the coordinator's local `VehicleActor` alias; the
  coordinator instantiates it with the loaded-actor type it already uses.
- `loadVehicleActor` / `commitVehicleActor` / `restoreVehicleActor` remain in
  `game.ts` by design (see Summary): they are scene/fleet ports, and Phase 1
  only extracts the serialization queue.
- Coverage fallback recorded in `conductor/workflow.md` was not needed: the
  default-worker coverage run completed in ~10.5 s.
- Working tree was clean after the code commit (`git status --porcelain` empty);
  the first verification run's automatic `pnpm install` made no changes
  (lockfile already up to date).
