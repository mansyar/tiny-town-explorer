# Fidelity Pass 1 — Implementation Plan

> **Branch:** `feat/20261210-fidelity-pass-1`
> **Base:** `main` @ `ea77c9cfc2d4474b676f6aa25bd831494043b73c`
>
> Phase states are `pending`, `in_progress`, `verified`, `failed`, or `blocked`.
> Only the primary agent writes this file. Phase subagents report results and the
> primary records them.

> Visual evidence rule: every phase captures its named before/after views as
> committed evidence under `verification/`; the integrated pass assembles the
> owner-look packet. No phase passes on commands alone — AC-1…AC-4 need the
> media to show the richness, and the owner look before merge is the final bar.

## Phase 1: Lighting & Render Foundation

- **Goal:** Richer daylight, material response, and shadow grounding across the whole scene while pastel readability is preserved.
- **Depends on:** none
- **Covers:** FR-1, FR-6, FR-7, NFR-1, NFR-2, AC-1, AC-6, AC-7
- **Touches:** `src/game/scene.ts`, `src/game/scene.test.ts`, `src/game/renderProbe.ts`
- **Verification:** `pnpm check && pnpm typecheck && pnpm test:coverage && pnpm build && pnpm check:budgets`
- **Status:** complete

- [x] **P1.T1: Tune the daylight foundation** - covers: FR-1
  - [x] **P1.T1.1: Rebalance hemisphere/sun and shadow softness/extent/bias for readable volume and grounding**
  - [x] **P1.T1.2: Set the tone/exposure feel the later material phases build on (no harsher flashing or contrast loss)**
- [x] **P1.T2: Capture baseline and after views with cost figures** - covers: FR-6
  - [x] **P1.T2.1: Capture before/after fresh-spawn and junction views via the render probe**
  - [x] **P1.T2.2: Record report-only triangles/draw calls/precache/bundle figures for the phase tree**

## Phase 2: Town Surfacing & Props

- **Goal:** Roads, ground, buildings, shop, park, pond, and props gain crafted surface variation beyond flat single-color panels.
- **Depends on:** Phase 1
- **Covers:** FR-2, FR-5, FR-7, AC-2, AC-5, AC-7
- **Touches:** `src/game/town/townRenderer.ts`, `src/game/town/townRenderer.test.ts`, `src/game/town/townLayout.ts`, `src/game/assets/modelRegistry.ts`, `src/game/assets/modelLibrary.ts`, `src/assets/kits/**`
- **Verification:** `pnpm check && pnpm typecheck && pnpm test:coverage && pnpm build && pnpm check:budgets`
- **Status:** complete

- [x] **P2.T1: Admit and prepare town assets** - covers: FR-5
  - [x] **P2.T1.1: Record provenance/license and measured extents/fit for every added authored/external asset**
  - [x] **P2.T1.2: Register admitted assets so they ship in the offline precache**
- [x] **P2.T2: Craft town materials and surfaces** - covers: FR-2
  - [x] **P2.T2.1: Richen roads/kerbs/ground with texture, gradient, or material variation**
  - [x] **P2.T2.2: Richen houses/shop/park/pond/props surfacing and detail**
- [x] **P2.T3: Verify town-detail views and tests** - covers: FR-2
  - [x] **P2.T3.1: Capture before/after spawn, junction, park, pond, and shop views**
  - [x] **P2.T3.2: Run town test suites and confirm layout/seating contracts unchanged**

## Phase 3: Vehicles & Ambient Actors

- **Goal:** Hero fleet, ambient cars, cat/rabbit, and ducks gain richer paint, materials, and details with unchanged silhouettes, fit, and seating.
- **Depends on:** Phase 2
- **Covers:** FR-3, FR-5, AC-3, AC-5
- **Touches:** `src/game/vehicle/vehicleActor.ts`, `src/game/vehicle/vehicleActor.test.ts`, `src/game/traffic/trafficActors.ts`, `src/game/traffic/trafficActors.test.ts`, `src/game/town/pondDucks.ts`, `src/game/town/parkedShadows.ts`, `src/game/traffic/trafficShadows.ts`, `src/game/assets/modelRegistry.ts`, `src/game/assets/modelLibrary.ts`, `src/assets/kits/**`
- **Verification:** `pnpm check && pnpm typecheck && pnpm test:coverage && pnpm build && pnpm check:budgets`
- **Status:** complete

- [x] **P3.T1: Richen the hero fleet** - covers: FR-3
  - [x] **P3.T1.1: Craft paint/glass/tire/detail materials for the four hero vehicles**
  - [x] **P3.T1.2: Confirm morph/swap visuals keep identical fit, facing, and seating**
- [x] **P3.T2: Richen ambient actors and creatures** - covers: FR-3
  - [x] **P3.T2.1: Craft civilian-car, cat, rabbit, and duck surfacing; keep blob grounding consistent**
  - [x] **P3.T2.2: Add/extend actor tests where a seam exists (visual code verified by media + build)**
- [x] **P3.T3: Verify vehicle/actor views and contracts** - covers: FR-3
  - [x] **P3.T3.1: Capture before/after vehicle close-up and creature views**
  - [x] **P3.T3.2: Confirm traffic/vehicle suites pass with no behavior diffs**

## Phase 4: FX & Mission Markers

- **Goal:** Flames, smoke, splash, sparkle/confetti, rings, helper trace, and mission markers look richer with unchanged timing/intensity behavior and 48px readability.
- **Depends on:** Phase 3
- **Covers:** FR-4, FR-7, AC-4, AC-7
- **Touches:** `src/game/feedback/{abilityFx,targetRing,pondSplash}.ts*`, `src/game/mission/{fireFx,parkLitterFx,puppyFx,puppyMarker,orderMarker,helperTrace,sunFx,missionMarkers}.ts*`
- **Verification:** `pnpm check && pnpm typecheck && pnpm test:coverage && pnpm build && pnpm check:budgets`
- **Status:** complete

- [x] **P4.T1: Richen ability and mission FX materials** - covers: FR-4
  - [x] **P4.T1.1: Craft flame/smoke/splash/sparkle/confetti treatment (material/color only - no timing or intensity-behavior change)**
  - [x] **P4.T1.2: Confirm celebration and ability beats keep identical pacing and hooks**
- [x] **P4.T2: Richen markers and helper visuals** - covers: FR-4
  - [x] **P4.T2.1: Craft target-ring, order-marker, puppy-marker, helper-trace, and sun treatment**
  - [x] **P4.T2.2: Confirm every marker stays readable at 48px against the richest backgrounds**
- [x] **P4.T3: Verify FX/marker views and tests** - covers: FR-4
  - [x] **P4.T3.1: Capture before/after mission/FX views (fire, order, litter, puppy, helper)**
  - [x] **P4.T3.2: Run FX/marker suites and confirm no timing/behavior diffs**
