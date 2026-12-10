# Phase 2 Verification — Town Surfacing & Props

- Track: 20261210-fidelity-pass-1 — Fidelity Pass 1
- Phase: 2 — Town Surfacing & Props
- Date: 2026-12-10
- Branch: `feat/20261210-fidelity-pass-1`
- Base: `e9ec126f76683080d3cc8621d5c7d77428aca22c`
- Head: `a8e798e9f7ba69690265bb2c5e023147889b38ff` (plus this evidence commit)
- Result: **verified**

## What changed

- **Ground surfaces (P2.T2.1).** Ground quads no longer mount as flat
  single-colour panels. `townRenderer` now generates small seeded 128×128
  `DataTexture` tiles per surface kind (4 deterministic variants each, chosen
  by tile-position hash, cached per surface/colour/variant): lot grass with
  soft blotches, fine grain and flower speckle; park grass with the same
  treatment plus soft mowing stripes; pond water with a deepened, rippled
  teal centre blending to a sandy shore baked toward the tile edge — the pond
  ducks now stand on water ringed by shore instead of a flat teal square.
  Base colours are unchanged (`townLayout` palette), so the pastel read is
  preserved and the speckle degrades gracefully at phone size. Textures and
  materials are disposed with the mount.
- **Model surfacing (P2.T2.2).** Every mounted kit model now gets
  per-instance material clones: standard materials keep their palette maps
  with category roughness (roads 0.94, buildings 0.80, props 0.85, parked
  cars 0.62) and Lambert templates upgrade to standard material so the
  roughness lands; each instance also carries a small deterministic tint by
  placement name, so repeated houses/roads/cars stop reading as stamps.
  Clones are registered and disposed by `TownMount.dispose()`; the library's
  shared templates are never mutated (asserted in tests). Shop/park/pond
  props flow through the same path.
- **Layout seam.** `GroundPlacement` gains an optional `surface`
  (`'lot' | 'park' | 'pond'`) set by `planTown` from tile kind — additive
  only; positions, sizes, colours, yaw, fitting, seating and footprints are
  unchanged (full layout/renderer suites pass unmodified apart from the new
  assertions).
- **Assets (P2.T1).** No `.glb` or texture asset was added. The brief prefers
  enriching existing registered kit assets, and the goal was met
  procedurally, so there is no new provenance to record: the precache still
  ships exactly the 49 previously registered Kenney CC0 entries
  (build report below), and the node-name/extent contracts are untouched
  because no model changed.

## Commands

| Layer | Command | Exit | Summary |
| --- | --- | --- | --- |
| targeted tests (red) | `pnpm exec vitest run src/game/town/townRenderer.test.ts` | 1 | 2 new tests failed as expected pre-implementation (no ground texture map; Lambert not enriched), 16 passed |
| targeted tests | `pnpm exec vitest run src/game/town/townRenderer.test.ts src/game/town/townLayout.test.ts` | 0 | 35 passed |
| lint | `pnpm check` | 0 | Biome clean, 178 files (after extracting helpers to satisfy cognitive-complexity limits) |
| types | `pnpm typecheck` | 0 | `tsc --noEmit` clean |
| tests + coverage | `pnpm test:coverage` | 0 | 937 passed (70 files); `townRenderer.ts` 95.93% statements / 83.78% branches, `townLayout.ts` 100% statements |
| build | `pnpm build` | 0 | Vite build + PWA precache: 49 entries, 4259.69 KiB |
| budgets | `pnpm check:budgets` | 0 | Report only: dist-total 4278.41 KiB, precache 49 entries / 4260.18 KiB |
| full verification | `pnpm check && pnpm typecheck && pnpm test:coverage && pnpm build && pnpm check:budgets` | 0 | Exact brief command, run synchronously; one earlier failure at `check` (formatting/complexity) and one at `typecheck` (cast narrowing) were fixed and the full command re-run green |

## Acceptance criteria

| ID | Criterion | Evidence | Status |
| --- | --- | --- | --- |
| FR-2 / AC-2 | Roads, ground, buildings, shop, park, pond and props gain crafted surface variation beyond flat single-color panels | Before/after spawn, park, junction, shop and pond captures below: textured lots/park stripes, sand-shored rippled pond, per-instance tinted/roughened houses, shop and props. New tests assert deterministic per-surface textures and per-instance material enrichment without template mutation | Met |
| FR-5 / AC-5 | Added assets keep the deterministic node-name contract, are extents-checked, carry provenance, and ship in the offline precache | No asset added (brief-preferred path); existing registered CC0 kit assets unchanged, still 49 precache entries in the build report. No model, node name or extent changed | Met (vacuous for new assets) |
| FR-7 / AC-7 | No gameplay, physics, FSM, input, routing, timing, camera-behaviour or visible-text changes | Diff is limited to `townRenderer.ts`, `townRenderer.test.ts`, `townLayout.ts`; layout/seating/fitting contracts and all behaviour suites pass unchanged (937 tests) | Met |

## Visual evidence

Headless Chrome/CDP capture adapted from the Phase 1 script
(`.conductor/evidence/capture-p2.mjs`), same five views before and after,
with render-probe metrics per view (`phase-2-before-metrics.json`,
`phase-2-after-metrics.json`). Baseline was captured on the clean base tree
before any code change (commit `39da320`).

| View | Before | After |
| --- | --- | --- |
| Spawn | `phase-2-before-spawn.png` | `phase-2-after-spawn.png` |
| Park | `phase-2-before-park.png` | `phase-2-after-park.png` |
| Junction | `phase-2-before-junction.png` | `phase-2-after-junction.png` |
| Shop | `phase-2-before-shop.png` | `phase-2-after-shop.png` |
| Pond | `phase-2-before-pond.png` | `phase-2-after-pond.png` |

All paths are under `conductor/tracks/20261210-fidelity-pass-1/verification/`.

Reading the pairs: before-images show flat single-colour lots and a flat
teal pond square with the ducks standing on it; after-images show blotched,
speckled lots, soft park mowing stripes, a sand-shored pond with circular
ripples, and subtly varied house/car finishes — pastel readability and
marker contrast preserved, nothing shouts at phone size.

Report-only cost (average triangles / draw calls, before → after; traffic
and mission actors vary between runs, so treat deltas as noise bands, not
regressions): spawn 50553/180 → 50902/180.4; park 44996/156.7 →
46012/158.4; junction 62557/253 → 54001/265.2; shop 54994/233.3 →
53920/257.9; pond 49307/218.3 → 49857/257.6. Geometry is untouched, so
triangle counts move only with actors in frame; draw calls are unchanged by
construction (material clones replace, never add, meshes). Build precache
and bundle figures are in the commands table (report only, NFR-1).

## Deviations

- None requiring code outside Touches. The capture script lives under
  `.conductor/evidence/` (allowed artifact area) and drives the real game
  with dispatched ground taps plus the existing `?calmGap=` dev override;
  no production code was bent for capture. The first baseline pond attempt
  false-arrived on a pass-through tap (car was en route elsewhere); the
  script gained a settle-confirm poll and the baseline was re-captured on
  the still-unmodified tree before implementation began.

## Notes

- Two polish iterations were driven by the captures: hard mown checker +
  strong grain aliased into a diamond quilt at the iso tilt (softened to
  one-axis stripes and ±3% grain), and square pond ripple rings (switched
  to radial phase). Final after-images are from the shipped code; a
  pixel-identical helper extraction for lint complexity followed the last
  capture and is covered by the determinism assertions in the new tests.
- Mission/traffic actors appear variably in captures (the `calmGap`
  override is capped, drives take minutes) — same variance as Phase 1
  evidence; town surfacing is the controlled variable.
- `townRenderer.test.ts` was extended test-first (red → green) per the
  brief; `townLayout.test.ts` needed no changes, confirming the additive
  `surface` field keeps existing layout assertions intact.
