# Phase 4 Verification — Input Routing Seam

- Track: 20261210-decompose-game-ts-coordinator — Decompose `game.ts` Coordinator
- Phase: 4 — Input Routing Seam
- Date: 2026-12-10
- Branch: `t3/complete-decompose-game-ts-coordinator`
- Base commit: `fa5d200bc98303a14570d20eb376a7b39c5569f5`
- Head commit (code under verification): `9d3dc6b364c360ec5cf903b30b8e2c385c35b5be`
  (`refactor(game): rewire coordinator through input routing seam`; the seam
  itself landed first as `ca590fb013f7a44ea99bb445ad7fe81ef99af829`
  `refactor(input): extract input routing seam with tap session state`; this
  evidence file is committed on top as a docs-only follow-up)
- Result: **verified**

## Summary

The input routing moved out of `createGame` in `src/game/game.ts` into the new
module `src/game/input/inputRouting.ts`, behind the narrow
`InputRoutingDeps` port (the town grid; `Pick<TargetRing, 'show'>` for the
ring; the audio `play`/`honk` slice; the fleet `activeId`/`interruptBurst`
slice; `Pick<MissionRegistry, 'tap' | 'focus' | 'isBusy'>` for the registry's
answers; `Pick<VehicleRequests, 'requestVehicle' | 'waitForVehicleReady'>`;
the coordinator-owned hand's `update`/`noteActivity`/`setEnabled` slice and
the trace's `show`/`hide`/`isDone` slice; a live `motor()` accessor for the
car's motor slice (`position`/`setPath`); and a `pressAbility()` callback into
the Phase 3 mission wiring). Behind that seam now live: the one
destination-tap answer (`tapAt`, with its mission-claims helper
`answerMissions` kept private inside the factory) — ring before routing,
mission tap awaited, vehicle-ready awaited, intent ownership enforced by
generation, route committed through `findPath` into `vehicle.setPath`; the
dead-zone `honk`; `noteActivity`; `setHelperEnabled`; the helper hand's frame
(`tickHelperHand`) with its trace show/hide, its one demo tap through the same
`tapAt`, and the siren-button demo (`demoSiren`, private) that becomes the
police car then presses the ability; and the tap session state
(`latestDestinationGeneration`, `pendingDemo`) as one explicit
`InputRoutingSessionState` object owned by the seam — the single source of
truth the moved code reads and writes, mirroring Phase 3's
`MissionSessionState`. The coordinator constructs the seam after the mission
wiring (the hand's demo reads the registry focus/busy answers and presses the
ability through it), injects the hand and trace objects it already owns (they
stay coordinator-built, as the ring and FX were injected into Phase 3's
wiring), and calls the seam: `tickMissions` ticks
`inputRouting.tickHelperHand`, and the returned `Game` delegates `tapAt`,
`honk`, `noteActivity`, `setHelperEnabled`, and the `tickHelperHand` rule
handle to the seam. `src/game/game.ts` dropped from 964 to 889 lines; the new
module is 262 lines. Public interfaces in `game.ts` (`Game`, `GameDeps`,
`GameWorld`, `GameCalmGap`, etc.) and `src/main.ts` are unchanged, and no test
files were modified.

Behavior-preserving details carried over verbatim: the generation is still
incremented before the motor check (a tap taken before the mount lands still
consumes a generation and answers nothing); the motor is still captured at
tap start through the live accessor; the ring still shows before routing; the
mission tap is still awaited before `waitForVehicleReady`; a morph failure or
a stale generation still suppresses the route; `fleet.interruptBurst()` still
runs immediately before `vehicle.setPath(route)`; the hand's frame still
ticks the hand even when the town is quiet, still shows the dropped
`[carPosition, tap]` trace when no route exists, still drops trace and demo
when the town stops needing the kid, and still fires the demo tap only once
the trace is done. Every transplanted body is byte-identical apart from the
mechanical bindings (`missionWiring.missions` became `deps.missions`,
`missionWiring.pressAbility()` became `deps.pressAbility()`, the shared
closures became `session.*`, and hand/trace/ring/audio/fleet reads became
`deps.*`). The seam calls every slice through the deps object at call time
(never destructured copies), so the suite's post-construction spies still
observe: `vi.spyOn(game.world.ring, 'show')`,
`vi.spyOn(game.world.helperTrace, 'show' | 'hide' | 'isDone')`,
`vi.spyOn(game.world.missions, 'tap')` (fed a held promise and asserted with
a `{ morphFailed: expect.any(Function) }` context), `vi.spyOn(motor,
'setPath')`, and the `vi.mock('./path/pathfinder')` factory whose
`mockReturnValueOnce(undefined)` still drives the helper hand's dropped-trace
branch through the seam's own `findPath` import — the reason the 935
unmodified tests passing is meaningful evidence here.

## Commands

| Layer | Command | Exit | Summary |
| --- | --- | --- | --- |
| Gate (exact, first attempt) | `pnpm check && pnpm typecheck && pnpm test:coverage && pnpm build` | 1 | Biome reported one formatting preference in `src/game/input/inputRouting.ts` (the `vehicleRequests` `Pick<…>` line would wrap). Fixed by wrapping that one line (retry 1 of 2). |
| Gate (exact) | `pnpm check && pnpm typecheck && pnpm test:coverage && pnpm build` | 0 | Full chain run synchronously in the foreground after the format fix: Biome 170 files clean; `tsc --noEmit` clean; 70 test files / 935 tests passed, unmodified; production build succeeded. |
| Unit + coverage | `pnpm test:coverage` (`vitest run --coverage`, within the gate) | 0 | Overall lines 91.98% (2871/3121); `inputRouting.ts` lines 86.95%; `game.ts` lines 88.88%. No coverage thresholds are configured, so the gate is the suite exit code. |
| Build | `pnpm build` (`tsc --noEmit && vite build`, within the gate) | 0 | Production build succeeded (119 modules transformed; only the pre-existing >500 kB chunk-size advice warning). |

## Acceptance criteria

| ID | Criterion | Evidence | Status |
| --- | --- | --- | --- |
| FR-4 | The tap router wiring, intent-ownership edge, tap session state, and demo-tap plumbing are extracted into `src/game/input/inputRouting.ts` behind a narrow deps/callback interface, with zero behavior change; the new module does not import `game.ts`. | `src/game/input/inputRouting.ts` created with `createInputRouting(deps)`, owning `tapAt` (ring → mission claims → vehicle-ready → generation check → `findPath` → burst interrupt → `setPath`), the intent-ownership generation, the session state, `tickHelperHand` with its trace/demo plumbing and private `demoSiren`, `honk`, `noteActivity`, and `setHelperEnabled`. The module's imports are type-only slices plus `findPath` from `../path/pathfinder` — nothing from `game.ts`. All 935 existing tests pass unmodified, including the held-tap, stale-generation, morph-failure, helper-hand demo, siren demo, and dropped-trace cases. | Pass |
| NFR-4 | The phase verification gate is green end-to-end (static checks, typecheck, tests with coverage, production build) with the suite passing unmodified. | Exact gate command `pnpm check && pnpm typecheck && pnpm test:coverage && pnpm build` exited 0 after one format fix (see Commands). No test file was edited; the only files changed by the code commits are within the phase Touches. | Pass |
| P4.T1.1 | Move tap-router hookup, intent-ownership edge, session tap state, and demo-tap plumbing. | `tapAt` and its private `answerMissions`, the generation counter, the tick helper frame with trace show/hide and demo-tap firing, the private `demoSiren`, `honk`, `noteActivity`, and `setHelperEnabled` all live in `createInputRouting` now; the coordinator only constructs the seam and delegates (`inputRouting.tapAt/honk/noteActivity/setHelperEnabled/tickHelperHand`, `tickMissions` → `inputRouting.tickHelperHand`). | Pass |
| P4.T1.2 | Single source of truth for session state (explicit state object where the closure shared it). | `InputRoutingSessionState { latestDestinationGeneration, pendingDemo }` is created once inside `createInputRouting`, returned as `inputRouting.session`, and is the only copy every moved function mutates (`session.latestDestinationGeneration` incremented/read at the intent edge; `session.pendingDemo` set/cleared/copied in the hand's frame). Unlike Phase 3's mission session it needs no `world` mirroring, because neither field was ever on `GameWorld`. | Pass |
| P4.T2.1 | Replace the closure blocks with seam calls; delete moved code. | Deleted from `game.ts`: the `pendingDemo` and `latestDestinationGeneration` declarations, the `tapAt` and `answerMissions` blocks, the `tickHelperHand` and `demoSiren` blocks, the `honk`, `noteActivity`, and `setHelperEnabled` locals, the now-unused `findPath` runtime import, and the stale "stays at the edge until Phase 4" clause in the `missionsTick` comment. Callsites now delegate to `inputRouting.*`. | Pass |

## Evidence paths

- `src/game/input/inputRouting.ts` — the extracted seam (`createInputRouting`, `InputRouting`, `InputRoutingDeps`, `InputRoutingSessionState`).
- `src/game/game.ts` — rewired coordinator: seam construction after the mission wiring with injected ports, `inputRouting.tickHelperHand` in `tickMissions`, `Game` delegates to the seam, deletion of the moved closures.
- This file: `conductor/tracks/20261210-decompose-game-ts-coordinator/verification/phase-4.md`.
- Code commits: `ca590fb013f7a44ea99bb445ad7fe81ef99af829` and `9d3dc6b364c360ec5cf903b30b8e2c385c35b5be` on `t3/complete-decompose-game-ts-coordinator`.

## Deviations

None. No files outside the phase Touches (`src/game/game.ts`,
`src/game/input/inputRouting.ts`) were changed by the code commits; no test
edits were needed; public interfaces in `game.ts` and `src/main.ts` are
untouched. The only write outside Touches is this evidence file, as the brief
requires. The first `pnpm check` run failed on one Biome formatting
preference in `inputRouting.ts`; wrapping that one line was a fix within the
retry allowance, not a scope deviation.

## Notes

- The seam must not import `game.ts` (brief constraint): its ports are
  structural slices (`Pick<…>` over the ring, registry, vehicle requests,
  hand, and trace; inline fleet/audio slices), so the coordinator's own
  objects satisfy them without any import of the coordinator.
- The helper hand and trace stay coordinator-built and are injected, the same
  pattern Phase 3 used for the ring and FX: construction order and scene-add
  order are untouched, and `advance` still ticks `helperTrace.update` on the
  coordinator's object. What moved is the hand's *frame logic* — focus read,
  trace show/hide, demo tap, siren demo — which is the Phase 4 surface.
- `selectVehicle` and `callErrandNow` stay coordinator-side: neither is part
  of the tap-router hookup (the former is the HUD vehicle picker over
  `vehicleRequests`, the latter answers the errand bell through the Phase 3
  rotation), and the brief's moved surface does not include them.
- The motor arrives as a live accessor because it mounts after the seam is
  built; `tapAt` still captures it at tap start, so a tap taken before the
  mount is answered exactly as it was at the edge (generation consumed, no
  ring, no route).
- The seam imports `findPath` directly rather than receiving it as a dep;
  `game.test.ts`'s `vi.mock('./path/pathfinder')` intercepts by resolved
  module, so the held `mockReturnValueOnce(undefined)` still drives the
  dropped-trace branch — verified by the unmodified suite passing.
- Coverage: `inputRouting.ts` lines 86.95% under the unmodified suite; the
  uncovered remainder is the same pre-existing defensive branches the deleted
  closures carried (the morph-failed closure body, the siren-demo press, and
  the moved one-liner delegates). Overall lines 91.98%, no thresholds
  configured. Coverage fallback recorded in `conductor/workflow.md` was not
  needed.
- Working tree was clean of unrelated changes after the code commits
  (`git status --short` showed only the two Touches files before staging);
  build output under `dist/` is untracked/ignored as before.
