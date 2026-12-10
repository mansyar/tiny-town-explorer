# Phase 3 Verification — Vehicles & Ambient Actors

- Track: 20261210-fidelity-pass-1 — Fidelity Pass 1
- Phase: 3 — Vehicles & Ambient Actors
- Date: 2026-12-10
- Branch: `feat/20261210-fidelity-pass-1`
- Base: `5857a24fccecbcac437c05cd4f0274c48713fbdb`
- Head: `4898912d4b02396fbfb4a31292cf8628633bdbeb` (plus this evidence commit)
- Result: **verified**

## What changed

- **Hero fleet & civilian cars (P3.T1.1, P3.T2.1).** `createVehicleActor`
  now enriches each actor's materials per part at the actor seam, classified
  by the kit node/material names measured from the GLBs (Kenney parts are
  `body` / `wheel-*` / `grill` / `arm` / `trash` over one shared colormap;
  the authored ice-cream truck names its glazing, tyres and hubs the same
  way): candy paint on bodywork (roughness 0.42), gloss on glazing and
  headlights (0.16), matte tread on wheels/tyres (0.92), satin hubs (0.45)
  and detail parts (0.58). Enrichment is per-actor clones — Lambert
  templates upgrade to standard material carrying colour/map/emissive,
  standard templates keep their maps — so the library's shared templates
  are never mutated, and the clones are owned by the actor and freed by
  `VehicleActor.dispose()` (optional on the interface because the
  controller's test doubles build partial actors). Seating, facing, fit
  scaling and squash are untouched, so morph/swap fit and seating are
  identical (existing + new tests pin this). The Phase 2 parked-car path
  in `townRenderer` (category roughness 0.62 per-instance clones) is
  untouched and cannot double-enrich: parked cars do not pass through
  `vehicleActor`, and templates are shared read-only.
- **Cat & rabbit (P3.T2.1).** Lambert fur becomes standard material
  (matte felt roughness 0.88, glossier eyes 0.32), colours unchanged. Added
  detail inside the existing fitted boxes only: a cat nose, two-tone inner
  ears on both creatures (reusing the belly/inner-ear materials, so no new
  draw-call bucket for the ears), and a rabbit nose reusing the inner-ear
  material. The cat gains one material bucket (the nose); rabbit stays at
  its merged-per-material draw count. New `trafficActors.test.ts` pins
  standard surfacing, no shadow-map casting, road-surface seating, and
  measured bounds inside the published fitted boxes (cat half 0.12×0.18,
  height 0.26; rabbit half 0.11×0.17, height 0.37), so blob-shadow heights
  and collision extents are unchanged.
- **Pond ducks (P3.T2.1).** Lambert becomes standard material (feathers
  0.68, bill 0.50, eyes 0.30); geometry, colours, spots and waddle are
  unchanged.
- **Blob shadows.** `parkedShadows.ts` / `trafficShadows.ts` are
  deliberately unchanged: grounding stays in the same lighting family as
  before, and their suites pass unmodified.
- **Assets (FR-5).** No `.glb` or texture asset added (brief-preferred
  path): enrichment works on the existing registered Kenney CC0 models
  and primitives, so there is no new provenance; the precache still ships
  the same 49 entries (build report below) and every node-name/extent
  contract is untouched because no model changed.

## Commands

Exact verification command:
`pnpm check && pnpm typecheck && pnpm test:coverage && pnpm build && pnpm check:budgets`

| Layer | Command | Exit | Summary |
| --- | --- | --- | --- |
| targeted tests (red) | `pnpm exec vitest run src/game/vehicle/vehicleActor.test.ts src/game/traffic/trafficActors.test.ts` | 1 | 5 new tests failed as expected pre-implementation (no finishes, Lambert creatures, no dispose), 7 passed |
| targeted tests | same suites + `trafficShadows`/`parkedShadows`/`game` suites | 0 | 121 passed (5 files) |
| lint/format | `pnpm check` | 0 | Biome clean, 181 files (after one `biome check --write` formatting pass on the touched files) |
| types | `pnpm typecheck` | 0 | `tsc --noEmit` clean |
| tests + coverage | `pnpm test:coverage` | 0 | 943 passed (71 files); overall 93.86% stmts / 89.72% branch; `vehicleActor.ts` 97.53/90.24, `trafficActors.ts` 98.78/93.1, `pondDucks.ts` 100/87.5 |
| build | `pnpm build` | 0 | Vite build + PWA precache: 49 entries, 4261.52 KiB; `index` JS 718.86 kB (gzip 190.03 kB) |
| budgets (report only) | `pnpm check:budgets` | 0 | dist-total 4280.24 KiB; precache 49 entries / 4262.00 KiB — reported, not gated (NFR-1) |
| full verification | exact command above | 0 | Run synchronously, green on the first full run (`EXIT=0`) |

## Acceptance criteria

| ID | Criterion | Evidence | Status |
| --- | --- | --- | --- |
| FR-3 / AC-3 | Hero fleet, civilian cars, cat, rabbit and ducks gain richer paint/materials/details with unchanged silhouettes, fit, seating and grounding; fit/seating/traffic tests pass | Before/after fleet, junction and pond captures below (paint gloss and matte tires read on the hero trucks; rabbit two-tone pink inner ears and cat nose visible at the junction; ducks sheen on the pond). New tests pin per-part finishes, template non-mutation, clone disposal, creature bounds inside fitted boxes, and blob-only grounding; full suites pass (943 tests). The material delta is deliberately subtle at the fixed ortho play distance — pastel readability preserved, nothing harsher | Met — visual evidence captured; owner look pending |
| FR-5 / AC-5 | Added assets keep the node-name contract, are extents-checked, carry provenance, and ship in the offline precache | No asset added (brief-preferred path); measured node names from the existing GLBs drove the finish classes, and the build still precaches exactly the 49 registered CC0 entries | Met (vacuous for new assets) |
| FR-7 / AC-7 | No gameplay, physics, FSM, input, routing, timing, camera-behaviour or visible-text changes | Diff is limited to actor surfacing (`vehicleActor`, `trafficActors`, `pondDucks`), their tests, two one-line dispose calls (deviations below), and evidence. Motors, traffic brain/system, shadows, layout and seating contracts unchanged; all 943 tests pass | Met |

## Visual evidence

Headless Chrome/CDP capture adapted from the Phase 2 script
(`.conductor/evidence/capture-p3.mjs`), 1500×1050 DPR 1, `?calmGap=600`.
Baseline was captured on the clean base tree (`5857a24`) before any code
change. Views: the four hero vehicles at spawn reached through the real
HUD vehicle buttons (so morph/swap is exercised), the junction (ambient
cars, parked cars, cat/rabbit wanderers, pond edge), and the pond tile
(ducks). In both full runs a timed mission claimed the hero during the
long junction creature-watch, so the `pond` view in each run comes from
the script's pond-only mode (same drive, no fleet shots) — recorded here
rather than hidden; the junction frame in each run still shows the pond
ducks and, in the after run, both creatures.

| View | Before | After |
| --- | --- | --- |
| Hero fire | `phase-3-before-vehicle-fire.png` | `phase-3-after-vehicle-fire.png` |
| Hero ice-cream | `phase-3-before-vehicle-icecream.png` | `phase-3-after-vehicle-icecream.png` |
| Hero garbage | `phase-3-before-vehicle-garbage.png` | `phase-3-after-vehicle-garbage.png` |
| Hero police | `phase-3-before-vehicle-police.png` | `phase-3-after-vehicle-police.png` |
| Junction (ambient + creatures) | `phase-3-before-junction.png` | `phase-3-after-junction.png` |
| Pond (ducks) | `phase-3-before-pond.png` | `phase-3-after-pond.png` |

All paths are under `conductor/tracks/20261210-fidelity-pass-1/verification/`.
Pond probe metrics are committed as `phase-3-before-pond-metrics.json` /
`phase-3-after-pond-metrics.json`; the full-run metrics JSONs were not
written because each full run stopped at the pond drive (mission claim,
above) after the fleet/junction shots, so those figures are transcribed
from the probe stdout in the cost table below.

Reading the pairs: silhouettes, positions, facing and seating are
identical between before and after at spawn; the after trucks carry a
visible paint highlight on roofs/flanks against matte tires where the
before paint is flat. At the junction the after frames show the rabbit's
cream ears with pink inners and the cat by the blue van; ducks keep their
spots and waddle, gaining a soft sheen. Ambient traffic placement varies
between runs (live actors), and the after-junction frame caught a garbage
mission in progress — actor state, not a surfacing change.

Report-only cost (render probe, average triangles / draw calls,
before → after): fire 51113/180.9 → 50786/180.3; ice-cream 46233/193.9 →
45143/191.0; garbage 45985/169.8 → 48131/177.2; police 48977/180.6 →
49114/183.0; junction 60716/248.3 → 64276/261.2; pond 48543/214.4 →
49930/222.0. Deltas are traffic/mission placement noise plus the cat's
small nose/inner-ear geometry; geometry otherwise untouched. Build
figures are in the commands table (report only, NFR-1).

## Deviations

- `src/game/game.ts` — outside Phase 3 Touches. `commitVehicleActor` now
  calls `previousActor?.dispose?.()` after a swap commits, freeing the
  discarded hero actor's enriched clones (the brief's keep-clones-disposed
  rule). Without it every morph would leak a few cloned materials; the
  shared template geometry/materials stay library-owned. Four lines,
  optional call so partial test doubles are unaffected (the game suite
  passes unmodified).
- `src/game/town/townMounting.ts` — outside Phase 3 Touches. When the
  boot actor loses the during-load race and is discarded unmounted, its
  clones are disposed (`car.dispose?.()`, four lines incl. comment). This
  seam is the only place that discard happens. Recorded per the brief's
  outside-Touches rule.
- Capture-only: both full captures failed the pond drive after a timed
  mission claimed the hero; each `pond` view was re-captured with the
  script's pond-only mode on the same (before: unmodified) tree. No
  production code was bent for capture.

## Notes

- `modelRegistry.ts` / `modelLibrary.ts` needed no changes: no asset was
  added and the enrichment seam is the actor, not the library, so shared
  templates stay pristine for the town's own Phase 2 path.
- Classification is by kit node/material name (`hub` before `wheel`, so
  ice-cream hubcaps shine while Kenney wheel meshes — tire and hubcap in
  one palette mesh — finish matte as tires). A future kit part name that
  matches none of the tokens falls back to the satin detail finish.
- `vehicleActor.test.ts` was extended test-first (red → green);
  `trafficActors.test.ts` is new (the creatures previously had no actor
  test seam exercised material/bounds assertions). Duck surfacing is
  verified by the pond/junction media plus the build, per the brief.
- AC-3's owner-look approval remains outstanding by design and is not
  claimed here, as in Phases 1–2.
