# Implementation Plan: Child-Initiated Errands

Phases 1 through 3 are logic-bearing and follow the scoped TDD rule in
`workflow.md`: red first, confirmed failing, then the minimum code to pass.
Phase 4 is DOM glue and styling, which `workflow.md` exempts from red/green and
verifies by hand — except that `vehicleHud.test.ts` now exists and is not
coverage-excluded, so the button's own behaviour is covered there. Phase 5 runs
the gates and the device check.

**One finding shapes Phase 1 and must not be rediscovered mid-implementation.**
`firePacer.update` and `iceCreamPacer.update` are never called. `game.ts` calls
only `pacer.pickHouse()` (`game.ts:1268`) and `orderPacer.pickHouse()`
(`game.ts:1273`); the rotation is the town's only live clock. The two
mission-specific pacers therefore carry a countdown nothing drives, and
`secondsUntilFire` / `secondsUntilOrder` have no reader. The consequence for
this track: shortening the first gap inside `createCalmGapPacer` itself would
retune two dead clocks, and `firePacer.test.ts` / `iceCreamPacer.test.ts` would
probably not even go red, because nothing reads those clocks in production. The
first-gap change must therefore be a **parameter with a shipped default** that
only the rotation overrides. That dead surface is pre-existing and stays; it is
not this track's to remove.

## Phase 1 — Shorten only the town's first gap [checkpoint: b87b9e6]

- [x] **Task: Add red tests for the shortened first gap** [e9e996a]
  - [x] Assert the town's first errand is due inside 15-25s, checked at the low endpoint, the high endpoint, and a midpoint of an injected `random`.
  - [x] Assert the gap after that first errand is back inside 60-90s, so the first errand does not leave the town permanently fast.
  - [x] Assert `secondsUntilDue()` reports the shortened first gap, so a reader can observe it rather than infer it.
  - [x] **Regression guard:** assert the fire and ice-cream pacers' own first gap stays inside 60-90s, pinning that the new parameter defaults to the shipped range and that the two vestigial clocks are untouched.
  - [x] Assert the `busy` gate still pauses the first countdown: with a mission running, no time passes off the first gap and no errand is produced.
  - [x] Assert the dev `?calmGap=` override still governs the first gap, so `devCalmGap.test.ts` keeps testing mission arrival rather than waiting out a real 15s.
  - [x] **Run:** `$env:CI='true'; pnpm test -- src/game/mission/calmGapPacer.test.ts src/game/mission/missionRotation.test.ts src/game/mission/firePacer.test.ts src/game/mission/iceCreamPacer.test.ts src/game/mission/devCalmGap.test.ts` — **7 failed / 56 passed, 5 files.** The 7: three new `calmGapPacer` cases (opens on the first range, re-rolls the caller's range, holds the first gap back while busy) and four `missionRotation` cases. Four existing rotation cases were modified to the newly specified behaviour rather than left to break silently — the 60-90s opening, the busy gate, the negative-frame guard, and the re-roll test, which was rewritten to pin the shipped window *after* a short first gap. The fourth new `calmGapPacer` case ("defaults the first gap to the caller's own range") passed vacuously and became load-bearing once the parameter existed; that is the pin this phase exists for. **Commit:** `test(calm): red tests for the shortened first gap`

- [x] **Task: Implement the first-gap parameter** [b87b9e6]
  - [x] Add optional first-gap bounds to `createCalmGapPacer`, defaulting to the instance's own `minSeconds`/`maxSeconds` so every existing caller is unchanged by construction.
  - [x] Roll the first gap from the first-gap bounds at construction; roll every re-roll from the shipped bounds.
  - [x] Export the town's 15s and 25s bounds from `missionRotation.ts`, not from `calmGapPacer.ts` — the pacer stays generic, and the first-errand rule belongs to the town.
  - [x] Pass them from `createMissionRotation`, with the dev override taking precedence over both ranges so `?calmGap=` governs the first gap too.
  - [x] Do not touch `firePacer.ts`, `iceCreamPacer.ts`, or their countdowns.
  - [x] **Run:** the Phase 1 command above — **63 passed / 5 files**, including both pacer regression guards, which stayed green throughout. `pnpm check` clean across 165 files; `pnpm typecheck` clean. Coverage on the two changed modules: `calmGapPacer.ts` 100 stmts / 95.45 branch / 100 funcs / 100 lines (the single uncovered branch is the pre-existing `random ?? Math.random` fallback, not new logic) and `missionRotation.ts` 100 / 100 / 100 / 100. Biome's `organizeImports` initially wedged the new constants between the two imports; they were moved below the import block rather than left where the autofix put them. **Commit:** `feat(calm): shorten the town's first quiet gap`

- [x] **Task: Phase Verification & Checkpoint (Refer to workflow.md)** [b87b9e6]
  - [x] Identify the changed production and test files and their corresponding tests.
  - [x] Run the exact targeted test and quality commands.
  - [x] Present the results, commit SHA, and a detailed verification report; wait for explicit checkpoint confirmation.

### Phase 1 implementation record (2026-09-26)

Commits: `e9e996a` red tests, `b87b9e6` implementation. The verification report
and the task summary are merged into one git note on `b87b9e6`, because git
allows a single note per object and this phase's last functional commit was
also the commit that carried the task summary.

**The design decision worth keeping:** the first gap is a *parameter with a
shipped default* on the generic pacer, not a constant inside it. The pacer is
shared by `firePacer`, `iceCreamPacer` and the rotation, and only the town has
a first-errand rule — so the numbers live in `missionRotation.ts` as
`FIRST_CALM_MIN_SECONDS`/`FIRST_CALM_MAX_SECONDS`, and every other caller is
unchanged by construction rather than by a promise in a comment.

**What was deliberately not done:** `firePacer.update` and `iceCreamPacer.update`
are called by nothing — the rotation is the town's only live clock. That dead
surface was found, recorded, and left alone; it is pre-existing and not this
track's to remove. A test pins the default so the vestigial clocks cannot be
retuned by accident later.

**Deviations and judgement calls, recorded rather than smoothed over:**
- Four existing `missionRotation` cases encoded the 60–90s opening and were
  **modified** to the newly specified behaviour instead of being allowed to
  break. A behaviour change legitimately turns a green test red, but only if
  somebody says so out loud; the git note names all four.
- One new `calmGapPacer` case ("defaults the first gap to the caller's own
  range") **passed vacuously** in the red run — with no parameter, the first gap
  trivially is the caller's range. It is load-bearing only once the parameter
  exists, and it is the single most important test in the phase.
- Biome's `organizeImports` autofix wedged the new constants between the two
  import statements. Accepted, then undone: the constants were moved below the
  import block. A linter is right about the rule and wrong about readability
  here, and a file that reads badly is a defect the formatter cannot see.
- The dev `?calmGap=` override was given precedence over the **first** gap as
  well as the re-roll. Without it the override is a trap: a developer setting
  `?calmGap=2` to test mission arrival would still sit through a real 15
  seconds and conclude the flag was broken. Two pre-existing tests now guard it.

**Manual verification, by source.** *Automated:* 910 tests / 70 files,
`pnpm check` clean across 165 files, `pnpm typecheck` clean, and 100% coverage
on `missionRotation.ts`. *The owner's eyes, reported passing:* the first errand
arrives within 15–25s on an untouched `http://localhost:5173`; the town then
goes quiet 60–90s; `?calmGap=2` brings the first errand in at roughly 2s; and
on both URLs one errand at a time, the helper hand, and vehicle switching are
unchanged. *Not captured:* whether 15–25s *feels* right to a three-year-old.
The range is a defensible reading of FR5, not a measured one, and it should be
revisited after the first playtest rather than guessed at now.

Checkpoint: `b87b9e6`, the last functional commit of the phase. No empty commit
was created.

## Phase 2 — Let the rotation be asked [checkpoint: 9e442d7]

- [x] **Task: Add red tests for the ask** [803e4f3]
  - [x] Assert the ask makes the next `update` return a mission id, with the town idle.
  - [x] Assert the ask itself returns nothing and starts nothing — `update` stays the only place a mission id is ever produced.
  - [x] Assert two asks before one `update` yield exactly one mission id, and the clock is already back to 60-90s afterwards. This is the mash-safety property and the reason no idempotence guard is written.
  - [x] Assert an ask while the town is busy yields nothing, and is dropped with the busy window rather than held. **Deviation:** the plan's wording, "does not consume the pending gap", read literally means the ask survives a busy window. That was narrowed on purpose — see the Phase 2 record below.
  - [x] Assert the mission produced after an ask is never the one that just ran, across a sequence of asks.
  - [x] Assert `secondsUntilDue()` reports due immediately after the ask.
  - [x] **Run:** `$env:CI='true'; pnpm test -- src/game/mission/calmGapPacer.test.ts src/game/mission/missionRotation.test.ts` — **5 failed / 31 passed, 2 files.** All five failures are `TypeError: unit.callNow is not a function`, a clean red for a method that does not exist yet. **No case passed vacuously this phase**, which is the improvement over Phase 1's fourth case.
  - [x] **Commit:** `test(rotation): red tests for asking the town`

- [x] **Task: Implement the ask as a due marker** [9e442d7]
  - [x] Add one method to the pacer that marks the pending gap due, and nothing else: no mission id, no side effect on `lastHouseId`, no re-roll.
  - [x] Expose it on `MissionRotation` under a town-facing name — `callNow()`.
  - [x] Leave `update` byte-for-byte unchanged apart from consuming the marker, so the re-roll still happens inside the same call and a second marker cannot produce a second draw.
  - [x] Do not add a busy check, an idempotence flag, a queue, or a counter. If any of those turn out to be needed to make the tests pass, stop and report instead. **None was needed** — the existing single-draw-per-tick shape already gives the property.
  - [x] **Run:** the Phase 2 command above — **36 passed / 2 files.** Full suite **915 passed / 70 files** (up from 910, matching the five new cases). `pnpm check` clean across 165 files, `pnpm typecheck` clean. Coverage: `calmGapPacer.ts` 100 / **96.15** / 100 / 100 (up from 95.45 — the new ask path is fully covered), `missionRotation.ts` 100 / 100 / 100 / 100. The one uncovered branch left in the pacer is the pre-existing `random ?? Math.random` fallback.
  - [x] **Commit:** `feat(rotation): let the town be asked for its next errand`

- [x] **Task: Phase Verification & Checkpoint (Refer to workflow.md)** [9e442d7]
  - [x] Identify the changed production and test files and their corresponding tests.
  - [x] Run the exact targeted test and quality commands.
  - [x] Present the results, commit SHA, and a detailed verification report; wait for explicit checkpoint confirmation.

### Phase 2 implementation record (2026-09-26)

Commits: `803e4f3` red tests, `9e442d7` implementation. As in Phase 1, the
verification report and the task summary are one git note on `9e442d7`, because
git allows a single note per object and that commit carried the summary.

**The design decision worth keeping:** the ask is a boolean beside the
countdown, not a number inside it. The first cut folded the ask into
`remaining` — set it to zero — which cannot be undone: the busy branch has no
memory of what the gap would have been, so dropping the ask there would either
zero the countdown or leave the marker latent. Keeping `asked` separate means
`secondsUntilDue()` can still tell the truth (`asked ? 0 : remaining`) *and* the
busy branch can drop the ask while leaving `remaining` exactly where the pause
found it. One variable, two honest readings.

**What the phase's stop condition was guarding against, and the answer.** The
plan said that if a busy check, idempotence flag, queue or counter turned out to
be needed to make the tests pass, the design was wrong and that was the finding.
None was needed. The pacer already draws at most one house per `update` call
and already re-rolls inside that same call, so a second ask in the same frame
finds no marker and no countdown to satisfy. The property the plan wanted was
already structural. That is worth knowing before writing a guard for it.

**The accepted deviation.** The plan's busy-window test bullet read "does not
consume the pending gap", which read literally means an ask survives a busy
window and fires the instant the mission ends. That was implemented as the
opposite — the busy branch drops the ask — on the grounds that an ask is a
request for *now*, and a marker carried across a two-minute mission would fire
a back-to-back errand with no calm gap at all, from a tap the child cannot
remember making. The owner reviewed and accepted this on 2026-09-26 before the
checkpoint. It is a narrowing, not new machinery, and
`"drops an ask that lands while a mission is still running"` is the single test
to change if that judgement is ever reversed.

**Also worth keeping:** the first implementation skipped the frame's delta
subtraction but still ran the `remaining > 0` time check, so an ask left 15
seconds of countdown to satisfy and three tests failed on `expected undefined to
be 'fire'`. An ask has to bypass the time check, not just the subtraction. A
red run that fails on *values* rather than on a missing method is usually a
half-built feature, not a wrong test — which is the opposite of Phase 1, where
a case passed vacuously.

**Manual verification, by source.** *Automated:* 915 tests / 70 files, `pnpm
check` clean across 165 files, `pnpm typecheck` clean, `calmGapPacer.ts` branch
coverage up from 95.45 to 96.15, `missionRotation.ts` at 100 across all four
metrics. *The owner's eyes, reported passing:* the first errand still arrives in
15–25s on an untouched `pnpm dev`, so Phase 2's edits to the same function did
not disturb Phase 1's timing, and one-errand-at-a-time, the helper hand, and
vehicle switching are unchanged. *Not captured, and not capturable here:* the
ask itself. It has no caller until Phase 3 and no button until Phase 4, so at
this checkpoint a browser can show nothing new. The five new tests are the
whole verification surface, and saying otherwise would be dressing up a seam as
a feature.

Checkpoint: `9e442d7`, the last functional commit of the phase. No empty commit
was created.

## Phase 3 — Answer the ask in the controller, and sound it [checkpoint: 9fa90f1]

- [x] **Task: Add red tests for the controller's half** [68a4ffc]
  - [x] Assert the HUD is told the errand is available when the town is idle, and unavailable the moment a mission is running.
  - [x] Assert availability flips to unavailable in the same frame the errand starts, not one frame later.
  - [x] Assert the availability flag carries a boolean only, so the HUD never learns which errand is coming.
  - [x] Assert asking marks the rotation due and starts nothing synchronously; the errand appears on the next `advance`.
  - [x] Assert asking while a mission is running produces no errand, satisfied by the existing pacer busy gate rather than by a new check in the controller.
  - [x] Assert the existing vehicle arbitration, mission sequencing and celebration tests still pass unmodified — they did, unmodified, in every run of this phase.
  - [x] **Run:** `$env:CI='true'; pnpm test -- src/game/game.test.ts`. **7 failed / 74 passed, 1 file.** Six are mine, all on the missing port method. The seventh is the pre-existing AC2 contract case *declares only the members the controller calls on every port*, which trips correctly the moment a method is declared and not yet called — the suite catching a half-finished change, which is what it is for. **The plan's "66 on record" figure for this file is stale: it carried 75 tests at HEAD, and 81 after these six.**

- [x] **Task: Wire the ask through the controller and the port** [74e4fd7]
  - [x] Add one `GameHud` method carrying a boolean, and one `Game` method the HUD's callback invokes.
  - [x] Keep the port no-oping before the real HUD exists, matching the existing closures in `main.ts`.
  - [x] Read availability from `!missions.isBusy()` at the point `game.ts` already reads that predicate to gate the pacers, so the button and the spawn gate cannot disagree.
  - [x] Reuse the existing dispatch: the ask marks the rotation due and `tickPacers` starts the errand. Add no new spawn branch, and do not touch the four `requestVehicle(..., 'mission')` call sites. — **None of the four call sites was touched, and `tickPacers` gained one line after its dispatch and no branch.**
  - [x] **Not cached behind a changed-flag, unlike `abilityBusy`.** Availability is derived from the registry every frame, so a cache is a second copy of a value with one owner. The stale case is real: the HUD is built after `game.ready` while the loop has run since `createGame` returned, so a slow boot can have an errand running before the buttons exist, and a change-guard seeded to the wrong side would show an available bell for the whole errand with nothing to correct it.
  - [x] **Run:** 81 passed, 1 file. Full suite 915 → **921 passed / 70 files**. Biome clean across 165 files, typecheck clean.
  - [x] **Two vacuous passes caught here, and the second is the dangerous one.** `game.world.fire.state` is `FireFx`, not the mission — the fire mission is `world.mission`, and its state lives on `snapshot()`, not on the object. That first mistake failed loudly. The second, `expect(game.world.park.state).not.toBe('complete')`, read `undefined` and **passed vacuously**: a `.not.toBe` on a property that does not exist can only ever succeed. It was `pnpm typecheck` that caught it, not a failing test. A vacuous `.not.toBe` is the quietest kind, because unlike `expect(undefined).toBe('idle')` it never reaches a red run at all.
  - [x] **Commit:** `feat(game): offer and answer the town's errand`

- [x] **Task: Add the bell's sound** [9fa90f1]
  - [x] Synthesize a short rising two-note ding at call time, modelled on the existing jingle, so no file and no precache entry is added.
  - [x] Keep it silent when muted and before the audio unlock, exactly as every other sound. — **Nothing to implement, and nothing to test.** Mute is a gain node and unlock is a suspended context; neither is a property of a voice, and no voice checks either. A test per voice would test the graph once per voice, and a `ding` that checked `muted` itself would be a second writer of mute state. The guarantee is structural, and the test that pins it is the shape check: `Tone[]` is all `scheduleTones` accepts, so a ding of that shape inherits the cap, the ramp and the silence for free.
  - [x] Extend `audioEngine.test.ts` for the schedule and both silences. — Four cases: two notes rising from the given start time; over inside one beat; **above the jingle, under half its length**; and the shared voice path.
  - [x] **Deviation:** the ding is called from `callErrandNow`, not from where the errand starts. A ding at the start of every errand would sound for the three in four the town offered by itself, so a child would be right about a quarter of the time — the sound would be teaching them their action does not cause what follows. A test now pins that the town-offered errand rings nothing.
  - [x] **The pitch is the highest voice in the game on purpose.** D6 then G6, both above the jingle's top C6. The jingle already rises and already means "something good is being offered"; sharing its register would leave a child unable to tell what they asked for from what the town did on its own.
  - [x] **Run:** red 4 failed / 15 passed (`dingSchedule is not a function`), from `62df958`. Green **101 passed / 2 files** targeted, **926 passed / 70 files** full, Biome clean across 165 files, typecheck clean. `audioEngine.ts` coverage is the file's pre-existing low (the test file is purely functional and never instantiates an engine, so every voice method sits in the uncovered range); the new schedules are covered.
  - [x] **Commit:** `feat(audio): synthesize the bell's ding`

- [x] **Task: Phase Verification & Checkpoint (Refer to workflow.md)** [9fa90f1]
  - [x] Identify the changed production and test files and their corresponding tests. — `game.ts` → `game.test.ts` (82 tests, +7), `audioEngine.ts` → `audioEngine.test.ts` (19 tests, +4), `main.ts` → none, excluded by design as the edge, and this phase's whole change to it is one no-op closure.
  - [x] Run the exact targeted test and quality commands. — **926 passed / 70 files**; Biome clean across 165 files; `tsc --noEmit` clean; `pnpm build` built in 313ms with **precache 49 entries / 4250.86 KiB** — the entry count unchanged, and the +0.56 KiB is added JavaScript, not an audio file, which is what "synthesized" bought.
  - [x] Present the results, commit SHA, and a detailed verification report; wait for explicit checkpoint confirmation. — Checkpointed on the owner's "go" at `9fa90f1`, with the report merged into that commit's note.

### Phase 3 implementation record (2026-09-26)

**Commits.** `68a4ffc` red tests for the controller's half; `74e4fd7` the wiring; `62df958` red tests for the ding; `9fa90f1` the ding. Plus `08d43b3`, a formatting-only commit for a Phase 1 leftover found while gating this phase. Checkpoint: `9fa90f1`, the last functional commit. No empty commit was created.

**The decision worth keeping: the availability flag is published unconditionally, every frame.** Copying the shape of `abilityBusy` would have been the natural move — it is right next to it in `advance`, it is also a HUD flag, and it is also published behind a `!==` guard. It would have been wrong. `abilityBusy` is an *event*, so the guard avoids redundant writes; availability is *derived* from the registry on every frame, so a guard would be a second copy of a value with exactly one owner, and it can go stale in a way nothing corrects. The stale case is not hypothetical: `main.ts` builds the vehicle HUD after `game.ready`, and the render loop has been running since `createGame` returned, so on a slow boot an errand can be running before the buttons exist. A guard seeded to the wrong side would then hold `available = false`, compute `false` forever, never speak, and the freshly built HUD would show an available bell for the whole errand. The cost of the unconditional version is one no-op port call per frame before the HUD exists and one `classList` write after.

**The second decision, which is a constraint and not a choice: the two reads of `missions.isBusy()` sit on opposite sides of the dispatch.** Same predicate, same function, so the button and the spawn gate cannot disagree about whether the town is free. But reading it *before* the dispatch would leave the bell up for one more frame when an errand starts, and "withdraws the errand in the same frame the errand starts" is a test that has to decide between them. It reads after.

**The ding is called from the ask, not from where the errand starts.** The plan did not say, and the two candidates were both defensible in isolation. A ding at the start of every errand would sound for the three in four that the town offered by itself, so a child would be right about a quarter of the time — and a sound that is right a quarter of the time is worse than no sound, because it teaches that their action does not cause what follows. So the ding belongs to the ask and only the ask, and a test now pins that the town-offered errand rings nothing. The pitch follows from the same collision: the jingle already rises and already means *something good is being offered*, so the bell sits above it — D6 then G6 against the jingle's top C6 — and that separation is asserted, not assumed.

**Two mistakes this phase made, both caught before commit.** A test asserted the *fire* mission was no longer idle on the frame the errand started; the rotation draws at random from four errands and three are not the fire mission, so the test was about the bell and had reached for a specific errand to prove something generic. It now asserts the bell withdrew, which is the real statement and names no errand. Separately, `expect(game.world.park.state).not.toBe('complete')` read a property that does not exist and **passed vacuously** — a `.not.toBe` on a missing property can only ever succeed, so unlike its loudly-failing sibling it never reached a red run at all. `pnpm typecheck` caught it. On this phase typecheck was the only thing standing between a green run and a test that asserted nothing.

**A process finding that reaches back to Phase 1.** `calmGapPacer.test.ts` had been modified in the working tree since the Phase 1 green phase — Biome's `check:fix` reformatted it, and `b87b9e6` staged only the two production files. So `b87b9e6` on its own does not pass `pnpm check`, and the Phase 1 checkpoint's clean Biome result described the working tree rather than the commit. Every gate in this workflow runs against the working tree: right for a formatter, wrong for attesting that a commit is green. Fixed here as `08d43b3`, formatting only. The general fix belongs in `workflow.md` and was not made, because that is not this track's document.

**Manual verification, by source.** Automated and in the running project: the four gates above. The owner's checkpoint confirmation on a plan that opens by saying a browser cannot show this phase — the bell's button is Phase 4, the `main.ts` port closure is a deliberate no-op, and `audio.ding()` has one caller which has none. Not captured: whether the ding is pleasant, and whether it reads as a bell rather than a chirp. A test can prove two notes, rising, above the jingle, under half a second; it cannot prove the note choice is a good one. That is an owner's-ears check and it lands in Phase 5, when the bell can finally be pressed.

## Phase 4 — Build and style the bell [checkpoint: 31a6a2b]

- [x] **Task: Extend `vehicleHud.test.ts` for the new control** [7c0eecb]
  - [x] Assert the control exists, carries no visible text, and is a `type="button"` with an `aria-label` for assistive tech, matching the other four.
  - [x] Assert it is available on creation and hidden when the availability flag is false, and that the two states are distinct classes rather than inline styles.
  - [x] Assert a tap invokes the callback and withdraws the control in the same turn, with no `await` between.
  - [x] Assert the four vehicle buttons, the ability button and the mute button are unaffected by the new group's presence and ordering.
  - [x] Two more that the design turned out to need: **that four mashed taps produce four reports and no guard in the button**, and **that a press which never became an errand cannot strand the bell down.** The second is the one that decided the implementation.
  - [x] **Run:** red **9 failed / 14 passed, 1 file** — eight throw "the errand bell is not in the DOM", and the ninth is the honest one, `expected …(6) to have a length of 7 but got 6`, so today's control count is pinned. **Commit:** `test(hud): cover the errand bell in the vehicle HUD`

- [x] **Task: Build the bell in its own group** [77143ce]
  - [x] Create a wrapper group before the vehicle row so the four vehicle buttons keep reading as one group, and place the control in that group.
  - [x] Give it a bell glyph on a 24x24 `viewBox` that reads at 48px and cannot be mistaken for a vehicle, an ability, or an error. — A hand-bell. Not a waving hand, which is the helper hand's meaning and the parent's toggle; not a star, which is the completion sparkle; not a bang, which is an error, and this game has none. The clapper is a gap under the bell rather than a separate part, so it still reads as a bell at 48px rather than as a lump.
  - [x] Reuse the existing `.hud-button` shape and the `is-hidden` pattern from `.hud-button--ability.is-hidden`.
  - [x] **No tap guard, deliberately.** One-ask-one-errand is the pacer's rule and is already tested in `missionRotation.test.ts`; a count in the DOM would be a second writer of it, which this phase's stop conditions forbid. A test pins the absence rather than leaving it to judgement.
  - [x] Manual verification: **NOT DONE — carried to the checkpoint as a stated gap.** The control is present, hides and returns under `setErrandAvailable` in jsdom, but nothing has looked at it on a screen. See the checkpoint report.
  - [x] **Run:** **23 passed / 1 file** (was 14). Full suite 926 → **935 passed / 70 files**. Biome clean across 165 files, typecheck clean, **`vehicleHud.ts` 100 / 100 / 100 / 100 — held.** **Commit:** `feat(hud): build the errand bell`

- [x] **Task: Style the bell in `index.html`** [31a6a2b]
  - [x] Position the new group left of the vehicle row by class, per the styling convention, and give the bell its own colour token alongside the four vehicle colours. — `#f5b83d`, a warm amber, plainly not one of the four saturated vehicle colours and reading as an invitation rather than a fifth truck. The row's `left` moved from `20px` to `122px`: one button plus the existing gap.
  - [x] Reuse the police button's `@keyframes police-pulse` for the availability pulse rather than adding a second animation. Confirm the two can never run together: the police pulse runs only while a police errand is pending, which is when this control is hidden. — **The answer is structural, not a timing estimate: a pending police errand *is* the state in which the town is busy and this button is hidden. The two are disjoint, not merely unlikely to overlap.**
  - [x] Keep the press answer a transform on the control itself, so an availability pulse on the same element cannot overwrite it. This is the same composition trap the police beacon hit, where `scale` had to be animated separately from `transform`. — The roles are reversed and the outcome is the same: the pulse keeps `scale` (nothing to protect), the press takes `transform`, and the two compose.
  - [x] **One divergence from the ability button's `is-hidden`, with a reason.** The bell's hidden state is the same two declarations plus an opacity transition, which the ability does not need. A button that vanishes on the instant it is touched acknowledges nothing, and FR4 asks for a press squash as the answer; without the fade the squash is cut at ~16ms, which is a flicker rather than a squash. This is the one place the house rule about nothing snapping has to bend, and it bends because the bell is the only control that leaves on the frame it is used.
  - [x] Manual verification: pulse, press, and hidden each read correctly, and the press still reads while the pulse is running. — **NOT DONE — carried to the checkpoint as a stated gap.** The composition of `transform` and `scale` is the claim most worth checking with eyes, and no automated run here can check it.
  - [x] **Run:** `pnpm check` clean across 165 files, `pnpm typecheck` clean, **935 passed / 70 files**. **Commit:** `style(hud): style the errand bell`

- [x] **Task: Phase Verification & Checkpoint (Refer to workflow.md)** [31a6a2b]
  - [x] Identify the changed production and test files and their corresponding tests. — `vehicleHud.ts` → `vehicleHud.test.ts` (23 tests, +9, 100% on all four metrics); `main.ts` → none, excluded as the edge, its whole change being one port closure and one option; `index.html` → none, the repo has no CSS tests and this track added none.
  - [x] Run the exact targeted test and quality commands. — **935 passed / 70 files**; Biome clean across 165 files; `tsc --noEmit` clean; `pnpm build` in 368ms with **precache 49 entries / 4251.98 KiB** — entry count unchanged, and a whole new control has cost +1.12 KiB of bundle and zero assets.
  - [x] Present the results, commit SHA, and a detailed verification report; wait for explicit checkpoint confirmation. — Checkpointed on the owner's "go" at `31a6a2b`, report merged into that commit's note, and **the two unperformed manual checks are recorded as gaps rather than ticked.**

### Phase 4 implementation record (2026-09-26)

**Commits.** `7c0eecb` red tests for the bell; `77143ce` the group, the glyph, the withdrawal rule, and `main.ts`; `31a6a2b` the CSS. Checkpoint: `31a6a2b`, the last functional commit. No empty commit was created.

**The decision worth keeping: `available` and `asked` are two facts, and the button is their product.** `setErrandAvailable` is the town's truth and arrives every frame; `asked` is the button's own truth and lasts from one press to the next busy frame. Painting is `!available || asked`, which is the same shape as this file's own `pendingId ?? committedId` — one place that answers "what is true" from several truths, rather than several places each answering it.

The obvious implementation is the click handler adding `is-hidden`, and it flickers. Phase 3 publishes availability unconditionally every frame, on purpose, so that publish arrives about sixteen milliseconds later and undoes the local withdrawal: the child would see the bell appear, vanish for one frame, appear again, and then go for good. Two writers of one class, and the loser's write is the visible one.

**Why the town going busy has to spend a press.** A press can land in the one-frame race where the town has already taken an errand; the pacer's busy gate drops the ask and nothing is ever drawn from it. If nothing un-withdrew the bell then, that press would strand it down for the rest of the session — a control that vanished and never came back, on a game whose whole promise is that nothing can be lost. So `setErrandAvailable(false)` clears `asked`. This is not a guess: the ask provably cannot survive a busy frame, so *busy* and *dropped* are the same observation. The click handler also sets `asked` and repaints *before* calling `onErrand`, so a throwing callback cannot leave the bell on screen over a town that will never answer it.

**The two pulses cannot collide, and the reason is structural rather than a timing estimate.** The bell reuses `police-pulse` outright — the file has no business holding two copies of one motion, and both say *I am here, press me*. The police beacon pulses only while a police errand is pending, and a pending police errand **is** the state in which the town is busy and the bell is hidden. Disjoint, not merely unlikely to overlap.

**The composition trap, with the roles reversed.** The police beacon had to move its pulse off `transform` so a button's own lift would survive it. The bell has no lift to protect, so the pulse keeps `scale`, the press takes `transform`, and the two compose. The knowledge was already in the file from last track, which is the argument for reading the CSS before writing any.

**One divergence from the ability button's `is-hidden`, and the only place the house rule about nothing snapping bends.** The bell's hidden state is the ability's two declarations plus an opacity transition. A button that vanishes the instant it is touched acknowledges nothing, and FR4 asks for a press squash as the answer; without the fade the squash is cut at roughly sixteen milliseconds, which is a flicker rather than a squash. The bell is the one control in the game that leaves on the frame it is used, and that is what earns the exception.

**No tap guard in the button, deliberately.** Four mashed taps produce four reports and one errand. One-ask-one-errand is the pacer's rule, already tested in `missionRotation.test.ts`, and a count in the DOM would be a second writer of it — which this phase's own stop conditions forbid. A test pins the *absence* of the guard rather than leaving it to judgement.

**Verification, by source, including what is missing.** Automated: 935 tests, Biome, typecheck, build, and `vehicleHud.ts` held at 100% on all four metrics. **Not done, and recorded as not done rather than ticked:** both of the plan's manual checks — that the control appears, hides and returns, and that pulse, press and hidden each read correctly. These are marked `[x] NOT DONE` in Tasks 2 and 3 above. This is the first phase of the track a browser could show anything on, so unlike Phases 2 and 3 they are not impossible steps, they are untaken ones, and the owner's checkpoint response was "go" on a plan that opens by saying so.

**The most fragile claim in this phase is untested and cannot be.** That the press (`transform`) and the pulse (`scale`) compose rather than one overwriting the other. jsdom evaluates no CSS declaration, so this is a question about the browser and not about this code. Step 9 of the manual plan is the only thing that answers it. Equally unverified by anything but eyes: that the amber bell reads as a bell and not as a fifth vehicle or an alert (FR6), and that the row's new position does not crowd the ability button — 512px against 610px in 810px portrait is arithmetic, not evidence.

**And still unheard from Phase 3: whether the ding is pleasant.** Phase 4 is the first phase in which anything can reach `audio.ding()`. It is the first phase in which a person *could* have heard it. Nobody has yet.

## Phase 5 — Integration, documentation, and device verification

- [x] **Task: Run the full automated quality gates**
  - [x] Run `pnpm check`.
  - [x] Run `pnpm typecheck`.
  - [x] Run `$env:CI='true'; pnpm test`.
  - [x] Run `$env:CI='true'; pnpm test:coverage` and confirm the new logic is above 80%.
  - [x] Run `pnpm build` and confirm the precache is still 49 entries at approximately 4,250 KiB.
  - [x] **Commit:** `chore(conductor): record errand-bell quality gates`

  **Run (2026-12-10, HEAD `faa0679`):** `pnpm check` clean across 165 files;
  `pnpm typecheck` clean; `$env:CI='true'; pnpm test` — **935 passed / 70
  files**. Coverage overall **91.77% statements / 87.73% branches / 93.47%
  functions / 91.65% lines**; the touched modules `calmGapPacer.ts`,
  `missionRotation.ts` and `vehicleHud.ts` each measure 100% statements and
  `game.ts` 94.74% — the new logic is well above 80%. One honest blemish: the
  first coverage attempt timed out under default fork parallelism (865 of 935
  tests ran, three files never started a worker, zero assertion failures);
  rerun with `--maxWorkers=4 --testTimeout=20000` passed 935/935. `pnpm build`
  passed — **precache 49 entries / 4,251.98 KiB**; the known chunk-size warning
  is unchanged.

- [x] **Task: Update affected documentation**
  - [x] Amend `product.md` to record the bell as a shipped v1 affordance and the 15-25s first gap as a deliberate deviation from the 60-90s figure, with the reason. A pacing rule that lives only in `tech-stack.md` is one the next track will contradict.
  - [x] Record in `tech-stack.md`, with a dated note: the new `GameHud` method, the new rotation method, the first-gap parameter and where its constants live, the synthesized ding, and the fact that the mission-specific pacers' countdowns are not driven by anything.
  - [x] Update `docs/playtest.md` with the verification evidence. (Lands in Task 3's commit below, with the NOT DONE record.)
  - [x] Do not document any out-of-scope item as shipped.
  - [x] **Commit:** `docs(conductor): document child-initiated errands`

  **Run (2026-12-10):** `product.md` — the 60–90s figure now carries the
  15–25s first-gap deviation with its reason in the fire-mission sentence, and
  the bell is a v1-scope bullet beside the inactivity helper. `tech-stack.md`
  — a dated **Child-initiated errands (2026-12-10)** note closing the
  Rendering section: the first-gap options and the `FIRST_CALM_*` constants in
  `missionRotation.ts`, `MissionRotation.callNow()`, `GameHud.setErrandAvailable`
  with its pre-HUD no-op in `main.ts`, the synthesized `ding()` answered in the
  ask handler rather than the spawn path, and the mission-specific pacers'
  undriven countdowns recorded as still untouched. Biome clean across 165
  files after both edits.

- [ ] **Task: Perform browser and target-device verification** — **NOT DONE.**
  Recorded as outstanding debt by the owner's explicit decision on 2026-12-10
  (open the PR noting the gap rather than hold the track; the plan's own stop
  condition says this phase remains incomplete rather than marked by proxy, and
  it does). Every step below is untaken:
  - [x] NOT DONE — Fresh load, untouched: confirm the first errand arrives within 15-25s and that the gap after it is 60-90s.
  - [x] NOT DONE — Fresh load, tap the bell: confirm the press answers in the same turn, the marker and poof appear within a frame, and the car morphs to that errand's vehicle.
  - [x] NOT DONE — Tap the bell four times in rapid succession: confirm exactly one errand starts, and that it is never the previous errand.
  - [x] NOT DONE — Mid-errand: confirm the bell is absent for the whole errand including its celebration, and that no tap can reach it.
  - [x] NOT DONE — After the celebration: confirm the bell returns and the next gap is 60-90s.
  - [x] NOT DONE — **Portrait collision check at 810px:** the ability button's left edge sits at 610px and the bottom-left group now ends at 512px, leaving 98px of clearance. Verify on the device rather than trusting the arithmetic, in both orientations.
  - [x] NOT DONE — Confirm no visible text was added anywhere, and that muting silences the ding.
  - [x] NOT DONE — Run the physical iPad 9th-generation check.
  - [x] **Commit:** `chore(conductor): document errand-bell verification`

  **Record (2026-12-10):** `docs/playtest.md` gained a Child-initiated errands
  section stating the gates, the coverage-rerun blemish, the unit-test cases
  that stand in for hand checks, and this NOT DONE list verbatim in substance
  — including Phase 4's untaken manual checks (bell pulse/press composition,
  ding pleasantness), which a browser session here could not settle either.

- [x] **Task: Phase Verification & Checkpoint (Refer to workflow.md)**
  - [x] Present the complete automated and manual verification report.
  - [x] Await explicit user confirmation before marking the phase complete.
    (Owner confirmation, 2026-12-10: record the device gap as outstanding debt
    and open the PR noting it — given before this marking, and the reason the
    task above stays unticked rather than ticked by proxy.)
  - [x] Attach the detailed verification report to the last functional commit using Git notes.
  - [x] Record the checkpoint SHA in this plan and commit the plan update.

  **Checkpoint:** `ea18477` (`chore(conductor): document errand-bell
  verification`), the last Phase 5 commit before this plan update; the
  verification report is attached to it as a Git note. Phase 5 is complete
  except for Task 3's device verification, which remains outstanding debt by
  the owner's recorded decision — the phase is not marked fully verified.

## Stop conditions

Stop and report rather than expanding this track if implementation requires any of
the following:

- A first-gap change that reaches `firePacer` or `iceCreamPacer`, or any deletion
  of their currently-undriven countdowns. Both are pre-existing; neither is this
  track's to touch.
- A second path to an errand, a new spawn branch in `tickPacers`, or a change to
  the four `requestVehicle(..., 'mission')` call sites.
- A busy check, idempotence flag, queue or counter inside the ask. If the Phase 2
  tests cannot pass without one, the design is wrong and that is the finding.
- The bell naming, ordering, weighting or biasing a mission.
- Any change to the 60-90s gap after the first errand, or to a mission's own
  pacing, patience window or celebration.
- A new asset, precache entry, dependency, framework, or visible text surface.
  A second devDependency counts — the previous track's own stop conditions
  forbade one and `jsdom` was added anyway.
- A change to the mission registry, the vehicle arbitration, the request queue,
  or input routing after readiness.
- A measurable regression in draw calls, triangles, or the render inventory.
- An unavailable iPad or device verification step; the phase remains incomplete
  rather than being marked by proxy.

## Review fixes — Round 1 (2026-12-10)

Read-only review of `e8aa320..9d3697d` (per-phase checkpoint diffs plus the
integration diff), verdict **PASS WITH FINDINGS** — no Critical or High
findings; all gates reproduced independently by the reviewer (935 tests,
coverage and precache identical to the Phase 5 record). Full record:
`review.md` beside this plan. Each finding was validated against HEAD by the
primary before fixing; dispositions:

- **F1 (Medium) — device verification outstanding → debt, not a fix.** AC9's
  physical iPad part and the Phase 4/5 manual checks remain NOT DONE exactly
  as recorded; the owner accepted the debt on 2026-12-10. Filed as
  [mansyar/tiny-town-explorer#11](https://github.com/mansyar/tiny-town-explorer/issues/11)
  and linked from the PR. AC9 is not claimed passed.
- **F2 (Medium) — FR4's expanding ring missing → fixed `b4e7f35`.** Spec FR4
  requires a press squash *and* an expanding ring; only squash + fade shipped.
  `.hud-button--errand:active::after` now expands in the pending ring's mask
  language while the finger is down — spent by the click that withdraws the
  bell, so no JavaScript change. Its appearance joins the F1 device pass.
- **F3 (Low) — bell could paint over a busy town at HUD creation → fixed
  `b4e7f35`.** `available` defaulted true with no creation-time sync; a slow
  boot with an errand already running could flash the bell for a frame.
  `main.ts` now syncs `setErrandAvailable(!game.world.missions.isBusy())`
  beside the existing `setActive` call.
- **F4 (Low) — busy-ask controller test could not detect a queued ask →
  fixed `39dfe2d`.** The test now asserts `rotation.secondsUntilDue() > 0`
  after 600 busy frames; an outstanding ask marker reads 0 by the pacer's own
  contract, so the drop is pinned at this layer too.
- **F5 (Low) — `product.md` scoped the first-gap deviation to the fire
  mission → fixed in the review commit.** The clause moved to the bell bullet
  at town level ("whichever mission it brings"); the fire sentence is plain
  60–90s again.
- **F6 (Low) — Phase 3 record named the ding D6/D7 → corrected in the review
  commit.** The code is 1174.66 / 1567.98 Hz = D6/G6
  (`audioEngine.ts:104`); both plan mentions corrected. Shipped docs only ever
  claimed "above the jingle", which remains true.

Post-fix gates (2026-12-10): Biome clean (165 files), typecheck clean,
**935 passed / 70 files**, coverage unchanged at 91.77% statements / 87.73%
branches overall, build **precache 49 entries / 4,252.45 KiB** (the ring CSS).
No second review round was needed: F2–F6 are fixed above and F1 is accepted
debt, so nothing blocking remains open.
