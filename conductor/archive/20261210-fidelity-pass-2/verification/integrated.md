# Fidelity Pass 2 — Integrated Verification

Whole-track gate run on the final tree (`feat/20261210-fidelity-pass-2` after
Fix Round 1). Budgets are report-only throughout (NFR-1).

## Gates

| Gate | Result |
|---|---|
| `pnpm check` | pass (Biome, 189 files) |
| `pnpm typecheck` | pass (`tsc --noEmit`) |
| `pnpm test:coverage` | pass — 73 files, 961 tests; statements 93.81% (3306/3524) |
| `pnpm build` | pass (dist/sw.js generated) |
| `pnpm check:budgets` | report-only — dist-total 4303.88 KiB, precache 50 entries / 4285.59 KiB |

One coverage run hit the known v8 worker-start flake (`vehicleHud.test.ts`
worker timeout, 72/73 files); the immediate rerun passed in full. No test
failures in either run.

## Acceptance criteria

| AC | Evidence |
|---|---|
| AC-1 (FR-1 pipeline) | `phase-1.md`: provenance for every registered model, explicit measured-extents admission (test + runtime `admissionCheck` in `townMounting` after review R-02), offline precache verified by build (50 entries) |
| AC-2 (FR-2 nature/surfaces) | `phase-2.md` + sheet: enriched seeded textures, greenery mounted at native scale, AABB-clear of slots/spots (R-01 test); roads/kerbs deliberately retain kit maps (R-04) |
| AC-3 (FR-3 built environment) | `phase-3.md` + sheet: driveway slabs, prop finishes, measured extents for all buildings/shop/props; placement contracts unchanged by construction + tests |
| AC-4 (FR-4 vehicles/actors) | `phase-3.md` + R-03 addendum: vehicle finish enrichment (paint/glass/hub/detail), cat/rabbit patches inside fitted boxes, duck finishes; fit/seating/facing/grounding suites green |
| AC-5 (FR-5 FX/markers) | `phase-4.md`: finish-only FX diff, timing/intensity/hooks untouched, Box3 readability floors pinned by tests |
| AC-6 (FR-6 evidence discipline) | Four downscaled contact sheets + metrics JSON committed (0.92 MiB total); full-res frames uncommitted for the PR packet (NFR-5); owner-look packet assembled |
| AC-7 (FR-7 no behavior change) | `phase-4.md` diff audit + reviewer-verified: no gameplay/physics/FSM/input/routing/timing/camera/layout/visible-text files touched; zero timing-constant lines in the `src` diff |

Owner look remains the merge bar (AC-1..AC-7 visual approval is the owner's
at merge; this record asserts the engineering evidence is complete).

## Final costs (report-only)

- dist-total: 4303.88 KiB; precache: 50 entries / 4285.59 KiB
  (Pass 1 reference: 4271.17 KiB, 49 / 4252.93 KiB; +1 entry = adopted CC0
  `driveway-long.glb`)
- Live render probe at full load: 365 meshes, 295 visible, 52,314 estimated
  triangles, 0 frustumCulledFalse
