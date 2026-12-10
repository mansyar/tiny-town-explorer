# Phase 2 Verification — Parked Cars & Dressing Variety

- **Track:** `20261211-session-variety` (RM-6, Session Variety)
- **Phase base:** `f463f56` (Phase 1 verified, checkpoint `94e86e8`)
- **Branch:** `feat/20261211-session-variety` (unchanged; nothing committed or
  pushed by this phase — changes left uncommitted for the primary)
- **Scope:** Phase 2 only (FR-3, FR-4, AC-2, AC-3, NFR-1, FR-6). Seeding is
  added inside `planTown` only; threading the session seed through
  mounting/rendering is Phase 3 and was not done.

## Changed files

| File | Change |
| --- | --- |
| `src/game/town/townLayout.ts` | `planTown(grid, seed?)`: optional seed; per-surface mulberry32 streams (parked salt 2, dressing salt 3); seeded parked-kind pick and seeded greenery model/yaw pick. Unseeded path unchanged. |
| `src/game/town/townLayout.test.ts` | New seeded-dressing describe (7 tests): unseeded golden, slot/tile/offset invariance, same-or-smaller + quarter-turn yaw, yaw-aware AABB clearance sweep, variety, same-seed replay. |
| `src/game/town/parkedCarsPlacement.test.ts` | New seeded parked describe (6 tests): spot/fit/seat invariance, per-seeded-kind kerb-gap and lane-clearance sweep, footprint overlap sweep, variety (all kinds reached), unseeded golden, same-seed replay. |
| `conductor/tracks/20261211-session-variety/verification/phase-2.md` | This evidence file. |

`git status --porcelain` at evidence time:

```
 M src/game/town/parkedCarsPlacement.test.ts
 M src/game/town/townLayout.test.ts
 M src/game/town/townLayout.ts
?? conductor/tracks/20261211-session-variety/verification/phase-2.md
```

(`git diff --stat`: 3 files changed, 448 insertions, 7 deletions.)

Untouched per FR-6 and the phase brief: `townGrid`, `townMap`,
`townTextures`, mission code, traffic, `townMounting`, `townRenderer`. No new
visible text, prefs, UI, or toggles. `kerbInvariant.test.ts` needed no edit:
it asserts authored `grid.props` footprints, which this phase does not change
(seeded kinds change mounted art only — see Design).

## Design

### Signature and seeding

- `planTown(grid: TownGrid, seed?: number)`. `seed === undefined` → both RNG
  streams stay `undefined`, and every placement is built exactly as before
  (authored URL, authored yaw), so existing callers and tests keep their
  current plans byte-for-byte.
- A supplied seed — including `0` and hostile values — is normalized once via
  `normalizeSessionSeed` (Phase 1; always a non-degenerate uint32, never
  throws), then split per surface with `deriveSubSeed(normalized, salt)`:
  parked cars salt **2**, dressing salt **3** (wanderers hold salt 1 in
  `townMounting`), so surfaces vary independently.
- Each surface drives one mulberry32 stream copied from `trafficSystem`'s
  `seeded()` (same increments and finalizer), consumed in placement order:
  one draw per authored parked prop; two draws per placed greenery slot
  (model, then yaw). Draws happen only for slots that pass the existing
  park|pond gate, so the stream is a pure function of the placed slots.

### FR-3 — parked-car kinds

- Seeded choice: uniform pick from all `PARKED_CAR_KINDS`
  (`parkedSedan`, `parkedHatchback`, `parkedVan`, `parkedSuv`) at each
  authored spot. No per-spot restriction — investigation showed none is
  needed:
  - Every kind's fitted half-length is the same `PARKED_CAR_FIT` cap
    (0.275 at tileSize 1), so car-to-car spacing and fit are kind-independent.
  - Kerbs were measured for the widest fitted car: `MIN_KERB_WALL` derives
    from `widestParkedHalfWidth()` (sedan 0.1618). Verified numerically for
    the six authored kerbs: wall gaps at the widest kind are 0.1104
    (type-b kerbs (3,2)/(3,4)), 0.0696 (type-q (4,5)/(9,6)), 0.0739 (type-h
    (5,7)) and 0.0349 at the tightest type-c kerb (7,5) — all ≥
    `KERB_CLEARANCE` 0.03. Lane inner edge at the widest kind is
    0.2982 > `CAR_RADIUS` 0.26. So any kind at any spot keeps the kerb/lane
    invariants; the `townMap` "narrowest car" note at (7,5) is
    belt-and-braces, not binding.
  - Collision footprints come from authored `grid.props` (kind in
    `townMap`), which this phase never touches — seeded kinds are art only,
    bounded by the widest-kind measurements above.
- Spot position, authored yaw, `fitWithin` (`tileSize * PARKED_CAR_FIT`),
  `seatHeight`, placement name (`prop.id`) and count are unchanged for every
  seed (pinned by sweep tests). No spots or mounts added/removed (NFR-3).

### FR-4 — greenery dressing

- Same tiles, same park|pond gate, same offsets (no jitter), same count,
  same names (`greenery-<authoredModel>-<index>` keeps the authored slot
  identity across seeds, like a parked car's `prop.id`).
- Seeded model choice is restricted per authored slot model to models **no
  larger on either axis, at any yaw**, by measured half-extents
  (planter [0.20, 0.15], pine [0.28, 0.28], treeSmall/treeLarge
  [0.105, 0.12]):

  | Authored slot | Seeded choices |
  | --- | --- |
  | planter | planter, treeSmall, treeLarge |
  | pine | pine, planter, treeSmall, treeLarge |
  | treeSmall | treeSmall, treeLarge |
  | treeLarge (never authored; completes the record) | treeLarge, treeSmall |

  Why the restriction: a slot keeps its authored clearance envelope for
  every seed, so the existing yaw-aware AABB clearance test logic stays
  valid by construction. It also keeps planter slots on tiles (1,1)/(2,1)
  from gaining a pine that would swallow the authored street tree standing
  ~0.18 away. (A pre-check also confirmed every nature model at every yaw
  clears every slot obstacle, but the never-larger rule is the stronger,
  seed-independent guarantee.) `treeLarge` is already registered
  (`PROP_MODELS.tree`), so no new asset or precache entry is introduced.
- Seeded yaw: uniform quarter-turn `floor(rand * 4) * QUARTER_TURN`,
  replacing the authored `(index % 4) * QUARTER_TURN` only when seeded.
  Authored tree-prop yaws from `grid.props` are untouched.

### Unseeded compatibility

- Every pre-existing test calling `planTown(grid)` passes unmodified,
  including `townRenderer.test.ts` (the only production caller is
  `mountTown`'s default `planTown(grid)` in `townRenderer.ts`; the optional
  parameter keeps it compiling and behaving identically — Phase 3 threads
  the seed).
- New golden assertions pin today's arrangement explicitly: unseeded
  greenery URLs/yaws equal the authored list
  (planter, planter, pine, pine, treeSmall, treeSmall, pine, treeSmall,
  treeSmall, pine, treeSmall at `(index % 4)` quarter-turns), and unseeded
  parked kinds equal each prop's authored `kind`.

## Tests run (literal results)

### 1. Focused vitest (all four relevant files)

Command:

```
pnpm exec vitest run src/game/town/townLayout.test.ts src/game/town/parkedCarsPlacement.test.ts src/game/mission/kerbInvariant.test.ts src/game/town/townRenderer.test.ts
```

Result (summary lines):

```
 RUN  v5.0.1 C:/Users/Ansyar/.t3/worktrees/tiny-town-explorer/t3-99ef5006-29cc78ba8ab795fd

 Test Files  4 passed (4)
      Tests  70 passed (70)
   Duration  8.20s
```

Per-file reruns of the two changed suites: `townLayout.test.ts` **30 passed
(30)**, `parkedCarsPlacement.test.ts` **19 passed (19)** — i.e. 7 and 6 new
seeded tests respectively, all pre-existing tests passing unmodified.

### 2. `pnpm check`

First run failed on style in the new test code only (two tests over Biome's
cognitive-complexity cap, a `SEEDS` naming lint, import order, formatting).
Fixed by extracting two helper functions, renaming to `seeds`, and
`biome check --write` on the three touched files; no logic changed. Final
run:

```
$ biome check .
Checked 196 files in 1681ms. No fixes applied.
```

### 3. `pnpm typecheck`

```
$ tsc --noEmit
```

(no diagnostics; run before and after the style fixes.)

Per the phase brief, the full gate (`pnpm test:coverage`, `pnpm build`,
`pnpm check:budgets`) was **not** run here — the primary runs it.

## AC mapping

### AC-2 (FR-3) — parked variety

In `parkedCarsPlacement.test.ts`, describe `seeded parked-car kinds`, sweep =
seeds 0..99 plus hostile `-1`, `1.9`, `4294967296` (normalization shared with
Phase 1; `NaN`/`Infinity` replay covered in the townLayout suite):

- **Invariant sweep:** every seeded placement's kind (derived from its URL)
  is a valid `PARKED_CAR_KINDS` key; position equals the authored prop
  position; yaw, `fitWithin` and `seatHeight` unchanged; `isBuilding` stays
  undefined.
- **Kerb/lane sweep:** reusing the file's `kerbTile`/`kerbOffset` helpers,
  for the seeded kind at every spot and seed: wall gap ≥ `KERB_CLEARANCE`
  (via `parkedCarHalfExtents(kind).halfWidth`), lane clearance ≥
  `CAR_RADIUS`, and fitted length still `PARKED_CAR_FIT`.
- **Overlap sweep:** seeded footprints (`parkedCarFootprint(kind, yaw)` ×
  tileSize, reusing `boxesOverlap`) never overlap a house footprint or
  another seeded car, for every seed.
- **Variety:** kind signatures across seeds 0..99 are not all equal, and all
  four kinds are reached somewhere in the sweep.
- **Replay:** `planTown(grid, seed)` deep-equals itself for seeds 0, 1, 42.

### AC-3 (FR-4) — dressing variety

In `townLayout.test.ts`, describe `planTown — session variety (seeded
dressing)`, same seed sweep:

- **Slot invariance:** greenery count, names (in order), and positions equal
  the unseeded plan for every seed; every placement still has
  `castsShadow` true, a registered nature URL, and sits on a park|pond tile.
- **Choice-set validity:** the seeded model (from URL) is never larger on
  either axis than the slot's authored model, a planter slot never becomes
  a pine, and the yaw is always a quarter-turn multiple in 0..3 turns.
- **Clearance:** the FP2 yaw-aware AABB test logic (park litter slots half
  [0.2, 0.2], hiding spots half [0.18, 0.18]) holds for every seeded
  placement at every seed, using half-extents keyed by the seeded model
  from its URL.
- **Variety:** dressing signatures (`url@yaw` per slot) across seeds 0..99
  are not all equal.
- **Replay:** whole-plan deep equality for the same seed, including 0,
  `NaN`, and `Infinity`.
- **Unseeded golden:** authored greenery models/yaws and parked kinds pinned
  (see Design).

### FR-6 / NFR-1 / NFR-3

- Diff touches only `townLayout.ts` and its two test files (plus this
  evidence). `townGrid`/`townMap`/`townTextures`/mission/traffic untouched:
  grid, textures and mission geometry byte-identical; no visible text added;
  no prefs/UI/toggles.
- Explicit-seed determinism: same seed → deep-equal plan (tested); distinct
  salts per surface; hostile seeds normalized by Phase 1 helpers before use.
- Counts and names never change with seed (tested); no spots, mounts, or
  placements added or removed.

## Deviations / blockers

1. **No per-spot parked-kind restriction.** The brief allowed restricting
   kinds per spot if investigation showed a size/orientation constraint.
   Investigation showed the opposite (see Design): every kind satisfies
   every spot under the widest-kind kerb derivation, so the choice set is
   all four kinds everywhere, and the sweep tests pin that claim.
2. **Greenery offsets not jittered.** Kept fixed per the brief's default;
   variety comes from model + quarter-turn yaw only, which is
   validity-neutral under the never-larger choice sets.
3. **Callers inventory:** `planTown(` appears only in `townLayout.ts`
   (definition), `townRenderer.ts` (mountTown default, unseeded — Phase 3
   threads it), `townLayout.test.ts`, `parkedCarsPlacement.test.ts`, and
   `townRenderer.test.ts`. No caller breaks; none outside the phase files
   was edited.
4. **Full gate not run in this phase:** per the brief, only `pnpm check`,
   `pnpm typecheck`, and the four focused test files were run; the primary
   runs the full gate.
5. **Blockers:** none. No unexpected files in `git status`.

## Primary verification

Full gate run by the primary on the phase-2 working tree (2026-12-11):
`pnpm check` clean; `pnpm typecheck` clean; coverage via the workflow
fallback (`pnpm exec vitest run --coverage --maxWorkers=4 --testTimeout=20000`,
recorded deviation for the v8 coverage-worker timeouts) — **76 files, 1017
tests passed**, `townLayout.ts` 98.79% lines; `pnpm build` passed;
`pnpm check:budgets` report-only (`dist-total: 4307.38 KiB`,
`precache-entries: 50`). Phase-2 design accepted as evidenced above.
