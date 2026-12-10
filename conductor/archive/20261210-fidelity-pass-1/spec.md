# Fidelity Pass 1 — Specification

> Requirements are stable. Once an `FR`, `NFR`, or `AC` ID is approved, do not
> renumber it. If a requirement is removed, mark it `Withdrawn` instead of
> deleting it.

## Overview

Deliver a full-scene visual fidelity upgrade across the town, vehicles,
ambient actors and creatures, props, FX, and markers: richer materials,
textures, gradients, lighting, and shadows. New authored assets and external
packs may be used under provenance and style-fit rules. All gameplay behavior
is locked — this track changes how the existing toy looks and feels, never how
it plays.

## Problem / Motivation

The project adopted a fidelity-first mindset (Pillar 5: richest version
first, budgets as reports), but the shipped scene still largely reflects the
constraint era: flat Lambert/Basic materials, flat palette surfacing, and
limited material response across the town, fleet, creatures, and FX. The
product's look now lags its chosen quality-first POV. Without a bounded,
owner-reviewed pass, visual richness stays accidental instead of deliberate,
and every future fidelity improvement risks arriving as unreviewed churn.

## Goals & Success Metrics

- **Goal:** The whole scene reads as a richer, crafted toy — town surfaces,
  vehicles, ambient life, and feedback effects all gain material/texture/
  lighting depth — with zero behavior change.
- **Metric:** Owner-approved before/after media at named views (fresh spawn,
  junction, town detail, vehicle close-up, creature view, mission/FX views);
  full verification gate green; report-only cost figures recorded
  (triangles, draw calls, precache, bundle size).

## Scope

### In Scope

- Lighting/render feel: daylight balance, material response, tone/exposure
  feel, shadow softness, and contact grounding across the full scene.
- Town surfacing: roads, kerbs, ground, houses, corner shop, park, pond,
  props, and planted areas gain crafted variation (textures, gradients,
  materials, detail geometry) beyond flat single-color panels.
- Vehicles/actors: hero fleet, parked and wandering civilian cars, cat,
  rabbit, and pond ducks gain richer paint/materials/details; silhouettes,
  fit, and seating are unchanged.
- FX/markers: flames, smoke, water splash, sparkle/confetti bursts, target
  rings, helper trace, order marker, puppy aids, and sun feedback gain richer
  material/color treatment with timing and readability unchanged.
- Asset admission: new authored assets (e.g. Blender) and external packs are
  allowed when they carry license/provenance, pass measured fit/style checks,
  and ship inside the offline precache.
- Evidence: named before/after media views and a report-only cost report
  (triangles, draw calls, precache entries/KiB, bundle size).

### Out of Scope

- Gameplay, rules, physics, pathfinding, mission FSMs/pacing, input, camera
  behavior, FX timing/intensity behavior, or any visible text.
- New missions, mechanics, vehicles-as-gameplay, or interactive systems;
  new assets are visual replacements/additions only.
- RM-3 (persisted parent preferences), RM-4 (calm-motion mode), RM-5
  (trafficActors tests beyond seams this track's touched files naturally
  gain), RM-6 (session variety), RM-9 (diagnostics export).
- Optimization-era work RM-7/RM-8 (load slimming, asset pruning) and any
  older-device performance pass; cost figures are reports, never gates.
- Backend, analytics, accounts, or runtime network assets.

## Functional Requirements

| ID | Requirement | Priority |
| --- | --- | --- |
| FR-1 | The full scene gains richer daylight and material response (sun/hemisphere balance, shadow softness/grounding, tone feel) while pastel readability is preserved. | must |
| FR-2 | Town surfaces (roads, kerbs, ground, buildings, shop, park, pond, props) gain crafted variation — textures, gradients, materials, or detail — beyond flat single-color panels. | must |
| FR-3 | Hero vehicles and ambient actors (civilian cars, cat, rabbit, ducks) gain richer paint, materials, and details with unchanged silhouettes, fit, seating, and grounding. | must |
| FR-4 | FX and markers (flames, smoke, splash, sparkle/confetti, rings, helper trace, order/puppy markers, sun feedback) gain richer material/color treatment with timing, intensity behavior, and 48px readability unchanged. | must |
| FR-5 | Every added authored/external asset carries license/provenance notes, measured extents/fit and style-fit confirmation, and is included in the offline precache with no runtime network dependency. | must |
| FR-6 | Evidence includes named before/after views for every surface group plus a report-only cost report (triangles, draw calls, precache, bundle size). | must |
| FR-7 | No gameplay, physics, FSM, input, routing, timing, camera-behavior, or visible-text changes are introduced. | must |

## Non-Functional Requirements

| ID | Requirement |
| --- | --- |
| NFR-1 | Fidelity-first cost stance: triangle/draw-call/precache/bundle figures are recorded metrics, never pass/fail gates; smoothness is judged on modern tablets in the owner look, and older-device optimization stays deferred. |
| NFR-2 | Calm, readable toy feel is preserved: pastel contrast and 48px marker legibility remain, and nothing becomes harsher, flashier, or strobe-like. |
| NFR-3 | Offline-first PWA behavior is preserved: all shipped assets are self-contained and precached; boot/retry behavior is unchanged. |
| NFR-4 | Changes stay inside visual, material, lighting, and asset modules; if a new rendering/asset standard emerges, `conductor/tech-stack.md` is synced to record it. |

## Acceptance Criteria

| ID | Criterion | Verifies |
| --- | --- | --- |
| AC-1 | Before/after daylight views show richer volume, material response, and shadow grounding while pastel readability remains; owner look approves. | FR-1 |
| AC-2 | Before/after town-detail views (spawn, junction, park, pond, shop) show crafted surfacing instead of flat single-color panels; owner look approves. | FR-2 |
| AC-3 | Vehicle/actor close and wide views show richer paint/materials/details with unchanged silhouettes and fit; existing fit/seating/traffic tests pass; owner look approves. | FR-3 |
| AC-4 | Mission/FX views show richer flames, smoke, splash, sparkle, rings, and markers; markers remain readable at 48px and existing FX/marker tests pass; owner look approves. | FR-4 |
| AC-5 | Every added authored/external asset has a provenance/license note, a measurement/style-fit note, and appears in the build's precache report. | FR-5 |
| AC-6 | The PR/evidence pack contains the named before/after views and the report-only cost figures for the final tree. | FR-6 |
| AC-7 | The full verification gate passes, and diff review confirms no gameplay/physics/FSM/input/timing/camera-behavior changes and no visible text. | FR-7 |

## Edge Cases

- Added asset clashes in scale, seating, palette, or silhouette → measured
  before mounting (extend the `assets:measure` discipline); normalize or
  reject the asset rather than forcing it in.
- Richer materials/shadows/exposure reduce marker contrast or vehicle
  readability, especially at 48px → tune back within the phase; readability
  (NFR-2) wins over richness.
- Lighting changes turn harsh, dark, or washed-out on a modern tablet →
  rebalance hemisphere/sun/tone; still no flashing/strobing introduced.
- An optional asset fails to load → existing boot/retry contract is unchanged;
  no new fatal load path and no runtime network fetch is introduced.
- Precache/bundle grows from added assets → reported under NFR-1, not
  gated; provenance and size are recorded so the growth is a conscious choice.

## Dependencies

- **Tracks:** none. (RM-1 CI and RM-2 decomposition are complete and provide
  the gate and module seams this track builds on.)
- **External:** license/provenance for any external asset pack adopted;
  owner visual look before merge.

## Open Questions & Assumptions

- **Assumption:** "New authored or external pack allowed" permits both
  Blender-authored assets and external compatible packs, subject to FR-5.
- **Assumption:** "Full scene incl. FX" includes creatures, ducks, FX, and
  markers, per the approved scope choice — bounded by FR-7's behavior lock.
- **Assumption:** The owner look is the final aesthetic pass bar; the agent
  captures media evidence and the owner approves before merge (via the
  tower's merge decision).
- **Assumption:** No physical older-iPad pass belongs to this track; device
  feel is judged on a modern tablet in the owner look (NFR-1).

## References

- `conductor/product.md` — Pillar 5 (Fidelity First), v1 scope, success criteria.
- `conductor/product-guidelines.md` — Visual Identity (Kenney CC0 as starting
  library, not a style ceiling), Motion & Animation, UX Principles.
- `conductor/tech-stack.md` — Rendering measurement history, Assets/kit
  measurement discipline, CI and build-size report sections.
- `conductor/workflow.md` — Guiding Principle 9 (fidelity first, budgets are
  reports), Verification Strategy, PR media policy.
- `conductor/roadmap.md` — sibling items RM-3…RM-9 (out of scope here).
