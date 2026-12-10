# Phase 5 Verification — Town Mounting Seam

- **Track:** 20261210-decompose-game-ts-coordinator — Decompose `game.ts` Coordinator
- **Phase:** 5 — Town Mounting Seam
- **Date:** 2026-12-10
- **Branch:** `t3/complete-decompose-game-ts-coordinator`
- **Base commit:** `4087f2a8905286d3e3708ba6bda8f56c5a14dddd`
- **Head commit:** `3cd7e84c537d93fd1560d225a209878c2ac1b0c6` (`refactor(town): extract town mounting seam`)
- **Result:** verified

## Summary

The async measured-window town mounting was extracted from `createGame` in
`src/game/game.ts` into the new seam module `src/game/town/townMounting.ts`
(`createTownMounting(deps): TownMounting`, 235 lines). The seam owns the
mount slots object (`library`, `town`, `pondWatcher`, `pondDucks`, `traffic`,
`trafficActors`, `trafficShadows`, `motor`, `actor`) as the single copy, the
`driven` promise, the fleet warm, and the mount sequence itself. The
coordinator mirrors the slots onto `world` through get/set accessors — the
same pattern Phase 3 uses for the mission session — and reads/writes the
seam's slots at call time for the vehicle load/commit/restore paths, car
position, heading, `tickVehicle`, and `advance`. Construction starts no work;
the coordinator calls `townMounting.mount()` at the same edge the inline
`mount()` used to start, after `world` and every other seam exist.
`game.ts` shrank from 889 to 807 lines. Zero behavior change: all 935
existing tests pass unmodified, and `src/main.ts` and the public interfaces
in `game.ts` (`Game`, `GameDeps`, `GameWorld`, …) are unchanged.

## Commands

| Layer | Command | Exit | Summary |
| --- | --- | --- | --- |
| Lint | `pnpm check` (attempt 1) | 1 | Biome: unused `createModelLibrary` in a type-only import in `townMounting.ts`; two import-format collapses (`game.ts`, `townMounting.ts`). Fixed imports/formatting. |
| Gate (attempt 2, retry 1) | `pnpm check && pnpm typecheck && pnpm test:coverage && pnpm build` | 0 | Biome clean (171 files); `tsc --noEmit` clean; **935/935 tests passed** (70 files); coverage 91.36% statements / 91.23% lines overall, `townMounting.ts` 100% lines; Vite build succeeded (120 modules, PWA precache 49 entries). |

## Acceptance criteria

| ID | Criterion | Evidence | Status |
| --- | --- | --- | --- |
| FR-3 | Town/scene mounting extracted with mount-window invariants and mount order unchanged | `src/game/town/townMounting.ts` `createTownMounting` owns `mount()`; full gate green (below) | Pass |
| NFR-1 | Zero behavior change; existing tests pass unmodified | 935/935 tests pass; `git status` shows only `src/game/game.ts` modified and `src/game/town/townMounting.ts` added — no test file changed (Vitest module mocks intercept by resolved path from the new importer, as in Phase 4) | Pass |
| NFR-2 | Coverage gate ≥ 90% overall | 91.36% statements / 91.23% lines; `townMounting.ts` 100% lines, 87.5% branches | Pass |
| NFR-3 | No new dependencies or import cycles | `townMounting.ts` imports only existing game modules and does **not** import `game.ts`; no package changes | Pass |
| NFR-4 | Every phase gate green | `pnpm check && pnpm typecheck && pnpm test:coverage && pnpm build` exit 0 | Pass |
| P5.T1.1 | Mount slots, wanderer/pond/model-library mount order, and the one-object-two-places invariant moved intact | See Invariants below | Pass |
| P5.T1.2 | Failure paths preserved: a mount failing before the car exists never reaches `signalDriven` | See Invariants below | Pass |
| P5.T2.1 | Coordinator rewired to seam calls; moved code deleted | `warmFleet`, `mount`, mount-slot locals, and the `driven` signal lets deleted from `game.ts` (889 → 807 lines); coordinator calls `townMounting.mount()`, reads `townMounting.driven`, and ticks through `townMounting.slots.*` | Pass |

## Invariants (P5.T1.1 / P5.T1.2)

- **Mount slots (one copy):** `TownMountSlots` in the seam is the single
  source of truth, initialized all-`undefined`. Every publish writes the
  slot (`slots.library = …`, `slots.motor = …`, …). The coordinator's
  `world` fields for the nine slots are get/set accessors delegating to
  `townMounting.slots.*`, so suite reads/writes and seam publishes are the
  same object — the one-object-two-places invariant is now mechanical
  rather than assign-in-pairs discipline.
- **Mount order (unchanged):** model library created and published →
  `mountTown` awaited with `onBaseReady` attaching the base group
  synchronously → town published → `warmFleet()` (never awaited, `load`
  not `instantiate`, failures swallowed) → parked shadows joined to the
  town group → pond watcher published, ducks created/published and
  grouped → traffic system created with seed `20260923` and published →
  traffic actors awaited, published, and grouped → traffic shadows
  published and grouped → `collectObstacles` + `createVehicleMotor` with
  `dynamicObstacles: () => slots.traffic?.footprints() ?? []` → motor
  published → `snapTo(spawn)` → `signalDriven()` → boot car actor awaited
  → boot-car race guard (`if (slots.actor !== undefined) return;`) →
  `scene.add` + actor published.
- **Failure path (P5.T1.2):** `signalDriven()` is reached only after the
  motor exists and snaps to spawn. `mount()` attaches
  `void ready.catch(failDriven)` synchronously when the mount starts, so a
  mount rejecting before that point (e.g. `mountTown` failing) rejects
  `driven` as well as `ready` — exactly as the inline code did. The
  existing test pinning `driven`/`ready` rejection on a failing `mountTown`
  passes unmodified.
- **Boot-actor race:** the driven-before-ready window is preserved — a
  selection committed while the boot actor loads writes
  `townMounting.slots.actor` via the coordinator's commit path, and the
  seam's guard then drops the late boot actor instead of overwriting it.
  The existing pre-ready-selection test passes unmodified.
- **Coordinator agreement:** `loadVehicleActor`/`commitVehicleActor`/
  `restoreVehicleActor`, `carPosition`, the mission `heading` callback,
  the input router's motor accessor, `tickVehicle`, and `advance` all read
  `townMounting.slots.*` live at call time (no captured method copies), so
  test spies on world objects observe the same instances as before.

## Evidence paths

- `src/game/town/townMounting.ts` (new seam, 235 lines)
- `src/game/game.ts` (coordinator rewiring; 889 → 807 lines)
- This report: `conductor/tracks/20261210-decompose-game-ts-coordinator/verification/phase-5.md`
- Gate output: `pnpm check && pnpm typecheck && pnpm test:coverage && pnpm build` — exit 0 (935/935 tests, 91.36% statement coverage)

## Deviations

None. Only the two files in Touches changed. Within `game.ts`, imports used
only by the `GameWorld` type after the move (`createModelLibrary`,
`createPondWatcher`, `createPondDucks`, `mountTown`, `mountTrafficActors`,
`mountTrafficShadows`, `createTrafficSystem`, `createVehicleMotor`) became
type-only imports; `collectObstacles`, `mountParkedShadows`, and
`VEHICLE_IDS` imports were removed as now unused. No test files changed;
public interfaces in `game.ts` and `src/main.ts` are untouched.

## Notes

- The seam mirrors the Phase 3 session pattern: one explicit slots object
  owned by the seam, `world` accessors mirroring it, and the `driven`
  promise (including its reject-on-pre-car-failure semantics) owned by the
  seam rather than the coordinator.
- `game.ts` at 807 lines already satisfies the Phase 6 line-count target
  (≤ 850); Phase 6 remains the final review/cleanup pass and should confirm
  the AC-1…AC-5 set holistically.
- One Biome formatting retry was needed (attempt 1 above); no test or
  behavior fixes were required.
