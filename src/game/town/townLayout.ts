import {
  BUILDING_MODELS,
  NATURE_MODELS,
  PARKED_CAR_MODELS,
  PROP_MODELS,
  ROAD_MODELS,
} from '../assets/modelRegistry';
import { deriveSubSeed, normalizeSessionSeed } from './sessionSeed';
import type { TownGrid } from './townGrid';
import type {
  Direction,
  ParkedCarKind,
  ParkedFootprint,
  RoadConnections,
  RoadShape,
  TileKind,
  Vec2,
} from './townTypes';
import {
  DIRECTION_STEPS,
  DIRECTIONS,
  HOUSE_LOT_FIT,
  isParkedCarKind,
  PARKED_CAR_FIT,
  PARKED_CAR_KINDS,
  PARKED_CAR_SEAT_HEIGHT,
  parkedCarFootprint,
} from './townTypes';

/**
 * The town's placement plan: what to mount, and exactly where.
 *
 * This module is deliberately pure — it turns authored map data into a list of
 * placements and touches neither three.js nor the network, so the layout stays
 * unit-testable while the models load asynchronously in `townRenderer`. Every
 * decision that can be made from data (which tile model a junction needs, which
 * way it faces, how big a house may be on its lot) is made here.
 */

/** Lawns, park grass and pond green. Green lots with cream houses are the product palette. */
const GROUND_COLORS = {
  lot: 0x8ed08e,
  park: 0xa9e0a9,
  pond: 0x87c9c3,
} as const;

/** Four rotations of a quarter turn, in radians; index 0 is north as authored. */
const QUARTER_TURN = Math.PI / 2;

/**
 * Stable per-surface sub-seed salts (session variety, FR-1): the wanderers
 * take salt 1 in `townMounting`, parked cars take 2 and dressing 3 here, so
 * varying one surface never re-arranges another.
 */
const PARKED_CAR_SUB_SEED_SALT = 2;
const DRESSING_SUB_SEED_SALT = 3;

/**
 * One mulberry32 draw stream, the same generator `trafficSystem` seeds its
 * wanderers with, so every seeded surface in the game rolls the same way.
 */
function mulberry32(seed: number): () => number {
  let state = seed | 0;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * One seeded parked-car kind (FR-3). Every kind is a valid choice at every
 * spot: the kerbs were measured for the widest fitted car (`MIN_KERB_WALL`
 * in `townTypes`), every model's fitted length is the same `PARKED_CAR_FIT`
 * cap, and `parkedCarsPlacement.test.ts` sweeps every kind against every kerb
 * to keep that true.
 */
function pickParkedCarKind(random: () => number): ParkedCarKind {
  // The fallback is unreachable (a draw is in [0, 1)) but keeps the index total.
  return (
    PARKED_CAR_KINDS[Math.floor(random() * PARKED_CAR_KINDS.length)] ?? 'parkedSedan'
  );
}

/**
 * Models a seeded plan (FR-4) may swap into a greenery slot: only models no
 * larger on either axis, at either yaw, than the slot's authored model —
 * measured half-extents are pine [0.28, 0.28], planter [0.20, 0.15] and
 * treeSmall/treeLarge [0.105, 0.12]. A slot therefore keeps its authored
 * clearance envelope for every seed, and a planter slot in particular never
 * gains a pine large enough to swallow the authored street tree standing
 * 0.18 away on tiles (1,1) and (2,1). `treeLarge` is never an authored slot
 * model; its row only completes the record.
 */
const GREENERY_SEED_CHOICES: Readonly<
  Record<keyof typeof NATURE_MODELS, readonly (keyof typeof NATURE_MODELS)[]>
> = {
  planter: ['planter', 'treeSmall', 'treeLarge'],
  pine: ['pine', 'planter', 'treeSmall', 'treeLarge'],
  treeSmall: ['treeSmall', 'treeLarge'],
  treeLarge: ['treeLarge', 'treeSmall'],
};

/**
 * A flat coloured quad standing in for a patch of ground. Lawns stay primitive
 * geometry rather than a kit model: City Kit (Roads)' `tile-low` is pavement,
 * and the town wants grass under its lots.
 */
/** The crafted surface a ground quad carries, beyond its flat base colour. */
export type GroundSurface = 'lot' | 'park' | 'pond';

export interface GroundPlacement {
  readonly kind: 'ground';
  readonly name: string;
  readonly position: Vec2;
  readonly size: number;
  readonly color: number;
  /** Surface treatment the renderer lays over the base colour. Absent on
   * hand-built plans (tests, progressive mounts) and read as a plain lot. */
  readonly surface?: GroundSurface;
}

/** One instance of a kit model. */
export interface ModelPlacement {
  readonly kind: 'model';
  readonly name: string;
  /** Bundled asset URL. */
  readonly url: string;
  readonly position: Vec2;
  /** Rotation about Y, in radians. */
  readonly yaw: number;
  /**
   * Largest horizontal extent this instance may occupy, in world units. The
   * renderer measures the model and scales it down to fit; kit buildings run up
   * to 1.83 units wide and would otherwise overhang a one-tile lot, and the Car
   * Kit authors its cars about four times town scale. Absent means mount at the
   * kit's own scale.
   */
  readonly fitWithin?: number;
  /**
   * Height above the ground to seat the model at, in world units. Absent seats
   * it on the ground. A parked car seats on the **kerb top**: its footprint
   * crosses lawn (0.00), kerb (+0.02) and asphalt (+0.01), so the ground seat it
   * would otherwise get sinks its wheels into the kerb (FR3).
   */
  readonly seatHeight?: number;
  /**
   * Whether this placement's meshes join the shadow-map pass.
   *
   * The library forces `castShadow` on every mesh it prepares, so a placement
   * that should *not* cast — a road tile, which is itself the ground the
   * shadows land on — has to be able to say so. Absent means leave the
   * library's setting alone.
   */
  readonly castsShadow?: boolean;
  /**
   * Whether this placement is a building, i.e. whether the renderer publishes
   * its measured footprint for collision (FR9).
   *
   * Deliberately separate from {@link ModelPlacement.fitWithin}, which used to
   * double as "this is a house": a parked car takes a cap too, and publishing it
   * as a building would hand collision a second, competing hitbox for a prop
   * that already publishes its own.
   */
  readonly isBuilding?: boolean;
}

export type Placement = GroundPlacement | ModelPlacement;

/** The full plan for one town. */
export interface TownPlan {
  readonly placements: readonly Placement[];
}

/**
 * Which axis a straight road runs along, and therefore its yaw: the kit's
 * `road-straight` paints its band along model x, i.e. east-west at yaw 0.
 */
function straightYaw(connections: RoadConnections): number {
  return connections.north || connections.south ? QUARTER_TURN : 0;
}

/**
 * Yaw for the kit's `road-bend-square`: a 1 x 1 corner whose asphalt reaches
 * the **west and south** edges as authored (measured — see
 * `kit-mount-measurements.md`, so no 2 x 2 `road-curve` is needed).
 *
 * Its asphalt is a 0.60 band centred on each edge and its kerb wraps the outer
 * north/east sides, so it seams flush against `road-straight` on either arm.
 * A positive yaw turns a model counterclockwise on a north-up map (verified
 * against three.js: yaw `+pi/2` carries model east onto world north), so each
 * quarter turn moves the elbow west -> south -> east -> north.
 */
function bendYaw(connections: RoadConnections): number {
  if (connections.west && connections.south) {
    return 0;
  }
  if (connections.south && connections.east) {
    return QUARTER_TURN;
  }
  if (connections.east && connections.north) {
    return QUARTER_TURN * 2;
  }
  return QUARTER_TURN * 3;
}

/**
 * Yaw for the kit's `road-intersection`: east-west through with a stem toward
 * south as authored (measured), so a north-stemmed tee is the same piece turned
 * about.
 */
function teeYaw(connections: RoadConnections): number {
  return connections.south ? 0 : QUARTER_TURN * 2;
}

/**
 * Yaw per direction for the kit's `road-end` (measured).
 *
 * The dead-end's asphalt reaches its **east** edge as authored, so it opens
 * along model `+x` — a quarter turn away from the `+z` that
 * {@link yawForDirection} assumes for models authored facing south.
 */
const END_YAW: Readonly<Record<Direction, number>> = {
  east: 0,
  north: QUARTER_TURN,
  west: QUARTER_TURN * 2,
  south: -QUARTER_TURN,
};

/** Yaw that opens the dead-end's stub toward the tile's single connection. */
function endYaw(connections: RoadConnections): number {
  const direction = DIRECTIONS.find((candidate) => connections[candidate]);
  return direction === undefined ? 0 : END_YAW[direction];
}

/**
 * Angle that turns a model's local `+z` toward the given direction, matching
 * the town's axes (x = east, z = south).
 */
export function yawForDirection(direction: Direction): number {
  switch (direction) {
    case 'north':
      return Math.PI;
    case 'east':
      return QUARTER_TURN;
    case 'south':
      return 0;
    case 'west':
      return -QUARTER_TURN;
  }
}

/**
 * The road tile model and rotation for a derived track shape.
 *
 * Shapes without a dedicated kit piece fall back to the nearest legitimate one
 * rather than inventing geometry: a lone road tile becomes a dead-end stub.
 */
export function roadPlacementFor(
  shape: RoadShape,
  connections: RoadConnections,
): { readonly url: string; readonly yaw: number } {
  switch (shape) {
    case 'straight':
      return { url: ROAD_MODELS.straight, yaw: straightYaw(connections) };
    case 'curve':
      return { url: ROAD_MODELS.bend, yaw: bendYaw(connections) };
    case 'tee':
      return { url: ROAD_MODELS.intersection, yaw: teeYaw(connections) };
    case 'cross':
      return { url: ROAD_MODELS.crossroad, yaw: 0 };
    case 'end':
      return { url: ROAD_MODELS.end, yaw: endYaw(connections) };
    case 'isolated':
      return { url: ROAD_MODELS.end, yaw: 0 };
  }
}

/** Base colour and crafted surface for one tile kind. */
function groundFor(kind: TileKind | undefined): {
  readonly color: number;
  readonly surface: GroundSurface;
} {
  switch (kind) {
    case 'park':
      return { color: GROUND_COLORS.park, surface: 'park' };
    case 'pond':
      return { color: GROUND_COLORS.pond, surface: 'pond' };
    default:
      return { color: GROUND_COLORS.lot, surface: 'lot' };
  }
}

/**
 * Builds the plan for a town.
 *
 * Order is fixed (rows north to south, then houses, then props) so a plan is
 * reproducible and its tests can assert positions rather than sets.
 *
 * An explicit `seed` (including 0 and hostile values, normalized) varies only
 * parked-car kinds and greenery models/yaws, from per-surface sub-seed
 * streams — spots, tiles, offsets, counts and names never move. Without a
 * seed the plan is the authored arrangement, byte-identical to before
 * session variety existed, which is what every existing caller still gets.
 */
export function planTown(grid: TownGrid, seed?: number): TownPlan {
  const placements: Placement[] = [];

  const parkedRandom =
    seed === undefined
      ? undefined
      : mulberry32(deriveSubSeed(normalizeSessionSeed(seed), PARKED_CAR_SUB_SEED_SALT));
  const dressingRandom =
    seed === undefined
      ? undefined
      : mulberry32(deriveSubSeed(normalizeSessionSeed(seed), DRESSING_SUB_SEED_SALT));

  for (let y = 0; y < grid.size; y++) {
    for (let x = 0; x < grid.size; x++) {
      const tile = { x, y };
      // The grid is square by construction (it rejects ragged maps), so every
      // coordinate in range has a tile kind.
      const kind = grid.tileAt(tile);
      const centre = grid.tileToWorld(tile);
      const ground = groundFor(kind);
      placements.push({
        kind: 'ground',
        name: `ground-${x}-${y}`,
        position: centre,
        size: grid.tileSize,
        color: ground.color,
        surface: ground.surface,
      });

      const shape = grid.roadShape(tile);
      if (shape === undefined) {
        continue;
      }
      const road = roadPlacementFor(shape, grid.roadConnections(tile));
      placements.push({
        kind: 'model',
        name: `road-${x}-${y}`,
        url: road.url,
        position: centre,
        yaw: road.yaw,
        // The road surface is already grounded by the shared ground plane;
        // its low kerb detail does not need a second shadow-map pass.
        castsShadow: false,
      });
    }
  }

  grid.houses.forEach((house) => {
    placements.push({
      kind: 'model',
      name: house.id,
      // The map names each house's model, so the fitted wall a parked car has
      // to clear can be derived without mounting anything.
      url: BUILDING_MODELS[house.model],
      position: house.position,
      yaw: yawForDirection(house.facing),
      fitWithin: grid.tileSize * HOUSE_LOT_FIT,
      isBuilding: true,
      castsShadow: true,
    });
  });

  // Fidelity Pass 2 Phase 3: a flat driveway slab in front of every house,
  // from its front wall toward the street. Layout decor only — like the FP2
  // greenery it derives from the house the map already authored, publishes
  // no footprint, and never touches houses/props, so collision, footprints,
  // and routing are unchanged. A driver simply rolls over the 1 cm slab.
  grid.houses.forEach((house) => {
    const step = DIRECTION_STEPS[house.facing];
    const reach = grid.tileSize * 0.42;
    placements.push({
      kind: 'model',
      name: `driveway-${house.id}`,
      url: PROP_MODELS.driveway,
      position: {
        x: house.position.x + step.x * reach,
        z: house.position.z + step.y * reach,
      },
      yaw: yawForDirection(house.facing),
      castsShadow: false,
    });
  });

  grid.props.forEach((prop, index) => {
    const parked = isParkedCarKind(prop.kind);
    // Seeded session variety (FR-3) swaps only the model at this authored
    // spot: position, yaw and the fit cap below are the spot's, not the
    // model's, and every kind fits every spot (see pickParkedCarKind).
    const seededKind =
      parked && parkedRandom !== undefined ? pickParkedCarKind(parkedRandom) : undefined;
    placements.push({
      kind: 'model',
      name: prop.id,
      url: parked ? PARKED_CAR_MODELS[seededKind ?? prop.kind] : PROP_MODELS[prop.kind],
      position: prop.position,
      // Trees get a deterministic quarter-turn each so a park row does not read
      // as one model stamped eight times; a parked car keeps the yaw its
      // placement authored, so it lies along its own street; upright props stay
      // axis-aligned.
      yaw: prop.yaw ?? (prop.kind === 'tree' ? (index % 4) * QUARTER_TURN : 0),
      // Every prop grounds the scene with a real shadow-map cast — parked
      // cars included, so their silhouette shadows match the sun exactly
      // like the houses' do.
      castsShadow: true,
      // A parked car is fitted to the same cap its footprint was derived from,
      // so the art the kid sees is the box collision sweeps (FR2, FR9), and
      // seats on the kerb top rather than the ground. Not a building: it
      // publishes its own footprint, and the house map must stay houses.
      ...(parked
        ? {
            fitWithin: grid.tileSize * PARKED_CAR_FIT,
            seatHeight: grid.tileSize * PARKED_CAR_SEAT_HEIGHT,
          }
        : {}),
    });
  });

  // Fidelity Pass 2 greenery (FR-2): the already-registered small tree,
  // pine and planter models finally mount — park-edge planters, pond-corner
  // pines, and meadow trees on the open park-kind grass blocks. These are
  // layout-only decor placements derived from tile kinds: they deliberately
  // do NOT touch `grid.props`/`grid.houses`, so collision, footprints and
  // routing contracts are unchanged (P2.T3.1). Offsets keep clear of every
  // authored mission slot and hiding spot (park litter slots at tile-local
  // +/-0.3, the pond spot at (0, 0.4), the shop lot, and pickup corners) —
  // pinned by the yaw-aware AABB clearance test in townLayout.test.ts.
  const greenery: readonly {
    readonly tile: { readonly x: number; readonly y: number };
    readonly offset: { readonly x: number; readonly y: number };
    readonly model: keyof typeof NATURE_MODELS;
  }[] = [
    { tile: { x: 1, y: 1 }, offset: { x: 0.3, y: 0.35 }, model: 'planter' },
    { tile: { x: 2, y: 1 }, offset: { x: -0.32, y: 0.35 }, model: 'planter' },
    { tile: { x: 7, y: 7 }, offset: { x: -0.3, y: -0.3 }, model: 'pine' },
    { tile: { x: 7, y: 7 }, offset: { x: 0.3, y: -0.3 }, model: 'pine' },
    { tile: { x: 7, y: 1 }, offset: { x: 0.25, y: 0.25 }, model: 'treeSmall' },
    { tile: { x: 8, y: 0 }, offset: { x: -0.25, y: 0.3 }, model: 'treeSmall' },
    { tile: { x: 9, y: 2 }, offset: { x: 0.3, y: -0.25 }, model: 'pine' },
    { tile: { x: 6, y: 3 }, offset: { x: -0.3, y: 0.2 }, model: 'treeSmall' },
    { tile: { x: 1, y: 7 }, offset: { x: 0.3, y: -0.25 }, model: 'treeSmall' },
    { tile: { x: 3, y: 8 }, offset: { x: -0.25, y: 0.3 }, model: 'pine' },
    { tile: { x: 4, y: 6 }, offset: { x: 0.25, y: 0.25 }, model: 'treeSmall' },
  ];
  greenery.forEach((item, index) => {
    const kind = grid.tileAt(item.tile);
    if (kind !== 'park' && kind !== 'pond') {
      return;
    }
    // Seeded dressing (FR-4) swaps in a same-or-smaller model at a seeded
    // quarter-turn; tile, gate and offset stay authored, and the name keeps
    // the authored slot's identity just as a parked car's id keeps its prop.
    let model: keyof typeof NATURE_MODELS = item.model;
    let yaw = (index % 4) * QUARTER_TURN;
    if (dressingRandom !== undefined) {
      const choices = GREENERY_SEED_CHOICES[item.model];
      model = choices[Math.floor(dressingRandom() * choices.length)] ?? item.model;
      yaw = Math.floor(dressingRandom() * 4) * QUARTER_TURN;
    }
    const centre = grid.tileToWorld(item.tile);
    placements.push({
      kind: 'model',
      name: `greenery-${item.model}-${index}`,
      url: NATURE_MODELS[model],
      position: {
        x: centre.x + item.offset.x * grid.tileSize,
        z: centre.z + item.offset.y * grid.tileSize,
      },
      yaw,
      castsShadow: true,
    });
  });

  return { placements };
}

/**
 * The hitboxes for the parked cars a plan actually mounted, keyed by prop id.
 *
 * Each box derives from the kind the plan chose at that spot — the seeded
 * kind when the plan is seeded, the authored kind otherwise — so the box
 * collision sweeps is the art the kid sees for every seed. The grid keeps
 * publishing only the authored-kind footprint, so the town data itself stays
 * seed-independent (FR-6); mounting hands this map to `collectObstacles`,
 * which prefers it over the authored footprint, the same seam
 * `houseFootprints` uses for houses. A spot the plan does not cover keeps
 * the authored footprint.
 */
export function parkedFootprintsForPlan(
  grid: TownGrid,
  plan: TownPlan,
): ReadonlyMap<string, ParkedFootprint> {
  const kindByUrl = new Map(
    PARKED_CAR_KINDS.map((kind) => [PARKED_CAR_MODELS[kind], kind] as const),
  );
  const footprints = new Map<string, ParkedFootprint>();
  for (const prop of grid.props) {
    if (!isParkedCarKind(prop.kind)) {
      continue;
    }
    const placement = plan.placements.find(
      (candidate): candidate is ModelPlacement =>
        candidate.kind === 'model' && candidate.name === prop.id,
    );
    const kind = placement === undefined ? undefined : kindByUrl.get(placement.url);
    if (placement === undefined || kind === undefined) {
      continue;
    }
    const { halfX, halfZ } = parkedCarFootprint(kind, placement.yaw);
    footprints.set(prop.id, {
      halfX: halfX * grid.tileSize,
      halfZ: halfZ * grid.tileSize,
    });
  }
  return footprints;
}

/** Re-exported so callers can iterate the same order the plan uses. */
export const PLACEMENT_DIRECTIONS: readonly Direction[] = DIRECTIONS;

/** Grid step for a direction, re-exported for renderer-side checks. */
export const PLACEMENT_STEPS: Readonly<Record<Direction, { x: number; y: number }>> =
  DIRECTION_STEPS;
