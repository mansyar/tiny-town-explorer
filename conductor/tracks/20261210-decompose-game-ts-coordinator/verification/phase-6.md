# Phase 6 Verification — Coordinator Slimming & Final Proof

- Track: 20261210-decompose-game-ts-coordinator — Decompose `game.ts` Coordinator
- Phase: 6 — Coordinator Slimming & Final Proof
- Date: 2026-12-10
- Branch: `t3/complete-decompose-game-ts-coordinator`
- Phase base: `1103e1aa5fcc11980555cedc9ff587cd11217d94`
- Track base (AC-3/AC-4/AC-6 comparisons): `bd79e442b9ef1e9e97a7fce2f4f1954450186322`
- Head commit (code): `7966ad39072147c08a90d548f399e6ef9df682b5` (`refactor(game): remove coordinator leftovers and stale phase comments`)
- Result: **verified**

## Summary

Final slimming touched `src/game/game.ts` only (781 lines, was 807 at phase base): stale Phase-2/3/4 doc comments on the `GameScene`/`GameCamera`/`GameWorld`/`Game` interfaces were rewritten as timeless descriptions (signatures unchanged — see AC-3), the duplicated assembly comment block in `createGame` was condensed to the load-bearing why (session state lives with its seam; load/commit stay coordinator-side), and the redundant `carAt`/`activeVehicle` one-line wrappers were removed (`carPosition` is returned directly; `activeVehicle` is the inline `fleet.activeId()` delegation used by the other seam delegates). No module-level constants remained in `game.ts` to relocate — all five seams own their constants, so no relocation into seam modules was needed. `createGame` is now interface assembly plus the five seam constructions, the `world` mirror, the coordinator-owned vehicle load/commit/restore ports, and the frame tick (`advance`/`tickVehicle`/`tickMissions`/`carPosition`).

## Commands

Exact gate (run synchronously in the foreground, `&&` chain, exit 0):

`pnpm check && pnpm typecheck && pnpm test:coverage && pnpm build`

| Layer | Command | Exit | Summary |
|---|---|---|---|
| Lint/format | `pnpm check` | 0 | Biome checked 171 files, no fixes |
| Types | `pnpm typecheck` | 0 | `tsc --noEmit` clean |
| Tests + coverage | `pnpm test:coverage` | 0 | 70 files / 935 tests passed; overall lines 91.74% (2879/3138), statements 91.86%, branches 88.05%, functions 91.56% |
| Build | `pnpm build` | 0 | `tsc --noEmit && vite build`, 120 modules transformed; PWA precache 49 entries (4256.56 KiB) |

Acceptance-sweep evidence commands (all read-only):

| Check | Result |
|---|---|
| Interface-block diff vs track base (comments stripped, `GameAudio`…`Game` + blank lines removed) | 115 code lines base = 115 head, `equal True`, no diff; `createGame(deps: GameDeps): Game` signature identical |
| `git diff <track-base> -- src/main.ts` | Empty — `src/main.ts` untouched |
| `git diff <track-base> HEAD --name-only --diff-filter=AM -- "*test*"` | Empty — zero test files added/modified across the track, so zero import-path edits to list |
| `(Get-Content src/game/game.ts).Count` | 781 lines (≤ 850) |
| Seam-construction grep in `game.ts` | Only `createFxAudioWiring(` (340), `createTownMounting(` (354), `createVehicleRequests(` (363), `createMissionWiring(` (374), `createInputRouting(` (397); no runtime `createFireMission(`/`createMissionRegistry(`/`findPath(`/`mountTown(`/`createVehicleMotor(` calls |
| Seam import scan (5 seam modules) | No `from '…game'` imports; matches for the word "game" are comments only (`vehicleRequests.ts:9`, `fxAudioWiring.ts:4,12`) |

## Acceptance criteria

| ID | Criterion | Evidence | Status |
|---|---|---|---|
| AC-1 | Full gate passes | `pnpm check && pnpm typecheck && pnpm test:coverage && pnpm build` exited 0 in one foreground run (935/935 tests) | Pass |
| AC-2 | `game.ts` ≤ 850 lines; `createGame` has no mission/input/FX/mount setup blocks (assembly + frame tick only) | 781 lines; grep shows only the five `create*` seam constructions and no runtime mission/input/FX/mount builder calls. Remaining coordinator code is the `world` mirror, the deliberate load/commit/restore vehicle ports and `selectVehicle`/`callErrandNow` edges (Phases 1/4 design), coordinator-owned world objects tests spy on (`world.fx`/`world.sun`), and the frame tick | Pass |
| AC-3 | Public interface signatures unchanged (`Game`, `GameDeps`, `GameWorld`, `GameAudio`, `GameHud`, `GameScene`, `GameCamera`, `GameCalmGap`, `createGame(deps)`) | Interface-block extraction vs track base `bd79e44`: 115 code lines both sides, equal, `createGame` signature identical. Phase-6 interface edits rewrote doc comments only | Pass |
| AC-4 | Tests pass with zero logic edits; import-path edits listed | 935/935 pass; `git diff <track-base> HEAD --name-only --diff-filter=AM -- "*test*"` is empty — no test file was modified anywhere in the track, so there are no import-path edits to list | Pass |
| AC-5 | Line coverage ≥ 90%, coverage gate exits 0 | Overall lines 91.74% (2879/3138) in `pnpm test:coverage`, exit 0 (baseline at track start 91.65%) | Pass |
| AC-6 | `src/main.ts` untouched | `git diff <track-base> -- src/main.ts` empty at head and after Phase 6 | Pass |
| AC-7 | No circular imports among seams | Import scan: no seam module imports `game.ts`; seam-to-seam imports are type-only (`missionWiring` → `fxAudioWiring`/`vehicleRequests` types, `inputRouting` → `vehicleRequests` type) with runtime edges only into leaf modules; full gate (tsc + Vite build) green | Pass |

## Evidence paths

- This report: `conductor/tracks/20261210-decompose-game-ts-coordinator/verification/phase-6.md`
- Code change: `src/game/game.ts` at `7966ad39072147c08a90d548f399e6ef9df682b5`
- Seam modules: `src/game/vehicle/vehicleRequests.ts`, `src/game/feedback/fxAudioWiring.ts`, `src/game/mission/missionWiring.ts`, `src/game/input/inputRouting.ts`, `src/game/town/townMounting.ts`
- Prior phase reports: `conductor/tracks/20261210-decompose-game-ts-coordinator/verification/phase-1.md` … `phase-5.md`

## Deviations

None. All Phase 6 edits stayed inside the Touches file (`src/game/game.ts`); no relocation into seam modules was required because no orphaned constants remained in `game.ts` (verified: no module-level `const`/`export const`), and the stale comments described the interfaces that stay in `game.ts`. The coverage fallback rerun was not needed — the default `pnpm test:coverage` completed in 6.04s.

## Notes

- Phase-6 diff is behavior-preserving by construction: doc-comment rewrites plus inlining two one-line delegates (`carPosition` returned directly instead of via `carAt`; `activeVehicle: () => fleet.activeId()`), proven by the unchanged 935-test suite.
- The five seam constructions in `createGame` sit at lines 340/354/363/374/397 in the slimmed file; mission construction, tap routing, FX pairings, the mount sequence, and the request queue all live behind them.
- `game.ts`'s own line coverage (79.54%) is below the overall gate because the well-trodden mount code moved to the 100%-covered town seam in Phase 5; the AC-5/NFR-2 gate is the overall 91.74%, which passes.
- No dependencies added; no public interface, `main.ts`, or test changes in this phase.
