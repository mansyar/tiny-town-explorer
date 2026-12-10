# Session Variety — Specification

## Summary

Every app launch currently mounts the exact same town arrangement: wanderer
routes are seeded by a hardcoded seed (`20260923` in
`src/game/town/townMounting.ts`), parked cars sit in fixed kerb spots, town
dressing is a fixed prop list, and the pond ducks always start the same way.
A returning toddler sees a town that never surprises them.

This track (roadmap RM-6) generates **one session seed at boot** and uses it
to vary four surfaces per app-load session: wanderer routes/starts, parked
cars, town dressing, and pond ducks. The town's identity — tile layout,
ground textures, mission geometry — never changes: it reads as the same
beloved town, freshly arranged. The change is invisible as a setting: zero
visible text, no new parent control, nothing a child (or parent) must learn.

Existing seeded infrastructure makes this mostly plumbing, not new systems:
`createTrafficSystem({ seed })` already takes a mulberry32 seed with
per-mover streams, `ownTextures` is seeded per tile, and mission spawns take
injectable `random` functions. Deterministic tests keep passing explicit
seeds; only the boot default changes from "fixed constant" to "generated
per session".

## Requirements

### Functional Requirements

- **FR-1 Session seed source.** One session seed is produced at boot from a
  total-safe entropy source (no throw when platform RNGs are unavailable;
  any fallback still yields a valid unsigned 32-bit seed). The seed source
  is injectable so tests can pin arrangements. The boot-generated seed is
  the single source passed into town mounting, from which per-surface
  sub-seeds are derived independently (varying one surface must not couple
  to another's arrangement).
- **FR-2 Wanderer variety.** `createTrafficSystem` is seeded with the
  session seed at boot: wanderer start tiles and routes differ across
  sessions. An explicitly supplied seed (tests, dev probes) still replays
  the town exactly, launch after launch.
- **FR-3 Parked-car variety.** Parked-car placement is chosen by the
  session seed from the set of placements that are valid under the existing
  invariants (`PARKED_CAR_FIT`, kerb offsets/clearances,
  `parkedCarsPlacement` rules) — for **every** seed, with no exceptions.
  Which spots are used and which kinds appear may vary; validity may not.
- **FR-4 Dressing variety.** Town dressing (trees/props placement choices
  in `townLayout`) is chosen by the session seed from placements that pass
  the existing placement-validity rules — for **every** seed.
- **FR-5 Pond-duck variety.** `createPondDucks` accepts an optional seed;
  at boot it is seeded from the session seed so duck starts/paths vary per
  session. Unseeded construction keeps today's behavior for existing
  callers/tests.
- **FR-6 Stability & invisibility lock.** Tile layout (`townMap`/`townGrid`
  output), ground textures (`ownTextures` output), and mission geometry are
  byte-identical across sessions. No new visible text, icons, toggles,
  preferences, or settings anywhere; child-facing behavior apart from the
  arrangement is unchanged (zero failure, pure agency, timing untouched).

### Non-Functional Requirements

- **NFR-1 Determinism under explicit seed.** Given the same explicit seed,
  wanderers, parked cars, dressing, and ducks reproduce exactly. Existing
  determinism suites (traffic brain/system, placement validity, kerb
  invariant) must keep passing unmodified in intent.
- **NFR-2 Total safety.** Seed generation never throws and never yields
  NaN, negative, or non-integer values, including when `crypto` /
  `getRandomValues` are unavailable (private-mode and older-webview safe,
  following the existing storage try/catch precedent).
- **NFR-3 No budget/performance regression.** No new assets, no extra
  mounts of geometry beyond today's counts; bundle budgets stay
  report-only metrics (fidelity-first pillar) and are recorded, not gated.
- **NFR-4 Pressure-free invisibility.** Variety is ambient scenery only:
  nothing depends on it, nothing announces it, no child action can fail
  because of an arrangement, and no parent control is introduced.

### User Stories

- As a returning toddler, I reopen the town and find the cars and trees in
  new places — the same town, a fresh arrangement — so replaying stays
  delightful.
- As a parent, nothing new appears: no settings to learn, no text anywhere;
  the town simply varies on its own.
- As a developer, I can pin any seed in a test or dev probe and reproduce
  an arrangement exactly, so bugs stay debuggable.

## Acceptance Criteria

- **AC-1 (FR-1, FR-2)** Two different explicit seeds produce different
  wanderer starts/routes (asserted structurally); the same seed reproduces
  identical wanderer behavior. Boot default (no explicit seed) exercises
  the generated-seed path.
- **AC-2 (FR-3)** Across a loop of many seeds, every parked-car placement
  satisfies fit/kerb invariants, and at least two seeds differ in which
  spots/kinds are used.
- **AC-3 (FR-4)** Across a loop of many seeds, every dressing placement
  satisfies placement validity, and at least two seeds differ in the
  arrangement.
- **AC-4 (FR-5, FR-6)** Duck starts/paths differ across seeds; grid/layout
  and texture outputs are identical across seeds (equality assertions).
- **AC-5 (FR-1, NFR-2)** Seed source unit tests cover: injectable source,
  fallback when platform RNG is unavailable, and output always an unsigned
  32-bit integer.
- **AC-6 (FR-6, NFR-3, NFR-4)** Zero-text audit (no new strings rendered in
  game UI), full standard gate green (`pnpm check && pnpm typecheck &&
  pnpm test:coverage && pnpm build && pnpm check:budgets`, budgets
  report-only), and two-seed spawn evidence recorded in verification.

## Edge Cases

- **Unavailable entropy:** `crypto.getRandomValues` missing/throwing →
  fallback source; boot continues, arrangement still valid (AC-5).
- **Degenerate seed (0):** mulberry32-style generators must not collapse to
  a constant stream; seed 0 and seed identity-equivalent values still
  produce valid, varying arrangements.
- **Hostile seed sweep:** invariant suites loop many seeds (including
  boundaries) so a rare invalid placement cannot ship undetected.
- **Surface coupling:** per-surface sub-seed derivation means changing the
  parked-car selection cannot silently re-arrange wanderer routes.
- **Mounting timing:** the session seed exists before town mounting reads
  it; HUD/panel creation order is unaffected (no UI involved).

## Dependencies

- Verified seams: `src/game/town/townMounting.ts` (hardcoded seed at the
  traffic-system call site, `createPondDucks(grid)` call),
  `src/game/traffic/trafficSystem.ts` (`createTrafficSystem({ seed })`,
  mulberry32, per-mover streams), `src/game/town/townLayout.ts` (prop /
  parked-car placements), `src/game/town/townTypes.ts` (`PARKED_CAR_*`),
  `src/game/town/pondDucks.ts`, `src/game/town/townTextures.ts` (seeded,
  must stay stable), `src/game/mission/kerbInvariant.test.ts` and
  `parkedCarsPlacement.test.ts` (invariant suites to extend, not weaken).
- No track dependencies. RM-6 depends_on is empty in the roadmap.

## Assumptions

- Mission spawns (park litter, puppy spots, pacers) already take injectable
  random sources with `Math.random` defaults and vary per mission; they
  are out of scope and unchanged.
- Tile textures reseeding is out of scope (stability lock, FR-6); texture
  seeds remain exactly as today.
- The entropy source choice (`crypto.getRandomValues` with `Math.random`
  fallback) is an implementation detail within FR-1/NFR-2.
- No persistence: the seed lives for one app-load session only; nothing is
  written to storage (consistent with the lifted no-persistence rule, which
  permits parent prefs but does not require this one).

## Out of Scope

- Persisted seeds or a parent-panel toggle for variety (explicitly declined
  in interview).
- Reseeding ground textures or changing tile layout per session.
- New props, vehicles, or dressing assets.
- Decomposition of `missionWiring.ts` (candidate RM-10), diagnostics
  export (RM-9), bundle/asset optimization (RM-7/RM-8).

## References

- Roadmap RM-6: "Add session-variety pass — rotate town dressing, parked
  cars, and wanderer routes per session" (`conductor/roadmap.md`).
- Product pillars: zero visible text, zero failure, pure agency, offline
  first, fidelity first (`conductor/product.md`).
- Prior seeded/deterministic patterns: `trafficSystem.ts`,
  `trafficBrain.test.ts`, `kerbInvariant.test.ts`,
  `parkedCarsPlacement.test.ts`.
