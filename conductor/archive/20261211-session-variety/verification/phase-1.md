# Phase 1 Verification — Session Seed & Wanderer Variety

- **Track:** `20261211-session-variety` (RM-6, Session Variety)
- **Phase base:** `f900b55` (verified: `git rev-parse --short HEAD` → `f900b55`)
- **Branch:** `feat/20261211-session-variety` (unchanged; nothing committed or pushed by this phase)
- **Scope:** Phase 1 only (FR-1, FR-2, AC-1, AC-5, NFR-2). Parked-car,
  dressing, and duck threading are Phases 2–3 and were not done.

## Changed files

| File | Change |
| --- | --- |
| `src/game/town/sessionSeed.ts` | **New.** `createSessionSeed()`, `normalizeSessionSeed(seed?)`, `deriveSubSeed(sessionSeed, salt)`. |
| `src/game/town/sessionSeed.test.ts` | **New.** 15 tests covering AC-5 + NFR-2 (normalization total-safety, determinism, seed-0 non-degeneracy, platform-RNG use/fallbacks, sub-seed derivation independence). |
| `src/game/town/townMounting.ts` | Optional `sessionSeed` on the mounting deps (see Deviation 1); one seed resolved per mounting; wanderers now seeded via `deriveSubSeed(sessionSeed, WANDERER_SUB_SEED_SALT)` instead of hardcoded `20260923`. |
| `src/game/traffic/trafficSystem.test.ts` | **Added one test only** (initial wanderer placements: same seed identical, different seed different). No existing assertions changed or weakened. |
| `conductor/tracks/20261211-session-variety/verification/phase-1.md` | This evidence file. |

No other files changed. `git status --short` at evidence time:

```
 M src/game/town/townMounting.ts
 M src/game/traffic/trafficSystem.test.ts
?? src/game/town/sessionSeed.test.ts
?? src/game/town/sessionSeed.ts
```

(`git diff --stat` for the two modified files: `townMounting.ts | 27 +++++…--`,
`trafficSystem.test.ts | 9 +++++++++`, 34 insertions, 2 deletions.)

Untouched per FR-6 and the phase brief: `townMap`/`townGrid`/`townTextures`,
mission code and spawns, `trafficSystem.ts` itself (direct-seed behavior
unchanged), parked-car placement, dressing layout, and pond ducks
(`createPondDucks(grid)` call site in `townMounting.ts` unchanged). No new
visible text, prefs, UI, or toggles anywhere.

## Design notes

### Seed normalization (`normalizeSessionSeed`)

- Published range is documented in the module header: every output is an
  unsigned 32-bit integer in **1..4294967295**. Raw `0` is never published
  because it is degenerate for mulberry32-style generators.
- Valid uint32 inputs pass through exact and deterministically (so an
  explicit seed replays exactly, FR-2/NFR-1).
- `undefined`, non-number, `NaN`, and ±`Infinity` → `FALLBACK_SEED`
  (`0x9e3779b9` = 2654435769).
- Finite numbers are truncated toward zero and wrapped modulo 2^32 via
  `Math.trunc(seed) >>> 0`; anything wrapping to raw `0` (including `0`,
  `-0`, and `4294967296`) → `FALLBACK_SEED`. So seed 0 and its
  identity-equivalent values map to one non-degenerate valid seed, never
  raw 0.
- Never throws; no `crypto` needed.

### Seed generation (`createSessionSeed`, FR-1/NFR-2)

- Prefers `crypto.getRandomValues` into a `Uint32Array(1)` when available.
- Missing `crypto`, missing `getRandomValues`, or a throwing
  `getRandomValues` all fall through (try/catch) to
  `Math.floor(Math.random() * 4294967296)`.
- The draw is passed through `normalizeSessionSeed`, so a platform draw of
  `0` still yields the non-degenerate fallback. Output is always an
  integer in 1..4294967295.

### Sub-seed derivation (`deriveSubSeed(sessionSeed, salt)`, FR-1)

- Both inputs are normalized first, so hostile inputs stay total-safe.
- Mix: `(seed ^ imul(normalizedSalt, 0x9e3779b1))` followed by a
  murmur3-style finalizer (xor-shift 16, multiply `0x85ebca6b`, xor-shift
  13, multiply `0xc2b2ae35`, xor-shift 16). Each step is invertible
  modulo 2^32, so distinct salts under one seed — and distinct seeds
  under one salt — derive distinct sub-seeds; varying one surface cannot
  silently re-arrange another.
- A derived raw `0` is remapped to `FALLBACK_SEED`; result is always an
  integer in 1..4294967295, deterministic for given inputs.

### Threading through town mounting (FR-1, FR-2)

- `TownMountingDeps` gained `readonly sessionSeed?: number`.
- Resolved **once** in `createTownMounting` (construction, before
  `mount()` runs):
  `deps.sessionSeed !== undefined ? normalizeSessionSeed(deps.sessionSeed) : createSessionSeed()`.
  Absent at boot → generated per mounting; supplied (tests/dev probes) →
  normalized and replayed exactly.
- Wanderer surface salt: `WANDERER_SUB_SEED_SALT = 1` (stable constant in
  `townMounting.ts`; later surfaces get their own salts in Phases 2–3).
- `createTrafficSystem({ grid, seed: deriveSubSeed(sessionSeed, WANDERER_SUB_SEED_SALT) })`
  replaces the previous hardcoded `seed: 20260923`. `trafficSystem.ts`
  itself is unchanged: its direct `seed` argument still drives mulberry32
  starts and per-mover streams exactly as before.
- Signature compatibility: the new deps field is optional; the sole
  production caller (`src/game/game.ts`, `createTownMounting({ grid, spawn, scene, fleet })`)
  compiles and behaves unchanged apart from the boot seed now being
  generated instead of fixed.

## Tests run (literal results)

### 1. Focused tests (first run)

Command:

```
pnpm exec vitest run src/game/town/sessionSeed.test.ts src/game/traffic/trafficSystem.test.ts
```

Result (summary lines):

```
 RUN  v5.0.1 C:/Users/Ansyar/.t3/worktrees/tiny-town-explorer/t3-99ef5006-29cc78ba8ab795fd

 Test Files  2 passed (2)
      Tests  24 passed (24)
   Start at  00:17:18
   Duration  2.92s (tests 38%, transform 32%, import 20%, worker 9%)
```

### 2. `pnpm check`

```
$ biome check .
Checked 196 files in 6s. No fixes applied.
```

### 3. `pnpm typecheck`

```
$ tsc --noEmit
```

(no diagnostics)

### 4. Town-mounting-related tests

Grep for `townMounting|createTownMounting` across `*.test.ts` returned
**no matches** — no mounting-level test file exists to run. Mounting
integration is covered indirectly: typecheck over the sole caller, plus
the seed and traffic suites above.

### 5. Final combined re-run (after a comment-placement fix in `townMounting.ts`)

Command:

```
pnpm check && pnpm typecheck && pnpm exec vitest run src/game/town/sessionSeed.test.ts src/game/traffic/trafficSystem.test.ts
```

Literal output:

```
$ biome check .
Checked 196 files in 13s. No fixes applied.
$ tsc --noEmit

 RUN  v5.0.1 C:/Users/Ansyar/.t3/worktrees/tiny-town-explorer/t3-99ef5006-29cc78ba8ab795fd


 Test Files  2 passed (2)
      Tests  24 passed (24)
   Start at  00:23:34
   Duration  34.25s (tests 47%, transform 42%, import 8%, worker 4%)

  Transform  transforming modules took 12.60s · 42% of tracked time, re-done on every run
             persist transforms across runs with fsModuleCache: true
             learn more: https://vitest.dev/guide/improving-performance#caching-between-reruns
```

Pass/fail counts: **24 passed, 0 failed** (15 in `sessionSeed.test.ts` +
9 in `trafficSystem.test.ts`); check and typecheck clean. Per the phase
brief, the full gate (`pnpm test:coverage`, `pnpm build`,
`pnpm check:budgets`) was **not** run here — the primary runs it.

## AC mapping

### AC-1 (FR-1, FR-2) — wanderer variety + explicit-seed replay

- Pre-existing test in `trafficSystem.test.ts` (unchanged): same seed
  reproduces an identical 300-frame trace; different seeds diverge.
- **Added test** `starts different seeds in different places, and the same
  seed in the same`: initial wanderer footprints (centres) for seed 7
  equal those of a second seed-7 system, and differ for seed 8.
- Boot default path: `createTownMounting` with no `sessionSeed` calls
  `createSessionSeed()` (code path in `townMounting.ts`), whose validity
  and non-constancy are unit-proven by the 1000-sample test in
  `sessionSeed.test.ts`. Honest limit: there is no mounting-level test
  asserting two unseeded mountings differ (no mounting test suite exists);
  the generated-seed path is proven at the source level, and the seeded
  path at the traffic level.

### AC-5 (FR-1, NFR-2) — seed source unit tests

All in `src/game/town/sessionSeed.test.ts`:

- **Injectable source:** valid uint32 values pass through
  `normalizeSessionSeed` exact and deterministic; stubbed
  `crypto.getRandomValues` draw of 42 yields `createSessionSeed() === 42`.
- **Fallback when platform RNG unavailable:** `crypto` stubbed
  `undefined` → `Math.random` fallback (0.5 → 2147483648); missing
  `getRandomValues` and throwing `getRandomValues` → same fallback
  (0.25 → 1073741824); `Math.random` drawing 0 → normalized fallback seed.
- **Always unsigned 32-bit integer:** hostile-input table (`undefined`,
  `NaN`, ±`Infinity`, `0`, `-0`, `-1`, `-42.5`, `3.9`, `4294967296`,
  `4294967297`, `1e20`) all yield integers in 1..4294967295,
  deterministically; 1000 `createSessionSeed()` samples all valid and
  non-constant.
- **Seed 0 non-degenerate:** `normalizeSessionSeed(0)` is the shared
  fallback (also for `undefined`/`NaN`/`Infinity`/`4294967296`), never
  raw 0; `deriveSubSeed(0, salt)` still varies per salt.
- **Derivation:** same seed+salt → same sub-seed; different salts →
  different sub-seeds for every sample seed; different session seeds →
  different sub-seeds under one salt; inputs normalized before deriving.

### FR-6 constraints held in this phase

- Diff touches only the four Phase 1 files listed in `plan.md` (plus this
  evidence file). `townMap`/`townGrid`/`townTextures`/mission untouched —
  tile layout, ground textures, and mission geometry are byte-identical.
- No visible text added (source changes are code, doc comments, and test
  names only); no prefs/UI/toggles; mission spawns untouched;
  explicit-seed determinism preserved (valid seeds pass through
  normalization exact; `trafficSystem.ts` unmodified).

## Deviations / blockers

1. **Type name reading:** the brief said "add optional `sessionSeed` to
   `TownMountOptions`". The options type that actually reaches
   `createTrafficSystem` is `TownMountingDeps` in `townMounting.ts`;
   `TownMountOptions` lives in `townRenderer.ts` (lines 63/78) and is
   consumed by `mountTown`, never reaching traffic. `sessionSeed` was
   therefore added to `TownMountingDeps`. `TownMountOptions` was
   deliberately left untouched.
2. **Full gate not run in this phase:** per the subagent brief, only
   `pnpm check`, `pnpm typecheck`, and the focused tests were run; the
   primary runs `test:coverage`/`build`/`check:budgets` at phase gate.
3. **Blockers:** none. No unexpected files in `git status`.

## Primary verification

The first primary full gate (`pnpm test:coverage`) hit the known v8
coverage-worker timeout flake (11 tests timed out at 5s under parallel
load; 965 passed). One further failure was real and seed-dependent:
`game.test.ts` "keeps ambient collisions harmless…" boots a game
unseeded, and with per-session wanderer seeds its drive-through-the-cat
scenario intermittently cannot arrive within 240 frames (observed
distances 2.371, then 0.711, across runs). Fix, primary-side:

- `GameDeps` gained optional `sessionSeed`, threaded to
  `createTownMounting` (production boots still unseeded → generated).
- `game.test.ts` `deps()` pins `sessionSeed: 1485747962`, which derives
  (salt 1) to the wanderer seed `20260923` used before this track, so
  booted test towns replay their exact previous arrangement.
- Isolated rerun of the failing test: **1 passed**. Coverage rerun uses
  the workflow fallback (`--maxWorkers=4 --testTimeout=20000`, recorded
  as a deviation per `conductor/workflow.md`).
