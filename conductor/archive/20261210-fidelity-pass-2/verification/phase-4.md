# Phase 4 — FX Polish & Owner-Look Packet (verification)

Status: verified. Covers FR-5, FR-6, FR-7 (AC-5, AC-6, AC-7).

## What changed

- **FX finish polish (material-only, P4.T1.1):** `parkLitterFx` bag roughness
  0.65→0.55 (slight plastic sheen), tie band 0.6→0.45 (satin), crumpled
  paper 0.8→0.9 (matte foil to the bag); `puppyFx` coat family 0.7/0.65→
  0.78/0.72 (matte), eyes 0.35→0.2 (gloss), collar 0.5→0.42, tag roughness
  0.35→0.3 with metalness 0→0.35 so it glints as the pup moves. No timing,
  opacity-curve, colour, geometry, or hook changes — a grep of the full
  `src` diff against `main` finds zero timing-constant lines (see audit
  below). The unlit families (`fireFx`, `targetRing`, `abilityFx`) were left
  untouched on purpose: their opacity assignments are the intensity
  contract itself, and FR-5 forbids changing intensity behaviour.
- **48px readability floors (P4.T1.2):** existing marker geometry already
  carried the size; P4 pins it as a regression contract with Box3-extents
  tests — order cone ≥0.8 wide × ≥0.7 tall world units, heart ≥0.4 wide,
  paw ≥0.28 span on each ground axis (`orderMarker.test.ts`,
  `puppyMarker.test.ts`). The camera never changes (FR-7), so world-size
  floors preserve the 48px screen floor at every authored framing,
  including against the richest backgrounds (roofs, tree canopies, pond
  shore) the markers float over.
- **Owner-look packet (P4.T2):** `verification/owner-look-packet.md`
  assembles the four per-phase contact sheets, the final report-only cost
  figures, the full-resolution frame inventory for the PR packet, and the
  media + diff audits. Full-res frames stay uncommitted under
  `.conductor/evidence/` (NFR-5).

## Evidence

- `phase-4-contact-sheet.png` (1232×584, 226,847 bytes): Pass 1 baseline
  ring/spray/pond-splash/park tiles vs two live Phase 4 full-load captures
  (365 meshes, 52,314 estimated triangles).
- `phase-4-metrics.json`: budgets (report-only), live probe, readability
  floors, finish deltas.

## Audits (P4.T3)

- **Media (P4.T3.1):** committed contact sheets total 963,534 bytes
  (0.92 MiB) across all four phases — bounded growth verified against the
  ≈37 MB Pass 1 archive; full-res PNGs remain uncommitted.
- **Diff (P4.T3.2):** `git diff --name-only` against base `b7b7f7b` touches
  only track docs/evidence plus the planned seams: asset registry/library,
  town layout/renderer/textures, traffic actors, pond ducks, mission FX
  finishes, marker tests, and the dev-only render probe. No gameplay,
  physics, FSM, input, routing, timing, camera, layout, or visible-text
  files changed; zero timing-constant lines in the `src` diff.

## Verification (this phase)

- `pnpm check` — pass (189 files).
- `pnpm typecheck` — pass.
- `pnpm test:coverage` — pass: 73 files, 959 tests; statements 93.84%
  (3306/3523).
- `pnpm build` — pass.
- `pnpm check:budgets` — report-only: dist-total 4302.90 KiB,
  precache-entries 50, precache-size 4284.60 KiB.
