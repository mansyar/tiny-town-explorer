# Phase 1 Verification — Add CI Pipeline

- Track: `20261210-add-ci-pipeline`
- Phase: 1 (no phases)
- Date: 2026-12-10
- Branch: `chore/20261210-add-ci-pipeline`
- Base: `53e43ab4a987aa4a0afb539591afcc2b43efa74c`
- Implementation head: `aed45916831b9e26bbed272b1077a82a29c16d08`
  (this evidence file is committed on top as the Phase 1 T3 commit)
- Result: **PASS** locally; AC-1/AC-5 live trigger proof is pending the
  first PR run by construction (see Deviations)

## Files changed (implementation commits)

| Commit | Files |
|---|---|
| `1e2f2d209c0f3eeb20c9ec5645146b06f48f5bde` | `.github/workflows/ci.yml` (new) |
| `aed45916831b9e26bbed272b1077a82a29c16d08` | `scripts/check-budgets.mjs` (new), `package.json` (`check:budgets` script) |

No `src/` changes. The only other change is this evidence file.

## Measured values and budgets (spec assumption verified, not copied)

Measured from a real `pnpm build` on this branch (`src/` unchanged from
base; the plugin reported `precache 49 entries (4252.45 KiB)`):

| Budget | Measured | Budget | Headroom |
|---|---|---|---|
| `dist-total` | 4,271.17 KiB (4,373,679 bytes, 48 files) | 4,600 KiB | +7.70% |
| `precache-entries` | 49 entries | 53 | +8.16% |
| `precache-size` | 4,252.93 KiB | 4,600 KiB | +8.16% |

Notes on the precache measurement (from the generated `dist/sw.js`):

- The generated manifest lists the three PWA icons
  (`icons/icon-192.png`, `icons/icon-512.png`,
  `icons/icon-maskable-512.png`) twice: 49 raw entries, 46 distinct URLs.
- The script counts entries as generated (49, matching the plugin report)
  but sums sizes over distinct URLs once, so a duplicate entry cannot
  double-count bytes cached once: 4,252.93 KiB.
- The plugin's 4,252.45 KiB equals that distinct-URL sum minus
  `manifest.webmanifest` (493 bytes). The raw-entry sum would be
  4,469.73 KiB. Budgets above are set against the script's own measured
  values, all within the ≤10% headroom rule (54 entries would be +10.20%
  and was rejected for that reason).

## Commands run

All in the foreground, synchronously, on the shared checkout.

| Command | Exit | Evidence |
|---|---|---|
| `pnpm build` (measurement) | 0 | `precache 49 entries (4252.45 KiB)`; dist measured independently at 4,373,679 bytes |
| `pnpm check && pnpm typecheck && pnpm test:coverage && pnpm build && pnpm check:budgets` | 0 | Biome: 167 files, no errors. `tsc --noEmit`: clean. Vitest: 70 test files / 935 tests passed; coverage statements 91.77%, lines 91.65%. Build: ok. Budgets: `dist-total: 4271.17 KiB — budget 4600 KiB`, `precache-entries: 49 — budget 53`, `precache-size: 4252.93 KiB — budget 4600 KiB`, `all budgets OK`. Total elapsed 17.1 s local (warm `node_modules`) |
| `actionlint .github/workflows/ci.yml` | 0 | No findings |
| Python `yaml.safe_load` of `ci.yml` | 0 | Parses; triggers `pull_request`/`push` on `main`; 9 steps in gate order |

Local toolchain: pnpm 12.4.1 (from `packageManager`), Node 24.

## Negative proofs (both fully reverted)

1. **Breaking change turns the gate red.** Temporarily added a `debugger;`
   statement at `src/main.ts:3`, then ran `pnpm check`: exit 1 with
   `lint/suspicious/noDebugger` (plus an `organizeImports` assist). The
   exact edit was then reverted; `git status` shows no `src/` change.
2. **Over-budget build fails `check:budgets` naming the budget.**
   Temporarily wrote a 1,048,576-byte `dist/__budget-probe.bin`, then ran
   `pnpm check:budgets`: exit 1 with
   `dist-total budget exceeded: actual 5295.17 KiB > budget 4600 KiB`.
   The probe file was deleted and `pnpm check:budgets` re-ran green
   (`all budgets OK`). `dist/` is gitignored; nothing was committed.

The missing-`dist/` path (fail telling the user to build first) is
implemented in the script but was not exercised, since `dist/` was present
in every run.

## Acceptance criteria

| AC | Verdict | Evidence |
|---|---|---|
| AC-1 | Authored; live proof pending | Triggers on PRs to `main` and pushes to `main` in `.github/workflows/ci.yml`; `actionlint` clean and YAML parses. A live trigger cannot exist before the workflow lands on `main` — first PR run is the proof |
| AC-2 | PASS | Breaking-change probe (above): temporary `debugger;` at `src/main.ts:3` → `pnpm check` exit 1 (`noDebugger`), reverted exact. Type/test failures propagate via the same per-step exit codes in `ci.yml` |
| AC-3 | PASS | Over-budget probe (above): temporary 1 MiB `dist/__budget-probe.bin` → `pnpm check:budgets` exit 1 naming `dist-total`; deleted → green. Precache branches probed in review-fix `verification/phase-R1.md` (F-2) |
| AC-4 | PASS | `pnpm check:budgets` locally runs the identical script/command as the CI step (`ci.yml` budget step) and reproduced the same measured values/verdict on the same `dist` |
| AC-5 | Authored; live proof pending | Push trigger on `main` authored (`ci.yml:6-7`). A green post-merge run can only be observed after merge; first PR/push run is the proof |
| AC-6 | PASS | `git diff --name-only` for the phase shows no `src/` changes (probe fully reverted; only `.github/workflows/ci.yml`, `scripts/check-budgets.mjs`, `package.json`, and this evidence file changed) |

## Non-functional requirements

- **NFR-1 (pipeline < 10 min):** local full gate took 17.1 s warm; CI adds
  a cold install. Live CI duration pending the first run.
- **NFR-2 (no secrets):** workflow declares `permissions: contents: read`
  and references no secrets.
- **NFR-3 (touch list):** only `.github/workflows/ci.yml`,
  `scripts/check-budgets.mjs`, the `check:budgets` line in `package.json`,
  and this evidence file. No `src/` changes (probe fully reverted).

## Deviations and notes

- AC-1/AC-5 trigger and cancellation proof is deferred to the first live
  PR run, per the phase brief: the workflow cannot trigger until it exists
  on `main`. Local evidence is `actionlint` (exit 0) plus a YAML parse
  showing the triggers and step order.
- Precache KiB is summed over distinct URLs (see measurement notes); the
  entry count is taken raw as generated. Both numbers, and the plugin's
  slightly different figure, are recorded above.
- During development the script's manifest end-marker was corrected from
  `])` to `],` after the first real run: the generated call is
  `precacheAndRoute([...], {})`. Biome's formatter was applied to the new
  script only (line-wrap fixes, no semantic change).
- Coverage is reported via the default vitest reporter in the job log
  (FR-5's no-publishing-service reading).

## Primary verification

Primary agent independently re-ran the phase verification command on head
`917b6a5b14a403412edacb73d624fe2edad679dd` (2026-12-10):

- Command: `pnpm check && pnpm typecheck && pnpm test:coverage && pnpm build && pnpm check:budgets`
- Exit code: 0
- Result: Biome 167 files clean; typecheck clean; 70 test files / 935 tests
  passed (coverage statements 91.77%, lines 91.65%, summary in output);
  build ok (`precache 49 entries (4252.45 KiB)`); budgets OK
  (dist-total 4271.17 KiB vs 4600 KiB budget; precache-entries 49 vs 53;
  precache-size 4252.93 KiB vs 4600 KiB).
- Deterministic phase guard: `ok: true`, clean working tree, no state or
  secret violations, no files outside Touches, `can_squash: true`.
- AC-1/AC-5 live trigger/cancellation proof remains pending the first PR
  run, as recorded above; all other ACs verified locally.
