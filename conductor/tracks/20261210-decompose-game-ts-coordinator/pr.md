# PR: Decompose `game.ts` Coordinator

## Summary

Zero-behavior-change refactor: extracts five seams out of `src/game/game.ts`
(1,812 lines at base → 781 lines) into narrow-deps modules, leaving
`game.ts` as interfaces + seam assembly + frame tick only. Public surface
(`Game`, `GameDeps`, `GameWorld`, `GameAudio`, `GameHud`, `GameScene`,
`GameCamera`, `GameCalmGap`, `createGame(deps)`) unchanged; `src/main.ts`
untouched; no test files modified; no new dependencies.

## Approach

Each phase moved one closure block verbatim behind a small deps/callback
interface (seams never import `game.ts`), with the full gate green at every
phase boundary:

| Phase | Seam | Module |
| --- | --- | --- |
| P1 | Vehicle-request serialization | `src/game/vehicle/vehicleRequests.ts` |
| P2 | FX/audio wiring | `src/game/feedback/fxAudioWiring.ts` |
| P3 | Mission wiring | `src/game/mission/missionWiring.ts` |
| P4 | Input routing | `src/game/input/inputRouting.ts` |
| P5 | Town mounting | `src/game/town/townMounting.ts` |
| P6 | Coordinator slimming + acceptance sweep | `src/game/game.ts` only |

Session/mount-slot state is single-sourced in its seam; `world` mirrors it
through accessors. README module map updated to match.

## Verification

Full gate `pnpm check && pnpm typecheck && pnpm test:coverage && pnpm build`
at every phase boundary and integrated at completion
(`verification/integrated.md`):

- Biome clean (171 files), `tsc` clean, production build succeeds
- 70 test files / 935 tests pass **unmodified** (zero test files in the diff)
- Overall line coverage 91.26% integrated (91.32% post-review-fix), ≥90% gate
- Interface block mechanically identical to base (114 code lines each side);
  `src/main.ts` diff empty; `game.ts` 781 lines (≤850)

## Review

Independent read-only review (round 1): PASS WITH FINDINGS, both fixed and
re-verified — F1 restored the fire-FX construction/scene-add order to its
original coordinator position (injected into the mission seam), F2 deleted a
dead duplicate `callErrandNow` in the seam. See `review.md`.

## Risks

- Behavior risk is contained by the unmodified 935-test suite, per-phase
  gates, and the review's line-by-line comparison against base; the one
  ordering delta found in review was fixed before opening.
- Pre-existing uncovered branches (pond splash, throwing-port catch paths)
  carried over verbatim and predate this track; coverage gate still passes.
