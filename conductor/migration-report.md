# Conductor Migration Report

- **Date:** 2026-12-10T14:19:43+11:00
- **From:** Conductor 1.x
- **To:** Conductor 2.0
- **Mode:** Upgrade in place

## Context

- **Preserved:** `product.md`, `tech-stack.md`, `product-guidelines.md`
- **Regenerated:** `workflow.md` with Workflow Config and Verification Strategy
  (coverage gate 80 / new-code; phase gate combines test + coverage in a single
  `pnpm test:coverage` run; PR media `always`, watch CI on, merge method
  `merge`; review default policy)
- **Index:** merged in place; `<!-- conductor-version: 2 -->` marker and a
  Roadmap section added; all existing links preserved
- **Scaffolding:** `tracks.md` preserved (existing registry kept),
  `tracks/.gitkeep` created, `roadmap.md` created from the conductor-roadmap
  template, `.conductor/` added to `.gitignore`
- **Agents:** T3 Code host — phase/reviewer run via native `delegate_task`, no
  local `.opencode/agents/` files installed (project does not use standalone
  OpenCode). Routing validated against T3 `orchestrator_capabilities`:
  `agents.phase: "opencode:opencode-go/muse-ember-1.1-free"`,
  `agents.reviewer: "inherit"`. OpenCode-provider goal guard verified present
  at `~/.config/opencode/plugins/conductor-goal-guard.js`. Control-tower
  policy enabled in `workflow.md` (`enabled: true`, max 3, queue); activation
  of this thread as tower was requested by the user immediately after the
  setup commit (conductor-roadmap initiation, separate follow-up). T3 project scripts synced (Dev/Test/Lint/Build); that is T3-side
  state, not committed to this repo.

## Tracks

No active tracks exist: `conductor/tracks/` held no track directories at
migration time, so there was no `tracks/*/metadata.json` to migrate. All
16 tracks below live in `conductor/archive/` with v1-era metadata/spec/plan
and were left untouched as historical record. Their archived `metadata.json`
files still carry stale v1 `status` values (`new` ×14, `complete` ×1,
`completed` ×1) — not repaired during this upgrade.

| Track | Status | Missing metadata | Plan v2 | Spec v2 | Recommended action |
| --- | --- | --- | --- | --- | --- |
| `async-intent-arbitration_20260925` | archived | v2 fields | no | no | Keep as historical |
| `child-initiated-errands_20260926` | archived | v2 fields | no | no | Keep as historical |
| `game-controller-extraction_20260924` | archived | v2 fields | no | no | Keep as historical |
| `ice-cream-delivery_20260922` | archived | v2 fields | no | no | Keep as historical |
| `instant-vehicle-switch_20260926` | archived | v2 fields | no | no | Keep as historical |
| `light-wandering-traffic_20260923` | archived | v2 fields | no | no | Keep as historical |
| `living-town-expansion_20260925` | archived | v2 fields | no | no | Keep as historical |
| `mission-framework-consolidation_20260922` | archived | v2 fields | no | no | Keep as historical |
| `mission-stack-cleanup_20260924` | archived | v2 fields | no | no | Keep as historical |
| `park-cleanup-lost-puppy_20260922` | archived | v2 fields | no | no | Keep as historical |
| `parked-cars_20260922` | archived | v2 fields | no | no | Keep as historical |
| `render-budget-recovery_20260925` | archived | v2 fields | no | no | Keep as historical |
| `resilient-progressive-boot_20260925` | archived | v2 fields | no | no | Keep as historical |
| `same-side-traffic-clearance_20260924` | archived | v2 fields | no | no | Keep as historical |
| `second-district_20260923` | archived | v2 fields | no | no | Keep as historical |
| `v1-playtest-slice_20260921` | archived | v2 fields | no | no | Keep as historical |

## Open Questions & Assumptions

- None. All context and policy questions were answered during setup:
  upgrade in place (not fresh start); workflow mode Default; coverage gate
  80 / new-code; verification depth combined test + coverage (single run, no
  duplication); PR media always; watch CI after PR; merge commits; default
  review policy; T3 subagent routing phase pinned to
  `opencode:opencode-go/muse-ember-1.1-free` with reviewer `inherit`;
  control-tower policy enabled (not activated); T3 project scripts synced.

## Limits

- Legacy tracks are blocked by `conductor-implement`, `conductor-review`, and
  phase revert until they are recreated or manually repaired.
- Old specs and plans were not rewritten automatically.
- When a track is repaired, remove `legacy: true` from its metadata and update
  the spec/plan to the v2 contract.
- The pre-migration directory is backed up at
  `.conductor/backups/conductor-v1-20261210-141601/` (local only, gitignored).
- v2 runs sequentially in the current worktree and creates no worktrees. If
  `.conductor/worktrees/` exists, run `git worktree prune` and delete the
  directory manually after confirming the entries are no longer needed.
