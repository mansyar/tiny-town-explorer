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

## Phase 1 — Shorten only the town's first gap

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

- [ ] **Task: Phase Verification & Checkpoint (Refer to workflow.md)**
  - [ ] Identify the changed production and test files and their corresponding tests.
  - [ ] Run the exact targeted test and quality commands.
  - [ ] Present the results, commit SHA, and a detailed verification report; wait for explicit checkpoint confirmation.

## Phase 2 — Let the rotation be asked

- [ ] **Task: Add red tests for the ask**
  - [ ] Assert the ask makes the next `update` return a mission id, with the town idle.
  - [ ] Assert the ask itself returns nothing and starts nothing — `update` stays the only place a mission id is ever produced.
  - [ ] Assert two asks before one `update` yield exactly one mission id, and the clock is already back to 60-90s afterwards. This is the mash-safety property and the reason no idempotence guard is written.
  - [ ] Assert an ask while the town is busy yields nothing, and does not consume the pending gap — the existing busy gate wins, not a new check.
  - [ ] Assert the mission produced after an ask is never the one that just ran, across a sequence of asks.
  - [ ] Assert `secondsUntilDue()` reports due immediately after the ask.
  - [ ] **Run:** `$env:CI='true'; pnpm test -- src/game/mission/calmGapPacer.test.ts src/game/mission/missionRotation.test.ts` — record the pre-existing count and the red baseline. **Commit:** `test(rotation): red tests for asking the town`

- [ ] **Task: Implement the ask as a due marker**
  - [ ] Add one method to the pacer that marks the pending gap due, and nothing else: no mission id, no side effect on `lastHouseId`, no re-roll.
  - [ ] Expose it on `MissionRotation` under a town-facing name.
  - [ ] Leave `update` byte-for-byte unchanged apart from consuming the marker, so the re-roll still happens inside the same call and a second marker cannot produce a second draw.
  - [ ] Do not add a busy check, an idempotence flag, a queue, or a counter. If any of those turn out to be needed to make the tests pass, stop and report instead.
  - [ ] **Run:** the Phase 2 command above — all green. `pnpm check`, `pnpm typecheck`, and the full suite clean. **Commit:** `feat(rotation): let the town be asked for its next errand`

- [ ] **Task: Phase Verification & Checkpoint (Refer to workflow.md)**
  - [ ] Identify the changed production and test files and their corresponding tests.
  - [ ] Run the exact targeted test and quality commands.
  - [ ] Present the results, commit SHA, and a detailed verification report; wait for explicit checkpoint confirmation.

## Phase 3 — Answer the ask in the controller, and sound it

- [ ] **Task: Add red tests for the controller's half**
  - [ ] Assert the HUD is told the errand is available when the town is idle, and unavailable the moment a mission is running.
  - [ ] Assert availability flips to unavailable in the same frame the errand starts, not one frame later.
  - [ ] Assert the availability flag carries a boolean only, so the HUD never learns which errand is coming.
  - [ ] Assert asking marks the rotation due and starts nothing synchronously; the errand appears on the next `advance`.
  - [ ] Assert asking while a mission is running produces no errand, satisfied by the existing pacer busy gate rather than by a new check in the controller.
  - [ ] Assert the existing vehicle arbitration, mission sequencing and celebration tests still pass unmodified.
  - [ ] **Run:** `$env:CI='true'; pnpm test -- src/game/game.test.ts` — record the pre-existing count (66 on record) and the red baseline. **Commit:** `test(game): red tests for asking the town from the HUD`

- [ ] **Task: Wire the ask through the controller and the port**
  - [ ] Add one `GameHud` method carrying a boolean, and one `Game` method the HUD's callback invokes.
  - [ ] Keep the port no-oping before the real HUD exists, matching the existing closures in `main.ts`.
  - [ ] Read availability from `!missions.isBusy()` at the point `game.ts` already reads that predicate to gate the pacers, so the button and the spawn gate cannot disagree.
  - [ ] Reuse the existing dispatch: the ask marks the rotation due and `tickPacers` starts the errand. Add no new spawn branch, and do not touch the four `requestVehicle(..., 'mission')` call sites.
  - [ ] **Run:** the Phase 3 command above — all green. **Commit:** `feat(game): offer and answer the town's errand`

- [ ] **Task: Add the bell's sound**
  - [ ] Synthesize a short rising two-note ding at call time, modelled on the existing jingle, so no file and no precache entry is added.
  - [ ] Keep it silent when muted and before the audio unlock, exactly as every other sound.
  - [ ] Extend `audioEngine.test.ts` for the schedule and both silences.
  - [ ] **Run:** `$env:CI='true'; pnpm test -- src/game/audio/audioEngine.test.ts` — red first, then green. **Commit:** `feat(audio): synthesize the bell's ding`

- [ ] **Task: Phase Verification & Checkpoint (Refer to workflow.md)**
  - [ ] Identify the changed production and test files and their corresponding tests.
  - [ ] Run the exact targeted test and quality commands.
  - [ ] Present the results, commit SHA, and a detailed verification report; wait for explicit checkpoint confirmation.

## Phase 4 — Build and style the bell

- [ ] **Task: Extend `vehicleHud.test.ts` for the new control**
  - [ ] Assert the control exists, carries no visible text, and is a `type="button"` with an `aria-label` for assistive tech, matching the other four.
  - [ ] Assert it is available on creation and hidden when the availability flag is false, and that the two states are distinct classes rather than inline styles.
  - [ ] Assert a tap invokes the callback and withdraws the control in the same turn, with no `await` between.
  - [ ] Assert the four vehicle buttons, the ability button and the mute button are unaffected by the new group's presence and ordering.
  - [ ] **Run:** `$env:CI='true'; pnpm test -- src/game/hud/vehicleHud.test.ts` — keep this file at 100% on all four metrics, which is what it measures today. **Commit:** `test(hud): cover the bell in the vehicle HUD`

- [ ] **Task: Build the bell in its own group**
  - [ ] Create a wrapper group before the vehicle row so the four vehicle buttons keep reading as one group, and place the control in that group.
  - [ ] Give it a bell glyph on a 24x24 `viewBox` that reads at 48px and cannot be mistaken for a vehicle, an ability, or an error.
  - [ ] Reuse the existing `.hud-button` shape and the `is-hidden` pattern from `.hud-button--ability.is-hidden`.
  - [ ] Manual verification: the control is present after boot, absent while an errand runs, and back after the celebration.
  - [ ] **Run:** `$env:CI='true'; pnpm test -- src/game/hud/vehicleHud.test.ts` and `pnpm typecheck`. **Commit:** `feat(hud): build the errand bell`

- [ ] **Task: Style the bell in `index.html`**
  - [ ] Position the new group left of the vehicle row by class, per the styling convention, and give the bell its own colour token alongside the four vehicle colours.
  - [ ] Reuse the police button's `@keyframes police-pulse` for the availability pulse rather than adding a second animation. Confirm the two can never run together: the police pulse runs only while a police errand is pending, which is when this control is hidden.
  - [ ] Keep the press answer a transform on the control itself, so an availability pulse on the same element cannot overwrite it. This is the same composition trap the police beacon hit, where `scale` had to be animated separately from `transform`.
  - [ ] Manual verification: pulse, press, and hidden each read correctly, and the press still reads while the pulse is running.
  - [ ] **Run:** `pnpm check` and `pnpm typecheck`. **Commit:** `style(hud): style the errand bell`

- [ ] **Task: Phase Verification & Checkpoint (Refer to workflow.md)**
  - [ ] Identify the changed production and test files and their corresponding tests.
  - [ ] Run the exact targeted test and quality commands.
  - [ ] Present the results, commit SHA, and a detailed verification report; wait for explicit checkpoint confirmation.

## Phase 5 — Integration, documentation, and device verification

- [ ] **Task: Run the full automated quality gates**
  - [ ] Run `pnpm check`.
  - [ ] Run `pnpm typecheck`.
  - [ ] Run `$env:CI='true'; pnpm test`.
  - [ ] Run `$env:CI='true'; pnpm test:coverage` and confirm the new logic is above 80%.
  - [ ] Run `pnpm build` and confirm the precache is still 49 entries at approximately 4,250 KiB.
  - [ ] **Commit:** `chore(conductor): record errand-bell quality gates`

- [ ] **Task: Update affected documentation**
  - [ ] Amend `product.md` to record the bell as a shipped v1 affordance and the 15-25s first gap as a deliberate deviation from the 60-90s figure, with the reason. A pacing rule that lives only in `tech-stack.md` is one the next track will contradict.
  - [ ] Record in `tech-stack.md`, with a dated note: the new `GameHud` method, the new rotation method, the first-gap parameter and where its constants live, the synthesized ding, and the fact that the mission-specific pacers' countdowns are not driven by anything.
  - [ ] Update `docs/playtest.md` with the verification evidence.
  - [ ] Do not document any out-of-scope item as shipped.
  - [ ] **Commit:** `docs(conductor): document child-initiated errands`

- [ ] **Task: Perform browser and target-device verification**
  - [ ] Fresh load, untouched: confirm the first errand arrives within 15-25s and that the gap after it is 60-90s.
  - [ ] Fresh load, tap the bell: confirm the press answers in the same turn, the marker and poof appear within a frame, and the car morphs to that errand's vehicle.
  - [ ] Tap the bell four times in rapid succession: confirm exactly one errand starts, and that it is never the previous errand.
  - [ ] Mid-errand: confirm the bell is absent for the whole errand including its celebration, and that no tap can reach it.
  - [ ] After the celebration: confirm the bell returns and the next gap is 60-90s.
  - [ ] **Portrait collision check at 810px:** the ability button's left edge sits at 610px and the bottom-left group now ends at 512px, leaving 98px of clearance. Verify on the device rather than trusting the arithmetic, in both orientations.
  - [ ] Confirm no visible text was added anywhere, and that muting silences the ding.
  - [ ] Run the physical iPad 9th-generation check.
  - [ ] **Commit:** `chore(conductor): document errand-bell verification`

- [ ] **Task: Phase Verification & Checkpoint (Refer to workflow.md)**
  - [ ] Present the complete automated and manual verification report.
  - [ ] Await explicit user confirmation before marking the phase complete.
  - [ ] Attach the detailed verification report to the last functional commit using Git notes.
  - [ ] Record the checkpoint SHA in this plan and commit the plan update.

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
