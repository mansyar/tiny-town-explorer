## Fidelity Pass 2 (track `20261210-fidelity-pass-2`)

Owner-look fidelity pass over the shipped town: richer nature/surfaces, built-environment and vehicle/actor detail, and FX finish polish — with zero gameplay, physics, FSM, input, routing, timing, camera, layout, or visible-text changes (FR-7). Budgets are report-only (NFR-1); the merge bar is the owner look (AC-1..AC-7).

### Phases

1. **Asset pipeline & evidence discipline** — provenance + measured-extent admission gate for every registered model (`validateAssetAdmission`, wired at runtime via the model library `admissionCheck` in `townMounting` after review), contact-sheet tooling for downscaled evidence (NFR-5).
2. **Town nature & surfaces** — enriched seeded ground textures (lot dirt/tufts, softer park stripes with flower beds, stronger pond shore/ripples) in the extracted `townTextures.ts`; previously-registered `treeSmall`/`pine`/`planter` mounted as layout-only decor (no collision/footprint changes), AABB-clear of litter slots and hiding spots.
3. **Buildings, props, vehicles & actors** — measured extents for the whole built-environment set; flat `driveway-long` slabs at all 15 houses; street-furniture finishes (dumpster/pole/cone); tabby stripes + cheeks on cat/rabbit inside fitted boxes; vehicle finish enrichment (paint/glass/hub/detail); duck finish polish.
4. **FX polish & owner-look packet** — finish-only material polish in `parkLitterFx`/`puppyFx` (timing/intensity/hooks untouched), 48px marker readability floors pinned by Box3 extents tests, integrated owner-look packet (`verification/owner-look-packet.md`).

### Evidence

- Per-phase records, downscaled contact sheets, and metrics JSON under `conductor/tracks/20261210-fidelity-pass-2/verification/` (0.92 MiB committed media total vs ≈37 MB in Pass 1).
- Full-resolution frames stay uncommitted under `.conductor/evidence/` for this PR packet (listed in `verification/owner-look-packet.md`).

### Verification

- `pnpm check` pass · `pnpm typecheck` pass · `pnpm test:coverage` pass (73 files, 961 tests, statements 93.81%) · `pnpm build` pass · `pnpm check:budgets` report-only (dist 4303.88 KiB; precache 50 entries / 4285.59 KiB — the +1 vs Pass 1 is the adopted CC0 `driveway-long.glb`).
- Conductor review: PASS WITH FINDINGS; all 8 findings (R-01..R-08) fixed in Fix Round 1 — see `review.md`.

### Reviewer notes

- Roads/kerbs intentionally retain their kit palette maps (markings); no replacement art was authored (R-04).
- Evidence before-tiles are labelled Fidelity Pass 1 after-state frames; after-tiles are live captures of this branch (headless Chrome, full-load render probe: 365 meshes, 52,314 estimated triangles).
