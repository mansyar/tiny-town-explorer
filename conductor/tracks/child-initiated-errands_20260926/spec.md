# Specification: Child-Initiated Errands

**Type:** Feature
**Branch:** `track/child-initiated-errands`
**Track ID:** `child-initiated-errands_20260926`

## 1. Overview

For the first minute of every session, the town has nothing to say.

`createCalmGapPacer` initialises its countdown at construction with a full roll
of the shipped gap — `let remaining = rollCalmGap()` (`calmGapPacer.ts:78`) —
where `CALM_MIN_SECONDS` is 60 and `CALM_MAX_SECONDS` is 90
(`calmGapPacer.ts:18,20`). `createMissionRotation` delegates straight to that
pacer (`missionRotation.ts:57-59`), so the very first errand of a session is 60
to 90 seconds after the game becomes playable.

The helper hand does not cover the gap. It is fed by `missionFocus`, the
town-wide focus resolver, and only traces a route once a mission is
`awaiting`. While the town is idle there is no marker, no helper, and no
mission — the child has four cars to drive and nothing that suggests driving
one *to* something. A child who opens the app, taps around for a minute, and
stops has played the whole game and seen none of it.

That collides with the product definition on two counts. The first success
criterion is that a 3-to-5-year-old completes a fire mission without adult
help **in their first session**. And "Pure Agency" is the pillar that says every
tap the child makes gets an immediate, visible answer — which is an argument
for the child driving the town's schedule, not only waiting on it.

`product.md` also lists "repeated ineffective taps" as a frustration marker
that must not be attributable to controls. Right now the most likely early tap
sequence is: tap the car, tap a house, tap the car again, get nothing but a
car. Nothing is broken, but nothing is reachable either.

This track adds one affordance — a bell the child can ring to ask the town for
its next errand now — and shortens the first quiet gap so a passive child is
not left waiting out a minute and a half of silence.

## 2. Goals

1. A child can start an errand by tapping something, at any time the town is
   idle, without an adult and without reading anything.
2. Preserve every pacing rule the town already runs: one errand at a time, never
   the same errand twice in a row, a 60-to-90-second gap between errands.
3. Answer the tap in the same turn it arrives, on the same pattern the vehicle
   switcher adopted on 2026-09-26.
4. Change no render cost, no precache size, and no existing behaviour.

## 3. Functional requirements

### FR1 — The bell asks for the next errand

- A dedicated, always-distinct control must let the child summon the town's
  next errand. Tapping it must start the next errand the rotation would
  otherwise start, immediately.
- The errand that lands must be chosen by the existing rotation, honouring the
  never-the-same-errand-twice rule. The bell must not name, prefer, or bias a
  mission; it may only make the next draw due now.
- Because `tickPacers` already dispatches every mission's start and every
  mission's start already requests its own vehicle — `requestVehicle('fire',
  'mission', …)` at `game.ts:515`, `'iceCream'` at `game.ts:540`, `'garbage'`
  at `game.ts:896`, `'police'` at `game.ts:1494` — the errand must inherit the
  existing marker, poof, vehicle morph and route sequence unchanged. No new
  spawn path may be added.

### FR2 — The bell exists only while the town is idle

- The control must be visible from the moment the HUD exists until the moment
  an errand is running, and hidden for the duration of that errand.
- "Idle" must be `!missions.isBusy()` — the same fail-closed town-wide gate
  `tickPacers` already passes to `rotation.update` (`missionRegistry.ts:91-95`).
  The control's availability and the gate that actually spawns an errand must
  be one predicate, so they cannot disagree.
- A mission that reports no idle state counts as busy. A half-wired entry must
  never open the control by omission.
- The control must not appear during boot, while the boot overlay is up.

### FR3 — One ask, one errand

- The control must withdraw in the same turn as the tap that activated it, on
  the instant-answer pattern `enqueueVehicleRequest` already uses for the
  pending switch ring. Mashing the control must not queue, defer, or stack
  errands.
- Asking while the town is busy must be impossible through the UI, because the
  control is not there. No additional runtime guard is required for that case,
  and none may be added: the button is withdrawn synchronously and the frame
  loop is single-threaded, so a second tap cannot be delivered before the
  errand has begun.
- Asking must not disturb the errand that is already running.

### FR4 — The ask is answered in the same turn

- Tapping the control must produce a visible change to that control in the same
  turn as the pointer event, before any `await`.
- The change must be the press itself, not a delayed confirmation: a press
  squash and an expanding ring, in the visual language already on screen.
- The errand's own marker and its poof must appear within one frame of the tap.
- While the control is available it must invite the tap with the same slow,
  gentle pulse the police button already uses. The police pulse runs only while
  a police errand is pending, which is exactly when this control is hidden, so
  the two animations can never run at once.
- Its sound must be synthesized at call time, as the ice-cream jingle already
  is. No new audio file, no new precache entry.

### FR5 — A passive child is not left in silence

- The **first** gap of a session must be 15 to 25 seconds rather than 60 to 90.
- Every gap after that must remain 60 to 90 seconds, randomized as today. This
  is a deliberate, documented deviation from the 60-to-90-second figure in
  `product.md` and must be recorded there, not silently applied.
- A child who used the bell does not get a permanently shorter town. Asking buys
  one instant errand; the clock re-rolls to the shipped range afterwards,
  including the gap following a bell-triggered errand.
- The shortened first gap must not change the errand's own pacing, its patience
  window, or its celebration.

### FR6 — Zero text, and no new concept to learn

- No visible string may be introduced anywhere, including the parent panel.
- The bell's glyph must be legible at 48px, must not be confusable with the four
  vehicle glyphs or the four ability glyphs, and must not read as an error or
  alarm — nothing in this town is ever wrong.
- The control must be a button with native touch targeting, in its own visual
  group, so that the four vehicle buttons keep reading as one group of "the
  same kind of thing" and the bell reads as "about the town, not the car".

## 4. Non-functional requirements

- The control must be at least 72x72px, matching the 84px of the vehicle buttons.
- It must not collide with the ability button in portrait on the floor device.
  The ability button is right-anchored at `right: 104px` and is 96px wide, so on
  an iPad 9th-generation portrait viewport of 810 CSS px its left edge is at
  610px. The bottom-left group is currently `20 + (4 x 84 + 3 x 18)` = 410px.
  Adding one 84px control in its own group with an 18px gap moves that edge to
  512px, leaving 98px of clearance. This must be verified at 810px, not
  assumed.
- No new draw call, no new triangle, no per-frame cost after readiness.
- The precache must stay at 49 entries and approximately 4,250 KiB.
- The new logic must be unit-testable with no DOM, no WebGL, and no wall clock.
  The control's own DOM behaviour extends `vehicleHud.test.ts`, which is
  currently 14 cases at 100% on all four metrics and is no longer
  coverage-excluded.
- `GameHud` grows only the one method this needs, and must keep no-oping
  before the real HUD exists, exactly as it does today.

## 5. Acceptance criteria

- **AC1 — A child can start an errand:** from a fresh load, tapping the bell
  starts an errand within one frame, complete with its marker and its poof.
- **AC2 — The errand is a legal one:** the errand the bell produces is never
  the one that just ran, across repeated taps.
- **AC3 — Inherited sequence:** a bell-triggered errand requests its own
  vehicle exactly as a pacer-fired one does, and the child sees the same poof,
  morph and route they see today.
- **AC4 — One at a time:** the bell is visible while idle and absent for the
  whole of a running errand, including its celebration. Mashing it produces
  exactly one errand.
- **AC5 — Answered immediately:** the pressed control visibly changes in the
  same turn as the tap.
- **AC6 — No silent minute:** a fresh load that is left alone produces its
  first errand within 15 to 25 seconds.
- **AC7 — The town still breathes:** the gap after any completed errand,
  bell-triggered or not, is 60 to 90 seconds.
- **AC8 — No text:** nothing readable is added to the screen.
- **AC9 — No regressions:** existing tests pass unmodified, new tests pass,
  `pnpm check`, `pnpm typecheck`, `CI=true pnpm test` and `pnpm build` pass,
  new logic is above 80% coverage, the scene inventory and draw-call counts are
  unchanged, the precache is unchanged, and the physical iPad 9th-generation
  check passes in both orientations.
- **AC10 — Honest record:** `product.md` records the shortened first gap and
  the bell, and `tech-stack.md` records the new port method, the new rotation
  method and the synthesized sound.

## 6. Out of scope

- Teaching tap-to-drive while the town is idle. The helper hand teaching a
  drive tap in free play would be the natural companion to this track and was
  considered; it reaches into `helperHand` and needs a new focus resolver for
  free play, so it stays a separate track.
- Any change to the 60-to-90-second gap after the first errand.
- Naming, biasing, weighting or prioritising which errand the bell produces.
- New missions. `product.md` records that all four shipped on one shared
  framework and that no new missions are planned.
- Any audio file. The bell's sound is synthesized.
- Persisting anything, including whether the bell has been used.
- The install hint, the parent panel, the mute control, and the vehicle
  arbitration, all of which stay exactly as they are.
- Adaptive resolution, pixel-ratio policy, bundle chunking, and the deferred
  Vite chunk-size warning.
- `prefers-reduced-motion`. The house has no such block today; the bell's pulse
  would be the first thing to honour one, which makes it a broader track than
  this one.

## 7. Technical notes

- The ask belongs on `MissionRotation` as a single method that marks the pending
  gap due. It must not draw an errand itself: `tickPacers` stays the only place
  that turns "due" into "an errand starts", and it already covers all four
  missions in a stable order.
- Because the pacer consumes the due marker and re-rolls inside the same
  `update` call, a second ask in the same frame cannot produce a second errand.
  That is why no idempotence guard is warranted.
- The first gap is a separate constant from the shipped range, applied once at
  construction. It must not leak into the re-roll.
- Availability is `!missions.isBusy()`, read where `game.ts` already reads it to
  gate the pacers. The port method carries a boolean, not a mission id, so the
  HUD never learns which errand is coming.
- The port in `main.ts` gains a matching no-op closure, preserving the
  pre-HUD contract.
- `vehicleHud.ts` builds a new wrapper group so the four vehicle buttons keep
  their own group; `index.html` gains the styling by class, alongside the
  existing `.hud-button` rules, and the pulse reuses the police keyframes
  rather than introducing a second animation.
