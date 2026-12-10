# Phase 1 Verification — Lighting & Render Foundation

- Track: 20261210-fidelity-pass-1 (Fidelity Pass 1)
- Phase: 1 — Lighting & Render Foundation (P1.T1, P1.T2)
- Date: 2026-12-10
- Branch: `feat/20261210-fidelity-pass-1`
- Base commit: `a441dc3554d3bd991f4150ae0e73e188ad985917`
- Head commit (implementation): `90eb76f2bc0766fc6d8b6d2b7645514426a4195d`
- Result: **verified**

## What changed

Daylight foundation rebalanced for richer volume and shadow grounding while
keeping the pastel palette intact:

- `src/game/scene.ts` (`createLights`): hemisphere fill `1.1 → 0.65` (shaded
  faces model volume; cast shadows read deeper instead of washing out), sun
  `2.6 → 3.0`. Light colors, `SUN_POSITION`, shadow extent (5.5), shadow map
  size (1024), bias (`-0.0005` / `normalBias 0.02`), sky/fog color, and the
  `SUN_SHADOW_TEXEL` snap/`followSun` math are unchanged.
- `src/main.ts` (`createRenderer`, deviation — see below): `PCFShadowMap →
  PCFSoftShadowMap`, `NeutralToneMapping` enabled with exposure `1.15` so
  sunlit highlights roll off without the desaturation of a filmic curve.
- `src/game/scene.test.ts`: lighting test now pins the new intensities and
  the unchanged shadow parameters (written test-first; failed on the old
  `1.1` hemisphere before the implementation).
- `src/game/renderProbe.ts`: unchanged — existing probe seams were sufficient.

## Commands

Exact verification command:
`pnpm check && pnpm typecheck && pnpm test:coverage && pnpm build && pnpm check:budgets`

| Layer | Command | Exit | Summary |
| --- | --- | --- | --- |
| lint/format | `pnpm check` | 0 | Biome: 176 files checked, no errors |
| types | `pnpm typecheck` | 0 | `tsc --noEmit` clean |
| tests + coverage | `pnpm test:coverage` | 0 | 70 files, 935 tests passed; coverage 91.45% stmts / 87.8% branch / 91.55% funcs / 91.32% lines |
| build | `pnpm build` | 0 | Built in 639ms; `index` JS 713.78 kB (gzip 188.24 kB); PWA precache 49 entries, 4256.56 KiB |
| budgets (report-only) | `pnpm check:budgets` | 0 | dist-total 4275.28 KiB (4377888 bytes); precache 49 entries, 4257.04 KiB — reported, not gated (NFR-1) |
| compound | full command above | 0 | `EXIT=0` |

First compound run stopped at `pnpm check` because the two evidence metrics
JSONs lacked a trailing newline (Biome formatter). Those two files were
Biome-formatted and the full command re-run to exit 0; no code changed
between runs.

## Acceptance criteria

| ID | Criterion | Evidence | Status |
| --- | --- | --- | --- |
| AC-1 | Before/after daylight views show richer volume, material response, and shadow grounding while pastel readability remains; owner look approves | Before/after fresh-spawn and junction images (below). After: cast shadows under houses/cars are deeper and ground objects; shaded walls carry clearer volume; sunlit roofs keep saturated green with no clipping wash; sky, grass, cones, ducks, and HUD remain pastel-readable. Owner-look approval is the owner's later gate, not this phase's to claim | Met — visual evidence captured; owner look pending |
| AC-6 | Evidence pack contains named before/after views and report-only cost figures for the final tree | Images + `phase-1-before-metrics.json` / `phase-1-after-metrics.json` + cost table below; budget figures from the verified build | Met |
| AC-7 | Full verification gate passes; diff confirms no gameplay/physics/FSM/input/timing/camera-behavior changes and no visible text | Compound command exit 0 (table above). Diff touches only light intensities (`scene.ts`), renderer tone/shadow settings (`main.ts`), lighting assertions (`scene.test.ts`), and evidence artifacts. No timing, camera, input, FSM, or text changes | Met |

## Visual evidence

Captured headlessly (Chrome + CDP, dev render probe) at 1500×1050, DPR 1,
identical method before and after; before-views captured at base
`a441dc3` before any code change. Junction view reached by tapping the
junction tile (5,5) on the canvas and polling probe focus until arrival.

- Before fresh-spawn: `conductor/tracks/20261210-fidelity-pass-1/verification/phase-1-before-fresh-spawn.png`
- Before junction: `conductor/tracks/20261210-fidelity-pass-1/verification/phase-1-before-junction.png`
- After fresh-spawn: `conductor/tracks/20261210-fidelity-pass-1/verification/phase-1-after-fresh-spawn.png`
- After junction: `conductor/tracks/20261210-fidelity-pass-1/verification/phase-1-after-junction.png`
- Probe metrics (before): `conductor/tracks/20261210-fidelity-pass-1/verification/phase-1-before-metrics.json`
- Probe metrics (after): `conductor/tracks/20261210-fidelity-pass-1/verification/phase-1-after-metrics.json`

Notes on the views: ambient traffic and timed events are live actors, so
vehicle placement differs between runs. The after-junction shot additionally
caught a garbage-dump event mid-pour (orange pile + smoke) that the
before-shot did not; that is a gameplay actor state, not a lighting change.
Junction arrival focus differed slightly between runs (before ≈ (1.30,
0.73), after ≈ (0.72, 0.74) world units), which shifts the visible set in
the inventory figures below.

## Cost figures (report-only, NFR-1 — never gates)

Render probe (`__tteRenderMetrics`), shadow pass on, same viewport/DPR:

| View | Metric | Before | After |
| --- | --- | --- | --- |
| fresh-spawn | avg triangles | 50,923 | 50,786 |
| fresh-spawn | avg draw calls | 180.5 | 180.3 |
| fresh-spawn | peak triangles / calls | 51,367 / 181 | 51,367 / 181 |
| junction | avg triangles | 56,031 | 55,593 |
| junction | avg draw calls | 256.4 | 251.0 |
| junction | peak triangles / calls | 57,422 / 265 | 55,593 / 251 |
| junction inventory | meshes / visible / est. triangles | 364 / 305 / 49,889 | 353 / 275 / 50,292 |

No geometry, assets, or draw structure changed; remaining deltas are
measurement context (arrival focus / traffic placement), not cost changes.

Build (verified after-tree): `index` JS 713.78 kB (gzip 188.24 kB);
precache 49 entries, 4256.56 KiB; dist-total 4275.28 KiB. A pre-change build
was not captured; the change adds no assets or geometry, so bundle figures
are recorded for the phase tree as-is.

## Deviations

- `src/main.ts` — outside Phase 1 Touches. Tone mapping, exposure, and
  shadow-map filtering type are renderer properties set only in
  `createRenderer`; P1.T1.1 (shadow softness) and P1.T1.2 (tone/exposure
  feel) cannot be expressed from `scene.ts`. Smallest necessary change:
  import `NeutralToneMapping`/`PCFSoftShadowMap`, set
  `shadowMap.type = PCFSoftShadowMap`, `toneMapping = NeutralToneMapping`,
  `toneMappingExposure = 1.15`, plus the doc comment. Recorded here per the
  brief's outside-Touches rule.

## Notes

- Deliberately unchanged: `SUN_POSITION` (blob-shadow math depends on it),
  `SUN_SHADOW_EXTENT`/`SUN_SHADOW_TEXEL` and snap behavior (existing tests
  still pin and pass them), shadow map size and biases, sky/fog color, and
  all light colors — only intensities moved.
- `renderProbe.ts` untouched: `start`/`stop`/`inventory` already provided
  every figure P1.T2 needs.
- Capture script kept as an uncommitted artifact at
  `.conductor/evidence/capture-p1.mjs` (outside the committed tree).
- Result is "verified" for the phase contract; AC-1's owner-look approval
  remains outstanding by design and is not claimed here.
