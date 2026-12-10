# Fidelity Pass 2 — Specification

> Requirements are stable. Once an `FR`, `NFR`, or `AC` ID is approved, do not
> renumber it. If a requirement is removed, mark it `Withdrawn` instead of
> deleting it.

## Overview

The full-scene authored/external asset content pass: new kid-scale assets and
procedural canvas textures across town nature and surfaces, buildings and
props, vehicles and actors, and FX/marker materials — built on Fidelity
Pass 1's lighting, material, and real-shadow foundation. All gameplay
behavior, silhouettes, fit, and seating contracts stay locked.

## Problem / Motivation

Fidelity Pass 1 deliberately added zero new assets: it enriched the existing
49 registered CC0 kit entries procedurally (lighting, materials, real
shadows) and kept the precache at 49 entries. The richest remaining lever is
content itself — textured ground and roads, lush greenery, detailed
buildings/props, and vehicle/actor detail — from authored Blender work and
vetted external packs, both explicitly allowed by the fidelity-first mindset.
Without a bounded, measured pass, new content would arrive as unreviewed
churn with unknown fit, provenance, or style coherence.

## Goals & Success Metrics

- **Goal:** The shipped scene is visibly richer in content — real textures,
  greenery, and detail assets — while every silhouette, fit, seating, and
  behavior contract from Pass 1 remains intact.
- **Metric:** Owner-approved before/after contact sheets at named views
  (spawn, junction, park, pond, shop, vehicle close-up, creature view,
  mission/FX views); per-asset provenance + measurement notes; committed
  media stays small (contact sheets + metrics); full verification gate green;
  report-only cost figures recorded (triangles, draw calls, precache, bundle).

## Scope

### In Scope

- Asset admission for authored (Blender, node-name contract) and external
  pack assets: license/provenance notes, measured extents/fit and style-fit
  checks, offline precache inclusion, no runtime network dependency.
- Town nature and surfaces: textured ground/roads/kerbs/water (procedural
  canvas textures allowed), trees, greenery, park and pond content assets.
- Buildings and props: authored/external detail assets for houses, corner
  shop, and street furniture within the existing town layout.
- Vehicles and actors: detail/variant assets for the hero fleet, civilian
  cars, cat, rabbit, and ducks — silhouettes, fit, and seating unchanged.
- FX/marker material swaps where assets benefit, with timing, intensity
  behavior, and 48px readability unchanged.
- Evidence discipline: downscaled before/after contact sheets plus probe
  metrics JSON committed per phase; full-resolution PNGs live in the PR
  media packet only.

### Out of Scope

- Gameplay, rules, physics, pathfinding, mission FSMs/pacing, input, camera
  behavior, FX timing/intensity behavior, or any visible text.
- New missions, mechanics, interactive systems, or layout changes; new
  assets are visual replacements/additions within the existing town.
- RM-3 (persisted parent preferences), RM-4 (calm-motion mode), RM-6
  (session variety), RM-9 (diagnostics export).
- Optimization-era work RM-7/RM-8 and any older-device performance pass;
  cost figures are reports, never gates.
- Backend, analytics, accounts, or runtime network assets.
- Committing full-resolution evidence PNGs to git (Pass 1 committed
  42 PNGs / 37.4 MB; this track bounds committed media growth).

## Functional Requirements

| ID | Requirement | Priority |
| --- | --- | --- |
| FR-1 | Every authored/external asset carries license/provenance notes, measured extents/fit and style-fit confirmation, the deterministic node-name contract where applicable, and ships in the offline precache with no runtime network dependency. | must |
| FR-2 | Town nature and surfaces gain real content: textured ground/roads/kerbs/water, trees, greenery, and richer park/pond content within the existing layout. | must |
| FR-3 | Buildings and props gain authored/external detail assets (houses, corner shop, street furniture) within the existing layout and silhouettes. | must |
| FR-4 | Vehicles and ambient actors gain detail/variant assets with unchanged silhouettes, fit, seating, facing, and grounding. | must |
| FR-5 | Any FX/marker asset or material swaps preserve timing, intensity behavior, hooks, and 48px readability. | must |
| FR-6 | Evidence follows the small-media discipline: downscaled contact sheets and probe metrics JSON are committed per phase, full-resolution PNGs are attached to the PR only, and report-only cost figures are recorded. | must |
| FR-7 | No gameplay, physics, FSM, input, routing, timing, camera-behavior, layout, or visible-text changes are introduced. | must |

## Non-Functional Requirements

| ID | Requirement |
| --- | --- |
| NFR-1 | Fidelity-first cost stance: triangle/draw-call/precache/bundle figures are recorded metrics, never pass/fail gates; smoothness is judged on modern tablets in the owner look. |
| NFR-2 | Calm, readable toy feel preserved: pastel contrast and 48px marker legibility remain; nothing becomes harsher, darker, or visually noisy. |
| NFR-3 | Offline-first PWA behavior preserved: all shipped assets are self-contained and precached; boot/retry behavior unchanged. |
| NFR-4 | Silhouette/fit contracts preserved: adopted assets are measured against existing seating, placement, and extent contracts before mounting. |
| NFR-5 | Committed evidence media growth is bounded per phase (contact sheets + metrics), so media-heavy tracks stop growing the repository by tens of MB. |

## Acceptance Criteria

| ID | Criterion | Verifies |
| --- | --- | --- |
| AC-1 | Every added authored/external asset has a provenance/license note, a measurement/style-fit note, and appears in the build's precache report. | FR-1 |
| AC-2 | Before/after town-nature views (spawn, junction, park, pond) show textured surfaces and lush greenery; owner look approves. | FR-2 |
| AC-3 | Before/after building/prop views (shop, street detail) show richer detail within the unchanged layout; owner look approves. | FR-3 |
| AC-4 | Vehicle/actor views show richer detail assets with unchanged silhouettes/fit; existing fit/seating/traffic tests pass; owner look approves. | FR-4 |
| AC-5 | FX/marker views (where assets were swapped) keep timing/intensity behavior and 48px readability; FX/marker tests pass; owner look approves. | FR-5 |
| AC-6 | Evidence pack contains committed contact sheets + metrics per phase with bounded committed media sizes, full-resolution media in the PR packet, and final report-only cost figures. | FR-6 |
| AC-7 | The full verification gate passes, and diff review confirms no gameplay/physics/FSM/input/timing/camera/layout changes and no visible text. | FR-7 |

## Edge Cases

- External/authored asset clashes in scale, palette, silhouette, or style →
  measured before mounting; normalize or reject rather than forcing it in.
- Asset lacks clear license/provenance → not adopted (FR-1); CC0 or
  equivalently permissive terms with recorded provenance only.
- Textures tile visibly, shimmer, or fight the pastel palette at gameplay
  distance → retune scale/contrast; readability (NFR-2) wins over richness.
- Richer content slows a modern tablet or muddies readability → tune asset
  density/materials within the phase; cost figures stay reports (NFR-1),
  but owner-look smoothness/readability is the bar.
- Contact sheets downscale too far to judge detail → full-resolution PNGs
  in the PR packet are the fallback evidence; committed sheets stay small.
- Precache grows from added assets → reported under NFR-1, not gated; each
  entry is a conscious, provenance-recorded choice.

## Dependencies

- **Tracks:** none. (Fidelity Pass 1 is complete and provides the lighting,
  material, real-shadow, and admission foundation this track builds on.)
- **External:** license/provenance for any external pack adopted; owner
  visual look before merge.

## Open Questions & Assumptions

- **Assumption:** "Both authored + external" (approved interview) permits
  Blender-authored assets and vetted external packs under FR-1.
- **Assumption:** "Full scene assets" (approved interview) spans town
  nature/surfaces, buildings/props, and vehicles/actors within the FR-7
  behavior/silhouette lock.
- **Assumption:** "Small committed media" (approved interview) means
  downscaled contact sheets + metrics in git and full-resolution PNGs in
  the PR packet; exact sheet dimensions follow the Phase 1 tooling.
- **Assumption:** The owner look remains the final aesthetic pass bar,
  exercised through the tower's merge decision.

## References

- `conductor/product.md` — Pillar 5 (Fidelity First), v1 scope, success criteria.
- `conductor/product-guidelines.md` — Visual Identity (CC0 as starting
  library, not a ceiling), Motion & Animation, UX Principles.
- `conductor/tech-stack.md` — Assets/kit measurement discipline, rendering
  measurement history, CI and build-size report sections.
- `conductor/archive/20261210-fidelity-pass-1/spec.md` — predecessor pass
  (FR-5 admission discipline, real-shadow foundation, media evidence).
- `conductor/workflow.md` — Guiding Principle 9 (fidelity first, budgets are
  reports), Verification Strategy, PR media policy.
- `conductor/roadmap.md` — sibling items RM-3…RM-9 (out of scope here).
