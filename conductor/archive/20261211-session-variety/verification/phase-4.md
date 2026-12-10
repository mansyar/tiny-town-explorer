# Phase 4 Verification - Integrated Evidence (Two-Seed Spawn Frames)

Track: `20261211-session-variety` (Session Variety, RM-6), Phase 4 (P4.T1.1).
Base: `ed910a6` (Phases 1-3 verified; checkpoints `94e86e8`, `e2235e3`, `5465ede`).
This phase touches only `verification/**` (plus gitignored scratch under
`.conductor/evidence/session-variety/`). No `src/` changes. No commits made by
this phase's agent; files are left uncommitted for the primary.

## What was captured (live frames - AC-6)

Two **live** spawn frames, one per pinned session seed, from the real game in
headless Chrome:

| Tile | Session seed (pinned) | Full-res source (gitignored) | Source bytes |
|---|---|---|---|
| Left | 42 | `.conductor/evidence/session-variety/seed-42-spawn.png` | 963,438 |
| Right | 20261211 | `.conductor/evidence/session-variety/seed-20261211-spawn.png` | 955,873 |

Committed contact sheet: `phase-4-contact-sheet.png` - 1224x466, 335,670 bytes
(0.32 MiB), two 600x420 tiles (downscaled from 1500x1050) with seed labels.
Metrics: `phase-4-metrics.json` (18,910 bytes).

## Method (literal)

- Dev server: `pnpm exec vite --port 5173 --strictPort --host 127.0.0.1`
  (background shell `sh_26081b21d0010rsmqvWehzGdEZ`), serving `http://127.0.0.1:5173/`.
- Browser: system Google Chrome 158.0.8127.108, `--headless=new`,
  `--remote-debugging-port=9225`, fresh per-run profile under
  `%TEMP%\opencode\sv-capture-<ts>`, driven over raw CDP with a scratch Node
  script (`.conductor/evidence/session-variety/capture.mjs`) - no new project
  dependencies (no playwright/puppeteer package exists in this project;
  `playwright-cli` has no pre-boot init-script hook, so CDP was used).
- Viewport: `Emulation.setDeviceMetricsOverride` 1500x1050, scale factor 1,
  identical for both seeds. Camera: untouched boot/spawn framing (no input sent).
- Seed pinning (harness only, no product changes): `Page.addScriptToEvaluateOnNewDocument`
  installed a stub **before any page script ran**: `window.crypto.getRandomValues`
  forced `arr[0] = pin` on `Uint32Array` draws (extra elements from the real RNG).
  `createSessionSeed()` (`src/game/town/sessionSeed.ts`) draws exactly one
  `Uint32Array(1)` at boot. The live page recorded **exactly one**
  `getRandomValues` call per boot (`[{ctor:"Uint32Array", length:1}]`) and
  `window.__pinnedSeed` read back 42 / 20261211 - the stub hit precisely the
  session-seed draw in both captures.
- Settle rule (identical for both seeds): after `Page.loadEventFired` + render
  probe (`window.__tteRenderMetrics`) + canvas present, poll
  `__tteRenderMetrics.inventory()` every 2.5s until meshes/visibleMeshes/
  estimatedTriangles are unchanged across 4 consecutive polls (min 15s). Both
  seeds settled at ~45s in headless SwiftShader. (An earlier 5s fixed-wait
  attempt caught the progressive mount half-loaded - 210 meshes - and was
  discarded; only the settled captures are used.)
- Screenshot: `Page.captureScreenshot` PNG, `fromSurface: true`, 1500x1050.

Live probe at capture (full mount, comparable to prior-art final
365 meshes / 295 visible / 52,314 triangles):

| Seed | meshes | visibleMeshes | frustumCulledFalse | estimatedTriangles |
|---|---|---|---|---|
| 42 | 366 | 296 | 0 | 52,630 |
| 20261211 | 365 | 295 | 0 | 52,142 |

The counts differ per seed because the seeded model choices differ.

## Seed choice and why the arrangements differ

Candidates were screened headlessly over the pure modules (10 seeds; scratch
probe `.conductor/evidence/session-variety/probe.test.ts`) before any capture.
Seeds **42** and **20261211** were picked because every seeded-surface hash
differs between them (full plan, parked kinds, greenery signature, wanderer
starts, duck spots), while the same-town hashes are identical (below).

Sub-seeds (`deriveSubSeed(sessionSeed, salt)`):

| Surface (salt) | Seed 42 | Seed 20261211 |
|---|---|---|
| Wanderers (1) | 862081050 | 539221632 |
| Parked (2) | 2860932040 | 797507406 |
| Dressing (3) | 404444327 | 2255960142 |
| Ducks (4) | 3195399946 | 858348957 |

Parked-kind multiset (6 authored spots): seed 42 =
{suv x2, sedan x1, hatchback x2, van x1}; seed 20261211 =
{sedan x1, van x3, hatchback x1, suv x1}. Dressing: 11 greenery slots both
seeds; seed 42 models {planter, tree-large, tree-small}, seed 20261211 adds
tree-pine (visible as the extra pine at top-centre in the right tile).
Wanderer initial placements (headless recompute, see honesty note): all six
actors (traffic-0..3, creature-cat-0, creature-rabbit-0) start at different
positions per seed. Ducks: all three seeded spots/facings differ.

## Same-town proof (FR-6)

From `phase-4-metrics.json` (`sameTownProof`), sha256-first-16 hashes:

- Grid payload (`createTownGrid()` size/tiles/houses/props/parkTiles/
  hidingSpots/parkSlots/spawnPoints/bounds): `59b88c2a955c99fc` - **identical**
  for both seeds (the grid is seed-independent).
- Masked plan (full `planTown` placements with only parked-kind URLs and
  greenery model/yaw masked out): `ecc68cd2cc7798f7` - **identical** for both
  seeds. Every house, vehicle spot/yaw/fit/seat, greenery slot position and
  road is byte-identical; only the four salted surfaces vary (their hashes all
  differ: fullPlan, parkedKinds, greenerySig, wandererStarts, duckSpots).
- Placement count: 199 both seeds.

## What the owner should look at

The contact-sheet tiles are the merge bar for AC-6. Same town, different
session:

- **Identical:** road layout, all houses and their placement, HUD.
- **Different parked cars:** e.g. bottom-left lot - orange hatchback (42) vs
  blue van (20261211); other kerbside spots likewise swap kinds (compare the
  cars along the left/bottom edges and near the fire station).
- **Different dressing:** greenery models/yaws differ per slot - clearest at
  top-centre (two trees at 42 incl. small trees vs three trees incl. a pine at
  20261211) and around the park edges.
- **Different wanderers:** traffic vehicles and the cat/rabbit are at different
  places (right-hand road at 42; clustered at the bottom junction at
  20261211). Note they move during the settle wait, so live positions are
  mid-route - initial placements are tabulated in the metrics JSON.

## Honesty notes / live-frame limits

- Metrics sources are labelled in `phase-4-metrics.json`: wanderer initial
  placements, parked kinds, dressing signature and duck spots are **recomputed
  headlessly** from the same pure modules the game mounts (`createTownGrid`,
  `planTown`, `createTrafficSystem`, `createPondDucks`), because live poses are
  not exposed on `window`. The live frames + probe counts were cross-checked
  against them (visible parked/greenery/wanderer differences match the
  recompute; pin read back from the page).
- The spawn framing does not show the pond, so duck differences are evidenced
  by the headless recompute and units (`phase-3.md`), not by these tiles.
- Headless SwiftShader rendering: animation phase is not synchronised between
  captures. The apples-to-apples surface is the static seeded arrangement
  (parked kinds, greenery) plus probe counts.
- No synthetic/stub renders are presented as live evidence. The two tiles are
  the live captures above; an initial half-mounted attempt was discarded, not
  committed.

## Files

| File | Bytes | Committed? |
|---|---|---|
| `verification/phase-4-contact-sheet.png` (1224x466) | 335,670 | yes |
| `verification/phase-4-metrics.json` | 18,910 | yes |
| `verification/phase-4.md` (this file) | - | yes |
| `verification/integrated.md` | - | yes |
| `.conductor/evidence/session-variety/seed-42-spawn.png` (1500x1050) | 963,438 | no (gitignored) |
| `.conductor/evidence/session-variety/seed-20261211-spawn.png` (1500x1050) | 955,873 | no (gitignored) |
| `.conductor/evidence/session-variety/capture.mjs`, `probe.test.ts`, `vitest.config.ts`, `headless-candidates.json`, `make_sheet.py`, `make_metrics.py`, `audit.py`, `capture-results.json` | scratch | no (gitignored) |

Total committed media this phase: 335,670 bytes (sheet only) - well under the
~1 MiB discipline.

## Primary verification

The primary inspected `phase-4-contact-sheet.png` directly: both tiles show
the identical town geometry (houses, roads, layout) with visibly different
parked-car kinds, greenery dressing, and wanderer vehicles between seeds 42
and 20261211; same UI chrome in both. Primary full gate on the final tree
(2026-12-11): `pnpm check` clean after a Biome format-only fix to
`phase-4-metrics.json` (CRLF/format; data unchanged); `pnpm typecheck` clean;
coverage via the workflow fallback — **76 files, 1023 tests passed**,
statements 93.96% (matching the child's plain-coverage first-run figures);
`pnpm build` passed; `pnpm check:budgets` report-only (`dist-total:
4307.67 KiB`, `precache-entries: 50`). Two factual corrections applied by the
primary in `integrated.md`: prior-phase records are `.md`-only in this track
(no phase-1/2/3 contact sheets), and `sessionSeed.test.ts` holds 15 tests
(verified by direct run), not 30. Duck differences remain headless/unit
evidence only (spawn framing excludes the pond), as stated above. Phase-4
evidence accepted; owner look at the sheet remains the merge bar (AC-6).
