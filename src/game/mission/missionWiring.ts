import type { SampledSound } from '../audio/audioEngine';
import type { AbilityFx } from '../feedback/abilityFx';
import type { FxAudioWiring } from '../feedback/fxAudioWiring';
import type { TargetRing } from '../feedback/targetRing';
import type { TownGrid } from '../town/townGrid';
import type { Vec2 } from '../town/townTypes';
import type { VehicleRequests } from '../vehicle/vehicleRequests';
import type { AbilityEvent, VehicleId } from '../vehicle/vehicleSystem';
import { createFireFx } from './fireFx';
import {
  createFireMission,
  distanceBetween,
  FIRE_FLAME,
  fireAwaitsKid,
} from './fireMission';
import { createFirePacer } from './firePacer';
import { createIceCreamMission, ORDER_CONE } from './iceCreamMission';
import { createIceCreamPacer } from './iceCreamPacer';
import { createCelebration } from './missionCelebration';
import { missionFocus } from './missionFocus';
import { markerArmed, markerTap, markerVisible, syncMarker } from './missionMarkers';
import { createMissionRegistry, type MissionTapContext } from './missionRegistry';
import { createMissionRotation } from './missionRotation';
import {
  createOrderBeats,
  isTapOnHouse,
  MISSION_SNAP_RADIUS,
  orderIsOpen,
  resolveOrderTap,
} from './orderFlow';
import { createOrderMarker } from './orderMarker';
import { type LitterPiece, spawnParkLitter } from './parkLitter';
import { createLitterField, type LitterField } from './parkLitterFx';
import { createParkMission, PARK_FIELD, resolveParkTap } from './parkMission';
import { createParkPickup, type PickupResult } from './parkPickup';
import { createPuppy } from './puppyFx';
import { createHeartMarker, createPawMarker } from './puppyMarker';
import {
  createPuppyMission,
  PUPPY_HEART,
  PUPPY_PAW,
  resolvePuppyTap,
} from './puppyMission';
import { createPuppySpots, type PuppySpot } from './puppySpots';
import { createServeGate } from './serveGate';

/** How high the carried pup rides, on the roof of whichever car drives. */
const RIDE_HEIGHT = 0.28;
/** Seconds for the hop-out run to the owner's door (FR10). */
const DOOR_RUN_SECONDS = 0.7;

/**
 * The live mission-round state, owned here as the single source of truth: the
 * park litter and its bouncing field, the pup's drawn round (pending answer,
 * hiding spot, owner house) and the run to the door, plus the car's position
 * for this frame's mission pass. The coordinator mirrors these fields onto
 * `world` through accessors, so the contract suite reads and writes the same
 * values this module mutates — never a second copy.
 */
export interface MissionSessionState {
  /** The live litter field, the pup's drawn round and the door run. */
  litter: readonly LitterPiece[];
  litterField: LitterField | undefined;
  puppyPending: boolean;
  puppySpot: PuppySpot | undefined;
  puppyOwnerHouseId: string | undefined;
  doorRun: { readonly from: Vec2; readonly to: Vec2; t: number } | undefined;
  /** The car's position for this frame's mission pass, set by the coordinator. */
  frameCarPosition: Vec2;
}

/**
 * Everything the mission wiring needs that it does not build itself: the town
 * grid, the stage, the calm-gap override, and narrow slices of the fleet, the
 * audio, the HUD and the feedback objects the coordinator already owns. The
 * car's live position and heading arrive as callbacks because the motor is
 * mounted (and replaced) by the coordinator after this module is built.
 */
export interface MissionWiringDeps {
  readonly grid: TownGrid;
  readonly scene: {
    add(object: unknown): void;
    remove(object: unknown): void;
  };
  /** The dev-only calm-gap override, resolved at the edge and passed as data. */
  readonly calmGap?: {
    readonly minSeconds?: number;
    readonly maxSeconds?: number;
  };
  readonly fleet: {
    activeId(): VehicleId;
    setActive(id: VehicleId): void;
    requestAbility(): readonly AbilityEvent[];
  };
  readonly audio: {
    play(id: SampledSound): void;
    playAbility(events: readonly { readonly kind: string }[]): void;
    ding(): void;
  };
  readonly hud: {
    setActive(id: VehicleId): void;
    setAbilityVisible(visible: boolean): void;
    setPolicePulse(pulsing: boolean): void;
    setErrandAvailable(available: boolean): void;
  };
  /** The celebration hookups each mission completion runs through, plus the cast. */
  readonly fxAudio: FxAudioWiring;
  readonly fx: Pick<AbilityFx, 'burst'>;
  readonly ring: Pick<TargetRing, 'show'>;
  readonly sun: Pick<SunFxLike, 'hide'>;
  /** Serialized vehicle replacement, owned by the coordinator's vehicle seam. */
  readonly vehicleRequests: Pick<VehicleRequests, 'requestVehicle'>;
  /** Where the car spawns: the session's pre-frame position. */
  readonly spawn: Vec2;
  /** The car's live position; the spawn until the motor mounts. */
  carPosition(): Vec2;
  /** The car's live heading, or `0` before the motor mounts. */
  heading(): number;
}

/** The slice of the sun effect the missions call: hiding when a fire lights. */
interface SunFxLike {
  hide(): void;
}

/**
 * What the wiring builds and owns: the four missions with their pacers, the
 * shared rotation, the registry that ticks and taps them, the celebrations,
 * and the session state — plus the mission answers the coordinator exposes
 * (starting errands, absorbing litter, delivering the pup, pressing the
 * ability) and the two cast answers the FX seam hands back to.
 */
export interface MissionWiring {
  readonly mission: ReturnType<typeof createFireMission>;
  readonly pacer: ReturnType<typeof createFirePacer>;
  readonly fire: ReturnType<typeof createFireFx>;
  readonly fireCelebration: ReturnType<typeof createCelebration>;
  readonly orderCelebration: ReturnType<typeof createCelebration>;
  readonly parkCelebration: ReturnType<typeof createCelebration>;
  readonly puppyCelebration: ReturnType<typeof createCelebration>;
  readonly orders: ReturnType<typeof createIceCreamMission>;
  readonly orderPacer: ReturnType<typeof createIceCreamPacer>;
  readonly rotation: ReturnType<typeof createMissionRotation>;
  readonly orderMarker: ReturnType<typeof createOrderMarker>;
  readonly orderBeats: ReturnType<typeof createOrderBeats>;
  readonly serveGate: ReturnType<typeof createServeGate>;
  readonly park: ReturnType<typeof createParkMission>;
  readonly parkPickup: ReturnType<typeof createParkPickup>;
  readonly puppySpots: ReturnType<typeof createPuppySpots>;
  readonly puppy: ReturnType<typeof createPuppyMission>;
  readonly pawMarker: ReturnType<typeof createPawMarker>;
  readonly heartMarker: ReturnType<typeof createHeartMarker>;
  readonly spotPup: ReturnType<typeof createPuppy>;
  readonly riderPup: ReturnType<typeof createPuppy>;
  /** The registry that owns tick/tap ordering and the town-wide focus. */
  readonly missions: ReturnType<typeof createMissionRegistry>;
  /** The one live copy of the round state; `world` mirrors it. */
  readonly session: MissionSessionState;
  /** Morphs the fleet, telling the serve latch which truck now drives. */
  activate(id: VehicleId): void;
  /** Lets the shared calm gap decide whose turn it is, one spawn per frame. */
  tickPacers(delta: number): void;
  /** The errand bell's answer: mark the calm gap due, with its ding. */
  callErrandNow(): void;
  /** Puts a fire on a lot: mission state, visual and alarm in one step. */
  lightFire(houseId: string): boolean;
  /** Opens an order at a lot: mission state and cone icon in one step. */
  lightOrder(houseId: string): boolean;
  /** Opens a clean-up: a fresh field, a reset collector, the town's chime. */
  startPark(): void;
  /** Draws the pup's round: hiding spot, owner house, whine and police ask. */
  startPuppy(): void;
  /** Applies one pickup or sweep to the field, the mission and the show. */
  absorb(result: PickupResult, voiceGulp: boolean): void;
  /** FR10: hop out at the car, run to the door, then the town applauds. */
  deliverPuppy(ownerAt: Vec2): void;
  /** The respond gesture for the park errand: become the truck, head over. */
  headToGarbageTruck(context?: MissionTapContext): Promise<boolean>;
  /** Whether serve is armed right now, read from the live car. */
  serveArmedNow(): boolean;
  /** How far the car is from whatever is burning; infinity if nothing is. */
  distanceToFire(from: Vec2): number;
  /**
   * The ability button — also the helper hand's siren demo (FR12), so one code
   * path presses it whoever pressed.
   */
  pressAbility(): void;
  /** The garbage sweep the FX seam hands back to after the gulp burst (FR4). */
  sweepGulpCluster(): void;
  /** The police car's siren answer (FR7), handed back by the FX seam. */
  onSirenCast(): void;
}

/**
 * Builds the four missions and everything that starts, ticks, taps and
 * celebrates them, behind one seam (spec FR2): the missions join through
 * `createMissionRegistry`, so a fifth mission would register here without a
 * new tick or tap block in the coordinator. Session state lives in the
 * returned `session` object; every contribution reads it at call time, so the
 * registry is safe to build before the coordinator's world handle exists.
 */
export function createMissionWiring(deps: MissionWiringDeps): MissionWiring {
  const {
    grid,
    scene,
    calmGap,
    fleet,
    audio,
    hud,
    fxAudio,
    fx,
    ring,
    sun,
    vehicleRequests,
    spawn,
  } = deps;

  // The missions need the town's lots, which the grid already holds: a pacer
  // that decides when a fire is due and where, the state machine that owns it,
  // and the fire they draw. None of it waits on the models, so the loop can
  // tick it from the first frame.
  const mission = createFireMission();
  // Both pacers choose from the same lots. They never have to avoid each
  // other's pick, because the two missions never run at once.
  const houseLots = grid.houses.map((house) => ({
    id: house.id,
    position: house.position,
  }));
  const pacer = createFirePacer({ houses: houseLots });
  const fire = createFireFx();
  scene.add(fire.object);

  // The town's own applause, one per mission: a smiling sun that comes out
  // when a fire is out, and its kin for the order, the clean-up and the pup.
  // The pairings themselves live behind the FX/audio seam; this module only
  // decides when each one fires.
  const fireCelebration = createCelebration('fire', fxAudio.celebrationDeps);
  const orderCelebration = createCelebration('iceCream', fxAudio.celebrationDeps);
  const parkCelebration = createCelebration('park', fxAudio.celebrationDeps);
  const puppyCelebration = createCelebration('puppy', fxAudio.celebrationDeps);

  // The second mission: a house that wants ice cream. The pacer decides when
  // and where, the state machine owns the delivery, the marker shows the order,
  // and the beats keep its cue and its celebration to one each per order.
  const orders = createIceCreamMission();
  const orderPacer = createIceCreamPacer({ houses: houseLots });
  // One shared calm gap decides *when* the town acts next and — never the
  // same mission twice — *who* goes: all four missions are in the pool, each
  // pacer still deciding *where* its own mission lands. The override arrives
  // as data from the edge, so this module never reads env or location (FR9).
  const rotation = createMissionRotation({
    missions: ['fire', 'iceCream', 'park', 'puppy'],
    ...calmGap,
  });
  const orderMarker = createOrderMarker();
  scene.add(orderMarker.object);
  const orderBeats = createOrderBeats();
  // Whether the kid has jingled since this order opened. Serve is a tap on the
  // house, but only on a truck that has already sang.
  const serveGate = createServeGate();

  // The third mission: litter under the wheels rather than a tap at range.
  // The FSM owns the errand, the pure pickup rules own collection, and the
  // bouncing field is the show they drive.
  const park = createParkMission();
  const parkPickup = createParkPickup();

  // The fourth: the pup hides until the siren finds it. The pending half of
  // the errand lives in this module's session state; the spots, markers and
  // the two pup instances (the one waiting at the spot, and the tiny rider on
  // the car) are world objects owned here.
  const puppySpots = createPuppySpots({ grid });
  const puppy = createPuppyMission();
  const pawMarker = createPawMarker();
  scene.add(pawMarker.object);
  const heartMarker = createHeartMarker();
  scene.add(heartMarker.object);
  const spotPup = createPuppy();
  spotPup.visible = false;
  scene.add(spotPup);
  const riderPup = createPuppy();
  riderPup.visible = false;
  scene.add(riderPup);

  // Session state the moved rules close over: the fire's burst total, whether
  // the ability and serve affordances are currently showing, and the park and
  // puppy rounds in flight.
  let fireTotal = 0;
  let abilityVisible = true;
  let serveArmed = false;
  const session: MissionSessionState = {
    litter: [],
    litterField: undefined,
    puppyPending: false,
    puppySpot: undefined,
    puppyOwnerHouseId: undefined,
    doorRun: undefined,
    frameCarPosition: spawn,
  };

  // The seam that lets new missions join without a new tick/tap block in the
  // coordinator (spec FR13): every mission contributes, the registry owns
  // order, and FR12's `missionFocus` is handed in as the one town-wide focus
  // resolver — a single four-mission answer for the hand, siren marker
  // included. Every contribution reads session state at call time, so the
  // registry is safe to build before the coordinator's world handle exists.
  const missions = createMissionRegistry(
    [
      {
        id: 'fire',
        tick: (delta) => {
          mission.update(delta, distanceToFire(session.frameCarPosition));
          tickFireMission(session.frameCarPosition);
        },
        tap: async (aim, context) => {
          const burning = firePoint();
          const claimed =
            markerTap(FIRE_FLAME, {
              state: mission.snapshot().state,
              onTarget:
                burning !== undefined &&
                distanceBetween(aim, burning) <= MISSION_SNAP_RADIUS,
            }) === 'respond';
          if (!claimed) {
            return false;
          }
          mission.respond();
          if (fleet.activeId() !== 'fire') {
            await vehicleRequests.requestVehicle('fire', 'mission', context);
          }
          return true;
        },
        isIdle: () => mission.snapshot().state === 'idle',
      },
      {
        id: 'iceCream',
        tick: (delta) => {
          orders.update(delta, distanceToOrder(session.frameCarPosition));
          tickOrderMission(session.frameCarPosition);
        },
        tap: async (aim, context) => {
          const waiting = orderPoint();
          const action =
            waiting === undefined
              ? 'ignore'
              : resolveOrderTap({
                  state: orders.snapshot().state,
                  onOrderHouse: isTapOnHouse(aim, waiting),
                  armed: serveArmedNow(),
                });
          if (action === 'respond') {
            orders.respond();
            if (fleet.activeId() !== 'iceCream') {
              await vehicleRequests.requestVehicle('iceCream', 'mission', context);
            }
            return true;
          }
          if (action === 'serve') {
            orders.serve();
            return true;
          }
          return false;
        },
        isIdle: () => orders.snapshot().state === 'idle',
      },
      {
        id: 'park',
        tick: (delta) => tickParkMission(delta, session.frameCarPosition),
        tap: async (aim, context) => {
          const onPiece = session.litter.some(
            (piece) => distanceBetween(aim, piece.position) <= MISSION_SNAP_RADIUS,
          );
          if (resolveParkTap({ state: park.snapshot().state, onPiece }) !== 'respond') {
            return false;
          }
          await headToGarbageTruck(context);
          return true;
        },
        isIdle: () => park.snapshot().state === 'idle',
      },
      {
        id: 'puppy',
        tick: (delta) => tickPuppyMission(delta, session.frameCarPosition),
        tap: async (aim) => {
          const ownerAt = ownerPoint();
          const action = resolvePuppyTap({
            state: puppy.snapshot().state,
            onOwnerHouse: ownerAt !== undefined && isTapOnHouse(aim, ownerAt),
            armed: puppy.isDeliverReady(),
          });
          if (action !== 'deliver' || ownerAt === undefined) {
            return false;
          }
          deliverPuppy(ownerAt);
          return true;
        },
        // The pending whine is half an errand with nowhere else to go: busy
        // until the siren answers it (FR6), or until it is carried home.
        isIdle: () => !session.puppyPending && puppy.snapshot().state === 'idle',
      },
    ],
    (carPosition) =>
      missionFocus({
        fireState: mission.snapshot().state,
        fireAt: firePoint(),
        orderState: orders.snapshot().state,
        orderAt: orderPoint(),
        parkState: park.snapshot().state,
        parkAt: nearestLitterPoint(carPosition),
        puppyPending: session.puppyPending,
        puppyState: puppy.snapshot().state,
        puppySpotAt: session.puppySpot?.position,
        puppyOwnerAt: puppy.snapshot().state === 'carrying' ? ownerPoint() : undefined,
        carPosition,
      }),
  );

  /**
   * Morphs the fleet by whichever route asked for it, and tells the serve
   * latch on the way: a jingle only survives on the ice-cream truck, so
   * leaving it abandons the serve and coming back needs a fresh one.
   */
  function activate(id: VehicleId): void {
    fleet.setActive(id);
    serveGate.noteActiveVehicle(id);
    // One call, because the HUD derives the ability button from the committed
    // vehicle. It used to take a second `hud.setAbility(id)` alongside this one;
    // that left two functions able to write the same state, which is the defect
    // class the pending answer's review fix removed.
    hud.setActive(id);
  }

  /** The respond gesture for the park errand: become the truck, head over. */
  async function headToGarbageTruck(context?: MissionTapContext): Promise<boolean> {
    if (!park.respond()) {
      return false;
    }
    if (fleet.activeId() !== 'garbage') {
      return vehicleRequests.requestVehicle('garbage', 'mission', context);
    }
    return true;
  }

  /** Where the fire is burning, if one is. */
  function firePoint(): Vec2 | undefined {
    const id = mission.snapshot().fireHouseId;
    const lot = id === undefined ? undefined : grid.houseById(id);
    return lot?.position;
  }

  /** How far the car is from whatever is burning; infinity if nothing is. */
  function distanceToFire(from: Vec2): number {
    const burning = firePoint();
    return burning === undefined
      ? Number.POSITIVE_INFINITY
      : distanceBetween(from, burning);
  }

  /** Where the ice-cream order is waiting, if one is. */
  function orderPoint(): Vec2 | undefined {
    const id = orders.snapshot().orderHouseId;
    const lot = id === undefined ? undefined : grid.houseById(id);
    return lot?.position;
  }

  /** How far the car is from the ordering house; infinity if nothing is. */
  function distanceToOrder(from: Vec2): number {
    const waiting = orderPoint();
    return waiting === undefined
      ? Number.POSITIVE_INFINITY
      : distanceBetween(from, waiting);
  }

  /**
   * Whether serve is armed right now, read from the live car: the ice-cream
   * truck is driving, it has jingled since the order opened, and it is within
   * `SERVE_RANGE` of the house. The same answer drives both the ring the kid
   * sees and the serve tap itself, so what is shown and what is honoured can
   * never disagree.
   */
  function serveArmedNow(): boolean {
    const waiting = orderPoint();
    if (waiting === undefined) {
      return false;
    }
    return serveGate.canServe(
      fleet.activeId(),
      orders.isServeReady(distanceBetween(deps.carPosition(), waiting)),
    );
  }

  /**
   * The fire's feedback: how the remaining bursts are drawn, whether the hose
   * button belongs on screen, and its celebration.
   */
  function tickFireMission(carPosition: Vec2): void {
    const snapshot = mission.snapshot();

    // The hose arrives with proximity and leaves with it. While a fire is
    // burning the ability button *is* the hose button, so it only exists once
    // the car is close enough to use it. An open order keeps the button: its
    // jingle is how the kid answers one, wherever the truck happens to be.
    const showAbility = !fireAwaitsKid(snapshot.state);
    if (showAbility !== abilityVisible) {
      abilityVisible = showAbility;
      hud.setAbilityVisible(showAbility);
    }

    if (snapshot.fireHouseId === undefined) {
      fire.extinguish();
    } else {
      fire.setBursts(snapshot.burstsLeft, fireTotal);
    }

    if (snapshot.state === 'complete') {
      fireCelebration.fire(firePoint() ?? carPosition);
    }
  }

  /**
   * The order's feedback: the cone icon over the house, the jingle cue that
   * arrives with it, and the handoff celebration.
   */
  function tickOrderMission(carPosition: Vec2): void {
    const snapshot = orders.snapshot();

    // The serve affordance: the ring blooms on the house on the frame serve is
    // first armed, so "you are close enough, on the right truck, and it sang"
    // reads as a place to tap rather than a state the kid has to deduce.
    const armed = markerArmed(ORDER_CONE, snapshot.state, serveArmedNow());
    if (armed && !serveArmed) {
      const waiting = orderPoint();
      if (waiting !== undefined) {
        ring.show(waiting);
      }
    }
    serveArmed = armed;

    // The cone icon floats over the ordering house while the order is open, and
    // the celebration clears it: one order, one beat of attention. Level-synced
    // through the shared marker layer (FR2).
    syncMarker(orderIsOpen(snapshot.state), orderMarker);

    // Cues fire on the edge, never on the state: `spawned` lasts as long as the
    // kid takes, but the jingle is owed once.
    const beats = orderBeats(snapshot);
    if (beats.orderOpened) {
      // Sound and visual pair: the cone icon's other half is the truck's own
      // jingle, which is exactly the hint about which vehicle delivers it.
      audio.playAbility([{ kind: 'jingle' }]);
    }
    if (beats.served) {
      // Two pairs, both complete: the cone handoff is the `cones` burst the
      // free-play ability throws, with the same one-shot it sounds for `cones`
      // there, and the win is the shared celebration plus the unified sparkle
      // - nothing here is heard without being seen, or seen without a sound.
      orderCelebration.fire(orderPoint() ?? carPosition);
    }
  }

  /**
   * One frame of the clean-up (FR1–FR5): the field bounces, the wheels
   * collect whatever they pass, and the FSM learns how far the litter is. The
   * pickup rules own *which* pieces and *when*; this owns the show around
   * them — poofs, gulps, and the one celebration.
   */
  function tickParkMission(delta: number, carPosition: Vec2): void {
    if (markerVisible(PARK_FIELD, park.snapshot().state)) {
      session.litterField?.update(delta);
    }
    if (session.litter.length > 0) {
      absorb(parkPickup.update(delta, carPosition, session.litter), true);
    }
    park.update(delta, distanceToLitter(carPosition));
  }

  /**
   * Applies one pickup or sweep to the field, the mission and the show.
   * `voiceGulp` is false for sweeps: the truck's cast already sounded the one
   * gulp for the group (FR4), while each drive-over piece earns its own (FR3).
   */
  function absorb(result: PickupResult, voiceGulp: boolean): void {
    if (result.collected.length === 0) {
      return;
    }
    // Driving over the litter can *be* the answer (FR2's gesture, drive-first):
    // the first piece taken while still `spawned` responds the mission — FSM
    // synchronously, so `finish()` below always sees an answered errand — and
    // morphs the fleet if the kid brought the wrong truck.
    if (park.snapshot().state === 'spawned') {
      void headToGarbageTruck();
    }
    const taken = new Set(result.collected.map((piece) => piece.id));
    session.litter = session.litter.filter((piece) => !taken.has(piece.id));
    for (const piece of result.collected) {
      session.litterField?.remove(piece.id);
      fx.burst('poof', piece.position, 0);
    }
    if (voiceGulp && result.gulp) {
      audio.play('gulp');
    }
    const last = result.collected[result.collected.length - 1];
    if (result.complete && park.finish() && last !== undefined) {
      // `complete` only ever rides with a non-empty take (parkPickup's rule),
      // so the last piece — and where it fell — is always here to celebrate.
      parkCelebration.fire(last.position);
    }
  }

  /**
   * One frame of the errand (FR6–FR10): distances in, the edges that matter
   * out — the scoop (paw clears, pup rides, heart blooms), the rider on the
   * car, the run to the door, and the quiet stage reset after the cheer.
   */
  function tickPuppyMission(delta: number, carPosition: Vec2): void {
    pawMarker.update(delta);
    heartMarker.update(delta);

    const spotAt = session.puppySpot?.position;
    const ownerAt = ownerPoint();
    const before = puppy.snapshot().state;
    puppy.update(
      delta,
      spotAt === undefined
        ? Number.POSITIVE_INFINITY
        : distanceBetween(carPosition, spotAt),
      ownerAt === undefined
        ? Number.POSITIVE_INFINITY
        : distanceBetween(carPosition, ownerAt),
    );
    const after = puppy.snapshot().state;

    // One marker at a time, by state — the shared layer owns which (FR2):
    // the paw while searching, the heart while carrying, neither otherwise.
    syncMarker(markerVisible(PUPPY_PAW, after), pawMarker);
    syncMarker(markerVisible(PUPPY_HEART, after), heartMarker, ownerAt);

    if (before === 'searching' && after === 'carrying') {
      // FR8/FR9: the paw was the last thing to point at; now the pup rides —
      // the markers themselves followed the state rule above; this is the bark.
      spotPup.visible = false;
      riderPup.visible = true;
      audio.play('bark');
    }
    if (after === 'carrying') {
      // The little passenger stands on the roof, wherever the car is headed.
      riderPup.position.set(carPosition.x, RIDE_HEIGHT, carPosition.z);
    }

    advanceDoorRun(delta);
    if (before === 'complete' && after === 'idle') {
      clearPuppyStage();
    }
  }

  /** The hop-out glide: the spot pup closes from the car to the door (FR10). */
  function advanceDoorRun(delta: number): void {
    if (session.doorRun === undefined) {
      return;
    }
    session.doorRun.t = Math.min(1, session.doorRun.t + delta / DOOR_RUN_SECONDS);
    spotPup.position.x =
      session.doorRun.from.x +
      (session.doorRun.to.x - session.doorRun.from.x) * session.doorRun.t;
    spotPup.position.z =
      session.doorRun.from.z +
      (session.doorRun.to.z - session.doorRun.from.z) * session.doorRun.t;
    if (session.doorRun.t >= 1) {
      session.doorRun = undefined;
    }
  }

  /** The pup went inside; the street is clean for whatever is drawn next. */
  function clearPuppyStage(): void {
    spotPup.visible = false;
    riderPup.visible = false;
    pawMarker.hide();
    heartMarker.hide();
  }

  /** FR10: hop out at the car, run to the door, then the town applauds. */
  function deliverPuppy(ownerAt: Vec2): void {
    if (!puppy.deliver()) {
      return;
    }
    heartMarker.hide();
    riderPup.visible = false;
    spotPup.position.set(session.frameCarPosition.x, 0, session.frameCarPosition.z);
    spotPup.visible = true;
    session.doorRun = {
      from: { ...session.frameCarPosition },
      to: ownerAt,
      t: 0,
    };
    puppyCelebration.fire(ownerAt);
  }

  /** Opens a clean-up: a fresh field, a reset collector, the town's chime. */
  function startPark(): void {
    if (!park.spawn()) {
      return;
    }
    session.litter = spawnParkLitter({ grid });
    parkPickup.reset();
    if (session.litterField !== undefined) {
      scene.remove(session.litterField.object);
      session.litterField.dispose();
    }
    const field = createLitterField(session.litter);
    session.litterField = field;
    scene.add(field.object);
    audio.play('chime');
    parkCelebration.rearm();
  }

  /**
   * Draws the pup's round (FR6): hiding spot, owner house ≥2 tiles away, the
   * quiet whine, and the pending flag that makes the town busy and the hand
   * point at the siren button until the kid answers.
   */
  function startPuppy(): void {
    if (puppy.snapshot().state !== 'idle' || session.puppyPending) {
      return;
    }
    const spot = puppySpots.drawSpot();
    const ownerId = puppySpots.drawOwnerHouse(spot);
    if (ownerId === undefined) {
      return;
    }
    session.puppySpot = spot;
    session.puppyOwnerHouseId = ownerId;
    session.puppyPending = true;
    spotPup.position.set(spot.position.x, 0, spot.position.z);
    spotPup.visible = true;
    riderPup.visible = false;
    audio.play('bark');
    // FR6: the pulse is the quiet town's ask; the siren's answer clears it.
    hud.setPolicePulse(true);
    puppyCelebration.rearm();
  }

  /** The nearest live piece of litter, for the hand's destination (FR12). */
  function nearestLitterPoint(from: Vec2): Vec2 | undefined {
    let bestDistance = Number.POSITIVE_INFINITY;
    let best: Vec2 | undefined;
    for (const piece of session.litter) {
      const distance = distanceBetween(from, piece.position);
      if (distance < bestDistance) {
        bestDistance = distance;
        best = piece.position;
      }
    }
    return best;
  }

  /** How far the truck is from the nearest piece; infinity when none remain. */
  function distanceToLitter(from: Vec2): number {
    const nearest = nearestLitterPoint(from);
    return nearest === undefined
      ? Number.POSITIVE_INFINITY
      : distanceBetween(from, nearest);
  }

  /** Where the owner's door is for this round, if the pup has been drawn. */
  function ownerPoint(): Vec2 | undefined {
    return session.puppyOwnerHouseId === undefined
      ? undefined
      : grid.houseById(session.puppyOwnerHouseId)?.position;
  }

  /** Puts a fire on a lot: mission state, visual and alarm in one step. */
  function lightFire(houseId: string): boolean {
    const lot = grid.houseById(houseId);
    if (lot === undefined || !mission.spawn(houseId)) {
      return false;
    }
    fire.place(lot.position);
    fireTotal = mission.snapshot().burstsLeft;
    fire.setBursts(fireTotal, fireTotal);
    fireCelebration.rearm();
    sun.hide();
    audio.play('chime');
    return true;
  }

  /** Opens an order at a lot: mission state and cone icon in one step. */
  function lightOrder(houseId: string): boolean {
    const lot = grid.houseById(houseId);
    if (lot === undefined || !orders.spawn(houseId)) {
      return false;
    }
    orderMarker.place(lot.position);
    orderMarker.show();
    // A fresh order starts with no jingle: the one that served the last cone
    // must not carry over into this delivery.
    serveGate.noteOrderOpened();
    orderCelebration.rearm();
    return true;
  }

  /**
   * One shared calm gap for the town (spec FR11): the rotation says when the
   * town is next due and, never the same mission twice, whose turn it is — so
   * only one spawn can be considered per frame, and the chosen mission's own
   * pacer picks where it lands.
   */
  function tickPacers(delta: number): void {
    const due = rotation.update(delta, missions.isBusy());

    if (due === 'fire') {
      const house = pacer.pickHouse();
      if (house !== undefined) {
        lightFire(house);
      }
    } else if (due === 'iceCream') {
      const house = orderPacer.pickHouse();
      if (house !== undefined) {
        lightOrder(house);
      }
    } else if (due === 'park') {
      startPark();
    } else if (due === 'puppy') {
      startPuppy();
    }

    // The errand bell is offered only while the town is idle (spec FR2), from
    // the same predicate that gated the dispatch above — one rule, read twice,
    // so the button and the spawn gate cannot disagree about whether the town
    // is free.
    //
    // Read *after* the dispatch, not before: an errand that starts in this
    // frame has to withdraw the bell in this same frame, or a child can spend
    // the whole errand tapping a control that will not answer.
    //
    // Deliberately not cached behind a "changed" flag the way `abilityBusy` is.
    // Availability is derived from the registry every frame rather than being
    // an event, and a cache here goes stale the moment the HUD is built after
    // the state settled: a slow boot can have an errand running before the
    // buttons exist, and the bell would then sit on screen for all of it with
    // nothing left to tell the controller it was wrong.
    hud.setErrandAvailable(!missions.isBusy());
  }

  /**
   * The errand bell was pressed. Synchronous on purpose, the same way a vehicle
   * switch answers its tap: nothing here awaits, because the answer a child can
   * hear has to land in the same turn as the finger. The errand itself arrives
   * next frame, out of `tickPacers`.
   */
  function callErrandNow(): void {
    // Answered here and not where the errand starts. A ding in `tickPacers`
    // would sound for every errand in the town, including the ones the town
    // offered by itself, and a child who asked has to be able to hear that the
    // ask is what they heard.
    audio.ding();
    rotation.callNow();
  }

  /**
   * The ability button — also the helper hand's siren demo (FR12), so one
   * code path presses it whoever pressed. Each cast sounds and shows itself
   * through the events below; the siren event's second job is answering the
   * pup (FR7), while with no pup waiting it is exactly today's free-play
   * siren. The cast is the active vehicle's, so only the police car's press
   * can be an answer — the vehicle gate lives in the fleet itself.
   */
  function pressAbility(): void {
    const events = fleet.requestAbility();
    if (events.length === 0) {
      return;
    }
    audio.playAbility(events);
    // The jingle is the key that arms serve: remember it until the kid
    // morphs away or the order closes.
    if (events.some((event) => event.kind === 'jingle')) {
      serveGate.noteJingle();
    }
    for (const event of events) {
      fxAudio.applyAbilityEvent(event, deps.carPosition(), deps.heading());
    }
    // Water on a live fire is the rescue, not just the trick: the press that
    // sprays is also the press that counts a burst off the fire.
    if (
      events.some((event) => event.kind === 'spray') &&
      mission.isHoseReady(distanceToFire(deps.carPosition()))
    ) {
      mission.spray();
    }
  }

  /**
   * The garbage sweep the FX seam hands back to after the gulp burst (FR4):
   * a nearby cluster goes through `absorb` with no second gulp, because the
   * truck's cast already sounded the one gulp for the group.
   */
  function sweepGulpCluster(): void {
    if (session.litter.length > 0) {
      absorb(parkPickup.sweep(deps.carPosition(), session.litter), false);
    }
  }

  /**
   * The police car's siren answer (FR7), handed back to by the FX seam once
   * it has thrown the flash that is the free-play siren it has always been.
   * If the town is waiting on a drawn pup, the press is also the answer —
   * it latches once, blooms the paw over the spot, and the yip says the
   * puppy heard you.
   */
  function onSirenCast(): void {
    if (!session.puppyPending || !puppy.siren()) {
      return;
    }
    session.puppyPending = false;
    hud.setPolicePulse(false);
    const spot = session.puppySpot;
    if (spot !== undefined) {
      pawMarker.place(spot.position);
    }
    pawMarker.show();
    audio.play('bark');
  }

  return {
    mission,
    pacer,
    fire,
    fireCelebration,
    orderCelebration,
    parkCelebration,
    puppyCelebration,
    orders,
    orderPacer,
    rotation,
    orderMarker,
    orderBeats,
    serveGate,
    park,
    parkPickup,
    puppySpots,
    puppy,
    pawMarker,
    heartMarker,
    spotPup,
    riderPup,
    missions,
    session,
    activate,
    tickPacers,
    callErrandNow,
    lightFire,
    lightOrder,
    startPark,
    startPuppy,
    absorb,
    deliverPuppy,
    headToGarbageTruck,
    serveArmedNow,
    distanceToFire,
    pressAbility,
    sweepGulpCluster,
    onSirenCast,
  };
}
