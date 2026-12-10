/**
 * Which mission the town takes next — the shared calm-gap clock with FR11's
 * one new rule folded in: never the same mission twice in a row.
 *
 * Built directly on `createCalmGapPacer`: every candidate mission is handed in
 * as a "house" standing at the same point, and the separation distance is 0.
 * That degenerates the pacer's distance rule to exactly what the spec asks —
 * prefer any mission except the one that just ran — while inheriting the
 * tested 60–90s re-roll, the busy gate (a running mission pauses the whole
 * countdown) and the uniform `floor(random × candidates)` draw for free.
 *
 * The pool is whatever missions can actually spawn today; `main.ts` widens it
 * as missions land (park and puppy join in Phase 5). Drawing only among
 * runnable missions keeps a due tick from going nowhere.
 *
 * Where each mission lands (house, litter field, hiding spot) stays that
 * mission's own business; this module only answers *when* and *who*.
 */

import { CALM_MAX_SECONDS, CALM_MIN_SECONDS, createCalmGapPacer } from './calmGapPacer';
import type { MissionId } from './missionRegistry';

/**
 * The town's opening quiet gap (spec FR5), and the deliberate v1 deviation
 * from the 60-90s window the rest of the pacer ships.
 *
 * A 3-to-5-year-old who opens the app and taps around has one minute and a half
 * of nothing to drive to before the first errand arrives, and the helper hand
 * only wakes once a mission is already `awaiting`. Fifteen to twenty-five
 * seconds is long enough not to ambush a child who is still working out that
 * the car moves, and short enough that a child who has given up is not in
 * silence. Every later gap re-rolls the shipped window, so the town still
 * breathes; this only changes how the session opens.
 */
export const FIRST_CALM_MIN_SECONDS = 15;
export const FIRST_CALM_MAX_SECONDS = 25;

export interface MissionRotationOptions {
  /** Missions eligible to be drawn, in stable order. */
  readonly missions: readonly MissionId[];
  /**
   * Overrides for the calm gap. The shipped 60-90s window is the default, so
   * only tests and the dev-only `?calmGap=` override (`devCalmGap`) ever pass
   * anything else.
   */
  readonly minSeconds?: number;
  readonly maxSeconds?: number;
  /** Injectable for deterministic tests; defaults to `Math.random`. */
  readonly random?: () => number;
}

export interface MissionRotation {
  /** Seconds left before the town is due for another mission. */
  secondsUntilDue(): number;
  /** The mission that went last, or `undefined` before the first draw. */
  lastMissionId(): MissionId | undefined;
  /**
   * Asks the town for its next errand now, ahead of the calm gap.
   *
   * The errand chosen is the one the rotation would have drawn anyway, minus
   * the one that just ran: the ask changes *when*, never *which*, so the
   * town cannot be argued into a particular errand. Nothing is drawn here —
   * `update` stays the only place a mission id appears.
   */
  callNow(): void;
  /**
   * Ticks the calm gap and returns the mission to run, if it is time.
   *
   * `busy` is true while any mission is already running: the countdown pauses
   * so a mission that took two minutes is followed by a full calm gap, not by
   * the next one the instant it ends.
   */
  update(deltaSeconds: number, busy: boolean): MissionId | undefined;
}

export function createMissionRotation(options: MissionRotationOptions): MissionRotation {
  // The dev override wins over both ranges, including the first. A developer
  // running `?calmGap=2` is testing mission arrival, not the opening wait, so
  // it would be no use to them if the first errand still held a real 15s.
  const firstMinSeconds = options.minSeconds ?? FIRST_CALM_MIN_SECONDS;
  const firstMaxSeconds = options.maxSeconds ?? FIRST_CALM_MAX_SECONDS;

  const pacer = createCalmGapPacer({
    // All at the same point with a zero separation: the distance rule becomes
    // "any candidate except the last one drawn", which is FR11 verbatim.
    houses: options.missions.map((id) => ({ id, position: { x: 0, z: 0 } })),
    minDistance: 0,
    minSeconds: options.minSeconds ?? CALM_MIN_SECONDS,
    maxSeconds: options.maxSeconds ?? CALM_MAX_SECONDS,
    firstMinSeconds,
    firstMaxSeconds,
    random: options.random,
  });

  return {
    secondsUntilDue: () => pacer.secondsUntilDue(),
    // Justified upcast: every pool member was handed in as a MissionId, so
    // the pacer can only ever remember one.
    lastMissionId: () => pacer.lastHouseId() as MissionId | undefined,
    callNow: () => pacer.callNow(),
    update: (deltaSeconds, busy) =>
      pacer.update(deltaSeconds, busy) as MissionId | undefined,
  };
}
