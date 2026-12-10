import { describe, expect, it } from 'vitest';
import { PROP_MODELS, ROAD_MODELS } from '../assets/modelRegistry';
import { createTownGrid } from './townGrid';
import type { ModelPlacement } from './townLayout';
import { planTown, roadPlacementFor, yawForDirection } from './townLayout';
import { TOWN_MAP } from './townMap';
import {
  HOUSE_LOT_FIT,
  isParkedCarKind,
  PARKED_CAR_FIT,
  PARKED_CAR_SEAT_HEIGHT,
  type RoadConnections,
} from './townTypes';

const grid = createTownGrid(TOWN_MAP);
const plan = planTown(grid);

function models(name: string): ModelPlacement | undefined {
  return plan.placements.find(
    (placement): placement is ModelPlacement =>
      placement.kind === 'model' && placement.name === name,
  );
}

const NO_CONNECTIONS: RoadConnections = {
  north: false,
  east: false,
  south: false,
  west: false,
};

describe('planTown — ground', () => {
  it('lays a ground quad on every map tile, at the tile centre', () => {
    for (let y = 0; y < grid.size; y++) {
      for (let x = 0; x < grid.size; x++) {
        const placement = plan.placements.find(
          (entry) => entry.name === `ground-${x}-${y}`,
        );
        expect(placement, `ground ${x},${y}`).toBeDefined();
        expect(placement?.kind).toBe('ground');
        expect(placement?.position).toEqual(grid.tileToWorld({ x, y }));
      }
    }
  });

  it('gives park tiles a different lawn colour from lots', () => {
    const park = plan.placements.find((entry) => entry.name === 'ground-1-1');
    const lot = plan.placements.find((entry) => entry.name === 'ground-2-2');
    expect(park?.kind === 'ground' && park.color).not.toBe(
      lot?.kind === 'ground' && lot.color,
    );
  });
});

describe('planTown — roads', () => {
  it('places a road model on exactly the authored road tiles', () => {
    const roadNames = plan.placements
      .filter((entry) => entry.kind === 'model' && entry.name.startsWith('road-'))
      .map((entry) => entry.name);
    const expected: string[] = [];
    for (let y = 0; y < grid.size; y++) {
      for (let x = 0; x < grid.size; x++) {
        if (grid.isRoad({ x, y })) {
          expected.push(`road-${x}-${y}`);
        }
      }
    }
    expect(roadNames.sort()).toEqual(expected.sort());
  });

  it('runs ring-road straights across their tiles and cross-street ones down', () => {
    // Top row between the corners: the ring road runs east-west.
    expect(models('road-1-0')?.url).toBe(ROAD_MODELS.straight);
    expect(models('road-1-0')?.yaw).toBeCloseTo(0);
    // The cross street at x3 runs north-south.
    expect(models('road-3-2')?.url).toBe(ROAD_MODELS.straight);
    expect(models('road-3-2')?.yaw).toBeCloseTo(Math.PI / 2);
  });

  it('uses the kit bend for every ring corner, rotated to its own elbow', () => {
    // The authored bend covers the west and south edges, so yaw 0 is the (5,0)
    // corner; yaw counts counterclockwise, so the rest follow a quarter turn
    // apart: (0,0) connects east and south; (5,0) south and west; (0,5) north
    // and east. The second loop contributes three more elbows at (9,5), (9,9)
    // and (5,9); (5,5) is no longer an elbow at all - it is the crossing.
    const corners = [
      { tile: 'road-0-0', yaw: Math.PI / 2 },
      { tile: 'road-5-0', yaw: 0 },
      { tile: 'road-0-5', yaw: Math.PI },
      { tile: 'road-9-5', yaw: 0 },
      { tile: 'road-9-9', yaw: (Math.PI / 2) * 3 },
      { tile: 'road-5-9', yaw: Math.PI },
    ] as const;
    for (const { tile, yaw } of corners) {
      expect(models(tile)?.url, tile).toBe(ROAD_MODELS.bend);
      expect(models(tile)?.yaw, tile).toBeCloseTo(yaw);
    }
    // The shared junction tile is the town's one true crossroads (FR1).
    expect(models('road-5-5')?.url).toBe(ROAD_MODELS.crossroad);
  });

  it('uses the kit three-way tile for both tees, one of them turned about', () => {
    // (3,0): east, south and west connected — the south-stemmed tee as authored.
    expect(models('road-3-0')?.url).toBe(ROAD_MODELS.intersection);
    expect(models('road-3-0')?.yaw).toBeCloseTo(0);
    // (3,5): east, north and west — the same tile turned 180 degrees.
    expect(models('road-3-5')?.url).toBe(ROAD_MODELS.intersection);
    expect(models('road-3-5')?.yaw).toBeCloseTo(Math.PI);
  });

  it('maps every track shape the grid can derive to a kit model', () => {
    expect(
      roadPlacementFor('straight', { ...NO_CONNECTIONS, east: true, west: true }).url,
    ).toBe(ROAD_MODELS.straight);
    expect(
      roadPlacementFor('cross', {
        ...NO_CONNECTIONS,
        east: true,
        west: true,
        north: true,
        south: true,
      }).url,
    ).toBe(ROAD_MODELS.crossroad);
    expect(roadPlacementFor('end', { ...NO_CONNECTIONS, north: true }).url).toBe(
      ROAD_MODELS.end,
    );
    expect(roadPlacementFor('isolated', NO_CONNECTIONS).url).toBe(ROAD_MODELS.end);
    // Nothing to aim at, so the stub keeps the kit's authored orientation.
    expect(roadPlacementFor('isolated', NO_CONNECTIONS).yaw).toBe(0);
  });

  it('opens a dead-end tile toward the neighbour it still connects to', () => {
    // The kit's dead-end opens east as authored, so east is yaw 0 and the rest
    // go round counterclockwise from there.
    expect(roadPlacementFor('end', { ...NO_CONNECTIONS, east: true }).yaw).toBeCloseTo(0);
    expect(roadPlacementFor('end', { ...NO_CONNECTIONS, south: true }).yaw).toBeCloseTo(
      -Math.PI / 2,
    );
    expect(roadPlacementFor('end', { ...NO_CONNECTIONS, west: true }).yaw).toBeCloseTo(
      Math.PI,
    );
    expect(roadPlacementFor('end', { ...NO_CONNECTIONS, north: true }).yaw).toBeCloseTo(
      Math.PI / 2,
    );
  });
});

describe('planTown — houses and props', () => {
  it('mounts one model per authored house, at its lot, facing its road', () => {
    expect(grid.houses).toHaveLength(15);
    for (const house of grid.houses) {
      const placement = models(house.id);
      expect(placement, house.id).toBeDefined();
      expect(placement?.position).toEqual(house.position);
      expect(placement?.yaw, house.id).toBeCloseTo(yawForDirection(house.facing));
    }
  });

  it('caps house footprints to their lot and varies the models', () => {
    const houses = grid.houses.map((house) => models(house.id));
    for (const house of houses) {
      // The cap the art is scaled to. The collision module derives its hitboxes
      // from this same constant, which is what stops a wall and its hitbox from
      // drifting apart.
      expect(house?.fitWithin).toBeCloseTo(grid.tileSize * HOUSE_LOT_FIT);
    }
    expect(new Set(houses.map((house) => house?.url)).size).toBeGreaterThan(3);
  });

  it('mounts one model per authored prop, keyed to its kind', () => {
    expect(grid.props).toHaveLength(TOWN_MAP.props.length);
    for (const prop of grid.props) {
      const placement = models(prop.id);
      expect(placement, prop.id).toBeDefined();
      expect(placement?.position).toEqual(prop.position);
      if (isParkedCarKind(prop.kind)) {
        // A car is fitted to the same cap its footprint was derived from (FR2),
        // seated on the kerb top (FR3), and never published as a building
        // (FR9) — it publishes its own footprint instead.
        expect(placement?.fitWithin, prop.id).toBeCloseTo(PARKED_CAR_FIT, 6);
        expect(placement?.seatHeight, prop.id).toBeCloseTo(PARKED_CAR_SEAT_HEIGHT, 6);
        expect(placement?.isBuilding, prop.id).toBeUndefined();
      } else {
        // Kit-sized props mount as authored: no cap, no seat, no footprint.
        expect(placement?.fitWithin, prop.id).toBeUndefined();
        expect(placement?.seatHeight, prop.id).toBeUndefined();
        expect(placement?.isBuilding, prop.id).toBeUndefined();
      }
    }
  });

  it('keeps road tiles out of the shadow-map pass: they are the ground', () => {
    for (const placement of plan.placements) {
      if (placement.kind !== 'model') {
        continue;
      }
      if (placement.name.startsWith('road-')) {
        expect(placement.castsShadow, placement.name).toBe(false);
      }
    }
  });

  it('casts real shadow-map shadows from parked cars and every grounding prop (FR7)', () => {
    // Grounding is the shadow map's job now: a parked car casts its real
    // silhouette shadow, and so do the small props (trees, cones, poles,
    // dumpster) that used to sit shadowless beside the houses that cast.
    for (const prop of grid.props) {
      expect(models(prop.id)?.castsShadow, prop.id).toBe(true);
    }
    // Everything else keeps casting: a house with no shadow reads as pasted on.
    for (const house of grid.houses) {
      expect(models(house.id)?.castsShadow, house.id).toBe(true);
    }
  });

  it('marks every house as a building, so collision gets its measured footprint', () => {
    for (const house of grid.houses) {
      const placement = models(house.id);
      expect(placement?.isBuilding, house.id).toBe(true);
      // The cap and the flag travel together but mean different things (FR9):
      // the cap scales the model, the flag says the footprint is for collision.
      expect(placement?.fitWithin, house.id).toBeCloseTo(HOUSE_LOT_FIT, 6);
    }
  });

  it('turns trees a quarter at a time so a park row is not one model stamped', () => {
    const yaws = grid.props
      .filter((prop) => prop.kind === 'tree')
      .map((prop) => models(prop.id)?.yaw);
    expect(new Set(yaws).size).toBeGreaterThan(1);
  });

  it('is deterministic: the same grid yields the same plan twice', () => {
    expect(planTown(createTownGrid(TOWN_MAP))).toEqual(
      planTown(createTownGrid(TOWN_MAP)),
    );
  });
});

describe('planTown — FP2 greenery decor', () => {
  const greenery = plan.placements.filter(
    (placement): placement is ModelPlacement =>
      placement.kind === 'model' && placement.name.startsWith('greenery-'),
  );

  it('mounts the adopted small tree, pine and planter models', () => {
    expect(greenery.length).toBeGreaterThanOrEqual(10);
    const urls = new Set(greenery.map((placement) => placement.url));
    expect(urls.size).toBeGreaterThanOrEqual(3);
    for (const placement of greenery) {
      expect(placement.castsShadow).toBe(true);
      expect(placement.isBuilding).toBeUndefined();
    }
  });

  it('keeps every greenery placement off roads and house lots', () => {
    for (const placement of greenery) {
      const tile = {
        x: Math.round(placement.position.x / grid.tileSize + (grid.size - 1) / 2),
        y: Math.round(placement.position.z / grid.tileSize + (grid.size - 1) / 2),
      };
      const kind = grid.tileAt(tile);
      expect(kind === 'park' || kind === 'pond', `${placement.name} on ${kind}`).toBe(
        true,
      );
    }
  });

  it('keeps clear of every park litter slot and hiding spot (yaw-aware AABBs)', () => {
    // Measured native half-extents (ADOPTED_ASSET_MEASUREMENTS in
    // modelRegistry.ts); slots/spots use conservative halves for the litter
    // bag and the pup. A quarter-turn yaw swaps the axes.
    const halfExtents: Readonly<Record<string, readonly [number, number]>> = {
      planter: [0.2, 0.15],
      pine: [0.28, 0.28],
      treeSmall: [0.105, 0.12],
    };
    const worldOf = (spec: {
      readonly tile: { readonly x: number; readonly y: number };
      readonly offset: { readonly x: number; readonly y: number };
    }) => {
      const centre = grid.tileToWorld(spec.tile);
      return {
        x: centre.x + spec.offset.x * grid.tileSize,
        z: centre.z + spec.offset.y * grid.tileSize,
      };
    };
    const obstacles = [
      ...grid.parkSlots.flatMap((spec) =>
        spec.slots.map((offset) => ({
          name: `slot-${spec.tile.x}-${spec.tile.y}`,
          at: worldOf({ tile: spec.tile, offset }),
          half: [0.2, 0.2] as const,
        })),
      ),
      ...grid.hidingSpots.map((spot) => ({
        name: spot.id,
        at: worldOf(spot),
        half: [0.18, 0.18] as const,
      })),
    ];
    for (const placement of greenery) {
      const model = placement.name.split('-')[1] ?? '';
      const base = halfExtents[model];
      expect(base, placement.name).toBeDefined();
      const turns = Math.round((placement.yaw ?? 0) / (Math.PI / 2)) % 4;
      const [hx, hz] =
        turns % 2 === 0 ? (base as [number, number]) : [base?.[1] ?? 0, base?.[0] ?? 0];
      for (const obstacle of obstacles) {
        const overlapX =
          Math.abs(placement.position.x - obstacle.at.x) < hx + obstacle.half[0];
        const overlapZ =
          Math.abs(placement.position.z - obstacle.at.z) < hz + obstacle.half[1];
        expect(
          !(overlapX && overlapZ),
          `${placement.name} overlaps ${obstacle.name}`,
        ).toBe(true);
      }
    }
  });

  it('does not change houses, authored props, or parking placements', () => {
    const houseNames = plan.placements
      .filter((entry) => entry.kind === 'model' && entry.isBuilding)
      .map((entry) => entry.name);
    expect(houseNames).toEqual(grid.houses.map((house) => house.id));
    const propNames = plan.placements
      .filter(
        (entry) =>
          entry.kind === 'model' &&
          !entry.name.startsWith('road-') &&
          !entry.name.startsWith('greenery-') &&
          !entry.name.startsWith('driveway-') &&
          !entry.isBuilding,
      )
      .map((entry) => entry.name);
    expect(propNames).toEqual(grid.props.map((prop) => prop.id));
  });
});

describe('planTown - FP2-P3 driveway decor', () => {
  const driveways = plan.placements.filter(
    (placement): placement is ModelPlacement =>
      placement.kind === 'model' && placement.name.startsWith('driveway-'),
  );
  const Steps = {
    north: { x: 0, z: -1 },
    east: { x: 1, z: 0 },
    south: { x: 0, z: 1 },
    west: { x: -1, z: 0 },
  } as const;

  it('mounts one flat driveway slab in front of every house', () => {
    expect(driveways.map((entry) => entry.name)).toEqual(
      grid.houses.map((house) => `driveway-${house.id}`),
    );
    for (const driveway of driveways) {
      expect(driveway.url).toBe(PROP_MODELS.driveway);
      expect(driveway.castsShadow).toBe(false);
      expect(driveway.isBuilding).toBeUndefined();
    }
  });

  it('offsets each slab from its house toward the facing street', () => {
    for (const house of grid.houses) {
      const driveway = driveways.find((entry) => entry.name === `driveway-${house.id}`);
      expect(driveway).toBeDefined();
      if (!driveway) {
        continue;
      }
      const step = Steps[house.facing];
      const reach = grid.tileSize * 0.42;
      expect(driveway.position.x).toBeCloseTo(house.position.x + step.x * reach, 6);
      expect(driveway.position.z).toBeCloseTo(house.position.z + step.z * reach, 6);
      expect(driveway.yaw).toBeCloseTo(yawForDirection(house.facing), 6);
    }
  });
});

describe('yawForDirection', () => {
  it('aims a model every way round, with south as the authored default', () => {
    expect(yawForDirection('south')).toBeCloseTo(0);
    expect(yawForDirection('north')).toBeCloseTo(Math.PI);
    expect(
      new Set(['north', 'east', 'south', 'west'].map((d) => yawForDirection(d as never)))
        .size,
    ).toBe(4);
  });
});
