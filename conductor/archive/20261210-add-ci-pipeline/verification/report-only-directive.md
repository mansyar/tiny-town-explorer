# Report-Only Directive — Evidence

- Track: `20261210-add-ci-pipeline`
- Date: 2026-12-10
- Source: owner directive via control tower (scope adjustment, recorded on
  `main` in `conductor/product.md` "Fidelity First" pillar and
  `conductor/workflow.md` Guiding Principle 9)
- Cause: budgets are reports, not gates; optimization is deferred.

## Change

- `scripts/check-budgets.mjs`: rewritten report-only. Prints dist total,
  precache entries, and precache KiB; no thresholds; every path exits 0
  (including missing `dist/`). Reference figures from the measured `main`
  build kept in the header.
- `.github/workflows/ci.yml`: budget step renamed "Report build budgets"
  with a report-only comment. No gating thresholds remain in the workflow.
- `spec.md`: FR-3 and AC-3 gating wording withdrawn (struck through, per
  spec rules); AC-4 now asserts identical reporting figures. Deviation
  recorded in spec Open Questions & Assumptions.
- `plan.md`: Phase 1 goal and P1.T2/P1.T3.2 wording updated; deviation note
  added under P1.T2.
- `conductor/tech-stack.md`: CI section updated to report-only.
- Everything else unchanged: CI still runs `pnpm check` → `pnpm typecheck`
  → `pnpm test:coverage` → `pnpm build` on PRs and pushes to `main`, with
  lint/test/build failures still failing the job (negative proof in
  `phase-1.md`).

## Verification (2026-12-10, primary)

| Command / probe | Exit | Evidence |
|---|---|---|
| `pnpm check && pnpm typecheck && pnpm test:coverage && pnpm build && pnpm check:budgets` | 0 | Biome 167 files clean (after formatting the rewritten script); typecheck clean; coverage run pass; budgets report: dist 4271.17 KiB, precache 49 entries / 4252.93 KiB |
| Over-budget probe: +512 KiB appended to precached `dist/assets/index-*.js`, then `pnpm check:budgets` | 0 | Reports inflated figures (dist 4783.17 KiB; precache-size 4764.93 KiB) and stays green — `report only (not a gate)`; dist rebuilt clean after |
| Missing-dist probe: `dist/` moved aside, then `pnpm check:budgets` | 0 | Prints `dist/ not found — run pnpm build first (report only)`; restored, re-run green |

The Phase R1 F-2 probes exercised the previous gating branches; those
branches no longer exist and are superseded by the probes above.
