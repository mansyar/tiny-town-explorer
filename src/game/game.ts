import { createModelLibrary } from './assets/modelLibrary';
import type { SampledSound } from './audio/audioEngine';
import { collectObstacles } from './collision/collision';
import { createAbilityFx } from './feedback/abilityFx';
import { createFxAudioWiring } from './feedback/fxAudioWiring';
import { createPondWatcher } from './feedback/pondSplash';
import { createTargetRing } from './feedback/targetRing';
import type { createFireFx } from './mission/fireFx';
import type { createFireMission } from './mission/fireMission';
import type { createFirePacer } from './mission/firePacer';
import { createHelperHand } from './mission/helperHand';
import { createHelperTrace } from './mission/helperTrace';
import type { createIceCreamMission } from './mission/iceCreamMission';
import type { createIceCreamPacer } from './mission/iceCreamPacer';
import type { createCelebration } from './mission/missionCelebration';
import type { createMissionRegistry, MissionTapContext } from './mission/missionRegistry';
import type { createMissionRotation } from './mission/missionRotation';
import { createMissionWiring, type MissionWiring } from './mission/missionWiring';
import type { createOrderBeats } from './mission/orderFlow';
import type { createOrderMarker } from './mission/orderMarker';
import type { LitterPiece } from './mission/parkLitter';
import type { LitterField } from './mission/parkLitterFx';
import type { createParkMission } from './mission/parkMission';
import type { createParkPickup, PickupResult } from './mission/parkPickup';
import type { createPuppy } from './mission/puppyFx';
import type { createHeartMarker, createPawMarker } from './mission/puppyMarker';
import type { createPuppyMission } from './mission/puppyMission';
import type { createPuppySpots, PuppySpot } from './mission/puppySpots';
import type { createServeGate } from './mission/serveGate';
import { createSunFx, type SunFacing } from './mission/sunFx';
import { findPath } from './path/pathfinder';
import { mountParkedShadows } from './town/parkedShadows';
import { createPondDucks } from './town/pondDucks';
import type { TownGrid } from './town/townGrid';
import { mountTown } from './town/townRenderer';
import type { Vec2 } from './town/townTypes';
import { mountTrafficActors } from './traffic/trafficActors';
import { mountTrafficShadows } from './traffic/trafficShadows';
import { createTrafficSystem } from './traffic/trafficSystem';
import { createVehicleActor } from './vehicle/vehicleActor';
import { createVehicleMotor } from './vehicle/vehicleMotor';
import {
  createVehicleRequests,
  type VehicleRequestMode,
} from './vehicle/vehicleRequests';
import {
  createVehicleSystem,
  VEHICLE_IDS,
  type VehicleId,
} from './vehicle/vehicleSystem';

type VehicleActor = Awaited<ReturnType<typeof createVehicleActor>>;

/**
 * The slice of the audio engine the controller calls. The engine itself is
 * built at the edge (`main.ts`) and handed in, so unit tests pass a fake and
 * the suite never touches Web Audio (FR2).
 */
export interface GameAudio {
  /** Fire a loaded sample. Silent until unlocked. */
  play(id: SampledSound): void;
  /** Play whatever the ability events call for, sampled or synthesized. */
  playAbility(events: readonly { readonly kind: string }[]): void;
  /** The dead-zone honk: a two-note toy beep. */
  honk(): void;
  /** The pond splash: a soft round drop of tones. */
  sploosh(): void;
  /**
   * The errand bell's answer. Its own voice and not `play` of a sample: the
   * child asked, and the answer belongs to the ask rather than to the errand
   * that follows, so a town-offered errand stays silent.
   */
  ding(): void;
  /** Set the engine's note from `VehicleSystem.engineRate`; `0` stops it. */
  setEngine(rate: number): void;
}

/**
 * The slice of the vehicle HUD the controller calls: dimming the ability
 * button while its one-shot runs. Everything else (selection, ability
 * dispatch, mute) is DOM wiring owned by `main.ts`.
 */
export interface GameHud {
  /** Light up the vehicle the kid is driving. */
  setActive(id: VehicleId): void;
  /** Dim the ability button while its one-shot is running. */
  setAbilityBusy(busy: boolean): void;
  /** Show or hide the ability button; it doubles as the hose button. */
  setAbilityVisible(visible: boolean): void;
  /** Pulse the police button while the town waits for the siren. */
  setPolicePulse(pulsing: boolean): void;
  /**
   * Answer a switch tap the moment it arrives, before the actor has loaded, and
   * withdraw that answer when the request settles. `undefined` means none.
   */
  setPending(id: VehicleId | undefined): void;
  /**
   * Whether the errand bell should be on screen. A boolean and never a mission
   * id: the bell must not be able to name the errand that is coming, or the
   * HUD would become a second place that knows.
   */
  setErrandAvailable(available: boolean): void;
}

/**
 * The slice of the scene the controller calls: mounting and unmounting only.
 * `remove` lands with `swapVehicle` in Phase 3; until then the set stays
 * closed at these two members.
 */
export interface GameScene {
  /** Mount a node on the stage. */
  add(object: unknown): void;
  /** Unmount a node from the stage. */
  remove(object: unknown): void;
}

/**
 * The slice of the camera rig the controller calls. Phase 2 only needs the
 * facing for the sun effect; `setTarget`/`followSun` arrive with the vehicle
 * frame in Phase 4.
 */
export interface GameCamera {
  /** The live camera the sun effect reads for its facing. */
  readonly facing: SunFacing;
  /**
   * Starts easing toward the car. Called inside the vehicle frame, before
   * `followSun`, so the shadow map is aimed where the camera is already going.
   * The rig's own `update` stays at the edge and runs after the game frame
   * (FR5), which is why this port declares no `update`.
   */
  setTarget(point: Vec2): void;
  /**
   * Aims the sun's shadow frustum at the car, snapped to the shadow map's
   * texels so the shadows never shimmer (FR7).
   */
  followSun(focus: { readonly x: number; readonly z: number }): void;
}

/** The dev-only calm-gap override, resolved at the edge and passed as data. */
export interface GameCalmGap {
  readonly minSeconds?: number;
  readonly maxSeconds?: number;
}

/** Everything `createGame` needs that it does not build itself. */
export interface GameDeps {
  readonly audio: GameAudio;
  readonly hud: GameHud;
  readonly scene: GameScene;
  readonly camera: GameCamera;
  readonly grid: TownGrid;
  readonly calmGap?: GameCalmGap;
}

/**
 * The world the controller owns (FR3). Synchronous members are built by
 * `createGame` before it returns; the mount slots (`town`, `traffic`,
 * `motor`, `actor`, …) land once {@link Game.ready} resolves. Phase 4 drops
 * this handle and closes the API to `{ advance, tapAt, honk, noteActivity }`.
 */
export interface GameWorld {
  /** The town data every placement and route is measured against. */
  readonly grid: TownGrid;
  /** Where the car spawns: grid data, known before a single model loads. */
  readonly spawn: Vec2;
  readonly fleet: ReturnType<typeof createVehicleSystem>;
  readonly ring: ReturnType<typeof createTargetRing>;
  readonly fx: ReturnType<typeof createAbilityFx>;
  readonly mission: ReturnType<typeof createFireMission>;
  readonly pacer: ReturnType<typeof createFirePacer>;
  readonly hand: ReturnType<typeof createHelperHand>;
  readonly fire: ReturnType<typeof createFireFx>;
  readonly helperTrace: ReturnType<typeof createHelperTrace>;
  readonly sun: ReturnType<typeof createSunFx>;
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
  /** The live litter field, the pup's drawn round and the door run. */
  litter: readonly LitterPiece[];
  litterField: LitterField | undefined;
  puppyPending: boolean;
  puppySpot: PuppySpot | undefined;
  puppyOwnerHouseId: string | undefined;
  doorRun: { readonly from: Vec2; readonly to: Vec2; t: number } | undefined;
  /** The car's position for this frame's mission pass, set in `missionsTick`. */
  frameCarPosition: Vec2;
  library: ReturnType<typeof createModelLibrary> | undefined;
  town: Awaited<ReturnType<typeof mountTown>> | undefined;
  pondWatcher: ReturnType<typeof createPondWatcher> | undefined;
  pondDucks: ReturnType<typeof createPondDucks> | undefined;
  traffic: ReturnType<typeof createTrafficSystem> | undefined;
  trafficActors: Awaited<ReturnType<typeof mountTrafficActors>> | undefined;
  trafficShadows: ReturnType<typeof mountTrafficShadows>;
  motor: ReturnType<typeof createVehicleMotor> | undefined;
  actor: Awaited<ReturnType<typeof createVehicleActor>> | undefined;
}

/** The controller: the world it builds plus the frame that ticks it. */
export interface Game {
  readonly world: GameWorld;
  /** Resolves once the async mount (town, traffic, motor, actors) lands. */
  readonly ready: Promise<void>;
  /**
   * Resolves once the motor exists, before the car's first model has loaded.
   * The tap router is wired on this edge, exactly as it was inline in
   * `main.ts`; `ready` is the heavier "everything is on screen" signal.
   */
  readonly driven: Promise<void>;
  /** One frame of the whole game; safe to call before `ready`. */
  advance(deltaSeconds: number): void;
  /** The dead-zone honk: the ring answers the tap and the car says hello. */
  honk(at: Vec2): void;
  /** Any touch at all is a kid playing, so the hand restarts its patience. */
  noteActivity(): void;
  /** The kid picked a vehicle on the HUD: morph the fleet, then the car. */
  selectVehicle(id: VehicleId): Promise<void>;
  /** The car's live position, for the input router at the edge. */
  carPosition(): Vec2;
  /** Which vehicle is driving, for the HUD's opening state. */
  activeVehicle(): VehicleId;
  /** The parent panel's helper toggle: the hand helps, or stays out of it. */
  setHelperEnabled(enabled: boolean): void;
  /**
   * The registry pass for one frame: it records the car's position and gives
   * every mission its turn in registration order. Phase 4 folds this into
   * `advance` together with the pacers and the helper hand.
   */
  missionsTick(deltaSeconds: number, carPosition: Vec2): void;
  /** Lets the shared calm gap decide whose turn it is, one spawn per frame. */
  tickPacers(deltaSeconds: number): void;
  /** Applies one pickup or sweep to the field, the mission and the show. */
  absorb(result: PickupResult, voiceGulp: boolean): void;
  /** How far the car is from whatever is burning; infinity if nothing is. */
  distanceToFire(from: Vec2): number;
  /**
   * The ability button — also the helper hand's siren demo (FR12), so one
   * code path presses it whoever pressed.
   */
  pressAbility(): void;
  /**
   * The one place a destination tap is answered, whether the finger was a
   * child's or the helper hand's demo. `point` is where the car is being sent;
   * `aim` is where the finger landed, and every mission decision is made
   * against the aim.
   */
  tapAt(point: Vec2, aim?: Vec2): Promise<void>;
  /**
   * The hand's frame: what it points at, the trace it draws, the one demo tap
   * it owes, and dropping both when the town stops needing the kid.
   */
  tickHelperHand(deltaSeconds: number, carPosition: Vec2): void;
  /** Opens a clean-up: a fresh field, a reset collector, the town's chime. */
  startPark(): void;
  /** Draws the pup's round: hiding spot, owner house, whine and police ask. */
  startPuppy(): void;
  /**
   * The errand bell: the kid asked the town for something to do (spec FR3).
   *
   * This only marks the calm gap due. The errand itself starts on the next
   * frame in `tickPacers`, which stays the one place an errand starts — so the
   * ask cannot race the rotation into a second spawn path, and an ask that
   * lands while an errand is already running is dropped by the pacer's own busy
   * gate rather than by a second check here.
   */
  callErrandNow(): void;
  /** Puts a fire on a lot: mission state, visual and alarm in one step. */
  lightFire(houseId: string): boolean;
  /** Opens an order at a lot: mission state and cone icon in one step. */
  lightOrder(houseId: string): boolean;
  /** Morphs the fleet, telling the serve latch which truck now drives. */
  activate(id: VehicleId): void;
  /** Builds the replacement car, then swaps it in (never an empty frame). */
  swapVehicle(id: VehicleId): Promise<void>;
  /** The respond gesture for the park errand: become the truck, head over. */
  headToGarbageTruck(): Promise<boolean>;
  /** Whether serve is armed right now, read from the live car. */
  serveArmedNow(): boolean;
  /** FR10: hop out at the car, run to the door, then the town applauds. */
  deliverPuppy(ownerAt: Vec2): void;
}

/**
 * Builds the game controller over the world (FR1, FR3, FR4). The world is
 * usable the moment this returns — `advance` guards every handle the async
 * mount has not landed yet — while the models stream in underneath, exactly
 * as `main.ts` boots today.
 */
export function createGame(deps: GameDeps): Game {
  const { audio, hud, scene, camera, grid, calmGap } = deps;

  // The car starts on the street, so the sky is on screen while the models
  // stream in.
  const spawn = grid.spawnPoints[0] ?? { x: 0, z: 0 };

  // The ring answers every tap, so the touch lands before the car has even
  // turned: its bloom is the only thing that says where the car was sent.
  const ring = createTargetRing();
  scene.add(ring.object);

  // Ability bursts and the morph puff: brief, chunky, and gone before a child
  // looks twice.
  const fx = createAbilityFx();
  scene.add(fx.object);

  // The hand that helps after ten quiet seconds and the route trace it draws
  // are built here; the four missions themselves are wired behind their own
  // seam below. None of it waits on the models, so the loop can tick it from
  // the first frame.
  const hand = createHelperHand();
  const helperTrace = createHelperTrace();
  scene.add(helperTrace.object);
  // The town's own applause: a smiling sun that comes out when a fire is out.
  const sun = createSunFx();
  scene.add(sun.object);

  // The fleet is not on screen yet, but its engine curve is what gives the car
  // its voice, so the voice tracks the one vehicle that already drives. It is
  // built here because the mission wiring holds a slice of it.
  const fleet = createVehicleSystem();

  /**
   * Sound-and-visual pairings, wired behind one seam: the bonk chime at its
   * counting edge, the ability bursts and the morph/pond puffs. The seam owns
   * the pairings and the bonk count; the coordinator hands it the feedback
   * objects it already owns plus the two mission answers a cast carries — the
   * garbage sweep and the siren's puppy answer — delegated to the mission
   * wiring built below. The delegation is late-bound through this cell
   * because the wiring is constructed after the seam (it reads the seam's
   * celebration hookups); a cast can only land once the game is running, by
   * which time the cell is filled.
   */
  let missionWiring!: MissionWiring;
  const fxAudio = createFxAudioWiring({
    fx,
    audio,
    sun,
    onGulpSweep: () => missionWiring.sweepGulpCluster(),
    onSirenCast: () => missionWiring.onSirenCast(),
  });

  // The car and its motor arrive only once the town has been measured, because
  // the hitboxes *are* the mounted art. Until then the loop just holds the sky.
  //
  // INVARIANT: every mount slot below is ONE object in two places — the local
  // the frame reads and the `world.*` field the contract suite observes. They
  // are assigned in pairs, on adjacent lines. If you ever assign only one, the
  // app keeps working off the local while the suite reads a stale mirror; the
  // cleaner fix is to read through `world` and delete the local.
  let motor: GameWorld['motor'];
  let actor: GameWorld['actor'];
  // The wanderers and their actors mount across the same async window (the
  // town's GLBs are still loading), so the loop meets them as undefined too.
  let traffic: GameWorld['traffic'];
  let trafficActors: GameWorld['trafficActors'];
  let trafficShadows: GameWorld['trafficShadows'];
  // The pond's watcher and ducks mount across the same async window, so the
  // loop meets them as undefined too. The watcher only fires inside the
  // vehicle frame (Phase 4); until then it lives on the world handle.
  let pondDucks: GameWorld['pondDucks'];
  // The model library is the source every car actor is instantiated from, so
  // `swapVehicle` needs it long after the mount that created it.
  let library: GameWorld['library'];

  let abilityBusy = false;
  // The tap router is wired the moment the motor exists, which is the same edge
  // `main.ts` used to build it on; `ready` waits for the car model as well.
  // `driven` has to reject as well as resolve: the edge awaits it first, so a
  // mount that dies before the car exists (a model fetch failing, on a first
  // offline visit) must surface there rather than park the boot forever.
  let signalDriven: () => void = () => {};
  let failDriven: (reason: unknown) => void = () => {};
  const driven = new Promise<void>((resolve, reject) => {
    signalDriven = resolve;
    failDriven = reject;
  });
  // The demo tap the hand owes, once its trace has finished drawing. The
  // mission-round state the wiring's rules close over (the fire's burst total,
  // whether the ability and serve affordances are showing, and the park and
  // puppy rounds in flight) lives with the mission wiring; `world` mirrors it
  // through accessors below.
  let pendingDemo: Vec2 | undefined;

  // Intent ownership lives here, at the controller edge. A tap gets a
  // generation before it awaits mission work; only the newest tap may commit a
  // route after that await. Vehicle requests are serialized separately so an
  // actor load can finish, commit, and only then let the next request start.
  let latestDestinationGeneration = 0;
  // Serialized actor replacement lives behind this seam: the queue, its
  // generations, and the pending selection answer are owned there, while the
  // load and the commit stay here because they read and write the live
  // actor, the world mirror, the scene, and the fleet activation.
  const vehicleRequests = createVehicleRequests({
    load: (id) => loadVehicleActor(id),
    commit: (next, id, mode) => commitVehicleActor(next, id, mode),
    setPending: (id) => hud.setPending(id),
  });

  // The four-mission wiring: construction, pacers, the shared calm gap, the
  // registry/`missionFocus` handoff and the session state behind one seam.
  // The registry seam stays intact — missions join there without a new
  // tick/tap block here — and filling the cell above lets the FX seam's cast
  // answers reach the sweep and the siren answer they were handed.
  missionWiring = createMissionWiring({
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
    carPosition: () => carPosition(),
    heading: () => motor?.heading() ?? 0,
  });

  const world: GameWorld = {
    grid,
    spawn,
    fleet,
    ring,
    fx,
    mission: missionWiring.mission,
    pacer: missionWiring.pacer,
    hand,
    fire: missionWiring.fire,
    helperTrace,
    sun,
    fireCelebration: missionWiring.fireCelebration,
    orderCelebration: missionWiring.orderCelebration,
    parkCelebration: missionWiring.parkCelebration,
    puppyCelebration: missionWiring.puppyCelebration,
    orders: missionWiring.orders,
    orderPacer: missionWiring.orderPacer,
    rotation: missionWiring.rotation,
    orderMarker: missionWiring.orderMarker,
    orderBeats: missionWiring.orderBeats,
    serveGate: missionWiring.serveGate,
    park: missionWiring.park,
    parkPickup: missionWiring.parkPickup,
    puppySpots: missionWiring.puppySpots,
    puppy: missionWiring.puppy,
    pawMarker: missionWiring.pawMarker,
    heartMarker: missionWiring.heartMarker,
    spotPup: missionWiring.spotPup,
    riderPup: missionWiring.riderPup,
    missions: missionWiring.missions,
    // The round state lives in the wiring's session — the one copy — and these
    // accessors mirror it here, so the suite's reads and writes land on the
    // same values the missions mutate.
    get litter() {
      return missionWiring.session.litter;
    },
    set litter(value) {
      missionWiring.session.litter = value;
    },
    get litterField() {
      return missionWiring.session.litterField;
    },
    set litterField(value) {
      missionWiring.session.litterField = value;
    },
    get puppyPending() {
      return missionWiring.session.puppyPending;
    },
    set puppyPending(value) {
      missionWiring.session.puppyPending = value;
    },
    get puppySpot() {
      return missionWiring.session.puppySpot;
    },
    set puppySpot(value) {
      missionWiring.session.puppySpot = value;
    },
    get puppyOwnerHouseId() {
      return missionWiring.session.puppyOwnerHouseId;
    },
    set puppyOwnerHouseId(value) {
      missionWiring.session.puppyOwnerHouseId = value;
    },
    get doorRun() {
      return missionWiring.session.doorRun;
    },
    set doorRun(value) {
      missionWiring.session.doorRun = value;
    },
    get frameCarPosition() {
      return missionWiring.session.frameCarPosition;
    },
    set frameCarPosition(value) {
      missionWiring.session.frameCarPosition = value;
    },
    library: undefined,
    town: undefined,
    pondWatcher: undefined,
    pondDucks: undefined,
    traffic: undefined,
    trafficActors: undefined,
    trafficShadows: undefined,
    motor: undefined,
    actor: undefined,
  };

  /**
   * The car's live position. Before the mount lands there is no motor, and the
   * spawn is where the motor starts anyway — so a pre-mount read is still the
   * car's own truth rather than a guess.
   */
  function carPosition(): Vec2 {
    return motor?.position ?? spawn;
  }

  async function loadVehicleActor(id: VehicleId): Promise<VehicleActor | undefined> {
    // The cast is only reachable once the car is on the road: the HUD and the
    // tap router are both wired after the mount.
    if (library === undefined || motor === undefined) {
      return undefined;
    }
    const spec = fleet.spec(id);
    try {
      return await createVehicleActor(library, spec.model, motor, {
        facingYaw: spec.facingYaw,
        fitLength: spec.fitLength,
        castsShadow: false,
      });
    } catch {
      // A failed load leaves the last known-good actor, fleet ID, HUD, and
      // route untouched. The model library can retry this request later.
      return undefined;
    }
  }

  function restoreVehicleActor(
    next: VehicleActor,
    previousActor: VehicleActor | undefined,
    previousActive: VehicleId,
    mode: VehicleRequestMode,
    removedPrevious: boolean,
    addedNext: boolean,
  ): void {
    // These ports are intentionally tiny, but keep a failed commit from
    // poisoning the queue or leaving a half-mounted actor behind.
    if (addedNext) {
      scene.remove(next.object);
    }
    if (removedPrevious && previousActor !== undefined) {
      scene.add(previousActor.object);
    }
    actor = previousActor;
    world.actor = previousActor;
    if (mode !== 'direct') {
      missionWiring.activate(previousActive);
    }
  }

  function commitVehicleActor(
    next: VehicleActor,
    id: VehicleId,
    mode: VehicleRequestMode,
  ): boolean {
    const previousActor = actor;
    const previousActive = fleet.activeId();
    let removedPrevious = false;
    let addedNext = false;
    try {
      // Build first, then commit: no frame is empty and no failed load can
      // partially change the live fleet.
      if (previousActor !== undefined) {
        scene.remove(previousActor.object);
        removedPrevious = true;
      }
      actor = next;
      world.actor = next;
      scene.add(next.object);
      addedNext = true;
      if (mode !== 'direct') {
        missionWiring.activate(id);
      }
      fxAudio.morphPuff(motor?.position ?? spawn, motor?.heading() ?? 0);
      return true;
    } catch {
      restoreVehicleActor(
        next,
        previousActor,
        previousActive,
        mode,
        removedPrevious,
        addedNext,
      );
      return false;
    }
  }

  /**
   * The registry's frame: it records the car's position and gives every
   * mission its turn in order (FSM then feedback). The pacers and the helper
   * hand follow in `tickMissions`, which stays at the edge until Phase 4.
   */
  function missionsTick(delta: number, carPosition: Vec2): void {
    world.frameCarPosition = carPosition;
    missionWiring.missions.tick(delta);
  }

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
    const generation = ++latestDestinationGeneration;
    const vehicle = motor;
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
    ring.show(point);
    audio.play('tap');

    await answerMissions(aim, context);
    await vehicleRequests.waitForVehicleReady();

    // Mission claims are atomic, but their destination route is not. A newer
    // tap owns the route, and a failed required morph owns no route at all.
    if (morphFailed || generation !== latestDestinationGeneration) {
      return;
    }

    const route = findPath(grid, vehicle.position, point);
    if (route === undefined) {
      return;
    }
    // A fresh destination is the child driving off, so any ability still in
    // flight ends where it is rather than playing out behind a departing car.
    fleet.interruptBurst();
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
    await missionWiring.missions.tap(aim, context);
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
    const focus = missionWiring.missions.focus(carPosition);
    // The hand is ticked even when the town is quiet, with nothing to point at:
    // between missions its patience resets, so a new one always gets the full
    // ten seconds rather than inheriting a count from an empty street.
    const tap = hand.update(delta, {
      missionActive: focus.awaiting,
      destination: focus.destination,
    });
    if (tap !== undefined) {
      // The siren button lives on the HUD, not in the world: the demo makes the
      // press itself — into the police car first, so the cast is a siren.
      if (focus.target === 'siren') {
        void demoSiren();
      } else {
        const route = findPath(grid, carPosition, tap);
        helperTrace.show(
          route === undefined
            ? [carPosition, tap]
            : [...route.waypoints, route.destination],
        );
        pendingDemo = tap;
      }
    }

    // A trace, and the demo tap it announced, belong only to a mission that
    // still needs the kid; when the town goes quiet, both are dropped.
    if (!missionWiring.missions.isBusy()) {
      helperTrace.hide();
      pendingDemo = undefined;
    }

    if (pendingDemo !== undefined && helperTrace.isDone()) {
      const demo = pendingDemo;
      pendingDemo = undefined;
      helperTrace.hide();
      void tapAt(demo);
    }
  }

  /** The hand's demo of the siren button (FR12): be the police, then press. */
  async function demoSiren(): Promise<void> {
    if (fleet.activeId() !== 'police') {
      const committed = await vehicleRequests.requestVehicle('police', 'mission');
      if (!committed) {
        return;
      }
    }
    missionWiring.pressAbility();
  }

  /**
   * Fills the library's cache for every vehicle the child could switch into,
   * while the boot overlay is still up.
   *
   * The child is already waiting here, every one of these four GLBs is already
   * precached, and the work that follows — traffic actors, then the hero car —
   * is all in flight regardless. So the warm is close to free, and it is the
   * difference between a switch being a cache hit and a switch being a fetch
   * nobody has started (FR2).
   *
   * Never awaited. A slow or failing warm must not hold the boot, and a warm
   * that fails is not a boot failure: `load` evicts a failed model from the
   * cache, so the tap that needs it retries, which is the existing recovery
   * path and needs no help from here.
   */
  function warmFleet(): void {
    for (const id of VEHICLE_IDS) {
      // `load`, not `instantiate`: the warm wants the parsed template, and must
      // not build a scene graph for a vehicle nobody is driving yet.
      void library?.load(fleet.spec(id).model).catch(() => {
        // Nothing to do, and nothing to say. A switch retries.
      });
    }
  }

  async function mount(): Promise<void> {
    library = createModelLibrary();
    world.library = library;
    const town = await mountTown(grid, library, undefined, {
      // Add the synchronous base as soon as the renderer has it. The later
      // shadows, ducks, traffic actors, and car still join the same group.
      onBaseReady: (group) => scene.add(group),
    });
    world.town = town;
    // Started only once the base is on screen, so the warm rides behind the
    // traffic and hero loads instead of competing with the town's own.
    warmFleet();
    // The parked cars' faked shadows join the town's own graph: one static mesh
    // seated above the kerb top, so a car reads as resting on the street the way
    // the houses do rather than as a floating box.
    const parkedShadows = mountParkedShadows(grid);
    if (parkedShadows !== undefined) {
      town.group.add(parkedShadows.mesh);
    }

    // The pond's ducks waddle at the water's edge — scenery in the town's
    // own graph — and the watcher arms the splash the car raises.
    const watcher = createPondWatcher(grid);
    const ducks = createPondDucks(grid);
    world.pondWatcher = watcher;
    pondDucks = ducks;
    world.pondDucks = ducks;
    town.group.add(ducks.group);

    // Six ambient actors wander the rings on their own errands: four cars and
    // two small creatures.
    // silent, seeded and sealed — the system says update/poses/footprints and
    // knows nothing of the camera, the engine note or the taps.
    const wanderers = createTrafficSystem({
      grid,
      // A fixed seed, so the town's wander replays exactly, launch after launch.
      seed: 20260923,
    });
    traffic = wanderers;
    world.traffic = wanderers;
    const actors = await mountTrafficActors(library, wanderers.poses());
    trafficActors = actors;
    world.trafficActors = actors;
    for (const object of actors.objects) {
      town.group.add(object);
    }
    const shadows = mountTrafficShadows(grid, wanderers);
    trafficShadows = shadows;
    world.trafficShadows = shadows;
    if (shadows !== undefined) {
      town.group.add(shadows.mesh);
    }
    // The town group was added from the base-ready seam above.

    // Hitboxes come from the same measured models the town just mounted, so the
    // car cannot disagree with the art about where a wall is. The wanderers are
    // the one live feed: crashable like a cone, re-read every sweep.
    const statics = collectObstacles(grid, town.houseFootprints);
    const vehicle = createVehicleMotor({
      obstacles: statics,
      dynamicObstacles: () => traffic?.footprints() ?? [],
    });
    motor = vehicle;
    world.motor = vehicle;
    vehicle.snapTo(spawn);
    signalDriven();

    const spec = fleet.spec(fleet.activeId());
    const car = await createVehicleActor(library, spec.model, vehicle, {
      facingYaw: spec.facingYaw,
      fitLength: spec.fitLength,
      castsShadow: false,
    });
    // A mission or explicit selection may have committed while the first model
    // was still loading. The boot actor is only the default; never overwrite a
    // replacement that won during the driven-before-ready window.
    if (actor !== undefined) {
      return;
    }
    scene.add(car.object);
    actor = car;
    world.actor = car;
  }

  /**
   * The car's frame: the engine note rides its speed, its bonks chime, the
   * missions read its position, and the pond raises one splash per entry
   * (FR4) — its droplet poof (FR10) the visual counterpart the sploosh
   * always shares, so muted play still reads the water.
   */
  function tickVehicle(delta: number): void {
    if (motor === undefined) {
      return;
    }
    // The camera eases after the car, which is the only thing that moves.
    camera.setTarget(motor.position);
    // The sun's shadows ride with the car (FR7): the map stays texel-still
    // while the town slides beneath it.
    camera.followSun(motor.position);
    // The engine note rides the speed: silent parked, chugging under way.
    audio.setEngine(motor.isDriving() ? fleet.engineRate(motor.speed()) : 0);
    fxAudio.noteBonkCount(motor.bonkCount());
    tickMissions(delta, motor.position);
    if (world.pondWatcher?.note(motor.position)) {
      fxAudio.pondSplash(motor.position, motor.heading());
    }
  }

  /**
   * One tick of the town's own story: the registry gives every mission its
   * frame in order (FSM then feedback), the pacers decide when the town is due
   * another, and the hand offers one tap if the kid has gone quiet with one
   * still waiting.
   */
  function tickMissions(delta: number, carPosition: Vec2): void {
    missionsTick(delta, carPosition);
    missionWiring.tickPacers(delta);
    tickHelperHand(delta, carPosition);
  }

  /**
   * One frame of the whole game, in the order the pieces depend on it. Named
   * rather than inlined so the loop and any verification drive the same code.
   * The rig's own easing stays at the edge and runs after this returns (FR5),
   * so the camera never lags a frame behind the car it is chasing.
   *
   * Everything here guards the handles the mount has not landed yet, so
   * calling it before `ready` only ticks what already exists.
   */
  function advance(deltaSeconds: number): void {
    // The wanderers go first, so the kid's sweep meets where they now stand.
    traffic?.update(deltaSeconds);
    trafficActors?.sync(deltaSeconds);
    trafficShadows?.sync();
    motor?.update(deltaSeconds);
    actor?.sync();
    ring.update(deltaSeconds);
    fx.update(deltaSeconds);
    pondDucks?.update(deltaSeconds);
    missionWiring.fire.update(deltaSeconds);
    missionWiring.orderMarker.update(deltaSeconds);
    helperTrace.update(deltaSeconds);
    sun.update(deltaSeconds, camera.facing);
    // The fleet ticks its own clock. A burst that is never updated never ends,
    // which leaves the ability button dimmed and every later press ignored.
    fleet.update(deltaSeconds);
    // This edge used to carry a `hud !== undefined` guard. It does not need one
    // because the port no-ops before the HUD is built, and because nothing can
    // arm a burst that early: only the fire truck bursts, and the sole pre-HUD
    // caller (the helper hand's siren demo) casts the police car's zero-second
    // siren. If a cast ever gains a burst, restore the old guard.
    if (fleet.isBursting() !== abilityBusy) {
      abilityBusy = fleet.isBursting();
      hud.setAbilityBusy(abilityBusy);
    }
    tickVehicle(deltaSeconds);
  }

  /** The dead-zone honk: the ring answers the tap and the car says hello. */
  function honk(at: Vec2): void {
    ring.show(at);
    audio.honk();
  }

  /** Any touch at all is a kid playing, so the hand restarts its patience. */
  function noteActivity(): void {
    hand.noteActivity();
  }

  /** The kid picked a vehicle on the HUD: queue the latest explicit request. */
  async function selectVehicle(id: VehicleId): Promise<void> {
    await vehicleRequests.requestVehicle(id, 'selection');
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
    missionWiring.rotation.callNow();
  }

  /** The car's live position, for the input router at the edge. */
  function carAt(): Vec2 {
    return carPosition();
  }

  /** Which vehicle is driving, for the HUD's opening state. */
  function activeVehicle(): VehicleId {
    return fleet.activeId();
  }

  /** The parent panel's helper toggle: the hand helps, or stays out of it. */
  function setHelperEnabled(enabled: boolean): void {
    hand.setEnabled(enabled);
  }

  const ready = mount();
  // A mount that fails before the car exists never reaches `signalDriven`, so
  // the failure is handed to `driven` as well — the edge is waiting there.
  void ready.catch(failDriven);

  return {
    world,
    ready,
    driven,
    advance,
    tapAt,
    honk,
    noteActivity,
    selectVehicle,
    callErrandNow,
    pressAbility: missionWiring.pressAbility,
    carPosition: carAt,
    activeVehicle,
    setHelperEnabled,
    // The rule handles below are the contract suite's surface, not the edge's:
    // `main.ts` reaches the game through the entries above and nothing else.
    // They are what lets `game.test.ts` pin each rule in isolation instead of
    // re-deriving it from a whole frame (AC3).
    missionsTick,
    tickPacers: missionWiring.tickPacers,
    absorb: missionWiring.absorb,
    distanceToFire: missionWiring.distanceToFire,
    tickHelperHand,
    startPark: missionWiring.startPark,
    startPuppy: missionWiring.startPuppy,
    lightFire: missionWiring.lightFire,
    lightOrder: missionWiring.lightOrder,
    activate: missionWiring.activate,
    swapVehicle: vehicleRequests.swapVehicle,
    headToGarbageTruck: missionWiring.headToGarbageTruck,
    serveArmedNow: missionWiring.serveArmedNow,
    deliverPuppy: missionWiring.deliverPuppy,
  };
}
