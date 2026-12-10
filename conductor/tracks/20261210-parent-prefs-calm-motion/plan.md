# Implementation Plan: Parent Preferences & Calm-Motion Mode

**Track:** `20261210-parent-prefs-calm-motion`
**Spec:** [spec.md](./spec.md) · **Metadata:** [metadata.json](./metadata.json)

## Overview

Four independently verifiable phases: (1) the versioned preferences store and
boot-time sync of saved sound/helper state, (2) the icons-only calm toggle in the
parent panel plus full writer reconciliation (panel + HUD speaker write through the
store), (3) calm-motion damping across FX and camera with timing constants untouched,
and (4) integrated verification, audits, and the owner-look evidence packet.

**Standard gate (every phase):**
`pnpm check && pnpm typecheck && pnpm test:coverage && pnpm build && pnpm check:budgets`
(budgets report-only). Test-first for new logic per workflow Principle 8; new-code
coverage gate 80%.

## Progress Tracker

| Phase | Title | Status |
|-------|-------|--------|
| 1 | Preferences store & boot sync | completed |
| 2 | Panel calm toggle & writer reconciliation | completed |
| 3 | Calm damping in FX & camera | completed |
| 4 | Integrated verification & audits | completed |

| Task | Title | Phase | Status |
|------|-------|-------|--------|
| P1.T1 | Versioned store module (no UI) | 1 | completed |
| P1.T2 | Store tests: round-trip & failure fallbacks | 1 | completed |
| P1.T3 | Boot sync of saved sound/helper to all surfaces | 1 | completed |
| P2.T1 | Icons-only calm toggle in parent panel | 2 | completed |
| P2.T2 | All writers persist + sync through the store | 2 | completed |
| P2.T3 | Panel/HUD sync tests | 2 | completed |
| P3.T1 | Plumb calm state to coordinator | 3 | completed |
| P3.T2 | Damp FX: flashes, confetti, splashes, sparkles | 3 | completed |
| P3.T3 | Damp camera follow/shake & celebration motion | 3 | completed |
| P3.T4 | Damping tests & timing-invariance checks | 3 | completed |
| P4.T1 | Integrated gate, audits (zero-text, timing diff) | 4 | completed |
| P4.T2 | Evidence packet & final track report | 4 | completed |

## Phase 1: Preferences Store & Boot Sync

- **Goal:** A versioned, failure-safe parent-preferences store exists as the single
  seam, and saved sound/helper choices are applied to audio, HUD, helper, and panel
  on boot — handling the HUD-created-after-panel ordering.
- **Depends on:** none
- **Covers:** FR-1, FR-2, FR-7 (AC-1, AC-2)
- **Touches:**
  - `src/game/hud/parentPreferences.ts` (new)
  - `src/game/hud/parentPreferences.test.ts` (new)
  - `src/main.ts`
  - `src/game/hud/vehicleHud.ts` (initial-state sync seam only)
- **Verification:** full gate; store unit tests prove round-trip + missing/corrupt/
  unknown-version/throwing-storage defaults (AC-1); boot-sync test/evidence shows
  saved muted/helper reflected on all surfaces (AC-2).
- **Status:** completed — gate green 2026-12-10 (check, typecheck, coverage 93.79% lines, build, budgets report-only).

### Tasks

- **P1.T1 — Versioned store module (no UI)** (covers FR-1)
  - Schema `v1`: `{ sfx, helper, calm }` plus version marker; pure load/save over an
    injected storage adapter; defaults = today's behavior (sfx on, helper on,
    calm unresolved until Phase 2's OS rule — store raw saved choice vs none).
  - Sub-task: storage adapter wraps real `localStorage` in try/catch (precedent:
    install-hint `sessionStorage` in `src/main.ts`); every failure path returns
    defaults in memory.
- **P1.T2 — Store tests** (covers FR-1, NFR-1, NFR-2, NFR-5)
  - Round-trip all fields; missing/corrupt/truncated JSON, unknown version, unknown
    fields, and throwing get/set all fall back without throwing.
- **P1.T3 — Boot sync** (covers FR-2)
  - Load prefs in boot; apply `sfx` to audio + HUD icon and `helper` to input routing
    after both panel and HUD exist (or sync HUD on creation); push initial states
    into panel toggles via `setToggle`.

## Phase 2: Panel Calm Toggle & Writer Reconciliation

- **Goal:** The parent panel gains an icons-only calm toggle, and every writer —
  panel sfx/helper/calm and the vehicle HUD speaker — persists through the store and
  updates all surfaces immediately.
- **Depends on:** Phase 1
- **Covers:** FR-3, FR-4, FR-6 (AC-3, AC-4, AC-6 panel surface)
- **Touches:**
  - `src/game/hud/parentPanelTypes.ts`
  - `src/game/hud/parentPanel.ts`
  - `src/game/hud/parentPanel.test.ts` (new or extend existing)
  - `src/game/hud/vehicleHud.ts`
  - `src/game/hud/parentPreferences.ts`
  - `src/main.ts`
- **Verification:** full gate; tests prove any writer flip updates store + panel +
  HUD + audio/helper and survives reload semantics (AC-3); calm-default tests prove
  the FR-4 rule (AC-4); panel DOM evidence shows icons-only third toggle (AC-6).
- **Status:** completed — gate green 2026-12-10 (973 tests). `vehicleHud.ts` needed
  no change: its `setMuted` sync seam already existed from Phase 1's touch scope.

### Tasks

- **P2.T1 — Icons-only calm toggle** (covers FR-6, FR-4)
  - Extend `PanelToggleId` with `'calm'`; add toggle icon to `TOGGLE_ICONS` in the
    panel's existing SVG style; `aria-label` only, zero visible text.
- **P2.T2 — Writer reconciliation** (covers FR-3, FR-4)
  - Panel `onToggle` and HUD `onMute` both write through the store; sfx flips sync
    audio + HUD icon + panel state; helper flips sync routing + panel; calm flips
    persist the saved choice (ending OS-default governance per FR-4).
  - Sub-task: while no calm choice is saved, effective calm follows
    `prefers-reduced-motion` (including live `change` events); after first save, the
    saved choice wins.
- **P2.T3 — Panel/HUD sync tests** (covers FR-3, FR-4, AC-3, AC-4)
  - jsdom-level tests with injected fake storage + fake matchMedia: flip each writer,
    assert all surfaces + persisted record; OS-default vs saved-wins cases.

## Phase 3: Calm Damping in FX & Camera

- **Goal:** When calm is on, flashes, confetti/splash/sparkle particles, camera
  follow/shake, and celebration motion are gently damped — with every timing
  constant, hook, pacing value, and marker-readability guarantee unchanged.
- **Depends on:** Phase 2 (calm state exists and is owner-flippable for evidence)
- **Covers:** FR-5 (AC-5); FR-4 effective-state plumbing
- **Touches:**
  - `src/game/game.ts` (calm-state seam only)
  - `src/game/feedback/abilityFx.ts`, `src/game/feedback/pondSplash.ts`
  - `src/game/mission/fireFx.ts`, `src/game/mission/parkLitterFx.ts`,
    `src/game/mission/puppyFx.ts`, `src/game/mission/sunFx.ts`,
    `src/game/mission/missionCelebration.ts`
  - `src/game/camera.ts`
  - matching `*.test.ts` files beside the above
- **Verification:** full gate; calm on/off unit assertions on damping factors and
  particle counts; timing-constant diff audit (no schedule values changed);
  existing mission-marker tests green (AC-5).
- **Status:** completed

### Tasks

- **P3.T1 — Plumb calm state** (covers FR-5, FR-4)
  - Coordinator exposes the effective calm state (saved pref or OS default) to FX
    and camera seams at construction + on toggle; default off-path behavior identical
    to today when calm is off.
- **P3.T2 — Damp FX** (covers FR-5)
  - Scale flash intensity/opacity, confetti/splash/sparkle counts and speeds by calm
    factors in the listed FX modules; durations/start times untouched.
- **P3.T3 — Damp camera & celebration** (covers FR-5)
  - Soften camera follow smoothing/shake response and sun/celebration motion in
    `camera.ts` / `sunFx.ts`; framing targets unchanged.
- **P3.T4 — Damping tests** (covers FR-5, AC-5)
  - Assert calm factors applied (counts/intensity/camera response) and timing
    constants byte-identical between modes.

**Phase 3 notes (deviations, all preserving spec contracts):**

- No camera shake exists in `src/` (verified by grep); the camera seam is
  follow-smoothing only (`CameraRig.setCalm`, 0.35s → 0.9s time constant; framing
  constants untouched). Applied by `main.ts` from the rig it owns — the `GameCamera`
  port is unchanged because strict test doubles pin its member set.
- `pondSplash.ts` is the pond-entry watcher only; the splash visual it triggers
  lives in `abilityFx`, which is damped, so no edit was needed there.
- `missionCelebration.ts` is recipe/latch data only; damping lands in the
  confetti/sparkle/sun bursts it triggers.
- `puppyFx.ts` is a static mesh (no motion helpers) — nothing to damp.
- Litter fields are rebuilt per round, so calm is re-applied at creation through an
  optional `calmEnabled` dep on `MissionWiringDeps` (the one touch outside the
  plan's list).
- `main.ts` fans effective calm out through one `applyCalm` used at boot, on
  toggle, and on OS change (no new visible surface).
- Fire: flame size/opacity/readability unchanged; only flicker amplitude (×0.3)
  and smoke opacity (×0.5, 3 of 5 puffs) damp.

## Phase 4: Integrated Verification & Audits

- **Goal:** Prove the whole track end-to-end: full gate, zero-visible-text audit,
  timing-diff audit, reload-retention evidence, and the owner-look packet (calm
  on/off frames + panel screenshot) for the PR.
- **Depends on:** Phase 3
- **Covers:** FR-6, FR-7 (AC-6, AC-7)
- **Touches:**
  - `conductor/tracks/20261210-parent-prefs-calm-motion/verification/**`
  - fixes confined to Phases 1–3 touch lists if audits find issues
- **Verification:** full gate on final tree; audits recorded in
  `verification/integrated.md`; PR media packet attached at PR time (owner look is
  the merge bar).
- **Status:** completed

### Tasks

- **P4.T1 — Integrated gate & audits** (covers FR-6, FR-7, AC-6, AC-7)
  - Full gate; grep/diff audit for new visible strings; timing-constant diff audit
    vs base; confirm precache/boot unchanged apart from intended code.
- **P4.T2 — Evidence packet & report** (covers FR-6, FR-7)
  - Calm on/off render evidence + parent-panel screenshot (icons-only proof);
    reload-retention walkthrough; costs report (`check:budgets`, report-only);
    write `verification/integrated.md` with per-AC verdicts.
