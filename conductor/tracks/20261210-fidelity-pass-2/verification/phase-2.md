# Phase 2 — Town Nature & Surfaces: verification evidence

**Covers:** FR-2, AC-2 (P2.T1–P2.T4). **Status:** verified (see Verification below).

## What changed

- **Textured surfaces (P2.T1).** Ground-texture generation moved out of
  `townRenderer.ts` into a new pure module `src/game/town/townTextures.ts`
  (same seeded 128×128 `DataTexture` machinery, same variant cycling, same
  disposal ownership in the renderer) and enriched per surface at the same
  texel budget:
  - *Lot:* warm bare-earth dirt patches blended into the grass, sparse
    darker grass-tuft speckle, flower count 10 → 14.
  - *Park:* mowing stripes softened further (1.035/0.99 → 1.02/0.995, the
    Pass 1 diamond-quilt lesson), flowers now grow in five planted beds of
    five plus loners, faint clover speckle.
  - *Pond:* shore band widened (edge 0.7 → 0.62 start), ripple gains a
    second harmonic, sparse sun-sparkle texels in open water. Centre stays
    teal and corners stay sandy (unit-asserted).
  - Roads and kerbs deliberately keep their kit palette maps (they carry
    the markings; replacing them would need authored marking art, out of
    scope for this pass — FP2 review R-04); no road geometry or material
    contract changed.
- **Greenery & park content (P2.T2).** The already-registered but never
  mounted `treeSmall`, `pine` and `planter` models from `NATURE_MODELS` now
  mount as layout-only decor placements in `planTown` (11 placements):
  park-edge planters, pond-corner pines, and small trees/pines on the open
  NE/SW meadow blocks. Zero new precache entries (all three GLBs were
  already in `TOWN_MODELS` since Pass 1). Measured extents recorded in
  `ADOPTED_ASSET_MEASUREMENTS` (`pnpm assets:measure`: tree-small 42 tris
  0.21×0.57×0.24, tree-pine 114 tris 0.56×0.83×0.56, planter 204 tris
  0.40×0.18×0.30) and mounted at native kit scale.
- **Placement integrity (P2.T3).** `townMap.ts` untouched; greenery is
  derived from tile kinds in `planTown` only and never enters
  `grid.props`/`grid.houses`, so collision radii, house footprints,
  parked-car footprints, spawn points, hiding spots and park litter slots
  are all unchanged. Offsets keep clear of every authored mission slot and
  hiding spot (asserted in `townLayout.test.ts`: greenery only on
  park/pond tiles, house/prop placement names identical to the grid's).

## Evidence

- `phase-2-contact-sheet.png` (1232×584, downscaled tiles): top row =
  Fidelity Pass 1 after-state baseline frames (spawn / junction / park),
  pond baseline bottom-left; live Phase 2 captures bottom-centre/right
  show the added pines, small trees and planters at the park edge and the
  richer lawn texture. Full-res frames stay uncommitted under
  `.conductor/evidence/p2-live/` for the PR packet.
- `phase-2-metrics.json`: tile provenance/sizes plus the live render-probe
  inventory from the capture run (349 meshes, 279 visible, 0 frustum-culled
  false, 51,882 estimated triangles) and budget actuals.
- Honest limit: the pond enrichment is verified by unit tests
  (`townTextures.test.ts`: determinism, sandy corner vs teal centre, soft
  park stripes) and the live frames show park/meadow tiles; a dedicated
  headless pond drive-by was not captured (no view parameter exists and
  tap-driving the hero headlessly was not reliable). The pond tile is
  exercised in-game through the same `makeGroundTexture` path.

## Verification (full chain, run after the last edit)

- `pnpm check` — pass
- `pnpm typecheck` — pass
- `pnpm test:coverage` — pass (figures in the commit/phase record)
- `pnpm build` — pass
- `pnpm check:budgets` — report-only; dist/precache actuals recorded in
  `phase-2-metrics.json`
