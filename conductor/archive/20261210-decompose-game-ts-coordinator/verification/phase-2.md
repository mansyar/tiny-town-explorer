# Phase 2 Verification — FX/Audio Wiring Seam

- Track: 20261210-decompose-game-ts-coordinator — Decompose `game.ts` Coordinator
- Phase: 2 — FX/Audio Wiring Seam
- Date: 2026-12-10
- Branch: `t3/complete-decompose-game-ts-coordinator`
- Base commit: `2cd9c9de0b8e586bb4b12c370038588576008ec4`
- Head commit (code under verification): `2eb91e6ac14946ec627fc1bc350784d8823ce03f`
  (`refactor(game): extract FX/audio wiring seam`; this evidence
  file is committed on top as a docs-only follow-up)
- Result: **verified**

## Summary

The FX/audio wiring moved out of `createGame` in `src/game/game.ts` into the
new module `src/game/feedback/fxAudioWiring.ts`, behind the narrow
`FxAudioWiringDeps` port (`fx`, `audio`, `sun`, `onGulpSweep`, `onSirenCast`).
Behind that seam now live: the bonk count and its chime edge
(`noteBonkCount`), the celebration hookups shared by all four missions
(`celebrationDeps`: sun/cheer/drop/cheer-burst mapping plus the unified
sparkle), the ability-cast bursts and siren flash (`applyAbilityEvent`), the
morph puff (`morphPuff`), and the pond splash puff+sploosh pair
(`pondSplash`). The coordinator injects the feedback objects it already owns
— the ability FX pool, the audio engine's `play`/`sploosh` slice, and the
sun — and calls the seam from `pressAbility`, `commitVehicleActor`,
`tickVehicle`, and the four `createCelebration` constructions. The two
mission side effects a cast carries stay with their owners as injected
callbacks: `sweepGulpCluster` (the garbage sweep, ex-gulp branch of
`applyAbilityEvent`) and `onSirenCast` (the puppy answer, now without its
flash, which the seam throws first). The new module imports only types
(`SampledSound`, `MissionCelebrationDeps`, `SunFx`, `Vec2`, `AbilityEvent`,
`AbilityFx`); it does not import `game.ts`. Public interfaces in `game.ts`
(`Game`, `GameDeps`, `GameWorld`, etc.) and `src/main.ts` are unchanged, and
no test files were modified.

Behavior-preserving details carried over verbatim: the bonk chime fires
exactly when the motor's bonk total has moved past the last count heard —
several bonks between frames still chime once, and an already-heard count
never replays (`noteBonkCount(count)` compares against the seam's own
`bonks`, mirroring the deleted coordinator closure); celebration recipes
still run sun → cheer → burst fallback → sparkle at the same site in the
same order; ability casts still burst spray/cones/gulp and flash the siren
before the gulp sweep and the puppy answer run; the jingle event still
produces no visual; the morph puff still fires inside `commitVehicleActor`'s
try block after fleet activation, burst before poof sound; the pond entry
still bursts a poof with the sploosh. The seam calls `deps.fx.burst` /
`deps.fx.flash` / `deps.audio.play` through the injected objects on every
invocation (never a destructured copy), so the suite's post-construction
`vi.spyOn(game.world.fx, …)` interception still observes every cast — the
reason the 935 unmodified tests passing is meaningful evidence here.
`motor.bonkCount()` is a pure getter, so reading it once per frame at the
call site is indistinguishable from the old two reads.

## Commands

| Layer | Command | Exit | Summary |
| --- | --- | --- | --- |
| Static | `pnpm check` (`biome check .`) | 1 (first attempt) | One `organizeImports` error in the new module: Biome wanted the type imports sorted (`../mission/...`, `../town/...`, `../vehicle/...` before `./abilityFx`). Fixed by applying that order (retry 1 of 2). |
| Gate (exact) | `pnpm check && pnpm typecheck && pnpm test:coverage && pnpm build` | 0 | Full chain run synchronously in the foreground after the import-order fix: Biome 168 files clean; `tsc --noEmit` clean; 70 test files / 935 tests passed, unmodified; production build succeeded. |
| Unit + coverage | `pnpm test:coverage` (`vitest run --coverage`, within the gate) | 0 | Overall lines 91.65% (2835/3093); `fxAudioWiring.ts` lines 92.85% (uncovered lines 124–125 — the `pondSplash` burst+sploosh pair; no existing test drives the car into the pond); `game.ts` lines 94.5%. No coverage thresholds are configured, so the gate is the suite exit code. |
| Build | `pnpm build` (`tsc --noEmit && vite build`, within the gate) | 0 | Production build succeeded (117 modules transformed; only the pre-existing >500 kB chunk-size advice warning). |

## Acceptance criteria

| ID | Criterion | Evidence | Status |
| --- | --- | --- | --- |
| FR-5 | FX/audio wiring (bonk/chime edge, bursts, puff, applause hooks) is extracted to its own module with behavior identical to the coordinator closures it replaces. | `src/game/feedback/fxAudioWiring.ts` created with `createFxAudioWiring`, holding the bonk count, `celebrationDeps`, `noteBonkCount`, `morphPuff`, `pondSplash`, and `applyAbilityEvent`; `src/game/game.ts` rewire deletes the moved blocks (`bonks` state, `celebrationDeps` literal, morph-puff pair, `applyAbilityEvent`, pond-splash pair). All 935 existing tests pass unmodified, including the spies on `world.fx.burst`/`flash`, the celebration-through-shared-deps test, and the bonk-chime mission cases. | Pass |
| NFR-4 | The phase verification gate is green end-to-end (static checks, typecheck, tests with coverage, production build) with the suite passing unmodified. | Exact gate command `pnpm check && pnpm typecheck && pnpm test:coverage && pnpm build` exited 0 after one import-order fix (see Commands). No test file was edited; the only files changed by the code commit are within the phase Touches. | Pass |
| P2.T1.1 | Bonk counting/chime edge and burst/puff/applause hookups moved behind a narrow interface. | `FxAudioWiringDeps { fx, audio, sun, onGulpSweep, onSirenCast }` injected by `createFxAudioWiring({...})` inside `createGame`; the seam owns the bonk count, the celebration `play`/`sparkle` mapping, the spray/cones/gulp bursts and siren flash, the morph puff pair, and the pond poof+sploosh pair. The included pond pair is a standalone puff hookup in `tickVehicle` of the same shape as the morph puff (P2.T1.1's "burst/puff/applause hookups"); the park-pickup poofs and gulp remain inside `absorb`, where they interleave litter-field removal and mission completion (Phase 3 mission wiring). | Pass |
| P2.T1.2 | Counting-at-the-edge semantics preserved exactly (no double-count, no missed chime). | The seam's `noteBonkCount` keeps the single `bonks` high-water mark: it plays `bonk` only when the incoming count exceeds the last heard count, then adopts the new count — identical outcomes to the deleted `if (motor.bonkCount() > bonks) { bonks = …; audio.play('bonk'); }` block, including one chime for several bonks in one frame gap and no replay. Exercised by the unmodified living-town tests that drive real motors into bonks and assert `audio.play('bonk')`. | Pass |
| P2.T2.1 | The coordinator calls the seam and the moved closure code is deleted. | Call sites rewired: `pressAbility` dispatches each event through `fxAudio.applyAbilityEvent(event, carPosition(), motor?.heading() ?? 0)`; `commitVehicleActor` throws the morph puff via `fxAudio.morphPuff(…)`; `tickVehicle` reports `fxAudio.noteBonkCount(motor.bonkCount())` and `fxAudio.pondSplash(…)` on pond entry; the four celebrations are built on `fxAudio.celebrationDeps`. Deleted from `game.ts`: the `bonks` variable and comment, the `celebrationDeps` literal, the inline morph-puff pair, `applyAbilityEvent`, the siren flash line, and the pond-splash pair. | Pass |

## Evidence paths

- `src/game/feedback/fxAudioWiring.ts` — the extracted seam (`createFxAudioWiring`, `FxAudioWiring`, `FxAudioWiringDeps`).
- `src/game/game.ts` — rewired coordinator: seam construction with injected ports/callbacks, seam call sites, deletion of the wiring closures.
- This file: `conductor/tracks/20261210-decompose-game-ts-coordinator/verification/phase-2.md`.
- Code commit: `2eb91e6ac14946ec627fc1bc350784d8823ce03f` on `t3/complete-decompose-game-ts-coordinator` (2 files changed, 187 insertions, 63 deletions).

## Deviations

None. No files outside the phase Touches (`src/game/game.ts`,
`src/game/feedback/fxAudioWiring.ts`) were changed by the code commit; no test
edits were needed; public interfaces in `game.ts` and `src/main.ts` are
untouched. The only write outside Touches is this evidence file, as the brief
requires. The first `pnpm check` run failed on one Biome import-order
preference in the new module; applying the sorted order was a fix within the
retry allowance, not a scope deviation.

## Notes

- The seam must not import `game.ts` (brief constraint): its audio port is a
  structural `{ play(id: SampledSound), sploosh() }` slice and its `fx`/`sun`
  ports are `Pick<AbilityFx, …>` / `Pick<SunFx, 'show'>`, so `GameAudio` and
  the world-side `fx`/`sun` objects satisfy it without any import of the
  coordinator. The FX pool and sun themselves stay coordinator-owned world
  objects (`world.fx`, `world.sun`) because the contract suite observes and
  spies on them; the seam only throws through them.
- `pressAbility` keeps the cast's sequencing in the coordinator —
  `audio.playAbility(events)`, the jingle's serve-arm, then the per-event
  seam calls, then the spray-counts-a-burst check — because the jingle and
  spray steps are mission side effects (serve gate, fire FSM), not wiring.
  They are the natural Phase 3 mission-wiring surface. Likewise the
  park-pickup poof/gulp inside `absorb` stay until Phase 3: they are
  interleaved with litter-field removal and `park.finish()`.
- `pondSplash` (lines 124–125) is the one uncovered pair in the new module:
  no existing test drives the car into the pond, a pre-existing gap that
  moved with the code unchanged. The module's remaining lines are covered by
  the unmodified suite (92.85% of lines).
- Coverage fallback recorded in `conductor/workflow.md` was not needed: the
  default-worker coverage run completed in ~8.5 s.
- Working tree was clean of unrelated changes after the code commit
  (`git status --porcelain` showed only the two Touches files before
  staging); build output under `dist/` is untracked/ignored as before.
