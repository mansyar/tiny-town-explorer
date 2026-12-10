# Review — Fidelity Pass 2

- **Track:** `20261210-fidelity-pass-2`
- **Date:** `2026-12-10`
- **Branch:** `feat/20261210-fidelity-pass-2`
- **Base:** `b7b7f7b3984ff6f4c2dafe8635eb9354679ad8b0`
- **Head (reviewed):** `954085d`
- **Reviewer:** delegated read-only subagent (`opencode-go/muse-ember-1.1-free`, `agents.reviewer: inherit`)
- **Verdict:** `PASS WITH FINDINGS` (no critical/high; 3 medium, 5 low — all resolvable in one fix round)
- **Rounds:** 1 review round + 1 fix round (below)

## Findings

| # | Severity | File | Summary | Disposition |
| --- | --- | --- | --- | --- |
| R-01 | medium | `src/game/town/townLayout.ts` | Park planters overlap authored litter slots and `spot-trees` (0.05 from a slot centre) — two litter pieces spawn inside the planter box | **Fixed (round 1)** — planters relocated to `(1,1) (0.3,-0.35)` / `(2,1) (-0.32,0.35)`, yaw-aware AABB-clear of every slot and hiding spot; clearance test added |
| R-02 | medium | `src/game/assets/modelRegistry.ts`, `src/game/town/townMounting.ts` | Admission gate circular: synthesized measurement fallback auto-admits unmeasured registrations; `admissionCheck` never wired in production | **Fixed (round 1)** — fallback removed (`tree-large.glb` measured), validation requires an explicit `ADOPTED_ASSET_MEASUREMENTS` entry, `assertAssetAdmitted` wired into `townMounting`, README honesty corrected; fabricated-unmeasured test added |
| R-03 | medium | `src/game/vehicle/vehicleActor.ts` | FR-4 vehicles received measurements only — no visible detail change (`vehicleActor.ts` untouched) | **Fixed (round 1)** — fit-preserving finish enrichment through the existing path (paint 0.42→0.34 roughness / 0.06→0.12 metalness, glass 0.16→0.12, hub metalness 0.18→0.45, detail 0.58→0.5) + finish test |
| R-04 | low | `verification/phase-2.md` | P2.T1.1 claims roads/kerbs textures; roads/kerbs intentionally retain kit palette maps | **Fixed (round 1)** — phase-2 evidence amended to state the deliberate retention |
| R-05 | low | `src/game/town/townRenderer.ts` | `enrichModelMaterials` JSDoc detached above `propFinishFor` | **Fixed (round 1)** — JSDoc moved onto `enrichModelMaterials` |
| R-06 | low | `src/game/assets/modelRegistry.ts` | `corner-shop.glb` provenance labels kit "Kenney City Kit (Suburban)" while license says project-authored | **Fixed (round 1)** — authored files read "Project-authored …" in the `kit` field; test extended |
| R-07 | low | `src/game/assets/modelRegistry.ts` | Hashed-name stem regex misses uppercase Vite hashes | **Fixed (round 1)** — widened to `[A-Za-z0-9]{8,}`; hashed-name test added |
| R-08 | low | `src/game/town/townRenderer.test.ts` | `powerPole` finish branch (0.95/0) untested | **Fixed (round 1)** — assertion added beside dumpster/cone |

## Spec/plan compliance notes (reviewer, verified by primary)

- FR-7 independently verified by the reviewer: full `src/` diff (18 files) touches no gameplay/FSM/input/camera/routing; timing-constant grep hits are comments only; P4 is finish-only.
- Locked contracts hold: prop-finish name prefixes match `townGrid` ids; creature patches stay inside fitted boxes; driveway slab tucks under road top with no z-fighting.
- Partial-by-letter items R-03/R-04 and the R-01 placement overlap are fixed in round 1 rather than deferred; FR-1 mechanism strength is fix R-02.
- Evidence honesty: phase docs record deviations; sheets spot-checked calm pastel (NFR-2). Full-res frames under `.conductor/evidence/` were not independently re-verified by the reviewer.

## Post-fix verification

Fix Round 1 implemented all eight findings (R-01 planter relocation + yaw-aware AABB clearance test against `grid.parkSlots`/`grid.hidingSpots`; R-02 explicit-measurement admission, `tree-large.glb` measured, runtime `admissionCheck` wired in `townMounting`, README corrected; R-03 vehicle finish enrichment in `vehicleActor.ts`; R-04 phase-2 roads/kerbs honesty note; R-05 JSDoc reattached; R-06 authored `kit` labels + test; R-07 mixed-case hashed-name regex + test; R-08 `powerPole` finish assertion). Full gate re-run on the fixed tree: `pnpm check` pass (189 files), `pnpm typecheck` pass, `pnpm test:coverage` pass (73 files / 961 tests, statements 93.81% — one worker-start flake rerun, no test failures), `pnpm build` pass, `pnpm check:budgets` report-only (dist 4303.88 KiB, precache 50 / 4285.59 KiB). No pre-existing contract assertions were weakened; the only test edits are additive pins plus the R-01 placement correction they guard. See `verification/integrated.md`.

## Overrides

None.
