# Integrated Verification — Add CI Pipeline

- Track: `20261210-add-ci-pipeline`
- Date: 2026-12-10
- Branch: `chore/20261210-add-ci-pipeline`
- Phase checkpoint: `15ff233` (`chore(ci): add GitHub Actions pipeline with budget gate`)
- Result: **PASS**

## Freshness reuse

The final (only) phase's primary verification (`## Primary verification` in
`verification/phase-1.md`, checkpoint `15ff233`) already ran every required
Verification Strategy layer on the exact code tree under test:
`git diff --name-only 15ff233..HEAD -- . ':!conductor'` is empty (only
conductor state files changed since). Those layers are reused here rather
than re-run.

## Layers

| Layer | Command | Exit | Source |
|---|---|---|---|
| static | `pnpm check && pnpm typecheck && pnpm build` | 0 | Reused — Phase 1 primary verification @ `15ff233` |
| unit | `pnpm test:coverage` | 0 | Reused — Phase 1 primary verification @ `15ff233` (70 files / 935 tests; coverage statements 91.77%, lines 91.65%) |
| budget (track gate) | `pnpm check:budgets` | 0 | Reused — Phase 1 primary verification @ `15ff233` (dist 4271.17 KiB ≤ 4600; precache 49 ≤ 53 entries, 4252.93 KiB ≤ 4600) |
| integration | n/a — no backend/services | — | `conductor/workflow.md` Verification Strategy |
| e2e | n/a — no E2E harness | — | `conductor/workflow.md` Verification Strategy |

## Acceptance criteria summary

- AC-2, AC-3, AC-4, AC-6: verified locally (see `phase-1.md`).
- AC-1, AC-5: workflow authored with PR/push triggers on `main` and
  cancel-in-progress concurrency; live trigger/cancellation proof occurs on
  the first PR run for this track (the workflow cannot trigger before it
  lands on `main`).
- NFR-1 (<10 min): local full gate ~17 s warm; live CI duration pending
  first run. NFR-2: no secrets, `permissions: contents: read`. NFR-3: no
  `src/` changes.
- Post-review note (2026-12-10): per owner Fidelity First directive the
  budget row above is superseded — `check:budgets` is now report-only
  (always exits 0). Static/unit layers unchanged. See
  `verification/report-only-directive.md`.
