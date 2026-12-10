# Review: Decompose `game.ts` Coordinator

- **Track:** `20261210-decompose-game-ts-coordinator`
- **Type:** `refactor`
- **Branch:** `t3/complete-decompose-game-ts-coordinator`
- **Range:** `bd79e442b9ef1e9e97a7fce2f4f1954450186322..6dd4ac1a6a4dc26a30c0dc122c7f44a1d27cd65b`
- **Date:** `2026-12-10T04:26:46Z`
- **Verdict:** `PASS`

## Summary

Round 1 returned PASS WITH FINDINGS: no Critical/High issues, and all logic inspected was behavior-preserving, but the reviewer found one construction-order delta (F1) and one dead duplication (F2). Both were fixed in commit `912130d` and the full gate re-run green (935/935 tests, 91.32% lines). Final verdict PASS.

## Verification

| Layer | Command | Result | Evidence |
| --- | --- | --- | --- |
| test | `pnpm test:coverage` | pass — 70 files / 935 tests | `verification/integrated.md`; post-fix re-run at `912130d` |
| coverage | `pnpm test:coverage` | pass — 91.32% overall lines (≥90%) | same |
| lint | `pnpm check` | pass — Biome 171 files clean | same |
| typecheck | `pnpm typecheck` | pass | same |
| build | `pnpm build` | pass | same |

## Requirements

| ID | Implemented by | Verified by | Status |
| --- | --- | --- | --- |
| FR-1 | P1.T1, P1.T2 | `verification/phase-1.md`, 935 tests unmodified | covered |
| FR-2 | P3.T1, P3.T2 | `verification/phase-3.md`; F1 caveat fixed by `912130d` | covered |
| FR-3 | P5.T1, P5.T2 | `verification/phase-5.md` | covered |
| FR-4 | P4.T1, P4.T2 | `verification/phase-4.md` | covered |
| FR-5 | P2.T1, P2.T2 | `verification/phase-2.md` | covered |
| FR-6 | P6.T2 | `verification/phase-6.md` interface-block diff (114 code lines both sides), empty `src/main.ts` diff | covered |
| FR-7 | P6.T1 | `src/game/game.ts` 781 lines pre-fix, seams-only assembly | covered |
| NFR-1 | P1–P6 | zero test files in track diff; suite green unmodified | covered |
| NFR-2 | P1–P6 | coverage gate exit 0, 91.32% lines post-fix | covered |
| NFR-3 | P1–P6 | no package/lockfile changes; no seam imports `game.ts`; typecheck/biome/build clean | covered |
| NFR-4 | P1–P6 | `verification/phase-1.md` … `phase-6.md`, full gate each phase | covered |
| AC-1 | P6.T2 | integrated gate pass | covered |
| AC-2 | P6.T1 | 781 lines; five `create*` seam constructions only in `createGame` | covered |
| AC-3 | P6.T2 | interface block identical vs base (114 code lines, comments stripped) | covered |
| AC-4 | P6.T2 | zero test files modified track-wide | covered |
| AC-5 | P6.T2 | 91.26% integrated / 91.32% post-fix lines, exit 0 | covered |
| AC-6 | P6.T2 | `src/main.ts` empty diff vs base | covered |
| AC-7 | P6.T2 | typecheck/biome/build clean; one-way coordinator→seam imports | covered |

## Findings

### Critical

- <none>

### High

- <none>

### Medium

- **F1 — Fire-FX construction/scene-add order changed**
  - **File:** `src/game/game.ts:318` (pre-fix) vs `src/game/mission/missionWiring.ts:231` (pre-fix)
  - **What:** Base constructed and added `fire.object` before `helperTrace` and `sun`; HEAD constructed it inside the mission seam after both, swapping Object3D id assignment and scene-child order.
  - **Why:** In a zero-behavior-change track, construction order is part of the wiring; at an exact depth tie, three.js draw order could flip, and `phase-3.md`'s "same order" claim was incorrect.
  - **Fix:** Fixed in `912130d` — coordinator constructs `createFireFx()` and adds it first, before `createHelperTrace()`; the seam receives it via `MissionWiringDeps.fire` and no longer constructs or adds it.
  - **Requirement:** NFR-1, FR-2
  - **Test gap:** No test asserts scene child order; remediation was order restoration, not a new test.

### Low

- **F2 — Dead duplicate `callErrandNow` in the mission seam**
  - **File:** `src/game/mission/missionWiring.ts:850` (pre-fix)
  - **What:** The seam defined an exported `callErrandNow` identical to the coordinator's live copy; nothing called the seam copy.
  - **Why:** Two copies of one rule can drift silently and mislead readers about where the errand-bell answer lives.
  - **Fix:** Fixed in `912130d` — seam copy, its interface member, and its return entry deleted; the coordinator copy (exercised by `game.test.ts`) is the single live copy.
  - **Requirement:** none directly (style-guide simplicity/duplication)
  - **Test gap:** none — existing errand-bell tests cover the behavior.

## Overrides

- <none>

## Plan compliance

All six phases and twelve tasks accounted for, each verified with the full gate at its boundary (`verification/phase-1.md` … `phase-6.md`). Per-phase diffs match plan Touches exactly (P1–P5: `game.ts` + one seam module; P6: `game.ts` only). No dropped tasks, no unverified completions, no Touches violations. Recorded retries were Biome format/import-order fixes inside Touches files. One immaterial evidence correction: the interface block is 114 code lines per side, not 115 (`verification/phase-6.md` corrected in `912130d`).

## Out of scope

- `let missionWiring!` definite-assignment cell in `game.ts` — reviewer accepted as documented (filled synchronously during `createGame` before any cast can occur).
- Pre-existing uncovered branches carried over verbatim (pond splash, throwing-port catch paths, morph-failure/siren-demo bodies) — predate the track; the ≥90% gate still passes.

## Debt

- <none — F1 and F2 both fixed in round 1; nothing deferred, no issues filed>

## Doc sync

`updated` — README module map and controller prose updated for the five-seam layout (`6dd4ac1`); no other docs described the old `game.ts` structure (`docs/playtest.md` mentions are historical records, left untouched).

## History

| Round | Verdict | Critical | High | Medium | Low | Fixed |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | PASS WITH FINDINGS → PASS after fixes | 0 | 0 | 1 | 1 | 2 |
