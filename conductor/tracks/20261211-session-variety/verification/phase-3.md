# Phase 3 Verification — Pond Duck Variety & Stability Lock

- **Track:** 20261211-session-variety (Session Variety, RM-6), Phase 3
- **Branch:** `feat/20261211-session-variety` (unchanged; no switch, no push, no commit)
- **Phase base:** `9c60aa1` (Phase 2 verified, checkpoint `e2235e3`)
- **Implementer:** implementation sub-agent; changes left uncommitted for primary
- **Covers:** FR-5, FR-6, AC-4 (incl. NFR-1 determinism, NFR-3 no new mounts)

## Changed files (4, all uncommitted)

| File | Change |
|---|---|
| `src/game/town/pondDucks.ts` | Optional seeded `createPondDucks(grid, seed?)`; unseeded path byte-identical |
| `src/game/town/townMounting.ts` | Seeded plan into `mountTown`; `DUCK_SUB_SEED_SALT = 4`; duck sub-seed at the call site (`townRenderer.ts` untouched) |
| `src/game/town/pondDucks.test.ts` | Extended (existing shadow test kept verbatim): unseeded golden, cross-seed difference, same-seed replay, 109-seed band sweep, no-pond empty group |
| `src/game/town/townLayout.test.ts` | One FR-6 stability test added to the existing seeded describe (see Placement below) |

No other files touched. In particular `townTextures.ts`, all mission files,
`townLayout.ts` (implementation), `townRenderer.ts`, prefs/UI: untouched
(`git diff --stat`: 4 files, 259 insertions, 6 deletions).

## Design

### P3.T1.1 Seeded pond ducks (`pondDucks.ts`)

- `createPondDucks(grid, seed?)`. `seed === undefined` keeps today's
  behavior exactly: authored `DUCK_SPOTS` `(0.26,-0.16)`, `(-0.24,-0.2)`,
  `(0.02,0.3)`, authored facings `-0.5 + index * 1.1`, same `update()`
  waddle (the waddle reads the stored facing, seeded or authored).
- Seeded: `mulberry32(normalizeSessionSeed(seed))` — the same generator
  pattern as `trafficSystem`/`townLayout` — consumed in duck order, three
  draws per duck: angle, radius, facing.
- **Candidate band:** radius **0.22–0.38** tile-local from the pond tile
  centre (`DUCK_EDGE_RADIUS_MIN`/`DUCK_EDGE_RADIUS_MAX`), angle uniform
  over `[0, 2π)`, facing uniform over `[0, 2π)`.
  - Authored spots measured at radius 0.301–0.313 (≈0.30), so 0.22–0.38 is
    the comparable edge neighbourhood around them.
  - Validity-equivalence: any point at radius ≤ 0.38 has `|x|, |y| ≤ 0.38
    < 0.5`, so the spot stays on the pond tile for **every** seed; radius
    ≥ 0.22 keeps it off the centre ("near the edge, never the centre" was
    the authored rule). That on-tile/edge rule is the flock's only
    placement invariant — ducks are scenery (no collision, no tap), so
    this band is validity-equivalent to the authored spots by construction.
  - Duck count stays 3 (0 without a pond); duck construction/art and the
    waddle update are unchanged; no new mounts (NFR-3).

### P3.T1.2 Mounting threading (`townMounting.ts` only)

- `export const DUCK_SUB_SEED_SALT = 4` — next free salt after wanderer 1
  (here), parked cars 2 and dressing 3 (in `townLayout`).
- `mountTown(grid, library, planTown(grid, sessionSeed), {...})` replaces
  the `undefined` plan (whose default was the unseeded `planTown(grid)`).
  `planTown` itself derives salts 2/3 from the session seed.
- `createPondDucks(grid, deriveSubSeed(sessionSeed, DUCK_SUB_SEED_SALT))`,
  with comments mirroring the wanderer sub-seed comment (FR-1 derivation).
- Import order follows Biome (`townGrid` before `townLayout`); first
  `pnpm check` run flagged only that ordering, fixed and re-run green.

### Placement of the FR-6 assertions (P3.T3.1)

Added to the **seeded describe in `townLayout.test.ts`**, not
`pondDucks.test.ts`: the assertion masks fields of a `TownPlan`, and that
suite already owns the seeded-plan helpers (`plan`, `seeds`, parked/greenery
identification). The new test *"…is stable across seeds outside the seeded
surfaces (FR-6 lock)"*:

- Masks exactly the two seeded surfaces: parked-car placements get
  `url: '<seeded-parked-kind>'` (identified by prop id via
  `isParkedCarKind`); greenery placements get
  `url: '<seeded-greenery>', yaw: 0`. Everything else is compared as-is.
- For every seed in the sweep (0–99, −1, 1.9, 4294967296, plus 42, NaN,
  +Infinity): `masked(planTown(grid, seed))` deep-equals `masked(plan)`
  (the unseeded plan) — covering ground, roads, houses, driveways,
  positions, yaws (outside greenery), fits (`fitWithin`/`seatHeight`),
  names and counts, in order.
- Grid identity: `createTownGrid(TOWN_MAP)` repeated construction pinned
  by deep-equality of its full data payload (`size`, `tileSize`, `tiles`,
  `houses`, `props`, `parkTiles`, `hidingSpots`, `parkSlots`,
  `spawnPoints`, `bounds`) plus per-tile equality of `tileAt`,
  `tileToWorld`, `roadShape` and `roadConnections` outputs.
  **Form note:** a literal `expect(second).toEqual(first)` on the whole
  grid object was tried and fails with *"Compared values have no visual
  difference"* — the grid's method properties are distinct closures per
  construction, and function properties compare by reference. The data
  payload + method-output pinning above is the strongest equality a
  closure-bearing object admits, and covers every value the methods can
  return (they are pure functions of that payload).

## Test results (literal)

All instructed paths existed; none missing.

```
pnpm check
$ biome check .
Checked 196 files in 1609ms. No fixes applied.        (pass; an initial run
  failed only on import ordering in townMounting.ts, fixed, re-run green)

pnpm typecheck
$ tsc --noEmit                                          (pass, no output)

pnpm exec vitest run src/game/town/pondDucks.test.ts src/game/town/townLayout.test.ts \
  src/game/town/parkedCarsPlacement.test.ts src/game/town/townRenderer.test.ts \
  src/game/game.test.ts
 Test Files  5 passed (5)
      Tests  157 passed (157)                          (pass)
```

Intermediate focused run (`pondDucks.test.ts` + `townLayout.test.ts`):
37 passed (after removing the closure-identity `toEqual` described above;
the first attempt failed exactly there, 1 failed / 36 passed).

### FR-6 suite inventory (existing suites run as stability proof)

Textures and mission geometry were **not** edited (diff above); their
existing suites were run unchanged:

```
pnpm exec vitest run src/game/town/townGrid.test.ts \
  src/game/town/townTextures.test.ts src/game/town/townMap.test.ts \
  src/game/mission/kerbInvariant.test.ts src/game/mission/missionSpots.test.ts \
  src/game/mission/puppySpots.test.ts src/game/mission/parkSlots.test.ts
 Test Files  7 passed (7)
      Tests  65 passed (65)                            (pass)
```

| Suite (actual path) | FR-6 surface it pins |
|---|---|
| `src/game/town/townGrid.test.ts` | Grid derivation from `TOWN_MAP` (tiles, houses, props, bounds) |
| `src/game/town/townTextures.test.ts` | `makeGroundTexture` determinism per surface/colour/variant; `groundVariantFor` stability — texture seeds unchanged |
| `src/game/town/townMap.test.ts` | Authored map data itself |
| `src/game/mission/kerbInvariant.test.ts` | Kerb clearance invariants vs mounted walls (mission geometry) |
| `src/game/mission/missionSpots.test.ts` | Mission spot derivation |
| `src/game/mission/puppySpots.test.ts` | Puppy hiding-spot reachability/clearance rules |
| `src/game/mission/parkSlots.test.ts` | Park litter layout derivation |

Mission spawns (park litter, puppy spots, pacers) are untouched by this
phase — diff-confirmed — and their suites above stay green. The full gate
(primary's run) covers the remaining mission suites.

## AC / FR mapping

- **AC-4 (ducks differ across seeds):** `pondDucks.test.ts` — seeds 1 vs 42
  produce different starts (positions/facings); seeds 0–99 + hostile sweep
  (negative −1/−42/−1.9, float 1.9, huge 4294967296 and
  `Number.MAX_SAFE_INTEGER`, NaN, ±Infinity) all keep count 3, every spot
  on the pond tile (`|x|, |y| < 0.5`) within radius 0.22–0.38; same-seed
  replay identical (0 and hostile included); unseeded golden pinned to the
  authored spots/facings exactly; no-pond grid yields an empty group
  seeded and unseeded.
- **AC-4 (grid/layout identical across seeds):** the new FR-6 lock test in
  `townLayout.test.ts` — masked deep-equality vs the unseeded plan across
  the full seed sweep, plus grid-identity pinning (form note above).
- **FR-5:** optional seed on `createPondDucks`; boot seeding via
  `deriveSubSeed(sessionSeed, DUCK_SUB_SEED_SALT=4)`; unseeded behavior
  unchanged (golden test).
- **FR-6:** grid/layout byte-identical outside the two masked seeded
  surfaces (asserted structurally); textures untouched and their suite
  green; mission files untouched; zero new visible text/icons/toggles —
  no UI, prefs or string changes anywhere in the diff; no new assets or
  mounts (duck count unchanged; seeded plan mounts the same placements).
- **NFR-1:** explicit-seed determinism asserted for ducks (same →
  identical) and plans (existing seeded test, kept;
  `game.test.ts`'s Phase-1 pinned session seed now also replays the
  seeded plan and ducks exactly).
- **NFR-3:** no new geometry/assets/imports beyond `./sessionSeed` and
  `./townLayout` (already in the mounting graph via `townRenderer`).

## Existing-test breakage analysis

**None.** `src/game/game.test.ts` (which pins `sessionSeed: 1485747962`
from Phase 1) passes unchanged under the now-seeded mounting: its towns
replay deterministically because the plan and ducks derive from that same
pinned seed. No fixture was pinned or weakened by this phase; no existing
assertion was modified (the two test files only gained tests).

## Deviations / blockers

- **Deviation (form only):** grid identity is asserted as data-payload
  deep-equality + per-tile method-output equality rather than a whole-object
  `toEqual`, which vitest cannot satisfy for distinct closures
  ("Compared values have no visual difference"). Intent and coverage are
  unaffected; flagged here for primary review.
- **Blockers:** none. Full standard gate (`pnpm test:coverage`, build,
  budgets) is primary's run, per brief.

## Primary verification

Full gate run by the primary on the phase-3 working tree (2026-12-11):
`pnpm check` clean; `pnpm typecheck` clean; coverage via the workflow
fallback (`pnpm exec vitest run --coverage --maxWorkers=4 --testTimeout=20000`,
recorded deviation for the v8 coverage-worker timeouts) — **76 files, 1023
tests passed**, `townMounting.ts` 97.82% lines; `pnpm build` passed;
`pnpm check:budgets` report-only (`dist-total: 4307.67 KiB`,
`precache-entries: 50`). The grid-identity assertion form deviation is
accepted: data-payload + per-tile method-output equality pins the same FR-6
claim the whole-object comparison would. Phase-3 design accepted.
