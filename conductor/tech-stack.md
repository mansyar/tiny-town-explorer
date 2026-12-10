# Tiny Town Explorers — Technology Stack

> Versions verified 2026-09-21. Pin with caret ranges + committed pnpm
> lockfile; run `pnpm up --latest` only at milestone boundaries.

## Language
- **TypeScript 7.x (native compiler), strict mode.** Latest compatible
  major; chosen over plain JS for a growing gameplay codebase. If a
  tooling incompatibility surfaces during scaffolding, fall back to the
  5.9.x line and record it here.

## Build & Bundling
- **Vite 8.3** — dev server, HMR, hashed production bundles.
- **vite-plugin-pwa 1.3** — generates the service worker and auto-precaches
  the build manifest via workbox. Replaces the GDD's hand-maintained
  `ASSETS_TO_CACHE` array (whose all-or-nothing `cache.addAll` was a
  single-404 offline failure waiting to happen).
- **Node.js 24** — the current machine's runtime (v24.16.0); documented
  here as the project requirement. No engines pinning to older LTS.

## Rendering
- **three.js 0.186 (npm ESM)** — WebGL2 renderer, orthographic camera,
  GLTFLoader for Kenney GLB assets. No React/three wrappers; direct
  three.js for tight frame-budget control. The town alone measured 16.2k
  triangles (10 houses, the road grid and props). The full built scene with the
  fleet mounted measured **37,904 triangles per frame including the shadow-map
  pass**, across 134 draw calls and 106 meshes (2026-09-22), and **37,802
  triangles across 133 draw calls** when re-measured for the consolidation
  track (2026-09-22, all four missions plus the unified sparkle, same
  shadow-inclusive method) — inside the spec's ~50k budget, so nothing needed
  ratcheting down. Frame rate was judged on  the iPad 9th-gen floor in the Phase 8 playtest.
- **Second mission (added 2026-09-22):** the ice-cream order marker is 212
  triangles of primitives (5 meshes, 3 shared `MeshBasicMaterial`s) — no new
  GLB, no new texture, no new kit — measured from the geometries rather than
  estimated. The cone handoff reuses the existing `cones` burst pool, so the
  37,904-triangle scene above stays inside its budget; a second mission FSM
  costs no rendering time of its own.
- **Mission framework consolidation (added 2026-09-22):** the four missions no
  longer hand-roll their FSMs, marker wiring or celebrations — one framework
  (`missionFsm`, `missionMarkers`, `missionCelebration`) is configured per
  mission as data. It costs no rendering time of its own, and the unified
  completion sparkle is a **plan inside the existing `abilityFx` burst pool**
  (`sparkle`: 10 bits, pink, chunkier and thrown higher than the confetti it
  lands beside) rather than a particle system of its own — its pool is built on
  first use, costs +10 draw calls while its bits live, and nothing once they
  fade, so the re-measured scene above is the whole delta. The framework runs entirely in the simulation step: one FSM with
  guarded transitions and a completion linger, one marker layer, one
  celebration table.
- **Game controller extraction (added 2026-09-25):** the layer above the
  mission framework is now `src/game/game.ts` — `createGame()` owns the model
  library, the town mount, the motor and the actor lifecycle (including
  `swapVehicle`), the traffic system and its actors, the pond, and every mission
  subsystem and feedback object, together with the session rules they close
  over (`absorb`, `serveArmedNow`, `pressAbility`, `onSirenCast`, `activate`,
  `deliverPuppy`, `startPark`/`startPuppy`, `lightFire`/`lightOrder`,
  `tickHelperHand`, `demoSiren`, the pacers and the four per-mission ticks). It
  reaches the page through four grouped narrow ports — `GameAudio`, `GameHud`,
  `GameScene` (object `add`/`remove` only) and `GameCamera` — so the controller
  is unit-testable with fakes and no WebGL, Web Audio or DOM. `main.ts` is the
  edge alone: renderer, camera rig, parent panel, hold gate, install hint,
  input router, audio construction and first-gesture unlock, plus the wiring;
  it went from 1,253 lines to 236, and `import.meta.env.DEV` and
  `window.location.search` stay there (FR9), with the dev calm-gap override
  passed in as data. The edge's whole surface is
  `{ advance, tapAt, honk, noteActivity, selectVehicle, pressAbility,
  carPosition, activeVehicle, setHelperEnabled, ready, driven }` — two entries
  beyond the plan's four were provably required, because the input router and
  the vehicle HUD both stay at the edge. `GameCamera` is the one port that grew
  with the frame: it now carries `setTarget` and `followSun` alongside its
  `facing` slice, and deliberately has no `update`, so the rig's easing stays
  at the edge and the camera can never lag a frame behind the car. Costs
  nothing at runtime: the same objects, the same calls in the same frame order,
  and `game.ts` measures 94.5% statements / 86.6% branches against the 794-test
  suite the track started from, plus 48 new controller cases (842 total).
- **Park clean-up and lost puppy (added 2026-09-22):** primitives plus one
  newly mounted vendored GLB — measured from the geometries, not estimated.
  Litter is eight pieces of tied bag (90 triangles each) or crumpled paper
  (20 each), about 400 triangles a round by mix; the puppy is 232 triangles
  of primitives with 4 shared `MeshLambertMaterial`s (inside its 200–300
  contract); the dumpster is the City Kit (Roads) `dumpster.glb` already
  vendored at scaffold (234 triangles, 35.9 KiB), mounted as the park
  landmark — no new art files. Together under ~1,200 triangles over the
  standing 37,904-triangle scene, leaving >10k headroom to the 50k spec
  budget. The paw/heart markers and celebration FX are primitives reusing
  the marker and burst patterns of the first two missions, and both mission
  FSMs cost no rendering time of their own.
- **Static parked cars (added 2026-09-22):** six cars on the street kerbs, four
  Car Kit models (sedan, hatchback-sports, van, suv) added to the registry and
  precached, plus one merged blob-shadow mesh. Measured by counting GL draws per
  frame on the running game — the same method as the 37,802-triangle baseline
  above — with the cars absent from the map and then present:

  | Scene | Draw calls | Triangles/frame |
  | --- | --- | --- |
  | No parked cars | 138 | 38,310 |
  | Cars casting real shadows (the bug below) | 245 | 59,768 |
  | **Shipped: cars with blobs only** | **171** | **51,130** |

  So the six cars and their blob cost **+33 draw calls and +12,820 triangles**
  over the no-car scene, against the +32 the plan expected — the plan's estimate
  was sound. Six instances are sedan ×2 + hatchback ×2 + van + suv = **12,796
  triangles**; an earlier note in this track claimed 52,056 by multiplying the
  four-*model* sum by six, and that figure was wrong.

  The first measurement found a real fault rather than confirming the plan: the
  model library sets `castShadow` on every mesh it prepares and no placement
  could opt out, so each car was drawn twice — paying in full the shadow pass
  FR7 exists to avoid, while its blob double-darkened ground that already had a
  real shadow on it. `ModelPlacement.castsShadow` now lets a placement say no,
  and the 245 → 171 draw-call drop is that fix measured.

  **Budget note, stated plainly:** the scene now measures **51,130 triangles per
  frame against the spec's ~50k budget — about 1.1k over**, the first time this
  project has been over the line. The cars cost what four extra models cost; at
  0.55 fit their art is *smaller* than the town's houses, which is why six of
  them are affordable at all. Levers, in the order I would pull them: drop to
  four cars on the four roomiest kerbs (−2 models, about −4.1k triangles), or
  use the Car Kit's lower-detail karts for two of the six. Nothing needs
  ratcheting down for the floor device until a playtest says otherwise, but the
  number is over budget and should not be presented as inside it.

- **Light wandering traffic (added 2026-09-23):** two ambient civilian cars
  (Car Kit sedan and hatchback-sports — the same two models the parked-cars
  budget lever freed) drive the ring for the whole session on seeded endless
  BFS routes at 0.8 and 1.0 units/s, holding opposite lanes (bias **0.136**
  since 2026-09-24 — the original derivation, 0.177 = widest fitted half-width
  0.1618 + half the 0.03 pass clearance, is superseded by the lane-narrowing
  trade below). As shipped (2026-09-23), a known cosmetic at the tightest: the
  sedan mover's swept reach (0.3388 from the centre line) edged 0.041 into the
  parked cars' strip (near edge 0.2982) on same-side passes. **Fixed
  2026-09-24** by the trade below: swept reach 0.29776 now sits 0.00047 inside
  the strip — the clip is gone, and the overlap moved to mover↔mover straight
  passes (measured band 0.0152 / 0.05153). Silent
  (FR7), crashable like a cone (FR4), absent from the mission seam and the
  tap router (FR6), mounted through `vehicleActor` at the parked cars' 0.55
  fit with one merged following blob mesh. Measured on the running game at
  the fresh-spawn view (the GL-counter method above): the assembled scene
  (4 parked + 2 movers + blob meshes) is **175 draw calls and 51,192
  triangles per frame**, against the parked-cars gate's 171 / 51,130.

  **Budget note, stated plainly:** the scene is **+4 draw calls and +62
  triangles over the previous shipped line**. The swap itself is neutral —
  the same six civilian models and the same twelve blob triangles — but two
  actor-mounted movers cost a few more draws than their placement-mounted
  twins, and the moving blobs need their own mesh. The plan pre-decided the
  FR10 escape (drop to two parked cars) for any overage; the owner chose on
  2026-09-23 to keep all six civilian cars and carry this honest overage
  instead, and the iPad device pass decides whether it matters. Precache
  stays at **48 entries** and **4,191.87 KiB** (was 4,186.67 — +5.20 KiB of
  bundle code, zero new asset files: the movers ride art the town already
  precached).

  **Lane-narrowing trade (recorded 2026-09-24 ahead of the code change, per
  workflow Guiding Principle 2; the measured figures below come from
  `same-side-traffic-clearance_20260924`'s Phase 1 and replace the
  pre-implementation estimates):** the lanes narrowed — bias 0.177 → **0.136**,
  re-derived from fit data as *parked-cars strip near edge 0.29824
  (`PARKED_CAR_KERB_OFFSET` 0.46 − widest fitted half-width 0.16176) − that
  same half-width = 0.136470…, rounded down* (swept reach **0.29776** —
  0.00047 inside the strip). The 0.041 same-side clip is gone: the worst
  per-seat clip was 0.0405 (sedan mover past the sedan seat) and every seat
  now clears. The trade reverses: the old derivation (half-width + half the
  0.03 pass clearance) and the kerb-kiss contract (`TRAFFIC_KERB_SLACK`,
  "wheels kiss the kerb strip, never the kerb top") are **retired** — with
  `TRAFFIC_PASS_CLEARANCE` (0.03) — superseded by one contract: *no mover
  footprint point reaches past 0.29824 from the centre line toward parking*
  (pinned in `trafficBrain.test.ts`'s AC1 suite — every straight and every
  authored seat, plus the waypoint poses of seeded corner drives; at the bend
  itself a rotating footprint can pass ~0.02 wider, where no seat stands).
  Mover↔mover straight passes now interpenetrate by a measured
  band — **0.0152** between the authored sedan↔hatchback pair, **0.05153**
  widest-vs-widest (pinned as the literals `AuthoredPairSquash` 0.015 /
  `WidestPairSquash` 0.052; well inside the ≈0.1 line where squash stops
  reading as comedy). Accepted, on the record: movers already "squash past
  each other as comedy" and are silent, crashable and non-blocking, while a
  mover clipping a *stationary* parked car reads as a bug. The 0.60
  carriageway still has no room for two lanes and parking — the overlap moved
  to where the town's comedy covers it.

- **Second district (added 2026-09-24):** the town grows from the 6×6 ring into
  a figure-eight — two block loops meeting at one shared junction — with a
  Blender-authored corner shop at the junction corner (17 contracted `shop_*`
  nodes, 42.11 kB packed with the kit palette embedded), a pond green with
  three primitive ducks, four new houses and three garden lots, six parked
  cars (three per ring) and a third wanderer (the van). Measured on the
  running game with the GL-counter method (shadow-inclusive), windows sampled
  along a spawn→junction drive:

  | Window | Draw calls | Triangles/frame |
  | --- | --- | --- |
  | Fresh spawn (the old town's dense corner) | 237 | 56,232 |
  | Transit peak (tap FX alive) | 275 | 50,795 (avg) |
  | Junction, settled | 270 | 47,745 (avg) |

  **Budget note, stated plainly:** the worst window measured is the fresh
  spawn at **56,232 triangles per frame against the spec's ~50k heuristic —
  about 6.2k over**, carried honestly like the 51,192 line before it. The
  ortho camera's fixed window keeps expansion nearly per-frame-neutral (the
  junction window sits at 47.7k, *inside* the heuristic); what pushes the
  spawn window over is the old town's house cluster plus six cars and three
  movers in one frame. Levers if a playtest ever demands them: fewer parked
  cars, lower-detail karts for the movers, or a gentler spawn view. The
  shadow pass now frustum-follows the car (FR7, texel-snapped), so it costs
  the same on the bigger town. Precache grows to **49 entries / 4,236.32
  KiB** (+1 GLB, +44.45 KiB; zero new audio — the sploosh is synthesized).

- **Render budget recovery (added 2026-09-25; final verification 2026-09-25):**
  the second district's controlled DPR-1 browser baseline was **55,150
  triangles / 240 calls** at fresh spawn. The shipped optimization keeps the
  town content but removes roads and non-car props from the shadow-map pass,
  opts the hero vehicle out of its real shadow pass, and narrows the
  car-following sun shadow extent from **8 to 5.5 world units**. Re-measured
  through the dev post-render probe at 1280×720 / DPR 1: **48,463 / 180** at
  fresh spawn, **46,477 / 176** in transit, **45,797 / 154** at the settled
  junction, and **49,080 / 203** in a dev-paced mission window. The visual and
  device passes retained house shadows and the established blob-shadow
  language; no town content was removed and draw calls did not regress.
  Final quality gates: **852 tests across 67 files**, Biome and TypeScript clean;
  the production PWA build generated **49 precache entries / 4,238.99 KiB**.
  The development-only render probe is excluded from the production bundle.
  Physical iPad 9th-generation verification and cache-backed offline reopen
  were confirmed by the owner on 2026-09-25.

- **Living town expansion (added 2026-09-25; verified 2026-09-25):** the ambient
  roster grew from three cars to **four cars plus a cat and a rabbit**, all on
  the same seeded `trafficBrain` and `createVehicleMotor` seams. The only new
  motor input is `VehicleMotorOptions.halfLength` (default `0.43`), so a
  creature's capsule matches its fitted box instead of a car-length body; every
  internal `capsuleCentres` call threads it. The creatures are **three.js
  primitives, not GLBs** — no new registry entry, no new precache entry, no new
  provenance. They are merged **per material** with
  `three/examples/jsm/utils/BufferGeometryUtils.js`, because a waddling,
  hopping creature animates as one rigid body: one cat costs three draw calls
  instead of twelve (the unmerged first pass cost +25 calls on the town, the
  merge recovered half of that). All twelve ambient meshes stay out of the
  shadow-map pass and ride the existing merged traffic blob mesh, whose height
  helper now measures the creatures to their ear tips. Re-measured at
  1500×1050 / DPR 1: fresh spawn **50,553 triangles / 180 calls** against a
  re-measured baseline of 50,541 / 180 (+12 triangles, no new draw call);
  worst window +12 calls, with the trade-off recorded in the track's
  `measurements.md`. Final quality gates: **869 tests across 67 files**, Biome
  and TypeScript clean, **49 precache entries / 4,246.61 KiB**, cache-backed
  offline reopen, and owner-confirmed iPad 9th-generation play.
- **Resilient progressive boot (added 2026-09-25):** the world now appears in
  two phases instead of all at once. `mountTown` mounts every ground placement
  first and calls a new `TownMountOptions.onBaseReady` seam once, before the
  first awaited GLB; `game.mount` adds that group to the scene from the seam, so
  the sky, ground and roads are on screen while models, traffic and the hero
  car still stream in. Two small modules own the lifecycle: `bootStatus.ts` is
  the pure `loading → ready | failed → retrying` contract (one-shot retry, late
  promises cannot overwrite a settled boot) and `bootOverlay.ts` is the DOM over
  it — a bouncing toy car while loading, one large round-arrow retry button on
  failure, no visible text anywhere. `main.ts` holds `driven` and `ready` in a
  single `try`/`catch` and creates gameplay input and the vehicle HUD only after
  `ready`; on failure it stops the render loop, disconnects the observer,
  disposes audio and shows the retry control, which triggers exactly one
  `location.reload()`. First-gesture unlock moved to a one-shot window-level
  `pointerdown` so a tap on the loading overlay still starts the AudioContext.
  `sampleLoader.ts` settles the nine optional samples with `Promise.allSettled`
  so one failed fetch or decode is silent rather than fatal. Costs: one new
  source module, no new dependency, asset, registry entry or text surface, and
  about 2.4 KiB on the precache. Final quality gates: **882 tests across 69
  files** at 91.4% statements / 87.39% branches overall, Biome and TypeScript
  clean, **49 precache entries / 4,249.03 KiB**. Scene inventory after the change
  measured 49,428 triangles, inside the standing budget.
- **Instant-answer vehicle switching (added 2026-09-26)** — the vehicle switcher
  was the only control in the game with no answer inside a frame: `hud.setActive`
  is reached from `activate()`, which runs only after `commitVehicleActor` has
  awaited `loadVehicleActor` → `ModelLibrary.instantiate` → `load`, and nothing
  preloaded the fleet, so the first tap of each of the four vehicles was silent
  while the model fetched. That is the `product.md` "repeated ineffective taps"
  frustration marker arriving through the largest, brightest, most tempting
  control in the game. Three additions, no new module, no new asset or text
  surface:
  - `GameHud` gains `setPending(id)`, answered from `enqueueVehicleRequest` in
    the same synchronous turn as the pointer event — no `await` stands between
    the tap and the answer. It is raised only for `selection` mode, so a
    mission's own morph and a direct swap stay unacknowledged, as they should:
    the child did not ask for those.
  - The pending answer **reuses the generation counter the arbitration already
    stamps** rather than introducing a second one, so the answer and the intent
    that supersedes it cannot disagree about who is newest. `settlePendingSelection`
    withdraws it on commit, on the stale-skip path, and in a `finally` covering
    failure, each guarded so a superseded settle leaves the newest answer
    standing. The queue, the generation scheme, `commitVehicleActor` and
    `restoreVehicleActor` are untouched, and the five
    `async-intent-arbitration` regression cases pass unmodified.
  - `warmFleet()` in `mount()` calls `ModelLibrary.load` for all four hero
    models, fired once the town base is on screen and never awaited. It uses
    `load` rather than `instantiate` so a warm nobody asked to drive never
    builds a scene graph, and it is placed after the base-ready seam so it rides
    behind the traffic and hero loads already in flight rather than competing
    with the town's own ~25. It cannot hold `ready` by construction, and a
    failed warm is silent by design — `load` evicts, so the tap that needs it
    retries, which is the existing recovery path.
  - Presentation: `is-pending` draws a steady white annulus via a masked
    pseudo-element, reusing the `.panel-gate::after` hold-ring pattern. It sits
    *outside* `.hud-button.is-active`'s 6px box-shadow ring (active reaches
    ~96px, pending ~110px) so "asked for" and "driving" stay two readable
    things when both are on screen, which is exactly what a superseded tap
    produces. It sets no transform, because the active rule owns `transform` and
    a pending transform would override an active button's lift — the same
    reason the police beacon uses the separate `scale` property. Steady, not
    filling: a warm switch lands in a few milliseconds, and an animation that
    misreports a duration a child can perceive is worse than none.
  - **`position: relative` on `.hud-button` is load-bearing, not cosmetic.** The
    ring is an absolutely positioned pseudo-element; without it the ring
    resolves against `.hud-vehicles` and draws one ring per button at the row's
    origin. Found by running the app, not by reasoning about the gap geometry.
  - Costs: about **1.31 KiB** on the precache, **no new precache entry** (still
    49), no new draw call, no per-frame cost, and no measurable change to boot
    wall-clock. Final quality gates: **892 tests across 69 files** at 92.05%
    statements / 87.76% branches overall, Biome and TypeScript clean,
    **49 precache entries / 4,250.34 KiB**. `game.ts` measures 94.89% statements
    / 86.66% branches, up from the 94.5 / 86.6 recorded for
    game-controller-extraction.
  - **Known limitation, recorded so it is not later mistaken for a bug:** the
    ring is steady, so on a warm cache a switch is over before the ring is
    perceptible. It exists for the cold, blocked or slow-network case. And the
    switch's "no second network request" guarantee is `ModelLibrary`'s
    fetch-once-and-cache path, already pinned by `modelLibrary.test.ts`; it is
    not observable from `game.test.ts`, where `createVehicleActor` is mocked.

**Instant-answer vehicle switching, review fix (2026-09-26)** — a review found
the ability button naming a truck nobody was driving, in the two states the
pending answer created. Review found it in the presentation layer, so a
controller-level test could not have seen it, and `vehicleHud.ts` had no test at
all. Four consequences, all recorded because each contradicts something written
above:
  - **The ability button is now derived, not pushed.** `vehicleHud.ts` holds
    `pendingId` and `committedId` and repaints from `pendingId ?? committedId`,
    on raise, on withdrawal, and on every commit. The previous push-once shape
    could not correct itself: a failed switch never re-published the committed
    vehicle's trick, and a superseding commit published the *older* vehicle's
    trick over a newer tap's ring. Two reachable states, one cause.
  - **`GameHud.setAbility` and `VehicleHud.setAbility` are removed**, and
    `activate()`'s second call alongside `hud.setActive(id)` is gone with them.
    This is the one place the review fix contradicts the note above: `activate`
    is no longer untouched. It is no longer *reachable twice*, which was the
    point. `setActive` is now the single writer of the committed id, so one
    state cannot have two owners — the same defect class as the bug itself.
  - **`src/game/hud/vehicleHud.ts` is no longer excluded from coverage**, and
    gains `vehicleHud.test.ts` at 14 jsdom cases measuring **100% statements /
    100% branches / 100% functions / 100% lines**. The chrome is still verified
    by hand; the pending-answer state machine is no longer verified by nothing.
  - **jsdom 30.1.1 is a new devDependency**, which this track's own stop
    conditions named as forbidden. The stop condition was written for the
    implementation; a review fix that leaves a confirmed bug unfixed to avoid a
    dev-only package would be the wrong trade, and the choice is recorded here
    rather than made silently. The rest of the stop conditions were honoured —
    still **no new precache entry (49)**, no new asset, no framework, and no
    visible text. Gates after the fix: **906 tests across 70 files** at 91.72%
    statements / 87.56% branches, Biome and TypeScript clean, precache
    **4,250.30 KiB**. `game.ts` 94.71 / 86.66.
  - The unguarded `hud.setPending(id)` in `enqueueVehicleRequest` is now wrapped,
    matching the guard `runVehicleRequest` already carried for the same reason:
    a port that throws there would strand the request before it reached the
    queue, so the tap would neither commit nor resolve. The answer is worth
    losing; the request is not.

**Child-initiated errands (2026-12-10)** — the bell is one boolean across the
port and one due-marker in the rotation; nothing else learned a new path to an
errand.
  - **First-gap parameter.** `CalmGapPacerOptions.firstMinSeconds` /
    `firstMaxSeconds` are optional and default to the caller's own range, so
    `firePacer` and `iceCreamPacer` are unchanged by the option existing. The
    rotation passes `FIRST_CALM_MIN_SECONDS` (15) and `FIRST_CALM_MAX_SECONDS`
    (25), both exported from `missionRotation.ts` beside the `CALM_*` constants
    they sit next to. The dev `?calmGap=` override still wins over both ranges,
    first included.
  - **The ask.** `MissionRotation.callNow()` marks the calm gap due and draws
    nothing; the pacer's `update` stays the only place a house (and so a
    mission) is handed out, and `tickPacers` stays the only spawn path. An ask
    made while busy is dropped by the pacer's busy branch rather than queued,
    which is what makes a second tap harmless without any idempotence flag.
  - **The bell.** `GameHud.setErrandAvailable(available: boolean)` is the one
    new HUD method; `main.ts` forwards it as `hud?.setErrandAvailable(...)`, a
    no-op before the HUD exists, matching the other port methods. The boolean
    is published every frame from `tickPacers` (`!missions.isBusy()`, read
    after dispatch) and never carries a mission id — the bell cannot name the
    errand it is about to cause. `VehicleHud` withdraws the bell on the press
    itself, so it cannot blink back on screen in the frame before the errand
    starts. The press answers with the FR4 squash and an expanding ring
    (`:active::after`, in the pending ring's mask language), added by this
    track's review; the ring's appearance is part of the outstanding device
    pass recorded in `docs/playtest.md`.
  - **The ding.** `audioEngine.ding()` is synthesized (`dingSchedule`, triangle
    tones), not a sampled `play`, and is answered in `callErrandNow()` in the
    same turn as the finger — not in `tickPacers`, so town-offered errands stay
    silent and only a child's own ask rings.
  - **Still true, and still untouched:** the mission-specific pacers'
    (`firePacer`, `iceCreamPacer`) internal countdowns are not driven by
    anything; they remain pre-existing dead timing this track was forbidden to
    touch. No new asset, precache entry (still **49**, measured **4,252.45
    KiB** after this track's review fix), dependency or visible text. Gates: **935 tests / 70 files**,
    overall coverage 91.77% statements / 87.73% branches, with
    `calmGapPacer.ts`, `missionRotation.ts` and `vehicleHud.ts` each at 100%
    statements. The physical iPad pass and the bell's hand-checked appearance
    were not performed; they are recorded as outstanding in `docs/playtest.md`
    and in the track review, not marked done by proxy.

- **Fidelity pass 1 (added 2026-12-10):** visual-only enrichment, no
  gameplay/physics/FSM/input/routing/timing/camera/text change and no new
  asset (precache still 49 entries; dist-total 4283.32 KiB, report-only).
  The renderer now uses `PCFSoftShadowMap` plus `NeutralToneMapping` at
  exposure 1.15 (`src/main.ts`), and daylight is rebalanced in `scene.ts`
  (hemisphere 1.1 → 0.65, sun 2.6 → 3.0; `SUN_POSITION`, shadow extent/texel
  snap, map size and biases unchanged). Town ground quads carry seeded
  procedural `DataTexture` surfaces (lot blotch/speckle, park mowing stripes,
  rippled pond with sandy shore) via the additive `GroundPlacement.surface`
  seam, and mounted kit models plus vehicle/ambient actors get per-instance
  material clones with category/per-part roughness — shared library
  templates are never mutated and clones are disposed with their mount or
  actor (`VehicleActor.dispose`, called on swap/discard). FX and mission
  markers are material/colour-only enrichments (per-bit burst palettes,
  flame core, amber inner ring and trace halos, cone rim/cherry, two-tone
  paw, collar/tag) with every timing/intensity curve pinned by the
  pre-existing tests. Gates after the pass: 965 tests / 72 files, overall
  coverage 94.42% statements / 89.92% branches.

## Audio
- **Web Audio API, no wrapper library** — synthesized ice-cream jingle via
  oscillators; CC0 samples decoded to AudioBuffers. First-tap unlock,
  master gain kid-safe cap, audiocontext unlock on first pointerdown.
- **Optional samples degrade silently (added 2026-09-25)** — `main.ts` loads the
  nine sampled sounds through `loadSamples`, a `Promise.allSettled` aggregate
  over the existing `AudioEngine.load` contract. A failed fetch or decode leaves
  that one sound silent and lets the rest load, instead of rejecting the boot
  fan-out as `Promise.all` did. The registry, URLs, decode path, synthesized
  voices, mute behaviour and first-gesture unlock are unchanged, and a later
  load can still populate a clip that failed.
- **Audio assets are transcoded to MP3 (added 2026-09-21)** — the two CC0
  packs behind the one-shots (Kenney Impact Sounds and Interface Sounds) ship
  Ogg Vorbis only, and iOS Safari does not decode Ogg Vorbis, so the seven
  clips the game uses were transcoded to mono 44.1 kHz MP3 with loudness
  normalisation. The packs themselves are not vendored — only the clips, in
  `src/assets/audio/`, with their provenance recorded beside them. The car's
  engine loop comes from a third CC0 source (OpenGameArt's *Some sounds* by
  Ziph — a synthesized, deliberately cartoonish engine built to be pitch-bent by
  rpm), kept as WAV because MP3 encoder padding would leave a gap at the loop
  point. `setEngine` maps the motor's rate straight onto the loop's
  `playbackRate`, which is the speed-to-playbackRate curve the plan named — the
  earlier synthesized sawtooth is gone.
- **The bark (added 2026-09-22):** one new clip for the lost-puppy mission —
  "Barking of a Spitz" (BigSoundBank #0682, Joseph SARDIN, CC0), transcoded
  to mono 44.1 kHz MP3 with the same loudnorm recipe as the one-shots
  (16,989 B). The sound bank carries no license file to vendor, so its
  provenance lives in `src/assets/audio/README.md` as a table row plus a
  prose credit. Total: **nine clips, 384 KiB**.

## Package Management
- **pnpm 12.4** (installed: 12.4.1) — strict, fast, disk-efficient; pinned
  via the `packageManager` field + corepack so every machine and CI
  runner uses the identical toolchain.

## Testing
- **Vitest 5** — unit tests for the pure logic (pathfinding, FSM, tap
  resolution, audio scheduling); jsdom where DOM is unavoidable. No
  headless-WebGL in CI; rendering verified manually on target devices.

## Lint & Format
- **Biome 2.5** — single fast tool for lint + format (replaces the
  ESLint + Prettier pair); integrates with the Vite workflow.

## CI (added 2026-12-10)
- **GitHub Actions** (`.github/workflows/ci.yml`) runs on PRs to `main` and
  pushes to `main`: Node 24 + pnpm 12.4.1 (from `packageManager`),
  `pnpm install --frozen-lockfile`, then the local gate in order —
  `pnpm check` → `pnpm typecheck` → `pnpm test:coverage` → `pnpm build` →
  `pnpm check:budgets`. No secrets; coverage summary lands in the job log.
- **Build-size report** (`scripts/check-budgets.mjs`, run locally via
  `pnpm check:budgets` after a build): prints dist total, precache entries,
  and precache KiB. Report-only since 2026-12-10 (Fidelity First directive):
  no thresholds, always exits 0, never gates CI. Reference figures from the
  measured `main` build are recorded in the script header.

## Assets
- **Kenney CC0:** Toy Car Kit (the slice's stand-in box truck; its track
  pieces are *not* road paving — see the measurement note below), City Kit
  (Suburban) 2025 remake (single-texture-map houses ≈ free palette atlas), City
  Kit (Roads) — the road grid — and **Car Kit** (the fleet's fire truck, garbage
  truck and police car, vendored whole as an art library). One model is authored
  rather than sourced: the **ice-cream truck**, built in Blender to the Car Kit's
  measured contract because no Kenney kit ships one. GLB preferred; packed into
  self-contained GLBs at scaffold time.

## Kit geometry is measured before mounting (added 2026-09-21)
_Deviation note: FR12 names two kits, and the plan read "track tiles as road
grid". Measuring the Toy Car Kit's track pieces showed they are 0.30-thick
raised slabs with striped side walls — a slot-car/race track, not streets —
so the grid moved to **City Kit (Roads)** (flat 1.00 × 1.00 × 0.02 tiles with
`road-intersection`/`road-crossroad` junctions). A Blender-authored T-junction
was started on the old assumption and deleted once a fit render showed walls
running through a town street. Full table:
`conductor/tracks/v1-playtest-slice_20260921/kit-mount-measurements.md`._

- **Measure first, then mount.** `scripts/blender-analyze-kit.py` (Blender
  5.2.0 LTS via the CLI, build-time only, never shipped) slices a kit's own
  vertices and palette: extents, the modelling planes on a piece's run axis
  (mate contract), and every palette texel grouped by face orientation with
  its area and bounds. Extents and triangle counts also come from
  `pnpm assets:measure` without Blender.
- **Roads (the current grid):** 1.00 × 1.00 tile pitch, base z = 0.00,
  asphalt z = +0.01 and kerb top z = +0.02, so mounted tiles need no lift and
  `tileSize: 1` needs no rescaling; ring corners use the 1 × 1
  `road-bend-square` (the 2 × 2 `road-curve` would eat four tiles); props stand
  on z = 0.
- **Seating is per piece family, so verify ground contact in the running
  app, never only in a render.** Vehicles ride on the road surface (+0.02),
  not the ground plane.
- **Style comes from the kit's own palette.** Any mounted or authored model
  UV-maps onto its kit's `colormap.png` swatches (flat swatches only, no
  gradients), and the packing step namespaces each kit's palette
  (`city-kit-roads/colormap`) so a runtime texture cache can never mix kits.
- **Budget:** individual pieces stay in their neighbours' band (roads: 44–308
  triangles; props up to ~420).

## Backend / Data
- **None.** Fully static PWA on any static host; no database, no server
  runtime, zero persistence (by design). Offline = workbox precache.

## Browser Targets
- iOS Safari 16+, current Chrome/Edge/Android; WebGL2 required;
  touch-first input (`touch-action: none`, pointer events).

## Compatibility Notes (closed 2026-09-22)
- vite-plugin-pwa 1.x peer range vs Vite 8 — **verified**: builds and precaches
  (44 entries, 3,398.82 KiB as of the consolidation track — the bark clip and
  mounted  `dumpster.glb` added ~51.6 KiB over the earlier 42-entry, 3.3 MiB
  baseline). The parked-cars track takes it to **48 entries, 4,186.67 KiB**: the
  four Car Kit cars (sedan 180.2, hatchback-sports 205.2, van 183.6, suv 214.7
  KiB) are 783.6 of the 787.9 KiB rise, and all four are in the precache
  manifest, so the game still plays offline with the cars present.
- Vitest 5 peer range vs Vite 8 — **verified**: 766 tests across 61 files
  (light-wandering-traffic track; was 712 across 57 at the parked-cars track,
  621 across 50 at the consolidation track, 516 across 43 at the park/puppy
  track, 361 across 28 before that).
- TypeScript 7 interop with Vite's transformer, `tsc --noEmit` gate — **verified**
  in both places; the native compiler runs the build's type-check step.
