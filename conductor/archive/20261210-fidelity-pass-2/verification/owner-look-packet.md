# Fidelity Pass 2 — Owner-Look Packet

The merge bar for this track is the owner look (AC-1..AC-7): every named view
below is present as a committed downscaled contact sheet plus metrics JSON,
with full-resolution frames kept out of the repository (NFR-5) and listed
here for the PR packet.

## Contact sheets (committed, downscaled)

| Phase | Sheet | Metrics |
|---|---|---|
| 1 — Asset pipeline & evidence discipline | `phase-1-contact-sheet.png` (1232×584) | `phase-1-metrics.json` |
| 2 — Town nature & surfaces | `phase-2-contact-sheet.png` (1232×584) | `phase-2-metrics.json` |
| 3 — Buildings, props, vehicles & actors | `phase-3-contact-sheet.png` (1232×584) | `phase-3-metrics.json` |
| 4 — FX polish & owner-look packet | `phase-4-contact-sheet.png` (1232×584) | `phase-4-metrics.json` |

Before-tiles in every sheet are the labelled Fidelity Pass 1 after-state
frames (the shipped baseline); after-tiles are live captures of this track's
build from the dev server (headless Chrome, 1500×1050, full-load render
probe). Per-phase records: `phase-1.md` … `phase-4.md`.

## What looks different now (owner summary)

- **Nature & surfaces (P2):** enriched seeded grass/park/pond textures
  (dirt patches and tufts on lots, softer mowing stripes with flower
  clusters in the park, stronger sandy shore and ripples at the pond) and
  the previously-registered-but-unmounted `treeSmall`, `pine`, and
  `planter` models now dress the park edges, pond corners, and meadows —
  zero new downloads, zero precache growth.
- **Built environment (P3):** measured-extent records for every registered
  building/vehicle/prop asset; flat `driveway-long` slabs in front of all
  15 houses; per-prop finishes (dumpster satin metal, matte power poles,
  satin cones); painted tabby stripes and cream cheeks on the cat, pink
  cheeks on the rabbit (inside the fitted boxes); glossier pond-duck
  feather/bill.
- **FX (P4):** matte pup coat with gloss eyes and a glinting tag, satin
  litter-bag tie, matte crumpled paper — finishes only; every timing and
  intensity curve is byte-identical, and marker readability floors are now
  pinned by extents tests.

## Final report-only cost figures (P4.T2.2)

From `pnpm check:budgets` (report-only, NFR-1) and the live render probe at
full load:

- dist-total: **4302.90 KiB** (Pass 1 reference 4271.17 KiB)
- precache: **50 entries / 4284.60 KiB** (Pass 1: 49 / 4252.93 KiB; the +1
  entry is the adopted CC0 `driveway-long.glb`)
- render probe (full town): **365 meshes, 295 visible, 52,314 estimated
  triangles, 0 frustumCulledFalse** (Phase 2 baseline 349 / 51,882)

## Full-resolution frames for the PR packet (uncommitted, NFR-5)

Live captures under `.conductor/evidence/` (gitignored scratch, attached to
the PR discussion rather than committed):

- `p2-live/shot-1.png` … `shot-4.png` (≈926–941 KiB each) + probe JSON
- `p3-live/shot-1.png`, `shot-2.png` (≈919–923 KiB) + probe JSON
- `p4-live/shot-1.png`, `shot-2.png` (≈924–928 KiB) + probe JSON

## Audits

- **Committed media (P4.T3.1):** four contact sheets total 963,534 bytes
  (0.92 MiB) — bounded growth verified (Pass 1 committed ≈37 MB of full-res
  frames; this pass commits none).
- **Behaviour diff (P4.T3.2):** `git diff` against base `b7b7f7b` touches
  only the planned seams listed in `phase-4.md`; zero timing-constant
  lines in the `src` diff; no gameplay/physics/FSM/input/routing/timing/
  camera/layout/visible-text changes (FR-7 / AC-7).
