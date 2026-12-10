# Phase 3 — Buildings, Props, Vehicles & Actors (verified)

**Covers:** FR-3, FR-4, AC-3, AC-4 · **Branch:** `feat/20261210-fidelity-pass-2`

## What changed

- **Driveway slabs (P3.T1/T2):** `townLayout` now mounts one flat
  `driveway-long.glb` slab (12 tris, 0.36×0.01×0.40 m, vendored CC0 in
  city-kit-suburban) in front of every house, offset 0.42 tile toward the
  facing street. Layout decor only, like the FP2 greenery: it derives from
  the authored houses, publishes no footprint, and never touches
  `grid.houses`/`grid.props`, so layouts, collision, footprints and routing
  are unchanged. A driver rolls over the 1 cm slab; no shadow cast.
- **Street-furniture finishes (P3.T2):** `townRenderer.enrichModelMaterials`
  gained name-keyed prop finishes (`propFinishFor`): dumpster painted metal
  (roughness 0.55, metalness 0.35), power pole weathered timber (0.95),
  traffic cone satin plastic (0.65). Everything else keeps the Pass 1
  category roughness at metalness 0. Finishes are per-instance clones; kit
  templates are never mutated (asserted in `townRenderer.test`).
- **Creature detail (P3.T3):** cat gains three tabby back-stripe patches
  (deeper orange) and cream cheek patches; rabbit gains pink cheek patches.
  All sit on or millimetres proud of the existing surfaces, inside the
  fitted boxes `trafficActors.test` pins (ears top the box, nose fronts it),
  so silhouettes, facing, seating and grounding are unchanged. Ducks are
  material-polished only (feathers 0.62 roughness, bill 0.42 satin) —
  geometry untouched.
- **Measured adoption record (P3.T1.1/T2.1/T3.1):**
  `ADOPTED_ASSET_MEASUREMENTS` now records `pnpm assets:measure` extents and
  triangle counts for the full built-environment set: 8 building types +
  corner shop, driveway, dumpster, electricity pole, cone, 5 road tiles,
  4 hero-fleet vehicles (incl. authored ice-cream truck) and truck, and the
  4 parked-car models. One new precache entry: `driveway-long.glb`
  (precache 49 → 50, report-only).

## Contracts held (P3.T1.2/T3.2)

- Footprints and placement contracts unchanged: houses, props and parking
  placements are byte-identical in name/order (`townLayout.test` greenery +
  new FP2-P3 driveway suites); driveway decor publishes no footprint.
- Vehicle morph/swap fit, facing, seating and grounding unchanged: hero
  fleet and civilian cars mount through the same `vehicleActor` path; no
  model URL changed for any existing kind.

## Evidence (P3.T4)

- `phase-3-contact-sheet.png` (1232×584, downscaled): Pass 1 baseline tiles
  (junction, vehicle fire/garbage/police) over live Phase 3 captures showing
  driveway slabs, street furniture and fleet at play distance.
- `phase-3-metrics.json`: tile provenance/sizes, live probe
  (365 meshes, 295 visible, 52,314 estimated triangles, 0 frustum-culled-false),
  new-placement and budget figures.
- Full-resolution frames remain uncommitted under `.conductor/evidence/p3-live/`
  for the PR packet (NFR-5). Creature patches and prop finishes are
  unit-verified; a dedicated creature close-up was not captured headlessly.

## Review round 1 addendum (FR-4 vehicles, R-03)

The conductor review found vehicles (hero fleet + civilian cars) had
measurements but no visible detail change. Fixed in Fix Round 1 through the
existing material-enrichment path in `vehicleActor.ts`: paint roughness
0.42→0.34 with metalness 0.06→0.12 (glossier toy paint, pearlescent sheen),
glass 0.16→0.12, hub metalness 0.18→0.45 (chrome-like hubcaps), detail
0.58→0.5. Finish-only — fit, seating, facing, grounding and silhouettes are
unchanged (the fitted-box and traffic suites stay green) — and pinned by
finish assertions in `vehicleActor.test.ts`.

## Verification

`pnpm check && pnpm typecheck && pnpm test:coverage && pnpm build && pnpm check:budgets`
all pass: 73 test files, statements 94.26%; dist 4302.89 KiB, precache
50 / 4284.60 KiB (report-only, NFR-1).
