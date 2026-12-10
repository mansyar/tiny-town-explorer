# Decompose `game.ts` Coordinator — Implementation Plan

> **Branch:** `t3/complete-decompose-game-ts-coordinator`
> **Base:** `main` @ `bd79e442b9ef1e9e97a7fce2f4f1954450186322`
>
> Phase states are `pending`, `in_progress`, `verified`, `failed`, or `blocked`.
> Only the primary agent writes this file. Phase subagents report results and the
> primary records them.
>
> Extraction order is low-risk → high-risk (bounded queue logic first, the
> async mount-window invariants last). Phases run sequentially because each
> touches `src/game/game.ts`; every phase ends with the full gate green.

## Phase 1: Vehicle-Request Serialization Seam

- **Goal:** Serialized vehicle replacement lives in its own module; behavior identical.
- **Depends on:** none
- **Covers:** FR-1, NFR-4
- **Touches:** `src/game/game.ts`, `src/game/vehicle/vehicleRequests.ts`
- **Verification:** `pnpm check && pnpm typecheck && pnpm test:coverage && pnpm build`
- **Status:** verified

- [x] **P1.T1: Extract vehicle-request queue** — covers: FR-1
  - [x] **P1.T1.1:** Move request modes, pending-request state, and serialization logic to `vehicle/vehicleRequests.ts`
  - [x] **P1.T1.2:** Expose a narrow deps/callback interface; no import of `game.ts`
- [x] **P1.T2: Rewire coordinator** — covers: FR-1
  - [x] **P1.T2.1:** Replace the closure blocks with seam calls; delete moved code

## Phase 2: FX/Audio Wiring Seam

- **Goal:** Bonk/chime edge, ability bursts, morph puff, and applause hooks wired in one module.
- **Depends on:** Phase 1
- **Covers:** FR-5, NFR-4
- **Touches:** `src/game/game.ts`, `src/game/feedback/fxAudioWiring.ts`
- **Verification:** `pnpm check && pnpm typecheck && pnpm test:coverage && pnpm build`
- **Status:** verified

- [x] **P2.T1: Extract FX/audio wiring** — covers: FR-5
  - [x] **P2.T1.1:** Move bonk counting/chime edge and burst/puff/applause hookups behind a narrow interface
  - [x] **P2.T1.2:** Preserve counting-at-the-edge semantics exactly (no double-count, no missed chime)
- [x] **P2.T2: Rewire coordinator** — covers: FR-5
  - [x] **P2.T2.1:** Replace the closure blocks with seam calls; delete moved code

## Phase 3: Mission Wiring Seam

- **Goal:** Four-mission setup, pacers, calm gap, and registry contribution in one module.
- **Depends on:** Phase 2
- **Covers:** FR-2, NFR-4
- **Touches:** `src/game/game.ts`, `src/game/mission/missionWiring.ts`
- **Verification:** `pnpm check && pnpm typecheck && pnpm test:coverage && pnpm build`
- **Status:** verified

- [x] **P3.T1: Extract mission wiring** — covers: FR-2
  - [x] **P3.T1.1:** Move mission construction, pacer selection, shared calm gap, and registry/`missionFocus` handoff
  - [x] **P3.T1.2:** Keep the registry seam (missions join without new tick/tap blocks) intact
- [x] **P3.T2: Rewire coordinator** — covers: FR-2
  - [x] **P3.T2.1:** Replace the closure blocks with seam calls; delete moved code

## Phase 4: Input Routing Seam

- **Goal:** Tap router wiring, intent ownership, and tap session state extracted.
- **Depends on:** Phase 3
- **Covers:** FR-4, NFR-4
- **Touches:** `src/game/game.ts`, `src/game/input/inputRouting.ts`
- **Verification:** `pnpm check && pnpm typecheck && pnpm test:coverage && pnpm build`
- **Status:** verified

- [x] **P4.T1: Extract input routing** — covers: FR-4
  - [x] **P4.T1.1:** Move tap-router hookup, intent-ownership edge, session tap state, and demo-tap plumbing
  - [x] **P4.T1.2:** Single source of truth for session state (explicit state object where the closure shared it)
- [x] **P4.T2: Rewire coordinator** — covers: FR-4
  - [x] **P4.T2.1:** Replace the closure blocks with seam calls; delete moved code

## Phase 5: Town Mounting Seam

- **Goal:** Async measured-window town mounting extracted with all invariants intact.
- **Depends on:** Phase 4
- **Covers:** FR-3, NFR-4
- **Touches:** `src/game/game.ts`, `src/game/town/townMounting.ts`
- **Verification:** `pnpm check && pnpm typecheck && pnpm test:coverage && pnpm build`
- **Status:** verified

- [x] **P5.T1: Extract town mounting** — covers: FR-3
  - [x] **P5.T1.1:** Move mount slots, wanderer/pond/model-library mount order, and the one-object-two-places invariant
  - [x] **P5.T1.2:** Preserve failure paths (a mount failing before the car exists never reaches `signalDriven`)
- [x] **P5.T2: Rewire coordinator** — covers: FR-3
  - [x] **P5.T2.1:** Replace the closure blocks with seam calls; delete moved code

## Phase 6: Coordinator Slimming & Final Proof

- **Goal:** `game.ts` is interfaces + assembly only; every acceptance criterion evidenced.
- **Depends on:** Phase 5
- **Covers:** FR-6, FR-7, NFR-1, NFR-2, NFR-3
- **Touches:** `src/game/game.ts`
- **Verification:** `pnpm check && pnpm typecheck && pnpm test:coverage && pnpm build`
- **Status:** verified

- [x] **P6.T1: Final slimming** — covers: FR-7
  - [x] **P6.T1.1:** Remove leftovers/dead code; `createGame` = seam assembly + frame tick only; ≤ 850 lines
  - [x] **P6.T1.2:** Relocate orphaned constants/comments with their seams
- [x] **P6.T2: Acceptance sweep** — covers: FR-6
  - [x] **P6.T2.1:** Interface-block diff (AC-3), `main.ts` untouched (AC-6), test-logic untouched/import edits listed (AC-4), coverage ≥ 90% (AC-5)
