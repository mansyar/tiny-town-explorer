# Rework — Real shadow-mapped shadows only

- Track: `20261210-fidelity-pass-1` — Fidelity Pass 1 (PR #15, awaiting merge)
- Branch: `feat/20261210-fidelity-pass-1`
- Rework base: `b63dc249c1ce503ee45efa31c40de5710f677c4a`
- Code head: `ab65019537e7f2cdde25590e10b94632f6ff4dd3` (`feat(shadows): replace fake blob shadows with real shadow-mapped casts`); this evidence file and its images are committed separately on top.
- Result: **verified** by unit pins, the full gate, and identical-script before/after captures. Owner-look acceptance (AC-1/AC-3) remains **pending** — this file does not claim it.

## Commands

| Command | Exit | Notes |
| --- | --- | --- |
| `pnpm check && pnpm typecheck && pnpm test:coverage && pnpm build && pnpm check:budgets` | 0 | 939 tests passed (71 files); coverage 93.86% statements; build + budgets report-only pass. First run failed `pnpm check` on three formatting/lint items from this change (unused variable in `parkedCars.test.ts`, import order in new `pondDucks.test.ts`, trailing newline in the before-metrics JSON); fixed and re-ran green. |
| Targeted re-run `pnpm vitest run` (scene, townLayout, trafficActors, game, parkedCars, pondDucks, townRenderer tests) | 0 | 145 tests passed. One initial failure (`reads the wanderer feed on every motor sweep`) was a blob-era pin: the blob sync read `footprints()` every frame, masking that the motor only reads the feed once driving. Test rewritten to pin the motor sweep itself (see Deviations). |
| `node capture-rework.mjs before …` (adapted `.conductor/evidence/capture-p1.mjs`, temp copy) | 0 | Run at base `b63dc249…` before any code change. |
| `node capture-rework.mjs after …` (identical script) | 0 | Same three views after the rework. |

## What was removed

Deleted files:

- `src/game/town/parkedShadows.ts` and `src/game/town/parkedShadows.test.ts` — static merged blob quads for parked cars.
- `src/game/traffic/trafficShadows.ts` and `src/game/traffic/trafficShadows.test.ts` — following blob quads for wandering civilian cars.

Removed seams and opt-outs:

- `TownMountSlots.trafficShadows`, both blob mounts and the per-frame blob sync (`townMounting.ts`, `game.ts` incl. the `GameWorld.trafficShadows` accessor).
- `castsShadow: false` opt-outs: hero fleet (`game.ts` `loadVehicleActor`), boot car (`townMounting.ts`), every town prop placement (`townLayout.ts`: parked cars, trees, cones, power poles, dumpster, pond).
- `disableRealShadows()` in `trafficActors.ts` (was forcing civilian cars and both creatures out of the shadow map).
- Blob-only helpers whose sole purpose was positioning fake quads: `sunGroundOffset()` (`scene.ts`), `parkedCarFittedHeight()` (`townTypes.ts`), `trafficActorFittedHeight()` (`trafficSystem.ts`).
- Stale blob documentation in `scene.ts`, `townTypes.ts`, `townRenderer.ts`, `townLayout.ts`, `townMounting.ts`, `trafficActors.ts` and the `townRenderer.test.ts` opt-out comment.

Grounding now comes from real casts everywhere it should: hero fleet and civilian cars (model library prepares cast+receive by default), parked cars and all other town props (`castsShadow: true` in the plan), creature meshes (cat/rabbit set cast+receive in `buildCreature`), pond ducks (cast+receive traverse in `createDuck`, new `pondDucks.test.ts` pin), and the puppy (cast+receive traverse in `createPuppy` — it grounded on nothing before). Road tiles remain `castsShadow: false` because they are the ground itself; they still receive. Floating markers/hand/FX stay non-casting by design (they hover, they do not stand on the ground).

## Shadow tuning

In `src/game/scene.ts`, light direction, colours, intensities, `PCFSoftShadowMap` and exposure 1.15 unchanged:

| Knob | Before | After | Why |
| --- | --- | --- | --- |
| Map size | 1024×1024 | **2048×2048** (`SUN_SHADOW_MAP_SIZE`, exported) | Half the texel size over the same frustum: moving cars keep crisp, silhouette-shaped contact shadows instead of blocky 1024 blobs. Cost is one larger depth texture re-rendered per copied texel step; budgets script is report-only and stayed green. |
| Frustum extent | ±5.5 | **±5.5 (unchanged)** | The follow-camera window already covers the visible town at play zoom; widening it would coarsen every texel. |
| Texel | `(2·5.5)/1024` | **`(2·5.5)/SUN_SHADOW_MAP_SIZE`** | `SUN_SHADOW_TEXEL` stays derived from extent/map size, so `sunShadowSnap` keeps the map texel-still; `scene.test.ts` now also pins the identity. |
| Bias | −0.0005 | **−0.0005 (unchanged)** | At 2048 the texel halved, so the same bias covers more texels; no acne or striping appeared in captures, so nothing to fix. |
| NormalBias | 0.02 | **0.01** | 0.02 was ~2 texels at 1024; 0.01 keeps the same ~2-texel acne guard at 2048 while halving the world-space offset, which tightens contact for small casters (ducks, creatures) and reduces peter-panning (floating-looking shadows) on them. |

Tradeoff: halving `normalBias` trades a little acne headroom for contact tightness. The 2048 map compensates — the guard stays ~2 texels in texel space, and the before/after captures show clean, contact-true shadows with no striping on roads or roofs.

## Acceptance mapping (brief outcomes 1–4)

1. **Every fake/blob plane removed; real cast/receive grounding.** Blob modules, slots, mounts, sync and opt-outs deleted (above). Unit pins: `townLayout.test.ts` asserts every prop (parked cars included) and house casts while roads stay non-casting ground; `trafficActors.test.ts` asserts civilian cars and both creatures cast; `pondDucks.test.ts` asserts every duck mesh casts+receives; `game.test.ts` asserts no `trafficShadows` slot remains on the world; `townRenderer.test.ts` keeps the generic opt-out seam (road tiles) with receive preserved. A `grep` sweep for `blob|parkedShadows|trafficShadows|mountParkedShadows|mountTrafficShadows|disableRealShadows|sunGroundOffset|parkedCarFittedHeight|trafficActorFittedHeight` over `src/` returns only the new game-test pin and an unrelated litter-bag comment.
2. **Crisp, contact-true shadows, no acne/striping/peter-panning, PCFSoft + exposure 1.15 kept.** Tuning table above; `scene.test.ts` pins map size 2048, extent ±5.5, bias −0.0005, normalBias 0.01 and texel consistency. AFTER captures show silhouette shadows under moving/parked cars, creatures, trees, poles and cones, consistent with the one sun direction, with no rectangular residue.
3. **Before/after media.** Identical capture script (spawn close-up, junction with parked cars, pond view) run at base before any edit and after the rework — see Evidence paths. BEFORE frames show the rectangular quads under parked/moving cars and the rabbit; AFTER frames at the same framings show only real cast shadows.
4. **Full gate green.** `pnpm check && pnpm typecheck && pnpm test:coverage && pnpm build && pnpm check:budgets` exits 0 (939 tests). See Commands.

## Evidence paths

All under `conductor/archive/20261210-fidelity-pass-1/verification/`:

- `rework-real-shadows-before-spawn.png`, `rework-real-shadows-before-junction.png`, `rework-real-shadows-before-pond.png` (+ `rework-real-shadows-before-metrics.json`)
- `rework-real-shadows-after-spawn.png`, `rework-real-shadows-after-junction.png`, `rework-real-shadows-after-pond.png` (+ `rework-real-shadows-after-metrics.json`)
- This file: `rework-real-shadows.md`

## Deviations

- `src/game/game.test.ts` — the `reads the wanderer feed on every motor sweep` test was passing only because the blob sync read `traffic.footprints()` every frame. With blobs gone, the motor's own sweep is the sole reader, and it reads only once the car has aligned and drives. The test now advances enough frames for alignment+drive and pins that read. No production behaviour change.
- `src/game/mission/puppyFx.ts` — the puppy is a grounding actor that previously cast on nothing (no blob, no real cast). Brief outcome 1 covers "every vehicle, actor, and prop that should ground the scene", so its meshes now cast+receive like the creatures/ducks. Floating markers/hand/sun FX untouched.
- `src/game/town/pondDucks.test.ts` (new) — pin that every duck mesh casts+receives; the file previously had manual-verify-only coverage.
- Capture script lived in the temp dir (`capture-rework.mjs`, adapted from `.conductor/evidence/capture-p1.mjs` with town-centre coordinates for the 10×10 map) to stay within the brief's `src/**` + evidence scope; only its PNG/JSON outputs are committed.
- Blob-only helpers (`sunGroundOffset`, `parkedCarFittedHeight`, `trafficActorFittedHeight`) were deleted rather than left as dead exports; their pinning tests were rewritten/deleted with them (`parkedCars.test.ts` fit-cap test now asserts the fitted length cap via half extents, the same contract without the height helper).

## Notes

- Generic seams kept deliberately: `ModelPlacement.castsShadow`, the `VehicleActorOptions.castsShadow` option and `townRenderer` honouring them (road tiles still opt out). Only production `false` usages for vehicles/props were removed.
- No gameplay, physics, FSM, input, routing, timing, camera-behaviour or visible-text changes; no new assets.
- Evidence file and images are committed (see Code head note); nothing from this rework is left uncommitted.
- AC-1/AC-3 owner-look remains pending primary/user verification.
