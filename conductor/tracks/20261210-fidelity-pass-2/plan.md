# Fidelity Pass 2 — Implementation Plan

> **Branch:** `feat/20261210-fidelity-pass-2`
> **Base:** `main` @ `b7b7f7b3984ff6f4c2dafe8635eb9354679ad8b0`
>
> Phase states are `pending`, `in_progress`, `verified`, `failed`, or `blocked`.
> Only the primary agent writes this file. Phase subagents report results and the
> primary records them.

> Visual evidence rule: every phase commits downscaled contact sheets +
> probe metrics JSON under `verification/`; full-resolution before/after PNGs
> go to the PR media packet only. No phase passes on commands alone — the
> owner look before merge is the final bar.

## Phase 1: Asset Pipeline & Evidence Discipline

- **Goal:** Admission harness for authored/external assets plus the small-media evidence tooling, with baseline contact sheets captured.
- **Depends on:** none
- **Covers:** FR-1, FR-6, AC-1, AC-6
- **Touches:** `src/game/assets/modelRegistry.ts`, `src/game/assets/modelLibrary.ts`, `src/game/renderProbe.ts`, `src/assets/kits/**`
- **Verification:** `pnpm check && pnpm typecheck && pnpm test:coverage && pnpm build && pnpm check:budgets`
- **Status:** verified

- [x] **P1.T1: Admission harness for authored/external assets** — covers: FR-1
  - [x] **P1.T1.1: Record the provenance/license + measured-fit convention for every adopted asset**
  - [x] **P1.T1.2: Wire the measure/node-name checks so unmeasured assets cannot slip into the registry**
- [x] **P1.T2: Small-media evidence tooling and baselines** — covers: FR-6
  - [x] **P1.T2.1: Add downscaled contact-sheet capture (before views) with metrics JSON**
  - [x] **P1.T2.2: Confirm committed media per phase stays bounded; full-res goes to the PR packet**

## Phase 2: Town Nature & Surfaces

- **Goal:** Textured ground/roads/water, lush trees and greenery, and richer park/pond content within the existing layout.
- **Depends on:** Phase 1
- **Covers:** FR-2, AC-2
- **Touches:** `src/game/town/townRenderer.ts`, `src/game/town/townRenderer.test.ts`, `src/game/town/townLayout.ts`, `src/game/town/townTextures.ts`, `src/game/assets/modelRegistry.ts`, `src/game/assets/modelLibrary.ts`, `src/assets/kits/**`
- **Verification:** `pnpm check && pnpm typecheck && pnpm test:coverage && pnpm build && pnpm check:budgets`
- **Status:** verified

- [x] **P2.T1: Textured surfaces** — covers: FR-2
  - [x] **P2.T1.1: Procedural/canvas textures for ground, roads, and kerbs at gameplay scale**
  - [x] **P2.T1.2: Water/pond surface richness without behavior or readability loss**
- [x] **P2.T2: Greenery and park content** — covers: FR-2
  - [x] **P2.T2.1: Adopt/measure tree and greenery assets (authored or external, provenance recorded)**
  - [x] **P2.T2.2: Richen planted areas and park dressing within existing placement contracts**
- [x] **P2.T3: Naturals placement integrity** — covers: FR-2
  - [x] **P2.T3.1: Confirm no layout, collision, or routing contract changed**
- [x] **P2.T4: Verify town-nature views** — covers: FR-2
  - [x] **P2.T4.1: Capture before/after contact sheets (spawn, junction, park, pond) + metrics**
  - [x] **P2.T4.2: Run town suites and confirm layout contracts unchanged**

## Phase 3: Buildings, Props, Vehicles & Actors

- **Goal:** Detail/variant assets for buildings, props, vehicles, and creatures with unchanged silhouettes, fit, and seating.
- **Depends on:** Phase 2
- **Covers:** FR-3, FR-4, AC-3, AC-4
- **Touches:** `src/game/town/townRenderer.ts`, `src/game/town/townLayout.ts`, `src/game/vehicle/vehicleActor.ts`, `src/game/vehicle/vehicleActor.test.ts`, `src/game/traffic/trafficActors.ts`, `src/game/traffic/trafficActors.test.ts`, `src/game/town/pondDucks.ts`, `src/game/assets/modelRegistry.ts`, `src/game/assets/modelLibrary.ts`, `src/assets/kits/**`
- **Verification:** `pnpm check && pnpm typecheck && pnpm test:coverage && pnpm build && pnpm check:budgets`
- **Status:** verified

- [x] **P3.T1: Buildings and shop detail assets** — covers: FR-3
  - [x] **P3.T1.1: Adopt/measure building and corner-shop detail assets (provenance recorded)**
  - [x] **P3.T1.2: Confirm footprints and placement contracts unchanged**
- [x] **P3.T2: Street props and furniture detail** — covers: FR-3
  - [x] **P3.T2.1: Adopt/measure prop assets within existing placement contracts**
- [x] **P3.T3: Vehicle and actor detail assets** — covers: FR-4
  - [x] **P3.T3.1: Adopt/measure hero-fleet, civilian-car, and creature detail/variant assets**
  - [x] **P3.T3.2: Confirm morph/swap fit, facing, seating, and grounding unchanged**
- [x] **P3.T4: Verify built-environment views** — covers: FR-3, FR-4
  - [x] **P3.T4.1: Capture before/after contact sheets (shop, street detail, vehicle close-up, creatures) + metrics**
  - [x] **P3.T4.2: Run vehicle/traffic/creature suites with no behavior diffs**

## Phase 4: FX Polish & Owner-Look Packet

- **Goal:** FX/marker material or asset swaps where they benefit, then the integrated owner-look packet with bounded committed media.
- **Depends on:** Phase 3
- **Covers:** FR-5, FR-6, FR-7, AC-5, AC-6, AC-7
- **Touches:** `src/game/feedback/{abilityFx,targetRing,pondSplash}.ts*`, `src/game/mission/{fireFx,parkLitterFx,puppyFx,puppyMarker,orderMarker,helperTrace,sunFx,missionMarkers}.ts*`
- **Verification:** `pnpm check && pnpm typecheck && pnpm test:coverage && pnpm build && pnpm check:budgets`
- **Status:** verified

- [x] **P4.T1: FX/marker swaps where assets benefit** — covers: FR-5
  - [x] **P4.T1.1: Swap/tune materials or assets with timing, intensity behavior, and hooks unchanged**
  - [x] **P4.T1.2: Confirm 48px marker readability against the richest backgrounds**
- [x] **P4.T2: Integrated owner-look packet** — covers: FR-6
  - [x] **P4.T2.1: Assemble before/after contact sheets for every named view; full-res PNGs to the PR packet**
  - [x] **P4.T2.2: Record final report-only cost figures (triangles, draw calls, precache, bundle)**
- [x] **P4.T3: Evidence and behavior audits** — covers: FR-6, FR-7
  - [x] **P4.T3.1: Audit committed media sizes per phase (bounded growth verified)**
  - [x] **P4.T3.2: Diff review confirming no gameplay/FSM/input/timing/layout changes**

## Fix Round 1: conductor-review findings R-01..R-08

- **Goal:** Resolve every resolvable review finding (PASS WITH FINDINGS, 3 medium + 5 low) without touching frozen contracts.
- **Depends on:** Phase 4
- **Covers:** FR-1, FR-2, AC-1, AC-2, AC-4 (findings R-01..R-08 in `review.md`)
- **Touches:** `src/game/town/townLayout.ts`, `src/game/town/townLayout.test.ts`, `src/game/assets/modelRegistry.ts`, `src/game/assets/modelRegistry.test.ts`, `src/game/town/townMounting.ts`, `src/assets/kits/README.md`, `src/game/vehicle/vehicleActor.ts`, `src/game/vehicle/vehicleActor.test.ts`, `src/game/town/townRenderer.ts`, `src/game/town/townRenderer.test.ts`, `conductor/tracks/20261210-fidelity-pass-2/verification/phase-2.md`, `conductor/tracks/20261210-fidelity-pass-2/review.md`
- **Verification:** `pnpm check && pnpm typecheck && pnpm test:coverage && pnpm build && pnpm check:budgets`
- **Status:** in_progress

- [ ] **FR1.1: R-01 relocate park planters clear of slots/spots + AABB clearance test**
- [ ] **FR1.2: R-02 non-circular admission (explicit measurement required, gate wired in townMounting, README corrected) + fabricated-unmeasured test**
- [ ] **FR1.3: R-03 vehicle finish enrichment (paint/glass/hub/detail) + finish test**
- [ ] **FR1.4: R-04..R-08 low fixes (phase-2 honesty note, JSDoc, authored kit label, hashed-name regex, powerPole assertion) + tests**
