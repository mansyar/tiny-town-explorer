# Integrated Verification — Parent Preferences & Calm-Motion Mode

- **Track:** `20261210-parent-prefs-calm-motion`
- **Phase:** Integrated (all phases on the final tree)
- **Date:** `2026-12-10`
- **Branch:** `feat/20261210-parent-prefs-calm-motion`
- **Base commit:** `bf2fe9f110ff4bd704a94fc9ba635ae47d5f88a1` (track base on main)
- **Head commit:** `39d5d75` (phase-3 commit; this file and the evidence PNGs are added on top)
- **Result:** `verified`

## Commands

| Layer | Command | Exit | Summary |
| --- | --- | --- | --- |
| lint/format | `pnpm check` | 0 | Biome clean, 193 files |
| typecheck | `pnpm typecheck` | 0 | `tsc --noEmit` clean |
| unit + coverage | `pnpm test:coverage` | 0 | 75 files, 988 tests passed; overall 93.86% statements / 89.78% branches / 93.10% functions / 93.81% lines |
| build | `pnpm build` | 0 | PWA precache 50 entries, 4287.42 KiB |
| budgets (report-only) | `pnpm check:budgets` | 0 | dist-total 4306.19 KiB; precache 50 entries / 4287.90 KiB — reported, not gated (NFR-1) |
| full gate | `pnpm check && pnpm typecheck && pnpm test:coverage && pnpm build && pnpm check:budgets` | 0 | Run per phase (Phases 1–3 commits `70cd809`, `9b316e1`, `39d5d75`) and again on the final tree; coverage exit re-confirmed explicitly (`coverage-exit=0`, 988 tests) |

## Acceptance criteria

| ID | Criterion | Evidence | Status |
| --- | --- | --- | --- |
| AC-1 | Store: versioned load/save, corrupt inputs fall back to defaults, one writer seam | `parentPreferences.test.ts` (defaults incl. OS calm, corrupt/wrong-version/wrong-type fallbacks, throwing storage, round-trip, no-pin on unrelated save); store is the only `tiny-town:parent-preferences` writer (grep-clean outside the module) | Met |
| AC-2 | Boot sync: saved sound/helper/calm reach audio, game, panel and HUD (incl. HUD-created-after-panel) | `main.ts` boot wiring: audio muted from saved sfx before unlock, helper applied to game, panel painted, `hudControls.setMuted(!saved.sfx)` at HUD creation beside the `setActive`/`setErrandAvailable` creation-sync precedent | Met |
| AC-3 | Writers reconciled: panel toggles and HUD speaker are the same state | `parentPanel.test.ts` (three toggles, click emit + paint, external `setToggle` sync proven by click-after-set); `vehicleHud.test.ts` mute press + `setMuted` sync; `main.ts` routes every writer through `preferences.update` then pushes settled state to all surfaces. Browser: panel calm toggle click persisted `{"version":1,"sfx":true,"helper":true,"calm":false}` and repainted `is-off`/`aria-pressed` live | Met |
| AC-4 | Calm rule: OS default first run, saved wins after, live OS-follow only while unset | Store `savedCalm()` + `resolveParentPreferences`; `main.ts` reduced-motion `change` listener repaints/applies only while `savedCalm() === null`; covered by store tests | Met |
| AC-5 | Damping: calm shrinks/slows/dims flash, confetti/splash/sparkle, camera, sun; schedules and framing unchanged | New calm describe blocks in `abilityFx.test.ts`, `sunFx.test.ts`, `fireFx.test.ts`, `parkLitterFx.test.ts`, `camera.test.ts`, plus seam test in `game.test.ts` (calm burst shows fewer bits via `Game.setCalmEnabled`); all pre-existing timing pins pass unmodified; timing audit below | Met (unit evidence; live burst frames not capturable headlessly — see Notes) |
| AC-6 | Zero visible text anywhere new | Diff audit below; `parentPanel.test.ts` asserts `textContent` empty on every toggle and the whole panel; browser panel screenshot shows icons only | Met |
| AC-7 | Full gate green; no gameplay/physics/FSM/input changes beyond FRs | Gate table above; branch diff vs base touches only the store, panel, HUD wiring in `main.ts`, the `game.ts` calm seam, FX/camera damping seams, `missionWiring` calm dep, and tests | Met |

## Audits

### Zero-visible-text audit (AC-6)

`git diff bf2fe9f..HEAD -- src/` searched for added `textContent`/`innerText`/`innerHTML` writes and added label surfaces:

- Only `textContent` hits are test assertions proving emptiness (`expect(button.textContent?.trim()).toBe('')`, panel-wide equivalent).
- Only added label surface is `button.setAttribute('aria-label', TOGGLE_LABELS[id])` with the calm label `'calm motion on or off'` (aria only, never rendered).
- Browser evidence: `verification/phase-4-parent-panel-calm-on.png` — speaker, hand and waves icons in a row, close `×`, no visible text anywhere.

### Timing-constant audit (AC-5)

Changed src (non-test) lines mentioning timing constants vs base:

- No timing constant value changed: `BURST_SECONDS`, `FLASH_SECONDS`, `SUN_SECONDS`, `SMOKE_SECONDS`, `FIELD_BOUNCE_SECONDS` appear only as unchanged references (smoke cycle and sun turn now pass `calm` through; durations identical).
- `FOLLOW_TIME_CONSTANT` (0.35) is retained as the lively value; calm swaps the easing rate to new `CALM_FOLLOW_TIME_CONSTANT = 0.9` — follow *speed*, not schedule or framing (`CAR_VIEW_SHARE`/`VIEW_HEIGHT` untouched; camera tests pin framing + centring under calm).
- New constants are amplitude/count shares only: `CALM_BURST_COUNT_SHARE 0.45`, `CALM_BURST_SPEED_SHARE 0.55`, `CALM_BURST_LIFT_SHARE 0.6`, `CALM_BURST_OPACITY_SHARE 0.55`, `CALM_FLASH_OPACITY_SHARE 0.35`, `CALM_FLAME_FLICKER_SHARE 0.3`, `CALM_SMOKE_OPACITY_SHARE 0.5`, `CALM_SMOKE_COUNT 3`, `CALM_LITTER_BOUNCE_SHARE 0.3`, `CALM_SUN_OVERSHOOT 0.02`, `CALM_SUN_OPACITY_SHARE 0.6`, `CALM_SUN_TURN_SHARE 0.3`, `PARENT_PREFERENCES_KEY`, `PARENT_PREFERENCES_VERSION`.

## Evidence

- `verification/phase-4-parent-panel-calm-on.png` — parent panel open (hold-to-open gear), calm toggle on: three icons only (sound, helper hand, calm waves), zero visible text. Captured live from the dev build in a real browser.
- `verification/phase-4-parent-panel-calm-off.png` — same panel after toggling calm off: waves icon dimmed (`is-off`), persisted record `{"version":1,"sfx":true,"helper":true,"calm":false}` verified in-page immediately after capture.
- `verification/phase-4-spawn-calm-off.png` / `verification/phase-4-spawn-calm-on.png` — spawn framing with calm off (fresh profile) and calm on (stored pref): identical framing by design (FR-5 forbids framing changes); traffic positions differ (live town).
- Live burst frames: attempted via the HUD ability button in-browser (calm off and on); no burst was visible in either capture (ability use at spawn does not produce a capturable 0.7s burst through this route). Damping counts/opacity/schedules are pinned by the unit tests listed under AC-5 instead — same approach as the fidelity-pass-1 phase-4 marker frames.
- Boot fallback observed live: a seeded unknown-version record (`version:2`) was ignored and OS/default state applied, exactly per FR-1; the first real save rewrote a clean `version:1` record.

## Deviations

- `src/game/mission/missionWiring.ts`: optional `calmEnabled` dep re-applies calm to each round's rebuilt litter field (one touch outside the Phase 3 list; without it a later park round would silently lose calm).
- `src/main.ts`: one `applyCalm` fan-out (game seam + camera rig + panel paint) shared by boot, toggle and OS-change paths; camera calm is applied from the rig `main.ts` owns, so the `GameCamera` port is unchanged (strict test doubles pin its members).
- No-edit surfaces verified by reading: `pondSplash.ts` (watcher only; its spray visual is the damped `abilityFx` burst), `missionCelebration.ts` (recipe/latch data; damping lands in the bursts it triggers), `puppyFx.ts` (static mesh), camera shake (none exists in `src/` — follow-smoothing is the only camera seam).

## Notes

- Owner look (panel icons, calm feel in live play, physical-device pass) remains the owner's merge gate per the PR protocol; not claimed here.
- Budgets stayed report-only throughout (precache 50 entries at every phase gate; dist-total 4306.19 KiB final vs 4304.92 KiB at track start).
- Test count grew 973 (Phase 2 gate) → 988 final with zero pre-existing assertions weakened.
