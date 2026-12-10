# Specification: Parent Preferences & Calm-Motion Mode

**Track:** `20261210-parent-prefs-calm-motion`
**Type:** feature · **Priority:** high
**Roadmap:** covers RM-3 (persist parent-panel sound/helper preferences) and RM-4 (calm-motion mode)

## Summary

Today the parent's sound and helper-hand choices reset on every app launch — there is
**zero `localStorage` in `src/`**. Worse, sound has **two writers**: the parent panel
([`src/main.ts`](/D:/Projects/tiny-town-explorer/src/main.ts) maps panel `sfx` to
`audio.setMuted(!on)` + `hud?.setMuted(!on)`) and the vehicle HUD speaker button, which
bypasses the panel entirely. And there is **no calm-motion handling at all**: no
`prefers-reduced-motion` / `reducedMotion` / calm-mode matches anywhere, so flashes,
confetti, splashes, and camera/celebration motion cannot be softened for
motion-sensitive children.

This track adds **one versioned, on-device parent-preferences store** (sound, helper
hand, calm motion) that is the sole writer seam for every surface, survives sessions,
and fails safe to exactly today's shipped defaults. Calm mode is a persisted,
icons-only parent-panel toggle whose first-run default honors the OS
`prefers-reduced-motion` signal; when on, it gently damps light/particle/camera and
celebration motion **without changing any timing constant, hook, pacing, or
readability**.

The product pillars are unchanged: **zero visible text** (the parent panel stays
icons-only, `aria-label`s only), persistence is invisible and pressure-free for the
child, on-device only, and offline-first. The product explicitly lifts the old blanket
no-persistence rule for parent preferences.

## Requirements

### Functional Requirements

- **FR-1 — Versioned preferences store (sole writer seam).** A single versioned
  `localStorage` record holds the parent preferences: `sfx` (sound on/off), `helper`
  (helper hand on/off), and `calm` (calm-motion on/off). All reads/writes go through
  one small store module with an injectable storage seam (following the existing
  try/catch `sessionStorage` precedent in `src/main.ts`). Loading is total and safe:
  missing record, corrupt/truncated JSON, unknown fields, unknown/future version, or
  unavailable storage (private mode, quota, thrown exception) all fall back to
  defaults — **never throws, boot never blocks**. Defaults equal today's shipped
  behavior exactly: sound on, helper on, calm = OS `prefers-reduced-motion` when no
  saved choice exists.
- **FR-2 — Boot-time initial-state sync.** On boot, the stored preferences are applied
  to every surface before meaningful play: audio mute state, vehicle HUD mute
  icon/state, helper-hand enablement, parent-panel toggle visuals/`aria-pressed`, and
  calm-motion state. The known creation-order hazard (HUD controls are created
  *after* the parent panel in `src/main.ts`) must be handled so no surface disagrees
  with the store after boot.
- **FR-3 — Writer reconciliation.** Every writer writes through the store and every
  surface updates immediately, so panel, HUD, audio, and helper can never disagree:
  parent-panel `sfx` toggle, parent-panel `helper` toggle, the new parent-panel
  `calm` toggle, and the vehicle HUD speaker button (which today bypasses the panel
  and must now persist and sync the panel too). A reload retains the last saved state
  on all surfaces.
- **FR-4 — Calm-motion default rule.** Calm mode has a persisted parent choice. Until
  a choice is saved, the OS `prefers-reduced-motion` signal sets the effective calm
  state (including live OS changes while unsaved). Once the parent has saved a calm
  choice, that choice wins thereafter and live OS changes do not override it. The
  parent toggle can always turn calm on or off in-app.
- **FR-5 — Full gentle damping (timing untouched).** When calm is on: full-screen /
  celebration flash intensity and opacity are reduced; confetti, splash, and sparkle
  particle counts and speeds are reduced; camera follow/shake motion and celebration
  (sun) motion are softened. **Unchanged in calm mode:** every timing constant,
  scheduling hook, mission pacing, FX start/duration semantics, camera framing/targets,
  and the 48px mission-marker readability guarantees. Damping is achieved by scaling
  intensity/count/speed-style factors, never by altering schedules.
- **FR-6 — Zero visible text & child-invisible persistence.** No new visible text
  anywhere (child or parent surfaces). The parent panel gains a third toggle that is
  icons-only like the existing two (`PanelToggleId` `'helper' | 'sfx'` grows a
  `'calm'` member; `aria-label` only). Preferences are never shown to, prompted at, or
  gamified for the child: no dialogs, upsells, streaks, or child profiles; storage is
  on-device only with no network, analytics, or accounts.
- **FR-7 — Behavior lock otherwise.** No changes to gameplay, physics, FSM/input
  semantics, mission routing/pacing, town layout, audio content or its kid-safe volume
  cap (mute remains gain-to-zero), or boot/loading behavior. The only behavioral
  deltas are: choices persist, all surfaces agree, and calm mode damps motion as
  specified.

### Non-Functional Requirements

- **NFR-1 — Storage-failure safety.** Any storage exception, corrupt data, or
  unavailable API degrades to defaults with the app fully functional (same safety
  pattern as the existing install-hint `sessionStorage` try/catch).
- **NFR-2 — Schema forward/backward tolerance.** The record is versioned; unknown
  versions/fields are ignored or fall back safely rather than crashing. A newer
  build's record read by an older build (or vice versa) must never break boot.
- **NFR-3 — Offline & privacy.** `localStorage` only; no network calls, telemetry, or
  external storage. Precache manifest and boot path are otherwise unchanged (budgets
  remain report-only metrics).
- **NFR-4 — Shared-tablet sanity.** Preferences are device-level parent settings (no
  child profiles). Defaults with nothing saved reproduce today's behavior exactly, so
  a fresh install is indistinguishable from the current build.
- **NFR-5 — Testability.** The store takes injected storage/motion seams so tests never
  touch real `localStorage`; new logic is test-first per workflow Principle 8 and the
  new-code coverage gate (80%) applies, with the global baseline (93.81% statements at
  track start) not regressed.

## User Stories

- **Parent:** "I muted the sound for a quiet evening — tomorrow it should still be
  muted, and the speaker button in the car should agree with the panel."
- **Parent:** "My child is sensitive to flashing and fast motion — I want one calm
  setting in the parent panel that softens the town without slowing the game down."
- **Parent (first run, OS reduced-motion on):** "Calm should already be on because my
  device asks for it — and my own choice should win once I make one."

## Acceptance Criteria

- **AC-1** *(FR-1, NFR-1, NFR-2, NFR-5)* Store round-trips all three prefs; missing,
  corrupt, unknown-version, and throwing-storage loads all yield today's defaults
  without throwing. Covered by unit tests.
- **AC-2** *(FR-2, FR-3)* Boot sync: with saved prefs present, audio, HUD icon, helper
  enablement, panel toggles, and calm state all reflect the store after boot,
  including the HUD-created-after-panel ordering.
- **AC-3** *(FR-3)* Writer sync + retention: flipping any writer (panel sfx/helper/
  calm, HUD speaker) updates the store and every other surface immediately; a reload
  retains the saved state.
- **AC-4** *(FR-4)* Calm default rule: no saved choice + OS reduced-motion → calm on;
  live OS change applies only while unsaved; after a parent saves a choice it wins
  over later OS changes. Covered by unit tests.
- **AC-5** *(FR-5)* Calm damping evidence: calm-on vs calm-off render/metric evidence
  shows reduced flash/particle/camera motion, while a timing-constant audit shows no
  schedule/pacing changes and existing marker-readability tests stay green.
- **AC-6** *(FR-6)* Zero-visible-text audit: no new visible strings in child or parent
  surfaces; the calm toggle is icons-only with an `aria-label`, matching the existing
  panel pattern.
- **AC-7** *(FR-7, NFR-3)* Full gate green
  (`pnpm check && pnpm typecheck && pnpm test:coverage && pnpm build &&
  pnpm check:budgets`, budgets report-only) and review confirms no unintended
  behavior diff outside FR-1..FR-6.

## Edge Cases

- Safari private mode / quota: `localStorage` writes throw — caught, app runs on
  in-memory defaults for the session.
- Corrupt or truncated stored JSON (interrupted write): parse failure → defaults.
- Record written by a newer build (future version/fields) read by this build: ignore
  unknown data, fall back safely, never crash.
- Child taps the HUD speaker: by design (all-writers-persist) this persists; the
  parent panel reflects it immediately and can flip it back.
- OS reduced-motion toggles mid-session: applies only until the parent saves a choice.
- Multiple tabs: last writer wins; cross-tab `storage`-event sync is out of scope.
- Shared family tablet: one device-level pref set; no per-child profiles (per pillar:
  nothing remembered may create pressure or comparison for the child).

## Dependencies

None. This track covers roadmap RM-3 and RM-4 directly; no other track must land
first. Known code seams (verified at track creation):

- `src/game/hud/parentPanelTypes.ts` — `PanelToggleId = 'helper' | 'sfx'`
- `src/game/hud/parentPanel.ts` — `TOGGLE_ICONS`, `setToggle`, `onToggle(id, on)`
- `src/game/hud/vehicleHud.ts` — independent `muted` flag + `onMute` (second writer)
- `src/game/audio/audioEngine.ts` — `muted` defaults false; `setMuted`/`isMuted`
- `src/game/input/inputRouting.ts` — `setHelperEnabled` → `hand.setEnabled`
- `src/game/feedback/abilityFx.ts`, `pondSplash.ts`; `src/game/mission/fireFx.ts`,
  `parkLitterFx.ts`, `puppyFx.ts`, `sunFx.ts`, `missionCelebration.ts`;
  `src/game/camera.ts` — calm damping targets
- `src/main.ts` — boot wiring; existing `sessionStorage` try/catch precedent

## Assumptions

- Defaults with nothing saved exactly equal today's shipped behavior (sound on,
  helper on, motion normal unless the OS requests reduced motion).
- Device-level prefs only; no child profiles, accounts, cloud sync, or cross-tab sync.
- The vehicle HUD speaker remains a full writer (persists + syncs), per the approved
  all-writers reconciliation — the parent panel is the authority surface to undo it.
- Physical iPad verification is out of scope per the workflow manual-verification
  exception; owner look at PR media/pull request is the merge bar for this track.

## Out of Scope

- Persisting anything else (progress, missions completed, child data) — parent
  preferences only.
- Session variety / dressing rotation (RM-6), diagnostics (RM-9), bundle/asset slimming
  (RM-7/RM-8), `missionWiring.ts` decomposition, and roadmap bookkeeping beyond closing
  RM-3/RM-4 at completion.
- A music toggle (product: no music toggle), parent-panel word labels, or any visible
  text anywhere.
- Changing default behavior, timing constants, mission pacing, or marker readability.
