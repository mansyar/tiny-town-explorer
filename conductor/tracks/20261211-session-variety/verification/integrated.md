# Integrated Verification - Session Variety (RM-6, track 20261211-session-variety)

Final-tree record for Phase 4 (P4.T2.2), base `ed910a6`. Phase 4 changed no
`src/` files (verification evidence only), so gate figures match the Phase 3
checkpoint `5465ede` where noted; all commands below were re-run on this tree.

## Gates (literal results)

| Gate | Command | Result |
|---|---|---|
| Lint/format | `pnpm check` | exit 0 - `Checked 196 files in 2s. No fixes applied.` |
| Types | `pnpm typecheck` | exit 0 - `tsc --noEmit`, no output |
| Tests + coverage | `pnpm test:coverage` | exit 0 **first run** (no v8 worker flake, no fallback needed). Coverage summary: Statements 93.96% (3441/3662), Branches 89.74% (1260/1404), Functions 93.18% (670/719), Lines 93.91% (3350/3567). |
| Tests (count) | `pnpm test` | exit 0 - `Test Files 76 passed (76)`, `Tests 1023 passed (1023)`, Duration 57.76s. (Re-run plainly because the coverage run's test-count line was cut by my output tail filter; same tree, same suite.) |
| Build | `pnpm build` | exit 0 - `built in 1.50s`; PWA `precache 50 entries (4288.90 KiB)`; pre-existing >500 kB chunk-size warning only |
| Budgets (report-only) | `pnpm check:budgets` | exit 0 - see Budgets |

Per-area coverage on the track's new/changed files (from the coverage run):
`sessionSeed.ts` 100% lines, `townLayout.ts` 98.75%, `townMounting.ts` 97.82%,
`trafficSystem.ts` 98.11%.

## Acceptance criteria mapping

| AC | Requirement | Evidence |
|---|---|---|
| AC-1 | Wanderer seed behaviour (FR-1/FR-2): seeded starts/routes vary per session; explicit seed replays | `phase-1.md` (AC-1 section); `trafficSystem.test.ts` ("starts different seeds in different places, and the same seed in the same"); Phase 4 headless recompute initial placements in `phase-4-metrics.json` |
| AC-2 | Parked variety (FR-3): kinds vary per session at fixed spots | `phase-2.md` (AC-2); `parkedCarsPlacement.test.ts`; Phase 4 metrics (per-spot kinds + multisets) and live tiles |
| AC-3 | Dressing variety (FR-4): greenery model/yaw vary per session at fixed slots | `phase-2.md` (AC-3); `townLayout.test.ts`; Phase 4 metrics (greenery signature hashes) and live tiles |
| AC-4 | Ducks + stability (FR-5/FR-6): seeded duck starts; town otherwise stable | `phase-3.md` (AC/FR mapping, FR-6 suite inventory); `pondDucks.test.ts`; Phase 4 metrics (duck spots differ; masked-plan hash identical) |
| AC-5 | Session-seed sources (FR-1/NFR-2): crypto draw, normalization, per-salt derivation unit-tested | `phase-1.md` (AC-5); `sessionSeed.test.ts` (15 tests); Phase 4 live pin (exactly one `Uint32Array(1)` draw per boot, read back from page) |
| AC-6 | Integrated proof: two seeded sessions visibly differ, same town (owner look) | `phase-4.md` + `phase-4-contact-sheet.png` (live tiles, seeds 42 vs 20261211) + `phase-4-metrics.json` (same-town hashes identical, all seeded-surface hashes differ) |

## FR-6 zero-text audit (P4.T2.1)

Method: extracted every added string literal in the track diff
(`git diff f7d20ce..HEAD -- src/`, 11 files) with a scratch script
(`.conductor/evidence/session-variety/audit.py`); judged each literal;
searched the diff for `localStorage|sessionStorage|pref|toggle|setting`
(case-insensitive): **no matches**. New files in the whole track diff:
`src/game/town/sessionSeed.ts` (+ its test) and the three prior phase
verification docs. No prefs/UI/toggle/settings files or keys anywhere.

| File | Added literals | Judgement |
|---|---|---|
| `src/game/game.ts` | 0 | Optional `sessionSeed` deps plumbing + comment only |
| `src/game/town/sessionSeed.ts` | 7 | Import path; `crypto`/`function`/`number`/`undefined` typeof guards; comment fragments (`Math.random`, `crypto.getRandomValues`). Internal identifiers only |
| `src/game/town/townLayout.ts` | 23 | Import paths; asset-model keys (`treeSmall`, `treeLarge`, `pine`, `planter`, `parkedSedan`); comment fragments. Model keys select bundled GLBs - never rendered as text |
| `src/game/town/townMounting.ts` | 5 | Import paths + identifiers (`planTown`, `mountTown`) |
| `src/game/town/pondDucks.ts` | 4 | Import paths + `seed` option key + a comment fragment |
| 5 test files | 128 total | Test names, assertion messages, import paths, internal keys (`greenery-`, `<seeded-greenery>`, model names). Test-only |

**Result: PASS.** No new user-visible strings in game UI/HUD/panels; string
changes are limited to identifiers, comments, test names, and evidence prose.
No new toggles, preferences, icons or settings keys (FR-6 / NFR-3).

## Budgets (report-only, NFR-5)

`pnpm check:budgets` on the final tree (identical to the Phase 3 checkpoint -
this phase added no product code):

```
dist-total: 4307.67 KiB (4411056 bytes)
precache-entries: 50
precache-size: 4289.38 KiB
check-budgets: report only (not a gate)
```

## Media inventory

| Artifact | Size | Location |
|---|---|---|
| Phase 4 contact sheet (1224x466, 2 tiles 600x420) | 335,670 bytes | `verification/phase-4-contact-sheet.png` (committed) |
| Phase 4 metrics JSON | 18,910 bytes | `verification/phase-4-metrics.json` (committed) |
| Full-res spawn frames (1500x1050) | 963,438 / 955,873 bytes | `.conductor/evidence/session-variety/` (gitignored, uncommitted) |
| Prior phases' records | phase-1/2/3 `.md` evidence only (no contact sheets in this track) | `verification/` (unchanged this phase) |

Committed media added this phase: 335,670 bytes - within the ~1 MiB bound.

## Owner look (merge bar)

AC-6's bar is the owner look at `phase-4-contact-sheet.png`: same town
geometry in both tiles; different parked-car kinds, greenery dressing,
wanderer vehicles/creatures (and, per metrics, duck starts). This record
asserts the **engineering evidence is complete**; the merge decision rests on
that look. Live-frame limits (spawn framing excludes the pond; wanderers are
mid-route after the settle wait; SwiftShader timing) are stated in
`phase-4.md` and `phase-4-metrics.json` (`honestLimits`).

## Deviations

- **Coverage:** none. `pnpm test:coverage` passed first run; the
  `--maxWorkers=4 --testTimeout=20000` fallback was not needed this phase.
- **Capture tooling:** the project has no playwright/puppeteer dependency and
  `playwright-cli` offers no pre-boot init-script hook, so live capture used a
  scratch raw-CDP Node script against system Chrome (`.conductor/evidence/`,
  gitignored) - no project deps added. An early fixed-wait capture caught the
  progressive mount half-loaded and was discarded (not presented as evidence);
  the committed tiles are the mount-settled re-captures.
- **Metrics provenance:** wanderer/parked/dressing/duck metrics are headless
  recomputes from the game's own pure modules (live poses are not exposed on
  `window`); the live frames, stub read-back and probe counts are genuine page
  reads. Each metric in `phase-4-metrics.json` is labelled accordingly.
- No `src/` blockers were found; nothing outside `verification/**` was changed.
