/**
 * FX/audio wiring, kept apart from the coordinator.
 *
 * Every sound-and-visual pair the game throws lives here behind one narrow
 * port: the bonk chime at its counting edge, the bursts and flash an ability
 * cast asks for, the morph and pond puffs, and the celebration hookups
 * (sun, cheer, drop, confetti/cones, sparkle) every mission completion runs
 * through. The coordinator injects the three feedback objects it already
 * owns — the ability FX pool, the audio engine's `play`/`sploosh` slice, and
 * the sun — plus two callbacks for the mission side effects those casts
 * carry (the garbage sweep and the siren's puppy answer), so this module
 * never imports `game.ts` and the wiring stays testable apart from the
 * missions it serves. The bonk count also lives here, as its single source
 * of truth: counted at the car's frame rather than at the edge that samples
 * it, so a frame with several bonks chimes exactly once.
 */
import type { SampledSound } from '../audio/audioEngine';
import type { MissionCelebrationDeps } from '../mission/missionCelebration';
import type { SunFx } from '../mission/sunFx';
import type { Vec2 } from '../town/townTypes';
import type { AbilityEvent } from '../vehicle/vehicleSystem';
import type { AbilityFx } from './abilityFx';

/**
 * The ports the wiring needs from the coordinator: the bursts and siren
 * flash pool, the two audio voices the pairs use, the sun a celebration
 * brings out, and the two mission answers an ability cast hands back to
 * whoever owns them. Everything stays a callback or a narrow object slice
 * so the seam owns only the wiring, never the missions or the scene.
 */
export interface FxAudioWiringDeps {
  /** Throws bursts and flashes; called through the pool on every cast. */
  fx: Pick<AbilityFx, 'burst' | 'flash'>;
  /** The sampled voices the wiring pairs with its visuals. */
  audio: {
    /** Fire a loaded sample. Silent until unlocked. */
    play(id: SampledSound): void;
    /** The pond splash: a soft round drop of tones. */
    sploosh(): void;
  };
  /** The town's applause, brought out by a celebration recipe. */
  sun: Pick<SunFx, 'show'>;
  /**
   * The garbage truck's sweep (FR4), run after the gulp burst lands: the
   * cast's one gulp voices the group while each swept piece poofs in
   * `absorb`. The coordinator owns the litter and the pickup rules.
   */
  onGulpSweep(): void;
  /**
   * The siren's second job (FR7), run after the flash: answering a drawn
   * pup if one is waiting. The coordinator owns the pup round and the HUD.
   */
  onSirenCast(): void;
}

export interface FxAudioWiring {
  /**
   * The celebration hookups shared by every mission (FR3): each recipe item
   * is shown and heard here — sun, cheer, drop, or the burst fallback for
   * confetti/cones — plus the unified sparkle (FR4), one extra burst at the
   * same site right after the recipe's cheer, so the reward is never
   * sound-only. The celebration module's latch makes it once per completion.
   */
  readonly celebrationDeps: MissionCelebrationDeps;
  /**
   * Counts bonks at the edge: plays the chime once when the motor's total
   * has moved past the last one heard, and never replays a count already
   * heard.
   */
  noteBonkCount(count: number): void;
  /** The morph puff: the burst a committed morph throws, with its poof. */
  morphPuff(at: Vec2, heading: number): void;
  /**
   * The pond splash's visual half: the droplet poof the car raises on
   * entering the water, paired with the sploosh so muted play still reads
   * the water (FR10).
   */
  pondSplash(at: Vec2, heading: number): void;
  /**
   * One cast event, seen and heard: the bursts every vehicle has always
   * had, the garbage sweep and the siren answer handed back to the
   * coordinator. The jingle is heard rather than seen; its cones are their
   * own event and burst.
   */
  applyAbilityEvent(event: AbilityEvent, at: Vec2, heading: number): void;
}

export function createFxAudioWiring(deps: FxAudioWiringDeps): FxAudioWiring {
  // Bonks are counted here, not at the edge: the engine chime belongs to the
  // car's frame, which is the coordinator's, and this is its one count.
  let bonks = 0;

  const celebrationDeps: MissionCelebrationDeps = {
    play: (what, at) => {
      if (what === 'sun') {
        deps.sun.show(at);
      } else if (what === 'cheer') {
        deps.audio.play('cheer');
      } else if (what === 'drop') {
        deps.audio.play('drop');
      } else {
        deps.fx.burst(what, at, 0);
      }
    },
    sparkle: (at) => deps.fx.burst('sparkle', at, 0),
  };

  return {
    celebrationDeps,

    noteBonkCount(count): void {
      if (count > bonks) {
        bonks = count;
        deps.audio.play('bonk');
      }
    },

    morphPuff(at, heading): void {
      deps.fx.burst('poof', at, heading);
      deps.audio.play('poof');
    },

    pondSplash(at, heading): void {
      deps.fx.burst('poof', at, heading);
      deps.audio.sploosh();
    },

    applyAbilityEvent(event, at, heading): void {
      switch (event.kind) {
        case 'spray':
        case 'cones':
          deps.fx.burst(event.kind, at, heading);
          break;
        case 'gulp':
          deps.fx.burst('gulp', at, heading);
          // FR4: the same press also sweeps a nearby cluster — the cast's one
          // gulp voices the group, each piece poofing on its own way out in
          // the coordinator's `absorb`.
          deps.onGulpSweep();
          break;
        case 'siren':
          deps.fx.flash(at);
          deps.onSirenCast();
          break;
        default:
          // The ice-cream jingle is heard rather than seen; its cones are
          // their own event and burst above.
          break;
      }
    },
  };
}
