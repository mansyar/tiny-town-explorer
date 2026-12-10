# Review: Add CI Pipeline

- **Track:** `20261210-add-ci-pipeline`
- **Type:** chore
- **Branch:** `chore/20261210-add-ci-pipeline`
- **Range:** `888d9615b0e9413faac81387634fc2fa38210761..f3ecdf0`
- **Date:** 2026-12-10
- **Verdict:** `PASS`

## Summary

The CI workflow and budget gate implement the spec faithfully: triggers on
PRs/pushes to `main`, pinned Node 24 + pnpm 12.4.1 from `packageManager`,
frozen lockfile, gate steps in the required order, and budgets initialized
from a measured build with ≤10% headroom. No Critical, High, or Medium
findings. Two Low findings (F-1, F-2), both evidence defects rather than
code defects, are dispositioned to the review-fix fast path.

## Verification

Results reused from `verification/integrated.md` (commit `a3c6df7`); only
`conductor/` changed since (`git diff a3c6df7..HEAD -- . ':!conductor'`
empty).

| Layer | Command | Result | Evidence |
| --- | --- | --- | --- |
| test | `pnpm test:coverage` | pass (935 tests) | `verification/phase-1.md` Primary verification |
| coverage | `pnpm test:coverage` | pass (91.77% statements) | `verification/phase-1.md` |
| lint | `pnpm check` | pass (167 files) | `verification/phase-1.md` |
| typecheck | `pnpm typecheck` | pass | `verification/phase-1.md` |
| build | `pnpm build && pnpm check:budgets` | pass (all budgets OK) | `verification/phase-1.md` |

## Requirements

| ID | Implemented by | Verified by | Status |
| --- | --- | --- | --- |
| FR-1 | P1.T1.1 | `ci.yml` triggers; actionlint/YAML parse; live proof on first PR | partial (pending first run) |
| FR-2 | P1.T1.2, P1.T1.3 | `ci.yml:23-52` step order; primary full-gate run | covered |
| FR-3 | P1.T2.1, P1.T2.2, P1.T1.3 | `check-budgets.mjs:17-19,103-127`; over-budget probe | covered (see F-2) |
| FR-4 | P1.T2.2 | `package.json` `check:budgets`; local run | covered |
| FR-5 | P1.T1.3 | Coverage summary in combined-run output | covered |
| NFR-1 | P1.T3.1 | Local gate 17.1 s warm; live duration pending | partial (pending first run) |
| NFR-2 | P1.T1.1 | `permissions: contents: read`; no secrets in diff | covered |
| NFR-3 | All tasks | Diff name-only: only Touches files; no `src/` | covered |
| AC-1 | P1.T1.1, P1.T3.1 | Triggers authored; live proof pending first PR | partial (by construction) |
| AC-2 | P1.T3.2 | `debugger;` probe → `pnpm check` exit 1, reverted | covered |
| AC-3 | P1.T3.2, P1.T2 | 1 MiB `dist/` probe → exit 1 naming `dist-total`, reverted green | covered (see F-2) |
| AC-4 | P1.T2.2 | Same script locally and in CI; identical measured values | covered |
| AC-5 | P1.T1.1 | Push trigger authored; live post-merge proof pending | partial (by construction) |
| AC-6 | P1.T3.1 | Diff shows no `src/` changes | covered |

## Findings

### Critical

- <none>

### High

- <none>

### Medium

- <none>

### Low

- **F-1 — AC evidence table mis-mapped in phase-1.md**
  - **File:** `conductor/tracks/20261210-add-ci-pipeline/verification/phase-1.md:82-86`
  - **What:** Rows AC-2…AC-6 credit criteria with evidence for different
    criteria than `spec.md:55-60` defines (e.g. AC-6 evidenced by budget
    initialization; spec AC-6 is "no `src/` changes").
  - **Why:** The table is the AC audit trail; as written AC-3 and AC-6 appear
    evidenced by artifacts that do not verify them, though correct proofs
    exist elsewhere in the file.
  - **Fix:** Rewrite rows AC-2…AC-6 to match `spec.md:55-60`.
  - **Requirement:** AC-1…AC-6; workflow.md Evidence pass criterion
  - **Test gap:** None — documentation fix

- **F-2 — Two budget fail branches never exercised behaviorally**
  - **File:** `scripts/check-budgets.mjs:92-96,116-127`
  - **What:** Missing-`dist/` branch and precache-entries/precache-size
    exceedance branches are implemented but unprobed; only dist-total
    exceedance was probed.
  - **Why:** FR-3 covers all three budgets; precache branches are the most
    format-sensitive part of the script.
  - **Fix:** Run throwaway probes (move `dist/` aside; temporarily lower
    `PRECACHE_ENTRIES_BUDGET` / inflate a precached file), expect exit 1
    naming the budget, restore, record in evidence.
  - **Requirement:** FR-3, AC-3
  - **Test gap:** The two unprobed branches above

## Overrides

- <none>

## Plan compliance

Every planned task is accounted for: P1.T1.1–P1.T3.2 all implemented and
marked `[x]` with checkpoint `15ff233` and evidence in
`verification/phase-1.md`. Non-conductor diff is exactly the three Touches
files; no `src/` changes. Style guides followed (Biome clean).

## Out of scope

- Branch-protection/required-check gating and coverage-publishing services:
  explicitly out of scope in the spec; correctly absent.
- AC-1/AC-5/NFR-1 live proofs pending the first PR/push run by construction;
  confirm when the first PR run exists.

## Debt

- <none>

## Doc sync

`updated` — `conductor/tech-stack.md` gained a dated CI section (commit
`f3ecdf0`, pre-review). Review fixes (F-1/F-2) were evidence-only; no
spec/product/guideline change was needed post-review.

## History

| Round | Verdict | Critical | High | Medium | Low | Fixed |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | PASS WITH FINDINGS | 0 | 0 | 0 | 2 | 0 |
| 1 (fix) | PASS | 0 | 0 | 0 | 0 | 2 |

## Post-review directive (2026-12-10)

Owner directive via control tower (Fidelity First): budgets are reports,
not gates. FR-3/AC-3 gating wording withdrawn in `spec.md`;
`scripts/check-budgets.mjs` rewritten report-only (always exits 0); CI
budget step renamed "Report build budgets". The `PASS` verdict stands for
the remaining scope (CI gate steps unchanged); F-2's gating-branch probes
are superseded by the report-only probes in
`verification/report-only-directive.md`. See plan Deviation note.
