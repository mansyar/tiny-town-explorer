# Track: Parent Preferences & Calm-Motion Mode

**ID:** `20261210-parent-prefs-calm-motion` · **Type:** feature · **Priority:** high
**Branch:** `feat/20261210-parent-prefs-calm-motion` → base `main`
**Roadmap:** RM-3 (persist parent-panel sound/helper preferences), RM-4 (calm-motion mode)

## Documents

- [Specification](./spec.md) — what/why, FR-1..FR-7, AC-1..AC-7
- [Implementation Plan](./plan.md) — phases, tasks, touches, verification
- [Metadata](./metadata.json)

## Overview

One versioned on-device parent-preferences store (sound, helper hand, calm motion)
as the sole writer seam for the parent panel and the vehicle HUD speaker, applied at
boot with failure-safe defaults. Calm mode adds an icons-only parent toggle (OS
`prefers-reduced-motion` sets the first-run default; a saved parent choice wins) and
gently damps flashes, confetti/splash particles, and camera/celebration motion
without changing any timing, pacing, or gameplay. Zero visible text preserved.

## Current Status

- Phase 1 — Preferences store & boot sync: pending
- Phase 2 — Panel calm toggle & writer reconciliation: pending
- Phase 3 — Calm damping in FX & camera: pending
- Phase 4 — Integrated verification & audits: pending

## Links

- [Project Index](../../index.md)
- [Tracks Registry](../../tracks.md)
- [Roadmap](../../roadmap.md)
