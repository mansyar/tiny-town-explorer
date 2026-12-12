# Project Workflow

## Guiding Principles

1. **The plan is the source of truth.** Every phase, task, result, checkpoint,
   and evidence link lives in `plan.md`.
2. **The tech stack is deliberate.** A change to the stack is recorded in
   `tech-stack.md` before the implementation depends on it.
3. **Verification is agent-executed.** The phase subagent runs the configured
   checks and writes evidence. The user is not asked to manually verify routine
   work.
4. **Evidence over assertion.** A phase is complete only when the configured
   checks pass and the evidence file exists.
5. **No silent debt.** A finding is fixed, explicitly accepted with a reason, or
   tracked as an issue. It is never quietly ignored.
6. **Stay inside the phase contract.** `Touches` defines the expected blast
   radius. A required deviation is allowed, recorded, and reviewed.
7. **Non-interactive and CI-aware.** Prefer commands that terminate. Use
   `CI=true` for watch-mode tools where the ecosystem supports it.
8. **Scoped test-first.** Logic-bearing code (game rules, pathfinding, FSM,
   input/intent resolution, mission pacing, audio scheduling) is written
   test-first. Visual, scene-setup, asset-loading, and UI-glue code is exempt
   from red/green discipline and verified through build/inspection evidence.
9. **Fidelity first, budgets are reports.** Build the richest version first;
   triangle, draw-call, precache, and bundle figures are recorded metrics,
   never phase gates. Optimization is a later, deliberate track — do not
   trade quality for size or frame budget unless the spec says so.

## Workflow Config

```yaml
project:
  type: "web app (offline-first PWA game)"
  languages: ["TypeScript"]
commands:
  setup: "corepack enable && pnpm install"
  dev: "pnpm dev"
  test: "pnpm test"
  coverage: "pnpm test:coverage"
  lint: "pnpm check"
  format: "pnpm check:fix"
  typecheck: "pnpm typecheck"
  build: "pnpm build"
  verify_phase: "pnpm check && pnpm typecheck && pnpm test:coverage && pnpm build"
coverage:
  gate: 80
  scope: "new-code"
verification:
  layers: ["static", "unit"]
  retry: 2
  manual_exceptions: ["physical iPad verification (touch, layout — older-device performance pass deferred to the optimization era)"]
git:
  base_branch: "main"
  fetch: true
  commit_style: "conventional"
  task_commits: true
  phase_squash: true
review:
  strict: false
  issues:
    enabled: true
    auto_create: false
    min_severity: "medium"
    group_low: true
    labels: ["tech-debt", "conductor"]
pr:
  enabled: true
  tool: "gh"
  base: "main"
  media: "always"
  watch_ci: true
  watch_timeout_minutes: 15
  merge_method: "merge"
agents:
  phase: "opencode:opencode-go/muse-ember-1.1-free"
  reviewer: "inherit"
tower:
  enabled: true
  impl_model: "inherit"
  max_parallel: 3
  report_mode: "queue"
```

## Development Commands

### Setup

```bash
corepack enable && pnpm install
```

### Daily Development

```bash
# Start the app
pnpm dev

# Run tests (targeted / task-level checks)
pnpm test

# Run tests with coverage (phase gate — subsumes the plain test run)
pnpm test:coverage

# Lint
pnpm check

# Format / autofix
pnpm check:fix

# Typecheck
pnpm typecheck

# Build (typecheck + Vite production build, precache manifest reported)
pnpm build
```

### Before Committing

```bash
pnpm check && pnpm typecheck && pnpm test:coverage && pnpm build
```

Test and coverage are combined into a single `vitest run --coverage` at phase
gates — do not run the plain test suite and the coverage suite back-to-back.
The plain `pnpm test` remains for targeted, task-level checks during a phase.

## Phase & Task Workflow

Implementation is executed one phase at a time by a phase subagent. The primary
agent owns `plan.md`, `metadata.json`, the registry, and review artifacts.

### Task Lifecycle

1. Read the phase contract in `plan.md`, the relevant requirements in `spec.md`,
   and the applicable style guides.
2. Work through the phase's tasks in order.
3. Logic-bearing tasks are test-first: write or update the failing test before
   the implementation. Visual, scene, asset, and UI-glue tasks are exempt from
   red/green discipline; add or update tests alongside the behavior change
   where a testable seam exists, otherwise capture build/inspection evidence.
4. Implement the smallest change that satisfies the task.
5. Run the targeted checks for the task.
6. Commit the task with a conventional commit message.
7. Report the task's status and commit SHA to the primary agent.

The subagent does **not** edit `plan.md`. The primary marks tasks complete after
it accepts the phase.

### Deviations

- If the phase goal requires a file outside `Touches`, make the smallest
  necessary change and record it in the report under `deviations`.
- If the work requires a product or design decision, stop and report `blocked`.
- Do not silently expand scope, add a dependency, or migrate unrelated code.

### Phase Completion

1. Run the phase's `Verification` command exactly as written in `plan.md`.
2. Run `verify_phase` when it is configured and different from the phase command.
3. Write the evidence file using the configured evidence path.
4. Return the structured report to the primary agent.
5. Do not merge, rebase, reset, push, open a PR, or edit Conductor state files.

## Verification Strategy

### Layers

- **Static:** Biome lint/format check (`pnpm check`), TypeScript typecheck
  (`pnpm typecheck`), production build (`pnpm build`)
- **Unit:** Vitest suite. At phase gates the suite runs once, combined with
  coverage (`pnpm test:coverage`); during tasks, targeted `pnpm test` runs
  cover the touched modules.

There is no backend, database, HTTP API, or integration/E2E harness in this
project, so contract/integration/E2E layers do not apply. Rolling visual,
audio, and touch feel on a physical iPad remains a human-only check (below).

### Commands

| Layer | Command | Required |
| --- | --- | --- |
| static | `pnpm check && pnpm typecheck && pnpm build` | yes |
| unit | `pnpm test:coverage` (combined test + coverage, single run) | yes |
| integration | n/a — no backend/services | no |
| e2e | n/a — no E2E harness | no |

### Services and Fixtures

- **Services:** none (static PWA; Vite dev server only)
- **Containers:** none
- **Database:** none (client-side state only)
- **Fixtures/seed data:** tracked assets under `src/assets/kits/`; measure with
  `pnpm assets:measure` when asset weight changes
- **Environment variables:** none required
- **Start/stop commands:** `pnpm dev` (HMR dev server), `pnpm preview` (built
  output preview)

### Pass Criteria

- Every required command exits `0`.
- The coverage gate is met for the configured scope (new/touched logic code).
- Every acceptance criterion has a test or a documented evidence artifact.
- No new Critical or High review findings remain.

### Evidence

Write a report to:

```text
conductor/tracks/<track-id>/verification/phase-<n>.md
```

Include: title; track, phase, date, branch, base and head commits; result
(`verified`, `failed`, `blocked`, or `partial`); a commands table (layer,
command, exit, summary); an acceptance-criteria table (ID, criterion, evidence,
status); evidence paths; deviations; and notes. Put binaries, screenshots, and
large reports under `.conductor/evidence/`; that directory is gitignored. The
report itself is committed with the track.

### Fallback Ladder

1. Run the full configured layer.
2. If the coverage run times out in default workers (a known environmental
   flake, documented in `docs/playtest.md`), rerun capped:
   `pnpm exec vitest run --coverage --maxWorkers=4 --testTimeout=20000` and
   record the capped rerun as a deviation in the evidence.
3. If a check still cannot run, run the narrowest reliable subset and mark the
   phase `partial` with the reason.
4. Stop and ask the user (via the question tool) only for credentials, hardware, or an external
   approval.

### Retry Policy

- A failed check may be fixed and re-run at most **2** times.
- If it still fails, report `failed` with the command and output.
- Never mark a phase `verified` when a required check did not run.

### Human-Only Exceptions

- Physical iPad verification on the iPad 9th-gen floor device: touch targets,
  layout/safe-area behavior, Safari rendering, and performance feel (tracked
  in issue #11). The agent records what was verified indirectly (build,
  precache, headless/media evidence) and lists the device pass explicitly.

## Quality Gates

Before a phase is accepted:

- [ ] Required tests pass
- [ ] Coverage gate is met for the configured scope (≥80% on new/touched
      logic-bearing code; rendering/scene/asset code is exempt by scope)
- [ ] Lint and format checks pass
- [ ] Typecheck passes
- [ ] Build passes (precache manifest covers the new/changed assets)
- [ ] Code follows the applicable `conductor/code_styleguides/`
- [ ] No secrets, credentials, or PII are introduced
- [ ] Public behavior is documented when it changed
- [ ] Evidence is written and linked in `plan.md`

## Commit Guidelines

### Message Format

```text
<type>(<scope>): <description>

[optional body]

[optional footer]
```

### Types

- `feat`: new feature
- `fix`: bug fix
- `docs`: documentation only
- `style`: formatting
- `refactor`: behavior-preserving change
- `test`: tests only
- `chore`: maintenance

### Examples

```bash
git commit -m "feat(hud): add pause button for car direction"
git commit -m "fix(audio): correct tile-arrival chime scheduling"
git commit -m "test(world): cover block-face pick resolution"
```

Task-level commits are made by the phase subagent. The primary squashes them
into one phase commit on acceptance, unless a foreign commit landed in the range.
The plan update is a separate state commit.

## Definition of Done

A track is complete when:

1. Every phase is `verified` with a checkpoint and evidence.
2. The integrated verification on the track branch passes.
3. Review is `PASS`, or every finding is fixed, accepted with a reason, or
   tracked as an issue. No Critical or High finding remains unresolved without an
   explicit user override recorded in `review.md`.
4. Post-review documentation sync is complete.
5. The registry and `metadata.json` show the track as complete.
6. When a remote exists, the branch is pushed. When `pr.enabled` is true, a PR
   is open (`pr_url` is set) with a media demo attached for visual changes
   (`pr.media: "always"`); if PR creation could not run, `pr_url` is null and
   the failure is reported in the completion message. When `pr.enabled` is
   false, no PR is expected.

## Emergency Procedures

### Critical Bug in Production

1. Create a hotfix branch from the configured base (`main`).
2. Write a failing regression test.
3. Implement the minimal fix.
4. Run the full verification strategy.
5. Open a PR immediately; do not batch unrelated work.

### Data Loss

1. Stop all write operations.
2. Restore from the latest verified backup.
3. Verify data integrity.
4. Document the incident and update the recovery procedure.

### Security Breach

1. Rotate all affected secrets.
2. Review access logs.
3. Patch the vulnerability.
4. Notify affected users when required.
5. Document the incident and update the security procedure.

## Deployment

Deployment is continuous from `main`: merging the track PR triggers the
Cloudflare Pages production deployment, and PRs get preview deployments.
There are no database migrations, backend services, or manual publish steps.

### Pre-Deployment Checklist

- [ ] All required checks pass
- [ ] Coverage gate met
- [ ] Environment variables configured (none required today)
- [ ] Rollback is a fix-forward PR or revert merge on `main`

### Deployment Steps

1. Merge the track PR to `main` (merge commit, per `pr.merge_method`).
2. Confirm the Cloudflare Pages production deployment succeeds.
3. Verify the production URL loads and the precache manifest includes the
   track's new/changed assets.
4. Verify the critical path (boot → town loads → drive/collect works).

### Post-Deployment

1. Monitor error logs / Pages deployment status.
2. Gather user feedback (playtest notes in `docs/playtest.md`).
3. Record follow-ups as issues or a new track.

## Continuous Improvement

- Review this workflow after each track.
- Update commands and verification layers when the tooling changes.
- Record recurring review findings as process improvements.
- Keep the process as small as the project allows.
