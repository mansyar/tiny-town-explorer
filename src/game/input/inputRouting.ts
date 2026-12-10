import type { SampledSound } from '../audio/audioEngine';
import type { TargetRing } from '../feedback/targetRing';
import type { HelperHand } from '../mission/helperHand';
import type { HelperTrace } from '../mission/helperTrace';
import type { MissionRegistry, MissionTapContext } from '../mission/missionRegistry';
import { findPath, type Path } from '../path/pathfinder';
import type { TownGrid } from '../town/townGrid';
import type { Vec2 } from '../town/townTypes';
import type { VehicleRequests } from '../vehicle/vehicleRequests';
import type { VehicleId } from '../vehicle/vehicleSystem';

/**
 * The live tap-session state, owned here as the single source of truth: which
 * destination tap currently owns the route, and the demo tap the helper hand
 * owes once its trace has finished drawing. Both were coordinator closures
 * shared between the tap answer and the hand's frame; behind this seam the
 * one explicit object is what every moved function reads and writes, so the
 * intent-ownership edge and the demo plumbing can never disagree about which
 * state is current.
 */
export interface InputRoutingSessionState {
  /**
   * Intent ownership lives here, at the controller edge. A tap gets a
   * generation before it awaits mission work; only the newest tap may commit
   * a route after that await.
   */
  latestDestinationGeneration: number;
  /** The demo tap the hand owes, once its trace has finished drawing. */
  pendingDemo: Vec2 | undefined;
}

/** The slice of the motor a tap commits a route to. */
interface MotorSlice {
  readonly position: Vec2;
  setPath(path: Path): void;
}

/**
 * Everything input routing needs that it does not build itself: the town
 * grid, narrow slices of the ring, audio, fleet, the mission registry, the
 * serialized vehicle requests and the coordinator-owned hand and trace. The
 * motor arrives as a live accessor because it mounts (and is replaced) after
 * this module is built; the siren demo's ability press arrives as a callback
 * into the mission wiring, so the hand demos the button through the same code
 * path a finger would. Every slice is called through the deps object at call
 * time, never captured method-by-method, so the coordinator's world handles
 * stay the objects the suite observes.
 */
export interface InputRoutingDeps {
  readonly grid: TownGrid;
  readonly ring: Pick<TargetRing, 'show'>;
  readonly audio: {
    play(id: SampledSound): void;
    honk(): void;
  };
  readonly fleet: {
    activeId(): VehicleId;
    interruptBurst(): void;
  };
  /** The registry's tap/focus/busy answers, read live on every call. */
  readonly missions: Pick<MissionRegistry, 'tap' | 'focus' | 'isBusy'>;
  readonly vehicleRequests: Pick<
    VehicleRequests,
    'requestVehicle' | 'waitForVehicleReady'
  >;
  readonly hand: Pick<HelperHand, 'update' | 'noteActivity' | 'setEnabled'>;
  readonly helperTrace: Pick<HelperTrace, 'show' | 'hide' | 'isDone'>;
  /** The car's live motor, or `undefined` before the mount lands it. */
  motor(): MotorSlice | undefined;
  /** The ability button press the helper hand's siren demo makes. */
  pressAbility(): void;
}

/**
 * What the routing seam owns: the one destination-tap answer (ring, mission
 * claims, intent ownership, route commit), the dead-zone honk, and the
 * helper hand's frame — its trace, its one demo tap, the siren-button demo,
 * and dropping both when the town stops needing the kid — plus the explicit
 * session state those read and write.
 */
export interface InputRouting {
  /** The one live copy of the tap-session state. */
  readonly session: InputRoutingSessionState;
  /**
   * The one place a destination tap is answered, whether the finger was a
   * child's or the helper hand's demo. `point` is where the car is being
   * sent; `aim` is where the finger landed, and every mission decision is
   * made against the aim.
   */
  tapAt(point: Vec2, aim?: Vec2): Promise<void>;
  /** The dead-zone honk: the ring answers the tap and the car says hello. */
  honk(at: Vec2): void;
  /** Any touch at all is a kid playing, so the hand restarts its patience. */
  noteActivity(): void;
  /** The parent panel's helper toggle: the hand helps, or stays out of it. */
  setHelperEnabled(enabled: boolean): void;
  /**
   * The hand's frame: what it points at, the trace it draws, the one demo tap
   * it owes, and dropping both when the town stops needing the kid.
   */
  tickHelperHand(deltaSeconds: number, carPosition: Vec2): void;
}

/**
 * Builds the input routing behind one seam (spec FR4): the tap-router hookup
 * the edge calls, the intent-ownership edge, the tap session state and the
 * demo-tap plumbing, moved out of the coordinator unchanged. This module
 * never imports the coordinator — every handle it needs arrives through
 * {@link InputRoutingDeps}, and the motor is read live so a tap taken before
 * the mount lands is answered exactly as it was at the edge.
 */
export function createInputRouting(deps: InputRoutingDeps): InputRouting {
  const session: InputRoutingSessionState = {
    latestDestinationGeneration: 0,
    pendingDemo: undefined,
  };

  /**
   * The one place a destination tap is answered, whether the finger was a
   * child's or the helper hand's demo.
   *
   * Answering the alarm is the same gesture as driving somewhere: tap the
   * burning house and the car becomes the fire truck and heads over. That is
   * also how the camera reaches the fire - it follows the car, so the car going
   * there *is* the pan, with no separate camera state to get stuck in.
   *
   * An ice-cream order answers to the same gesture with one tap doing two jobs:
   * tap the ordering house and the car becomes the truck and heads over, tap it
   * again once serve is armed and one cone changes hands.
   *
   * `point` is where the car is being sent; `aim` is where the finger landed.
   * They differ when the router snapped the tap onto a prop, and every mission
   * decision is made against the aim - a cone beside an ordered house must not
   * be able to steal the serve, nor a hydrant beside a burning one the hose.
   */
  async function tapAt(point: Vec2, aim: Vec2 = point): Promise<void> {
    const generation = ++session.latestDestinationGeneration;
    const vehicle = deps.motor();
    if (vehicle === undefined) {
      return;
    }
    let morphFailed = false;
    const context: MissionTapContext = {
      morphFailed: () => {
        morphFailed = true;
      },
    };

    // Ring before routing: a tap is answered within a frame even on the way to
    // a destination the road network cannot reach.
    deps.ring.show(point);
    deps.audio.play('tap');

    await answerMissions(aim, context);
    await deps.vehicleRequests.waitForVehicleReady();

    // Mission claims are atomic, but their destination route is not. A newer
    // tap owns the route, and a failed required morph owns no route at all.
    if (morphFailed || generation !== session.latestDestinationGeneration) {
      return;
    }

    const route = findPath(deps.grid, vehicle.position, point);
    if (route === undefined) {
      return;
    }
    // A fresh destination is the child driving off, so any ability still in
    // flight ends where it is rather than playing out behind a departing car.
    deps.fleet.interruptBurst();
    vehicle.setPath(route);
  }

  /**
   * Whether that tap also answers a mission, before it becomes a destination.
   *
   * Each mission claims taps through the registry in registration order: fire
   * answers the burning house, ice-cream the ordering house (or serves a cone
   * when armed). The first claim wins; later missions never see that aim.
   */
  async function answerMissions(aim: Vec2, context?: MissionTapContext): Promise<void> {
    await deps.missions.tap(aim, context);
  }

  /**
   * The hand helps while a mission is still waiting on the kid; once the hose
   * (or the serve) is in reach the kid has arrived and needs no help. Its trace
   * runs first and the poke at the end is the demo tap itself, which is the same
   * destination tap a finger would have made - so the demo answers whichever
   * mission is waiting.
   */
  function tickHelperHand(delta: number, carPosition: Vec2): void {
    // Whichever mission is still waiting on the kid is what the hand points
    // at; `missionFocus` is the registry's resolver, so this is the one
    // four-mission answer (FR12) — the siren marker included.
    const focus = deps.missions.focus(carPosition);
    // The hand is ticked even when the town is quiet, with nothing to point at:
    // between missions its patience resets, so a new one always gets the full
    // ten seconds rather than inheriting a count from an empty street.
    const tap = deps.hand.update(delta, {
      missionActive: focus.awaiting,
      destination: focus.destination,
    });
    if (tap !== undefined) {
      // The siren button lives on the HUD, not in the world: the demo makes the
      // press itself — into the police car first, so the cast is a siren.
      if (focus.target === 'siren') {
        void demoSiren();
      } else {
        const route = findPath(deps.grid, carPosition, tap);
        deps.helperTrace.show(
          route === undefined
            ? [carPosition, tap]
            : [...route.waypoints, route.destination],
        );
        session.pendingDemo = tap;
      }
    }

    // A trace, and the demo tap it announced, belong only to a mission that
    // still needs the kid; when the town goes quiet, both are dropped.
    if (!deps.missions.isBusy()) {
      deps.helperTrace.hide();
      session.pendingDemo = undefined;
    }

    if (session.pendingDemo !== undefined && deps.helperTrace.isDone()) {
      const demo = session.pendingDemo;
      session.pendingDemo = undefined;
      deps.helperTrace.hide();
      void tapAt(demo);
    }
  }

  /** The hand's demo of the siren button (FR12): be the police, then press. */
  async function demoSiren(): Promise<void> {
    if (deps.fleet.activeId() !== 'police') {
      const committed = await deps.vehicleRequests.requestVehicle('police', 'mission');
      if (!committed) {
        return;
      }
    }
    deps.pressAbility();
  }

  /** The dead-zone honk: the ring answers the tap and the car says hello. */
  function honk(at: Vec2): void {
    deps.ring.show(at);
    deps.audio.honk();
  }

  /** Any touch at all is a kid playing, so the hand restarts its patience. */
  function noteActivity(): void {
    deps.hand.noteActivity();
  }

  /** The parent panel's helper toggle: the hand helps, or stays out of it. */
  function setHelperEnabled(enabled: boolean): void {
    deps.hand.setEnabled(enabled);
  }

  return { session, tapAt, honk, noteActivity, setHelperEnabled, tickHelperHand };
}
