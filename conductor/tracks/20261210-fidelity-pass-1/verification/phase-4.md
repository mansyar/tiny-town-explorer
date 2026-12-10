# Phase 4 Verification — FX & Mission Markers

- Track: 20261210-fidelity-pass-1 — Fidelity Pass 1
- Phase: 4 — FX & Mission Markers
- Date: 2026-12-10
- Branch: `feat/20261210-fidelity-pass-1`
- Base: `17df930935c5d290140ef8922da691caf95c0233`
- Head: `29cca740c18b62eb409f2ecbaf657291a2c7130b` (plus this evidence commit)
- Result: **verified**

## What changed

Material/colour treatment only — every timing constant, burst plan, count,
speed and pulse/flash curve is untouched, and all pre-existing pinned
timing/intensity assertions pass unmodified.

- **Ability bursts (`abilityFx.ts`, P4.T1.1).** Each burst kind now cycles a
  per-bit palette (`BURST_PALETTES` / `burstBitColor`) instead of one flat
  material colour: spray runs through three blues, cones through waffle
  golds, gulp through greens, poof through warm creams, confetti through
  gold/coral/blue/green/violet, and sparkle stays in its own pink family.
  Every palette starts at its plan colour, so the base hue of each beat is
  unchanged; bits now carry per-bit materials (opacity was already per-bit
  in `stepBits`). The siren flash mesh and alternating-colour wash are
  untouched, so celebration/ability pacing and flash behaviour are identical
  (P4.T1.2). A new test also pins every plan count/speed/lifetime
  (`BURST_SECONDS`, spray 20, confetti 22, sparkle 10) against accidental
  drift.
- **Flames & smoke (`fireFx.ts`, P4.T1.1).** The outer flame cone gains a
  paler inner core (`fireFlameCore`, gold `FLAME_CORE_COLOR`, child of the
  flame so it inherits flicker scale and visibility), and the smoke grey
  deepens one shade (`SMOKE_COLOR` 0xbfc4cc → 0x9aa3ad) so puffs read
  against sky and grass. Flame/smoke curves, counts and the shared smoke
  material opacity logic (including its pre-existing last-puff-wins write)
  are unchanged.
- **Target ring (`targetRing.ts`, P4.T2.1).** A second inner accent ring
  (`targetRingInner`, amber `RING_ACCENT_COLOR`) rides inside the cream
  ring on the same clock — its opacity tracks `ringFrame` exactly, so the
  pulse reads as one ring with a warm centre at any size. `RING_COLOR`,
  radius easing and duration unchanged; visible in the after capture below.
- **Order marker (`orderMarker.ts`, P4.T2.1).** The ice-cream cone gains a
  darker waffle rim torus at its mouth (`orderConeRim`, `CONE_RIM_COLOR`)
  and the scoop gains a cherry (`orderCherry`). Bounce/sway curves and the
  note unchanged.
- **Puppy marker (`puppyMarker.ts`, P4.T2.1).** The paw becomes two-tone —
  pad in the existing `PAW_COLOR` (now exported), toes in a deeper
  `PAW_TOE_COLOR` — and the heart gains a lighter highlight lobe
  (`puppyHeart-highlight`, `HEART_HIGHLIGHT_COLOR`). The paw's on-top
  contract (depthTest off, renderOrder > 0) and the heart's depth behaviour
  are preserved by the existing `createMarker` traversal; bounce unchanged.
- **Helper trace (`helperTrace.ts`, P4.T2.1).** Each cream dot gains a flat
  amber halo disc (`helperHalo-N`, radius 2.2× the dot, child of the dot so
  it inherits rotation/visibility) and the travelling pointer turns amber
  (`TRACE_POINTER_COLOR`), so the route stays legible on sunlit asphalt and
  grass without moving any dot or changing `traceProgress` timing.
- **Sun (`sunFx.ts`, P4.T2.1).** A cream inner disc (`sunDiscInner`) sits
  inside the gold sun and alternate rays take a deeper gold
  (`SUN_RAY_ACCENT_COLOR`); all three materials take opacity from the same
  `sunFrame` value, so pop/overshoot/fade timing is identical.
- **Litter & puppy surfacing (`parkLitterFx.ts`, `puppyFx.ts`, P4.T1.1/
  P4.T2.1).** Lambert becomes `MeshStandardMaterial` (bag 0.65 roughness,
  paper 0.8 flatShading, fur/coat 0.7/0.65, eyes 0.35) following the Phase 3
  pattern. The tied bag gains a two-tone knot/tie band (`parkTiedBag-tie`,
  `LITTER_TIE_COLOR`); the puppy gains a red collar torus and gold tag
  (`puppy-collar` / `puppy-tag`). Colours, silhouettes, bounce and disposal
  traversal unchanged (the disposal test traverses generically, so the new
  tie mesh/material are freed through the same path). New
  `puppyFx.test.ts` pins collar/tag/standard materials.
- **`pondSplash.ts` and `missionMarkers.ts` are deliberately unchanged:**
  both are pure logic with no meshes to enrich (pond-entry watcher; marker
  visibility/arm/tap adapters).

## Commands

Exact verification command:
`pnpm check && pnpm typecheck && pnpm test:coverage && pnpm build && pnpm check:budgets`

| Layer | Command | Exit | Summary |
| --- | --- | --- | --- |
| targeted tests (red) | `pnpm exec vitest run` over the 9 touched suites | 1 | 21 new richness assertions failed as expected pre-implementation, 67 pre-existing passed |
| targeted tests | same 9 suites | 0 | 88 passed (9 files) |
| lint/format | `pnpm check` | 0 | Biome clean, 182 files (one `biome check --write` pass on touched files) |
| types | `pnpm typecheck` | 0 | `tsc --noEmit` clean (after routing 13 test casts through `unknown`) |
| tests + coverage | `pnpm test:coverage` | 0 | 965 passed (72 files); overall 94.42% stmts / 89.92% branch; `abilityFx.ts` 94.69/66.66, `helperTrace.ts` 94.94/80.55, `parkLitterFx.ts` 100/87.5, `puppyMarker.ts` 100/88.88, `sunFx.ts` 95.94/90 |
| build | `pnpm build` | 0 | Vite build + PWA precache: 49 entries, 4265.09 KiB; `index` JS 722.02 kB (gzip 191.05 kB) |
| budgets (report only) | `pnpm check:budgets` | 0 | dist-total 4283.32 KiB; precache 49 entries / 4265.09 KiB — reported, not gated (NFR-1) |
| full verification | exact command above | 0 | Green on the third run: run 1 stopped at `pnpm check` (Biome import/format, fixed), run 2 at `pnpm typecheck` (13 cast errors, fixed), run 3 exit 0 |

## Acceptance criteria

| ID | Criterion | Evidence | Status |
| --- | --- | --- | --- |
| FR-4 / AC-4 | Flames, smoke, splash, sparkle/confetti, rings, helper trace and mission markers look richer with unchanged timing/intensity behaviour and 48px readability | Code: per-bit burst palettes, flame core + deeper smoke, amber inner target ring, cone rim + cherry, two-tone paw + heart highlight, amber trace halos/pointer, two-tone sun, Standard-material litter/puppy with tie band and collar/tag. Tests (test-first, 21 new): palette cycling with plan colours/counts pinned, core/ring/halo/highlight parenting and colour, sun-ray alternation with opacity tracking, Standard materials, collar/tag; all 67 pre-existing timing/intensity assertions (burst/flash/ring/flame/smoke/bounce/sway/trace/sun curves) pass unmodified, and the full suite is 965 green. Visual: before/after captures below — the after ring frame shows the cream ring with its amber inner ring and multi-tone burst bits mid-flight at play distance; markers keep their authored sizes, and the amber accents (halo underlays, inner ring, deeper rim/smoke) raise contrast against the richest backgrounds (dark asphalt, pale grass/sky) without enlarging anything | Met — visual evidence captured for ring/litter/spawn views; fire/order/puppy-marker/helper-after views documented below |
| FR-7 / AC-7 | No gameplay, physics, FSM, input, routing, camera-behaviour or visible-text changes; no harsher flashing | Diff is limited to materials/colours and added detail meshes inside the Touches modules plus their tests and this evidence. `pondSplash.ts`/`missionMarkers.ts` untouched; siren flash, ring pulse and every duration/intensity curve identical (pinned by unchanged tests); no text, HUD, routing or camera files touched | Met |

## Visual evidence

Headless Chrome/CDP capture via `.conductor/evidence/capture-p4.mjs`
(adapted from the Phase 1–3 scripts; `?calmGap=3` so an errand is due
within seconds, tour park → junction → pond). Before-frames were captured
from the base tree before any code change; after-frames use the identical
script and views. Probe: `window.__tteRenderMetrics` (per-shot
triangle/call counts in `.conductor/evidence/p4-before/` and
`.conductor/evidence/p4-after/` metrics JSON).

Committed images (this directory):

- `phase-4-before-spawn.png` / `phase-4-after-spawn.png` — spawn view.
- `phase-4-before-park.png` / `phase-4-after-park.png` — park road: before
  shows the cream helper-trace dots clearly mid-route; after drew the
  litter mission instead (tied bags and crumpled paper visible by the
  trees, now in Standard material), so this pair is not a trace A/B — see
  notes.
- `phase-4-before-junction.png` / `phase-4-after-junction.png` — junction
  and pond corner (ducks, ambient actors).
- `phase-4-before-spray.png` / `phase-4-after-spray.png` — ability burst
  moments (bits are transient; the steady-state frames are near-identical,
  as expected for a material-only change).
- `phase-4-after-ring.png` — target ring mid-pulse: cream outer ring with
  the new amber inner accent ring, multi-tone burst bits beside the car.
  No before pair at this instant (the before ring frame was too faint to
  pair honestly).
- `phase-4-after-pond-splash.png` — pond reached in the after run; no
  splash visible in the sampled instant (see notes).

Views that could not be captured headlessly (documented, not faked):

- **Fire, order and puppy-marker (rescue) views — neither run.** The
  mission draw is random among fire/order/park/puppy (`missionRotation`);
  `?calmGap=3` only makes *some* errand due, and the drawn mission is not
  controllable from the capture script — `game.ts` exposes the mission
  starters internally only. In both runs the drawn mission was park
  litter, so no fire flame/smoke, order cone or rescue-paw frame exists.
  These treatments are pinned by unit tests instead (core parenting/colour,
  rim/cherry existence, two-tone paw materials, collar/tag).
- **Helper trace (after).** The before-park frame shows the trace clearly.
  In the after run the litter mission was drawn and its helper demo/trace
  had completed before the park shot; a second after run failed at
  `car did not reach park within tap budget` (recorded in that run's log)
  and was not retried further. Halo/pointer treatment is pinned by unit
  tests (halo parent/colour, pointer colour) and by the render-probe
  inventory: meshes at the park shot rose 356 → 411 with the halo discs.
- **Pond splash (before).** The before run's car missed the pond tap
  budget (`pondError` in `phase-4-before-metrics.json`); the after run
  reached the pond (`pondArrival` in the after metrics) but the splash
  instant was not in the sampled frame. `pondSplash.ts` has no meshes and
  is unchanged, so there is no visual delta to capture for it.

Report-only cost figures (NFR-1, not gates): precache unchanged at
49 entries / 4265.09 KiB; dist-total 4283.32 KiB. Render-probe spawn peak
50553 triangles / 180 calls (before) → 52129 / 193 (after); the small rise
is the added detail meshes (cores, halos, collar/tag, rings) and is within
run-to-run scene variance.

## Deviations

None. All code/test changes are inside the phase Touches; the only new
non-Touches artifacts are this evidence file, the before/after images, and
`.conductor/evidence/capture-p4.mjs` plus its raw captures, as the brief
allows. `puppyFx.test.ts` is a new colocated test inside the Touches glob
(the module previously had none).

## Notes

- Photosensitivity: pulse/flash behaviour is identical — the siren wash
  still alternates on the same curve, the target ring still pulses on the
  same easing (accent ring inherits the same opacity), and no new flashing
  element was introduced.
- Pastel readability (NFR-2): enrichment adds contrast accents (amber
  halos/inner ring, deeper smoke/rim/toes) around existing pastel shapes
  rather than replacing them; plan colours and marker sizes are unchanged.
- The shared smoke material opacity write in `fireFx` (last puff wins) is
  pre-existing behaviour and was left as-is to keep the change
  material-only.
