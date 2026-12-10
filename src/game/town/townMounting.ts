import { createModelLibrary, type ModelLibrary } from '../assets/modelLibrary';
import { validateAssetAdmission } from '../assets/modelRegistry';
import { collectObstacles } from '../collision/collision';
import type { PondWatcher } from '../feedback/pondSplash';
import { createPondWatcher } from '../feedback/pondSplash';
import type { TrafficActors } from '../traffic/trafficActors';
import { mountTrafficActors } from '../traffic/trafficActors';
import type { TrafficSystem } from '../traffic/trafficSystem';
import { createTrafficSystem } from '../traffic/trafficSystem';
import type { VehicleActor } from '../vehicle/vehicleActor';
import { createVehicleActor } from '../vehicle/vehicleActor';
import type { VehicleMotor } from '../vehicle/vehicleMotor';
import { createVehicleMotor } from '../vehicle/vehicleMotor';
import { VEHICLE_IDS, type VehicleId, type VehicleSpec } from '../vehicle/vehicleSystem';
import type { PondDucks } from './pondDucks';
import { createPondDucks } from './pondDucks';
import { createSessionSeed, deriveSubSeed, normalizeSessionSeed } from './sessionSeed';
import type { TownGrid } from './townGrid';
import { parkedFootprintsForPlan, planTown } from './townLayout';
import type { TownMount } from './townRenderer';
import { mountTown } from './townRenderer';
import type { Vec2 } from './townTypes';

/**
 * The handles the async mount lands, owned here as the single source of
 * truth. The car and its motor arrive only once the town has been measured,
 * because the hitboxes *are* the mounted art; until then every slot reads
 * `undefined` and the loop just holds the sky. The wanderers, their actors,
 * the pond's ducks and the model library mount across the same async
 * window, so the loop meets them undefined too.
 *
 * INVARIANT: every slot is ONE object in two places — the slot this seam
 * publishes and the `world.*` field the contract suite observes. The
 * coordinator mirrors these slots onto `world` through accessors (the same
 * pattern the mission session uses), so a read on either side is the same
 * object the other side wrote. If you ever assign only one side, the app
 * keeps working off the slot while the suite reads a stale mirror.
 */
export interface TownMountSlots {
  /** The model library every car actor is instantiated from. */
  library: ModelLibrary | undefined;
  town: TownMount | undefined;
  pondWatcher: PondWatcher | undefined;
  pondDucks: PondDucks | undefined;
  traffic: TrafficSystem | undefined;
  trafficActors: TrafficActors | undefined;
  motor: VehicleMotor | undefined;
  actor: VehicleActor | undefined;
}

/**
 * Stable salt for the wanderer surface's sub-seed derivation (FR-1): one
 * salt per surface, so each surface derives independently from the single
 * session seed.
 */
const WANDERER_SUB_SEED_SALT = 1;

/**
 * Stable salt for the pond-duck surface's sub-seed derivation (FR-1, FR-5):
 * the next free salt after the wanderers (1, here), the parked cars (2) and
 * the dressing (3, both in `townLayout`), so the flock derives independently
 * of every other surface.
 */
export const DUCK_SUB_SEED_SALT = 4;

/**
 * Everything town mounting needs that it does not build itself: the town
 * grid and spawn, the scene slice the base group and the boot car attach
 * to, and the fleet slice that names the boot vehicle and what the warm
 * pre-loads. The scene and fleet slices are called through the deps object
 * at call time, never captured method-by-method, so the coordinator's
 * handles stay the objects the suite observes.
 */
export interface TownMountingDeps {
  readonly grid: TownGrid;
  readonly spawn: Vec2;
  /**
   * The session seed town mounting derives its per-surface arrangements
   * from. Absent at boot, one is generated for this mounting; supplied
   * (tests, dev probes), it is normalized and replays exactly.
   */
  readonly sessionSeed?: number;
  readonly scene: {
    add(object: unknown): void;
  };
  readonly fleet: {
    activeId(): VehicleId;
    spec(id: VehicleId): VehicleSpec;
  };
}

/** The town mounting seam: the slots it publishes, when the car can drive, and the mount itself. */
export interface TownMounting {
  /** The one copy of every mount slot; `world` mirrors it through accessors. */
  readonly slots: TownMountSlots;
  /**
   * Resolves the moment the motor exists and has snapped to the spawn — the
   * edge awaits this first, so a mount that dies before the car exists (a
   * model fetch failing, on a first offline visit) rejects it instead of
   * parking the boot forever.
   */
  readonly driven: Promise<void>;
  /**
   * Runs the async measured-window mount — library, town, fleet warm,
   * pond, wanderers and their actors, hitboxes, motor, boot car — in that
   * order, publishing each slot as it lands. A
   * failure before the motor exists never reaches the driven signal; it is
   * handed to `driven` as a rejection as well as rejecting the returned
   * promise.
   */
  mount(): Promise<void>;
}

/**
 * Builds the town mounting seam. Construction publishes nothing and starts
 * no work: the coordinator calls `mount()` at the same edge the inline
 * mount used to start, after every other seam and the world handle exist.
 */
export function createTownMounting(deps: TownMountingDeps): TownMounting {
  const { grid, spawn } = deps;
  // One session seed per mounting: the explicit one normalized when supplied,
  // otherwise generated at boot — the single source later surfaces derive
  // their own sub-seeds from (FR-1).
  const sessionSeed =
    deps.sessionSeed !== undefined
      ? normalizeSessionSeed(deps.sessionSeed)
      : createSessionSeed();

  const slots: TownMountSlots = {
    library: undefined,
    town: undefined,
    pondWatcher: undefined,
    pondDucks: undefined,
    traffic: undefined,
    trafficActors: undefined,
    motor: undefined,
    actor: undefined,
  };

  // `driven` has to reject as well as resolve: the edge awaits it first, so a
  // mount that dies before the car exists must surface there rather than
  // park the boot forever.
  let signalDriven: () => void = () => {};
  let failDriven: (reason: unknown) => void = () => {};
  const driven = new Promise<void>((resolve, reject) => {
    signalDriven = resolve;
    failDriven = reject;
  });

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
      void slots.library?.load(deps.fleet.spec(id).model).catch(() => {
        // Nothing to do, and nothing to say. A switch retries.
      });
    }
  }

  async function runMount(): Promise<void> {
    // The admission gate runs in production, not just in tests (FP2 FR-1):
    // every URL the town loads must resolve to admitted provenance.
    slots.library = createModelLibrary({
      admissionCheck: (url) => validateAssetAdmission([url])[0]?.reason,
    });
    const library: ModelLibrary = slots.library;
    // The seeded plan: `planTown` derives its own parked-car (salt 2) and
    // dressing (salt 3) sub-seeds from the one session seed, so the town
    // `mountTown` builds varies per boot while an explicit session seed
    // still replays it exactly (FR-1, FR-3, FR-4). The plan is retained so
    // collision can publish each parked car's mounted-kind hitbox below.
    const plan = planTown(grid, sessionSeed);
    const town = await mountTown(grid, library, plan, {
      // Add the synchronous base as soon as the renderer has it. The later
      // shadows, ducks, traffic actors, and car still join the same group.
      onBaseReady: (group) => deps.scene.add(group),
    });
    slots.town = town;
    // Started only once the base is on screen, so the warm rides behind the
    // traffic and hero loads instead of competing with the town's own.
    warmFleet();

    // The pond's ducks waddle at the water's edge — scenery in the town's
    // own graph — and the watcher arms the splash the car raises.
    slots.pondWatcher = createPondWatcher(grid);
    // The duck surface's own sub-seed, derived from the one session seed:
    // generated per boot, yet an explicit session seed still replays this
    // flock exactly, launch after launch (FR-1, FR-5).
    const ducks = createPondDucks(grid, deriveSubSeed(sessionSeed, DUCK_SUB_SEED_SALT));
    slots.pondDucks = ducks;
    town.group.add(ducks.group);

    // Six ambient actors wander the rings on their own errands: four cars and
    // two small creatures.
    // silent, seeded and sealed — the system says update/poses/footprints and
    // knows nothing of the camera, the engine note or the taps.
    const wanderers = createTrafficSystem({
      grid,
      // The wanderer surface's own sub-seed, derived from the one session
      // seed: generated per boot, yet an explicit session seed still
      // replays this wander exactly, launch after launch (FR-1, FR-2).
      seed: deriveSubSeed(sessionSeed, WANDERER_SUB_SEED_SALT),
    });
    slots.traffic = wanderers;
    const actors = await mountTrafficActors(library, wanderers.poses());
    slots.trafficActors = actors;
    for (const object of actors.objects) {
      town.group.add(object);
    }
    // The town group was added from the base-ready seam above.

    // Hitboxes come from the same measured models the town just mounted, so the
    // car cannot disagree with the art about where a wall is: measured house
    // footprints, and each parked car's mounted-kind box from the seeded plan
    // (FR-3). The wanderers are the one live feed: crashable like a cone,
    // re-read every sweep.
    const statics = collectObstacles(
      grid,
      town.houseFootprints,
      parkedFootprintsForPlan(grid, plan),
    );
    const vehicle = createVehicleMotor({
      obstacles: statics,
      dynamicObstacles: () => slots.traffic?.footprints() ?? [],
    });
    slots.motor = vehicle;
    vehicle.snapTo(spawn);
    signalDriven();

    const spec = deps.fleet.spec(deps.fleet.activeId());
    const car = await createVehicleActor(library, spec.model, vehicle, {
      facingYaw: spec.facingYaw,
      fitLength: spec.fitLength,
    });
    // A mission or explicit selection may have committed while the first model
    // was still loading. The boot actor is only the default; never overwrite a
    // replacement that won during the driven-before-ready window.
    if (slots.actor !== undefined) {
      // The boot actor lost the race and is discarded unmounted; free its
      // enriched material clones rather than leaking them (deviation: this
      // seam is the only place the discard happens).
      car.dispose?.();
      return;
    }
    deps.scene.add(car.object);
    slots.actor = car;
  }

  function mount(): Promise<void> {
    const ready = runMount();
    // A mount that fails before the car exists never reaches `signalDriven`,
    // so the failure is handed to `driven` as well — the edge is waiting there.
    void ready.catch(failDriven);
    return ready;
  }

  return { slots, driven, mount };
}
