# Phase R1 Verification — Review Fixes (Round 1)

- Track: `20261210-add-ci-pipeline`
- Date: 2026-12-10
- Disposition: trivial-fix fast path (2 Low findings, evidence-only; no code change)
- Result: **PASS** — F-1 and F-2 resolved

## F-1 — AC evidence table mis-mapped (fixed)

Rewrote rows AC-2…AC-6 in `verification/phase-1.md` to match `spec.md:55-60`
cell-by-cell: AC-2 ← lint breaking-change probe; AC-3 ← over-budget probe;
AC-4 ← local `check:budgets` reproducing the CI verdict; AC-5 ← push trigger
authored, live proof pending; AC-6 ← diff shows no `src/` changes.

## F-2 — Unprobed budget fail branches (probed, reverted)

| Probe | Temporary change | Command | Exit | Result |
|---|---|---|---|---|
| A. Missing `dist/` | `dist/` moved aside | `pnpm check:budgets` | 1 | `dist/ not found — run pnpm build first`; restored |
| B. Precache-size | +512 KiB appended to precached `dist/assets/index-*.js` | `pnpm check:budgets` | 1 | `precache-size budget exceeded: actual 4764.93 KiB > budget 4600 KiB` (also named `dist-total`); dist rebuilt clean |
| C. Precache-entries | `PRECACHE_ENTRIES_BUDGET` temporarily 53 → 48 (then `git checkout` restored exact) | `pnpm check:budgets` | 1 | `precache-entries budget exceeded: actual 49 > budget 48` |

All probes fully reverted; `scripts/check-budgets.mjs` byte-identical to the
reviewed version (`git status` clean for the file).

## Post-fix checks

| Command | Exit | Evidence |
|---|---|---|
| `pnpm check` | 0 | Biome 167 files clean |
| `pnpm build && pnpm check:budgets` | 0 | dist 4271.17 KiB ≤ 4600; precache 49 ≤ 53 entries; 4252.93 KiB ≤ 4600; `all budgets OK` |
