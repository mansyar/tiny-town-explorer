# Review: Child-Initiated Errands

- **Track:** `child-initiated-errands_20260926`
- **Type:** Feature
- **Branch:** `track/child-initiated-errands`
- **Range:** `e8aa320..9d3697d` (reviewed); fixes `b4e7f35`, `39dfe2d`, plus the review commit
- **Date:** 2026-12-10
- **Verdict:** `PASS WITH FINDINGS`

## Summary

The code faithfully implements the track's core contracts: the ask is a
due-marker on the existing rotation (`callNow`), `tickPacers` remains the sole
spawn path with its four dispatch branches untouched, availability is the same
`!missions.isBusy()` predicate read after dispatch, the HUD port carries a
boolean only, and the ding lives in the ask handler so town-offered errands
stay silent. Every stop condition in `plan.md` is honored, and the reviewer
independently reproduced all gates at `9d3697d` (935 tests, coverage figures
identical to the Phase 5 record, precache 49 / 4,251.98 KiB pre-fix). Six
findings: no Critical or High. F1 (Medium) is the honestly recorded,
owner-accepted device-verification debt — AC9's physical-device part is not
met and is not claimed passed. F2 (Medium, FR4's expanding ring missing) and
F3–F6 (Low) were validated against HEAD by the primary and fixed in Round 1.

## Verification

Reviewer-run at `9d3697d`, tree clean before and after; primary re-ran after
the fixes (`39dfe2d`).

| Layer | Command | Result | Evidence |
| --- | --- | --- | --- |
| test | `$env:CI='true'; pnpm test` | pass | 935 passed / 70 files, both runs |
| coverage | `pnpm exec vitest run --coverage --maxWorkers=4 --testTimeout=20000` | pass | 91.77% stmts / 87.73% branches overall, identical pre/post fix; `calmGapPacer.ts`, `missionRotation.ts`, `vehicleHud.ts` 100% stmts; `game.ts` 94.74% |
| lint | `pnpm check` | pass | Biome clean, 165 files |
| typecheck | `pnpm typecheck` | pass | `tsc --noEmit` clean |
| build | `pnpm build` | pass | Pre-fix precache 49 / 4,251.98 KiB; post-fix 49 / 4,252.45 KiB (ring CSS); known chunk warning unchanged |

The reviewer did not re-run default-worker coverage, so the first-attempt
flake (865/935 ran, zero assertion failures) is neither confirmed nor
contradicted; the disclosure in `docs/playtest.md` and plan Phase 5 is
internally consistent with the rerun figures reproduced exactly by both runs.

## Requirements

| ID | Implemented by | Verified by | Status |
| --- | --- | --- | --- |
| FR1 | `MissionRotation.callNow` marks due only (`missionRotation.ts:100`, `calmGapPacer.ts:151`); dispatch unchanged (`game.ts:1289`) | `missionRotation.test.ts:79` (nothing drawn), `game.test.ts:2106` (starts next frame) | covered |
| FR2 | Publish after dispatch (`game.ts:1320`); fail-closed registry (`missionRegistry.ts:94`); HUD appended after ready (`main.ts:231,275`) | `game.test.ts:2056/2065/2075`, `vehicleHud.test.ts:186/235` | covered (automated); manual partial — F1 |
| FR3 | Withdraw before callback (`vehicleHud.ts:152`); marker consumed same tick (`calmGapPacer.ts:171`); busy-drop (`calmGapPacer.ts:163`) | `vehicleHud.test.ts:209/222`, `missionRotation.test.ts:99/113`; post-review `game.test.ts:2140` strengthened (F4) | covered |
| FR4 | Squash (`index.html:182`), ring added post-review (`:active::after`, `b4e7f35`), polish-pulse reuse (`index.html:176`), ding (`audioEngine.ts:398`, only from `game.ts:1755`) | `vehicleHud.test.ts:209`, `audioEngine.test.ts:130/140/154/168`, `game.test.ts:2121` | covered by fix; visual composition manual — F1 |
| FR5 | First roll 15–25s (`calmGapPacer.ts:100`), re-roll (`:180`); constants `missionRotation.ts:35` | `calmGapPacer.test.ts:70/90/97`, `missionRotation.test.ts:41/49/61/201`; deviation in `product.md` (town-level after F5) | covered (automated); manual recheck — F1 |
| FR6 | Native button, own group (`vehicleHud.ts:120,141`); aria-label only | `vehicleHud.test.ts:157` (empty textContent), `:170`, `:267` (7 buttons pinned) | covered (automated); legibility manual — F1 |
| NFR ≥72px | Inherits `.hud-button` 84×84 (`index.html:81`) via `vehicleHud.ts:143` | CSS inspection | covered |
| NFR portrait 810px | Group end 512px (`index.html:62,70`) vs ability edge 610px (`index.html:199`); CSS only, no TS math | Arithmetic only | partial — device check F1 |
| NFR no draw call/triangle; precache 49 | DOM/CSS/logic only; one boolean publish per frame | Reviewer build: 49 entries | covered |
| NFR testable; GameHud +1 method | Injected `random`; one new method (`game.ts:137`); pre-HUD no-op (`main.ts:132`) | Unit suites | covered |
| AC1 | Automated via `game.test.ts:2106` + unchanged dispatch | — | partial — real tap F1 |
| AC2 | Rotation never-repeat incl. asked draws | `missionRotation.test.ts:132` (20 draws) | covered |
| AC3 | Four `requestVehicle(...,'mission')` sites untouched (verified in diff) | Construction | covered; manual morph F1 |
| AC4 | Busy gate + same-tick consumption | `game.test.ts:2056/2065/2075`, `vehicleHud.test.ts:222/235` | covered (automated) |
| AC5 | Synchronous class change (`vehicleHud.test.ts:209`); ring added by F2 fix | — | covered by fix; eyes F1 |
| AC6 | 15/20/25 endpoints + midpoint | `missionRotation.test.ts:41`, `calmGapPacer.test.ts:70` | covered (automated) |
| AC7 | 60/90 after first and after asked draw | `missionRotation.test.ts:49/99` | covered |
| AC8 | Whole-HUD `textContent` empty; diff adds aria-label only | `vehicleHud.test.ts:157` | covered |
| AC9 | Gates reproduced by reviewer and primary (above) | — | **partial — physical iPad NOT DONE (F1)**; four rotation cases deliberately re-specified in Phase 1 (recorded in plan), so "existing tests unmodified" is not literal |
| AC10 | `product.md:53,70`; `tech-stack.md` Child-initiated errands note; `docs/playtest.md` NOT DONE section | Reading | covered |

Test-quality note (reviewer): new tests are non-vacuous in the main —
exact-value assertions (15/20/25, 60, ding count, boolean-only port calls,
sibling count 7) and per-phase red runs are recorded. The one
vacuous-at-red case (calmGap "defaults the first gap") is load-bearing at
HEAD. jsdom's no-layout/no-CSS limit is handled honestly throughout.

## Findings

### Critical

- <none>

### High

- <none>

### Medium

- **F1 — AC9 partially met: manual/browser/device verification outstanding (owner-accepted debt)**
  - **File:** `conductor/tracks/child-initiated-errands_20260926/plan.md:326` (Phase 5 Task 3 NOT DONE); `docs/playtest.md` "Browser and target-device verification — NOT DONE"
  - **What:** The physical iPad 9th-generation pass (both orientations), Phase 4's pulse/press-composition and bell-appearance checks, and all eight Phase 5 browser steps were not performed. Unverified-by-eyes items sit precisely where jsdom is blind: `transform`/`scale` composition, glyph legibility (FR6), 810px portrait clearance, ding pleasantness and mute behavior, same-frame marker/poof on a real tap.
  - **Why:** AC9 requires the device pass. Severity is Medium rather than High only because no code defect is evidenced, automated evidence is strong, and the owner explicitly accepted this debt on 2026-12-10 rather than it being silently skipped. By the letter of AC9 the criterion is unmet (device part missing; the four re-specified Phase 1 rotation cases are the recorded exception to "unmodified"). **AC9 must not be claimed passed.**
  - **Fix:** Run the pass per D1 below and record results in `docs/playtest.md`.
  - **Requirement:** AC9 (also AC1/AC3/AC4/AC5/AC6 manual parts, FR6, portrait NFR)
  - **Test gap:** None automatable in this repo; inherently manual.

- **F2 — FR4's expanding ring is not implemented → FIXED `b4e7f35`**
  - **File:** `spec.md:97` (requires "a press squash and an expanding ring"); `index.html:182` (squash only)
  - **What:** The press answer shipped squash + fade + ding; no expanding ring existed for `.hud-button--errand`, and the bell never receives the `.is-pending` ring class.
  - **Why:** One specified component of the FR4 press answer absent — a visual-language deviation a manual check would likely have caught. AC5's core (immediate visible change) was met.
  - **Fix:** `.hud-button--errand:active::after` expands in the pending ring's mask language while the finger is down (`b4e7f35`, CSS only, no JS change). Owner chose implement over deviation on 2026-12-10.
  - **Requirement:** FR4, AC5
  - **Test gap:** No CSS tests exist in the repo; verified in the F1 device pass.

### Low

- **F3 — Bell can flash for ≤1 frame if the town is busy when the HUD is first appended → FIXED `b4e7f35`**
  - **File:** `src/game/hud/vehicleHud.ts:135` (`available = true` default); `src/main.ts:267` (no creation-time sync)
  - **What/why:** Slow boot + errand already running at HUD creation could paint the bell briefly over a busy town, against FR2's letter. Rare in practice (normal boot's first gap is ≥15s; the rAF publish usually lands before paint).
  - **Fix:** `hudControls.setErrandAvailable(!game.world.missions.isBusy())` beside the existing `setActive` sync in `main.ts`.

- **F4 — Controller-level busy-ask test cannot detect a queued ask → FIXED `39dfe2d`**
  - **File:** `src/game/game.test.ts:2140`
  - **What/why:** Advanced only 10 simulated seconds with the park errand still running, then asserted park not-complete / fire idle / availability false — a queue-until-idle implementation would pass all three. The property was already covered at the pacer layer (`missionRotation.test.ts:113`); this was a test-strength nit, not a behavior gap.
  - **Fix:** Assert `game.world.rotation.secondsUntilDue() > 0` after the busy ask (an outstanding marker reads 0 by the pacer's contract).

- **F5 — `product.md` scoped the first-gap deviation to the fire-mission sentence → FIXED (review commit)**
  - **File:** `conductor/product.md:53`
  - **What/why:** The 15–25s clause sat inside the fire bullet, but the rotation's first draw can be any mission. A reader could infer only fire opens early. `tech-stack.md` described it correctly at town level.
  - **Fix:** Clause moved to the bell bullet at town level ("whichever mission it brings"); fire sentence restored to plain 60–90s.

- **F6 — Plan records the ding pitches as D6/D7; code is D6/G6 → FIXED (review commit)**
  - **File:** `plan.md` Phase 3 record (two mentions); `src/game/audio/audioEngine.ts:104` (1174.66 / 1567.98 Hz)
  - **What/why:** Historical plan text only; shipped docs claim merely "above the jingle" (C6 ≈ 1046.5 Hz), which remains true.
  - **Fix:** Both plan mentions corrected to D6/G6.

## Overrides

- **F1 — approved by the owner, 2026-12-10.** The physical-device verification is deferred as tracked debt (D1) instead of holding the PR. Scope: AC9's device part and the Phase 4/5 manual checks only; no code behavior is waived. Recorded in `plan.md` Phase 5 and `docs/playtest.md` before this review ran.
- **F2 — owner decision, 2026-12-10:** implement the FR4 ring in the review-fix round rather than record a deviation (question asked and answered; implemented in `b4e7f35`).

No Critical/High findings exist, so no override was required to open the PR.

## Plan compliance

Phases 1–4 complete with per-phase red/green records and checkpoint commits
(`b87b9e6`, `9e442d7`, `9fa90f1`, `31a6a2b`); Phase 5 gates and docs completed
with evidence (`27cbcf8`, `938e0dd`, `ea18477`, `9d3697d`), and its device
Task 3 remains honestly unticked — no task was marked complete without its
recorded run. All stop conditions honored: sole spawn path (`tickPacers`
dispatch unchanged); no busy-check/queue/counter/idempotence flag inside the
ask (the pacer's single boolean marker and its busy-branch drop are the
pacers' own gates; the HUD's `asked` boolean gates painting only — `onErrand`
fires on every tap, pinned by `vehicleHud.test.ts:222`); bell names/orders
nothing (boolean port); 60–90s re-roll untouched; no new
asset/precache/dependency/framework/visible text; no registry/arbitration/
queue/input-routing files in the diff; `firePacer`/`iceCreamPacer` zero-line
diff including their undriven countdowns. Phase 4 traps verified: `paintErrand`
is first invoked after `errandButton` initialization (no TDZ fault), sibling
count pinned at 7, all positioning CSS in `index.html` only.

## Out of scope

Pre-existing; do not fix in this track:

- `firePacer.update` / `iceCreamPacer.update` are never called; their
  countdowns are dead surface the plan correctly identified and left alone.
- `audioEngine.ts` at 55.11% coverage is pre-existing; the new ding *schedule*
  is covered, its graph path rides the same uncovered voice code as every
  other sound.
- The >500kB chunk-size build warning is pre-existing and deferred in the spec.
- Bottom-row geometry already overflowed very narrow (<512px) viewports
  before this track shifted the vehicle row right; the spec's target is the
  tablet form factor.

## Debt

- **D1 (F1):** Run the Phase 4/5 manual pass on the physical iPad
  9th generation — playtest steps 1–8 in both orientations, 810px portrait
  clearance, pulse/press/ring composition, ding pleasantness and mute — and
  record results in `docs/playtest.md`.
  Issue: https://github.com/mansyar/tiny-town-explorer/issues/11

## Doc sync

`updated` — `product.md` (F5: deviation clause moved to town level),
`tech-stack.md` (post-fix precache 4,252.45 KiB; FR4 ring noted in the bell
bullet), `plan.md` (F6 pitch correction; Review fixes — Round 1 section).
`docs/playtest.md` unchanged by the fixes: its Phase 5 gate figures are the
pre-fix record, and the post-fix figures are in the plan's Review fixes
section and the Verification table above.

## History

| Round | Verdict | Critical | High | Medium | Low | Fixed |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | PASS WITH FINDINGS | 0 | 0 | 2 | 4 | 5 (F2–F6); F1 to debt D1 |
