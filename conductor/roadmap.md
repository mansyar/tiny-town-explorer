# Conductor Roadmap

<!-- next-rm-id: 10 -->

> Planned and future work. The roadmap stores **intent** — ordering, priority,
> and dependencies — not live state. `conductor-status` joins every entry whose
> `track` column is filled to that track's real metadata and registry state, so
> this file never has to be kept in sync by hand. Reorder rows within a bucket
> to set sequence. The roadmap is forward-looking: when a track completes, the
> completion commit removes its row — there is no Done bucket. Abandoned tracks
> move to `Dropped` with an `abandoned after <track-id>` reason. Use
> `conductor-roadmap` to add, refine, promote, or drop items; do not hand-edit
> the `id` or `track` columns.

## Now

| id | title | type | priority | depends_on | track | origin |
| --- | --- | --- | --- | --- | --- | --- |
| RM-6 | Add session-variety pass — rotate town dressing, parked cars, and wanderer routes per session | feature | medium | — | — | user |

## Next

| id | title | type | priority | depends_on | track | origin |
| --- | --- | --- | --- | --- | --- | --- |

## Later

| id | title | type | priority | depends_on | track | origin |
| --- | --- | --- | --- | --- | --- | --- |
| RM-7 | Slim first load — code-split the main chunk and transcode `engine-loop.wav` to compressed audio (deferred to the optimization era) | chore | low | — | — | user |
| RM-8 | Prune 314 unused GLBs from the repo into a reference asset pack (deferred to the optimization era) | chore | low | — | — | user |
| RM-9 | Add opt-in on-device diagnostics export via the parent panel (local only, no network) | feature | low | — | — | user |

## Dropped

| id | title | reason |
| --- | --- | --- |
| RM-5 | Bring `trafficActors.ts` under test (6.5% coverage to the 80% gate) | Completed by Fidelity Pass 1 side effect — `trafficActors.test.ts` measured 98.75% lines / 93.1% branch; premise stale, dropped 2026-12-11 |
