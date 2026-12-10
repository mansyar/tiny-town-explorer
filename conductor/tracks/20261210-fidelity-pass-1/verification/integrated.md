# Integrated Verification — Fidelity Pass 1

- **Track:** `20261210-fidelity-pass-1`
- **Phase:** Integrated (all phases on the final tree)
- **Date:** `2026-12-10`
- **Branch:** `feat/20261210-fidelity-pass-1`
- **Base commit:** `ea77c9cfc2d4474b676f6aa25bd831494043b73c` (track base on main)
- **Head commit:** `473846e605788a227533bd5e1f4faffbdf3215b8` (phase-4-complete state commit; this file and the doc-sync note are added on top)
- **Result:** `verified`

## Commands

| Layer | Command | Exit | Summary |
| --- | --- | --- | --- |
| lint/format | `pnpm check` | 0 | Biome clean, 182 files |
| typecheck | `pnpm typecheck` | 0 | `tsc --noEmit` clean |
| unit + coverage | `pnpm test:coverage` | 0 | 72 files, 965 tests passed; overall 94.42% statements / 89.92% branches / 93.34% functions / 94.36% lines |
| build | `pnpm build` | 0 | Built in ~0.4s; `index` JS 722.02 kB (gzip 191.05 kB); PWA precache 49 entries, 4264.61 KiB |
| budgets (report-only) | `pnpm check:budgets` | 0 | dist-total 4283.32 KiB; precache 49 entries / 4265.09 KiB — reported, not gated (NFR-1) |
| full gate | `pnpm check && pnpm typecheck && pnpm test:coverage && pnpm build && pnpm check:budgets` | 0 | Run by the primary agent on the final phase-4 tree; identical command also run independently by the primary after every phase (935 → 937 → 943 → 965 tests) |

## Acceptance criteria

| ID | Criterion | Evidence | Status |
| --- | --- | --- | --- |
| AC-1 | Daylight rebalanced: richer volume/material response and shadow grounding, pastel readability remains; owner look approves | `verification/phase-1.md` + before/after fresh-spawn and junction images (deeper grounding shadows, clearer face volume, saturated roofs intact). Owner-look approval is the owner's later gate and is NOT claimed here | Met (visual evidence; owner look pending) |
| AC-2 | Roads/ground/buildings/shop/park/pond/props gain crafted surface variation beyond flat single-color panels | `verification/phase-2.md` + before/after spawn, park, junction, shop and pond images (seeded ground textures, mowing stripes, sand-shored rippled pond, per-instance tints/roughness) | Met (visual evidence; owner look pending) |
| AC-3 | Hero fleet, civilian cars, cat/rabbit and ducks gain richer paint/materials/details; silhouettes, fit, seating, grounding unchanged; owner look approves | `verification/phase-3.md` + before/after fleet (×4), junction and pond images; tests pin per-part finishes, template non-mutation, clone disposal, creature bounds inside fitted boxes. Owner-look approval pending by design | Met (visual evidence; owner look pending) |
| AC-4 | FX (flames, smoke, splash, sparkle/confetti) and mission markers look richer; timing/intensity behavior unchanged; readable at 48px | `verification/phase-4.md` + before/after spawn/park/junction/spray images and the after-ring frame (amber inner ring, multi-tone bits); fire/order/puppy-marker/helper-after views documented as not capturable headlessly and pinned by 21 new unit assertions instead; all 67 pre-existing timing/intensity pins pass unmodified | Met (visual/test evidence; owner look pending) |
| AC-5 | Added assets keep the deterministic node-name contract, are extents-checked, carry provenance, and ship in the offline precache | No `.glb`/texture asset was added in any phase (brief-preferred procedural enrichment on the existing 49 registered CC0 kit entries); precache still 49 entries in every verified build; node-name/extent contracts untouched | Met (vacuous for new assets) |
| AC-6 | Evidence pack contains named before/after views and report-only cost figures for the final tree | `verification/phase-1.md` .. `phase-4.md` plus committed before/after PNGs and probe metrics JSONs per phase; triangles/draw-calls/precache/bundle figures recorded report-only in each phase file and above | Met |
| AC-7 | Full verification gate passes; diff confirms no gameplay/physics/FSM/input/routing/timing/camera-behavior or visible-text changes | Full gate exit 0 (table above). Cumulative `src/` diff vs base touches only visual modules (`scene`, `main` renderer settings, `townRenderer`/`townLayout`, actor surfacing, FX/markers) plus their tests and two one-line clone-dispose calls (`game.ts`, `townMounting.ts`). No motor, brain, FSM, input, routing, camera, HUD or text files changed | Met |

## Evidence

- `conductor/tracks/20261210-fidelity-pass-1/verification/phase-1.md` (and its before/after PNGs + metrics JSONs)
- `conductor/tracks/20261210-fidelity-pass-1/verification/phase-2.md` (and its before/after PNGs + metrics JSONs)
- `conductor/tracks/20261210-fidelity-pass-1/verification/phase-3.md` (and its before/after PNGs + pond metrics JSONs)
- `conductor/tracks/20261210-fidelity-pass-1/verification/phase-4.md` (and its before/after PNGs)
- `.conductor/evidence/capture-p1.mjs` .. `capture-p4.mjs` (uncommitted capture scripts, artifact area)
- Doc sync: dated fidelity-pass addendum under Rendering in `conductor/tech-stack.md`. `conductor/product.md` needed no change — scope, pillars and behavior are unchanged by design (FR-7).

## Deviations

- `src/main.ts` (Phase 1): `PCFSoftShadowMap`, `NeutralToneMapping`, exposure 1.15 — renderer properties set only in `createRenderer`; smallest necessary change outside Phase 1 Touches.
- `src/game/game.ts` + `src/game/town/townMounting.ts` (Phase 3): one-line `dispose?.()` calls freeing discarded actors' enriched material clones.
- No other deviations. No new assets in any phase; budgets stayed report-only throughout (precache 49 entries at every phase gate; dist-total 4283.32 KiB final).

## Notes

- Every phase was independently re-verified by the primary agent (fresh full-gate run + image review) before the next phase started; test counts grew 935 → 937 → 943 → 965 with zero pre-existing assertions weakened (phase files record the red→green cycles).
- Cross-phase interactions checked on the final tree: Phase 2 per-instance clones (parked cars, roughness 0.62) vs Phase 3 per-actor enrichment (hero/civilian movers) — disjoint seams over read-only shared templates, both disposal-tested; Phase 1 lighting over Phase 2/3/4 materials — pastel readability confirmed in the Phase 4 after-images (final-tree captures).
- Outstanding by design (not failures): AC-1/AC-3 owner-look approval; the Phase 4 fire/order/puppy-marker visual frames (documented in `phase-4.md`, pinned by unit tests); physical-device playtest.
