# Phase 1 — Asset Pipeline & Evidence Discipline

Status: verified. All commands below run in this worktree on
`feat/20261210-fidelity-pass-2` after the changes.

## What shipped

- **T1.1 Asset admission harness (FR-1).** `src/game/assets/modelRegistry.ts`
  now records provenance for every registered model (`ASSET_PROVENANCE`):
  licence (Kenney CC0 1.0, or project-authored for the ice-cream truck and
  corner shop), kit, style-fit note (calm pastel kit art on the shared
  palette), node-name contract (deterministic named nodes for authored
  models; packed palette names for kit art), and a measured-extents note
  (`ADOPTED_ASSET_MEASUREMENTS`, filled by later phases from
  `pnpm assets:measure`). `validateAssetAdmission` is the executable
  checklist: it rejects runtime-network URLs, non-`.glb` files, unregistered
  assets, and authored assets missing the deterministic node contract.
  `src/game/assets/modelLibrary.ts` gains an opt-in `admissionCheck` seam
  that rejects an inadmissible URL before any fetch and never caches the
  rejection. The admission rules are documented for future adopters in
  `src/assets/kits/README.md` ("Fidelity Pass 2 admission").
- **T1.2 Evidence discipline (FR-6).** `src/game/renderProbe.ts` defines the
  six standard contact-sheet views (`spawn, junction, park, pond, shop,
  vehicle`) and `buildContactSheetMetrics`, which aggregates per-view render
  windows into the committed metrics document. A PIL contact-sheet tool
  (kept with the other uncommitted capture tooling under `.conductor/`,
  following the Fidelity Pass 1 precedent) downscales full-res frames to
  400 px tiles in a 3×2 sheet and emits the metrics JSON; full-res PNGs stay
  out of git and ride in the PR packet only (NFR-5).
- **T1.3 Baseline (AC-6).** `phase-1-contact-sheet.png` +
  `phase-1-metrics.json` in this directory: the six standard views of the
  Fidelity Pass 1 after-state, downscaled (1232×584 sheet, 289 KB vs ~6.2 MB
  of source frames). This is the before-state every later phase compares
  against; it is labelled as Pass 1 after-state, not a live Pass 2 capture.

## Tests

`modelRegistry.test.ts` now also asserts: every `TOWN_MODELS` entry passes
admission with a non-empty licence/style-fit/extents record; the two authored
models are project-owned with the deterministic node contract; network,
unregistered, and non-model URLs are rejected with the expected reasons; and
the library admission gate rejects before fetching without caching. New
`renderProbe.test.ts` covers the contact-sheet aggregation (means, peaks,
mesh totals, empty capture) and the six view names.

## Verification (all green)

- `pnpm check` — pass (184 files, biome clean after `--write` formatting).
- `pnpm typecheck` — pass.
- `pnpm test:coverage` — pass. Summary: statements 94.18%, branches 89.67%,
  functions 93.42%, lines 94.12%.
- `pnpm build` — pass (PWA precache generated).
- `pnpm check:budgets` — report only (NFR-1): dist-total 4282.44 KiB,
  precache 49 entries / 4264.20 KiB (Pass 1 reference on main @888d961:
  4271.17 KiB, 49 / 4252.93 KiB). No gate; numbers recorded for AC-6.

## Deviations and notes

- The library admission gate is opt-in (`admissionCheck` option) rather than
  default-on, because existing library tests load stub URLs that are not
  registry assets. The enforceable gate today is registry-level: admission
  runs over every `TOWN_MODELS` entry in the test suite, so an unregistered
  or unprovenanced asset cannot ship. Wiring the check into the app loader
  would touch `main.ts`, outside this phase's touch list.
- No new models were adopted in this phase (T2/T3 adopt), so
  `ADOPTED_ASSET_MEASUREMENTS` starts empty and Phase 1 adds no precache
  entries: still 49.

## Owner-look notes (baseline)

The baseline sheet shows the Pass 1 town clearly: saturated green roofs,
dark road tiles with readable markings, flat green park with sparse trees,
pond with sandy shore patch. Later phases judge "fidelity up" against this
sheet at the same six views.
