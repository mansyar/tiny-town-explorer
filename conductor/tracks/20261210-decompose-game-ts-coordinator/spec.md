# Decompose `game.ts` Coordinator — Specification

> Requirements are stable. Once an `FR`, `NFR`, or `AC` ID is approved, do not
> renumber it. If a requirement is removed, mark it `Withdrawn` instead of
> deleting it.

## Overview

Extract mission wiring, town/scene mounting, input routing, FX/audio wiring,
and vehicle-request serialization out of `createGame`'s ~1,470-line closure
into focused seam modules, leaving `game.ts` a thin coordinator that owns the
public interfaces and orchestration. Behavior is identical; only structure
changes.

## Problem / Motivation

`game.ts` is 1,812 lines importing ~45 modules, with nearly everything inside
one closure. Every mission/FX/scene change funnels through it — a
comprehension bottleneck now, and a merge-conflict magnet for parallel tower
tracks plus the planned Fidelity Pass. Unaddressed, each new feature raises
the cost of the next.

## Goals & Success Metrics

- **Goal:** Mission, input, FX, scene, and vehicle changes land in seam
  modules; the coordinator only assembles and ticks them.
- **Metric:** `game.ts` ≤ 850 lines (from 1,812); full verification gate green
  at every phase; zero behavior change proven by the unmodified test suite.

## Scope

### In Scope

- Extract vehicle-request serialization (request modes, pending-request state,
  serialized replacement semantics).
- Extract mission wiring: four missions, pacers, shared calm gap, registry
  contribution, and the `missionFocus` handoff.
- Extract town/scene mounting: measured-window mount slots, the
  one-object-two-places invariant, wanderer/pond/model-library mount order.
- Extract input routing: tap router hookup, intent ownership at the controller
  edge, tap session state, demo tap.
- Extract FX/audio wiring: bonk counting/chime edge, ability bursts, morph
  puff, applause hooks.
- Keep all public interfaces source-compatible and `src/main.ts` untouched.
- Per-phase verification with the combined gate.

### Out of Scope

- Any behavior, API, or feature change.
- Bug fixes — findings are recorded and fixed elsewhere.
- Fidelity Pass 1 (materials, lighting, assets, audio content).
- Roadmap items RM-3, RM-4, RM-5, RM-6.
- `trafficActors.ts` test expansion beyond keeping existing tests green.
- All performance/budget work (optimization era).

## Functional Requirements

| ID | Requirement | Priority |
| --- | --- | --- |
| FR-1 | Vehicle-request serialization extracted to its own module; mission/selection/direct replacement semantics unchanged | must |
| FR-2 | Mission wiring extracted (four missions, pacers, calm gap, registry, focus resolver) unchanged | must |
| FR-3 | Town/scene mounting extracted with mount-window invariants and mount order unchanged | must |
| FR-4 | Input routing extracted (tap router, intent ownership, tap session state, demo tap) unchanged | must |
| FR-5 | FX/audio wiring extracted (bonk/chime edge, bursts, puff, applause hooks) unchanged | must |
| FR-6 | Public surface preserved: `Game`, `GameDeps`, `GameWorld`, `GameAudio`, `GameHud`, `GameScene`, `GameCamera`, `GameCalmGap` and `createGame(deps)` unchanged; `src/main.ts` needs no changes | must |
| FR-7 | `game.ts` reduced to coordinator (interfaces/constants + assembly/orchestration only), ≤ 850 lines | must |

## Non-Functional Requirements

| ID | Requirement |
| --- | --- |
| NFR-1 | Zero behavior change: existing suite passes; test files unmodified except import-path updates, each recorded |
| NFR-2 | Coverage gate holds: combined coverage run exits 0; overall line coverage stays ≥ 90% (baseline 91.65%) |
| NFR-3 | No new dependencies, no cycles: seam modules take narrow deps/callbacks; the coordinator assembles |
| NFR-4 | Every phase independently verifiable: full gate green at each phase boundary, tree never left broken |

## Acceptance Criteria

| ID | Criterion | Verifies |
| --- | --- | --- |
| AC-1 | Full gate passes at completion: `pnpm check && pnpm typecheck && pnpm test:coverage && pnpm build` | FR-6 |
| AC-2 | `game.ts` ≤ 850 lines and `createGame` contains no mission/input/FX/mount setup blocks (seam assembly calls only) | FR-7 |
| AC-3 | Public interface signatures unchanged (diff review of the interface block) | FR-6 |
| AC-4 | Existing tests pass with zero logic edits; any import-path-only edits listed in verification evidence | NFR-1 |
| AC-5 | Overall line coverage ≥ 90% with the gate exiting 0 | NFR-2 |
| AC-6 | `src/main.ts` untouched (empty diff) | FR-6 |
| AC-7 | No circular imports among seam modules (typecheck/biome/build clean) | NFR-3 |

## Edge Cases

- Async mount-window failure paths: a mount failing before the car exists
  must behave exactly as today (never reaches `signalDriven`).
- Closure-shared session state (fire burst total, jingled flags, switch-tap
  generation) moves with its seam or passes as explicit state — never two
  sources of truth.
- Serialized vehicle-replacement ordering under pending requests unchanged.
- Coordinator↔seam cycles resolved via deps/callbacks, never late imports.

## Dependencies

- **Tracks:** none (RM-1 is file-disjoint and may merge before or after).
- **External:** none.

## Open Questions & Assumptions

- **Assumption:** `bd79e44` is pushed before branch creation so `base_sha`
  includes the fidelity-first mindset; the ≤ 850-line target is measured at
  the completion commit (the ~270-line interface block stays in `game.ts`);
  the 935-test suite at 94.7% coverage on `game.ts` is
  characterization-complete enough to prove behavior preservation.
- No open questions remain — depth (full split incl. scene setup), behavior
  policy (zero change), and flow (standard two-step) were decided in the
  spec interview on 2026-12-10.

## References

- Roadmap item RM-2 (`conductor/roadmap.md`).
- Product critique, 2026-12-10 (tower session).
- `conductor/product.md` pillars (unchanged by this track).
