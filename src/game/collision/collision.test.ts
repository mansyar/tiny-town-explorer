import { describe, expect, it } from 'vitest';
import { PARKED_CAR_MODELS } from '../assets/modelRegistry';
import type { TownGrid } from '../town/townGrid';
import { createTownGrid } from '../town/townGrid';
import {
  type ModelPlacement,
  parkedFootprintsForPlan,
  planTown,
} from '../town/townLayout';
import { TOWN_MAP } from '../town/townMap';
import {
  HOUSE_LOT_FIT,
  isParkedCarKind,
  PARKED_CAR_FIT,
  PARKED_CAR_KINDS,
  PROP_COLLISION_RADIUS,
  parkedCarFootprint,
  parkedCarHalfExtents,
} from '../town/townTypes';
import {
  collectObstacles,
  depenetration,
  type Obstacle,
  overlapsObstacle,
  sweepObstacles,
} from './collision';

const grid = createTownGrid(TOWN_MAP);
const town = collectObstacles(grid);

/** The player's own capsule radius, as `vehicleMotor` defines it. */
const CAR_RADIUS = 0.26;

/** Every authored parked car, in map order. */
const parkedCars = grid.props.filter((prop) => isParkedCarKind(prop.kind));

/** The centre of the street tile a parked car stands on. */
function streetCentre(prop: (typeof parkedCars)[number]) {
  return grid.tileToWorld(prop.tile);
}

/** The parked kind each bundled car model URL mounts, for seeded-plan checks. */
const SEEDED_KIND_BY_URL = new Map(
  PARKED_CAR_KINDS.map((kind) => [PARKED_CAR_MODELS[kind], kind] as const),
);

/**
 * Assert one seeded plan's runtime parked boxes are its mounted kinds' boxes.
 * Returns whether any spot reseated its kind, so the sweep stays meaningful.
 */
function expectSeededParkedBoxes(seed: number): boolean {
  const plan = planTown(grid, seed);
  const obstacles = collectObstacles(
    grid,
    undefined,
    parkedFootprintsForPlan(grid, plan),
  );
  let sawSeededKind = false;
  for (const prop of parkedCars) {
    const placement = plan.placements.find(
      (candidate): candidate is ModelPlacement =>
        candidate.kind === 'model' && candidate.name === prop.id,
    );
    const kind =
      placement === undefined ? undefined : SEEDED_KIND_BY_URL.get(placement.url);
    if (placement === undefined || kind === undefined) {
      throw new Error(`seed ${seed} mounted no parked car at ${prop.id}`);
    }
    const expected = parkedCarFootprint(kind, placement.yaw);
    const box = obstacles.find((obstacle) => obstacle.id === prop.id);
    expect(box?.shape.kind, `seed ${seed} ${prop.id}`).toBe('box');
    expect(
      box?.shape.kind === 'box' && box.shape.halfX,
      `seed ${seed} ${prop.id}`,
    ).toBeCloseTo(expected.halfX * grid.tileSize);
    expect(
      box?.shape.kind === 'box' && box.shape.halfZ,
      `seed ${seed} ${prop.id}`,
    ).toBeCloseTo(expected.halfZ * grid.tileSize);
    if (kind !== prop.kind) {
      sawSeededKind = true;
    }
  }
  return sawSeededKind;
}

/** A loose obstacle set for the sweep tests, at known distances. */
const CONE: Obstacle = {
  id: 'cone',
  solid: false,
  shape: { kind: 'circle', centre: { x: 2, z: 0 }, radius: 0.25 },
};
const HOUSE: Obstacle = {
  id: 'house',
  solid: true,
  shape: { kind: 'box', centre: { x: -2, z: 0 }, halfX: 0.5, halfZ: 0.5 },
};

describe('collectObstacles', () => {
  it('gives every house a box at its lot centre', () => {
    const house = town.find((obstacle) => obstacle.id === 'house-1');
    const authored = grid.houseById('house-1');

    expect(house?.shape.kind).toBe('box');
    expect(house?.shape.kind === 'box' && house.shape.centre).toEqual(authored?.position);
    // With no measurement supplied, the lot cap is the fallback; the renderer's
    // own measured footprint is what production passes (test below).
    const expectedHalf = (grid.tileSize * HOUSE_LOT_FIT) / 2;
    expect(house?.shape.kind === 'box' && house.shape.halfX).toBeCloseTo(expectedHalf);
    expect(house?.shape.kind === 'box' && house.shape.halfZ).toBeCloseTo(expectedHalf);
  });

  it('takes the mounted art footprint when the renderer supplies one', () => {
    const footprints = new Map([['house-1', { halfX: 0.34, halfZ: 0.43 }]]);
    const measured = collectObstacles(grid, footprints);
    const house = measured.find((obstacle) => obstacle.id === 'house-1');
    const unfitted = measured.find((obstacle) => obstacle.id === 'house-2');
    const cap = (grid.tileSize * HOUSE_LOT_FIT) / 2;

    // The box follows the model's own aspect, not the cap on both axes: this is
    // what stops the car short of a wall on a building's narrower side.
    expect(house?.shape.kind === 'box' && house.shape.halfX).toBeCloseTo(0.34);
    expect(house?.shape.kind === 'box' && house.shape.halfZ).toBeCloseTo(0.43);
    // A house the measurement did not cover keeps the cap, not nothing.
    expect(unfitted?.shape.kind === 'box' && unfitted.shape.halfX).toBeCloseTo(cap);
  });

  it('sweeps the seeded kind box for parked cars when given the plan map', () => {
    const reseated = [0, 1, 42, 20261211, -7, 3.7].map(expectSeededParkedBoxes);
    // The sweep is only meaningful if some seed actually reseats a kind.
    expect(reseated.some(Boolean)).toBe(true);
  });

  it('keeps the authored footprint for parked cars when no plan map is given', () => {
    for (const prop of parkedCars) {
      if (prop.footprint === undefined) {
        throw new Error(`${prop.id} publishes no authored footprint`);
      }
      const box = town.find((obstacle) => obstacle.id === prop.id);
      expect(box?.shape.kind === 'box' && box.shape.halfX, prop.id).toBeCloseTo(
        prop.footprint.halfX,
      );
      expect(box?.shape.kind === 'box' && box.shape.halfZ, prop.id).toBeCloseTo(
        prop.footprint.halfZ,
      );
    }
  });

  it('gives every prop the collision radius the grid already publishes', () => {
    const cone = town.find((obstacle) => obstacle.id === 'cone-1');
    const tree = town.find((obstacle) => obstacle.id === 'tree-1');

    expect(cone?.shape).toEqual({
      kind: 'circle',
      centre: grid.props.find((prop) => prop.id === 'cone-1')?.position,
      radius: PROP_COLLISION_RADIUS.cone,
    });
    expect(tree?.shape.kind === 'circle' && tree.shape.radius).toBe(
      PROP_COLLISION_RADIUS.tree,
    );
  });

  it('marks buildings solid and props crashable', () => {
    const solid = town
      .filter((obstacle) => obstacle.solid)
      .map((obstacle) => obstacle.id);
    const crashable = town
      .filter((obstacle) => !obstacle.solid)
      .map((obstacle) => obstacle.id);

    expect(solid).toEqual(grid.houses.map((house) => house.id));
    // Every prop is crashable, parked cars included: they publish a footprint
    // box rather than a circle (FR5), which is a change of shape, not of what a
    // bonk costs the route.
    expect(crashable).toEqual(grid.props.map((prop) => prop.id));
  });

  it('leaves the roads clear, so ordinary driving never scrapes a wall', () => {
    // Every road tile centre must be a legal parking spot for a car, and the
    // driving line between neighbouring centres must be clear of everything
    // except a crashable prop (which is bumpable by design).
    for (let y = 0; y < grid.size; y++) {
      for (let x = 0; x < grid.size; x++) {
        const tile = { x, y };
        if (!grid.isRoad(tile)) {
          continue;
        }
        const centre = grid.tileToWorld(tile);
        expect(overlapsObstacle(town, centre, 0.26)).toBeUndefined();
        for (const neighbour of grid.roadNeighbours(tile)) {
          const step = grid.tileToWorld(neighbour);
          const impact = sweepObstacles(town, centre, step, 0.26);
          expect(impact?.obstacle.solid ?? false).toBe(false);
        }
      }
    }
  });
});

describe('parked cars as box obstacles (FR5)', () => {
  it('boxes every parked car where its footprint is, and gives it no circle', () => {
    for (const prop of parkedCars) {
      const obstacle = town.find((candidate) => candidate.id === prop.id);
      expect(obstacle?.shape.kind, `${prop.id} is an obstacle at all`).toBe('box');
      if (obstacle?.shape.kind !== 'box') {
        continue;
      }
      // Derived from the published footprint, which is already turned: collision
      // never re-derives geometry the grid has decided.
      expect(obstacle.shape.centre, `${prop.id}'s box sits on the car`).toEqual(
        prop.position,
      );
      expect(obstacle.shape.halfX, `${prop.id}'s half x`).toBeCloseTo(
        prop.footprint?.halfX ?? 0,
        6,
      );
      expect(obstacle.shape.halfZ, `${prop.id}'s half z`).toBeCloseTo(
        prop.footprint?.halfZ ?? 0,
        6,
      );
      expect(prop.collisionRadius, `${prop.id} carries no radius`).toBeUndefined();
    }
  });

  it('transposes a car’s box when its yaw lies it across the street instead', () => {
    // The same fitted length has to come out on x for one car and on z for the
    // other; a box that ignored the yaw would size a car by how it was authored
    // rather than by how it stands.
    const along = grid.props.find(
      // 0 and pi both lie the car along the street; only odd quarter turns
      // transpose the box. The town's one remaining sedan is authored at pi.
      (prop) => prop.kind === 'parkedSedan' && (prop.yaw ?? 0) % Math.PI === 0,
    );
    const across = grid.props.find(
      (prop) =>
        prop.kind === 'parkedHatchback' && Math.abs(prop.yaw ?? 0) === Math.PI / 2,
    );
    const alongBox = town.find((obstacle) => obstacle.id === along?.id)?.shape;
    const acrossBox = town.find((obstacle) => obstacle.id === across?.id)?.shape;
    const halfLength = PARKED_CAR_FIT / 2;

    expect(alongBox?.kind).toBe('box');
    expect(acrossBox?.kind).toBe('box');
    if (alongBox?.kind !== 'box' || acrossBox?.kind !== 'box') {
      return;
    }
    // Along the street: the length runs on z. Across it: on x.
    expect(alongBox.halfZ).toBeCloseTo(halfLength, 6);
    expect(alongBox.halfX).toBeCloseTo(parkedCarHalfExtents('parkedSedan').halfWidth, 6);
    expect(acrossBox.halfX).toBeCloseTo(halfLength, 6);
    expect(acrossBox.halfZ).toBeCloseTo(
      parkedCarHalfExtents('parkedHatchback').halfWidth,
      6,
    );
  });

  it('never makes a parked car solid, so a pup hiding beside one stays reachable', () => {
    // `puppySpots.isScoopable` samples buildings alone when deciding whether a
    // hiding spot can be reached. A solid hitbox beside a spot would make that
    // spot unreachable and lock the puppy mission for the session, which is a
    // second reason parked cars are crashable beyond the bonk being friendlier.
    for (const prop of parkedCars) {
      const obstacle = town.find((candidate) => candidate.id === prop.id);
      expect(obstacle?.solid, `${prop.id} is crashable`).toBe(false);
    }
  });

  it('stops a centre-line drive dead where a covering circle would (why a box)', () => {
    // The regression guard for the shape decision. A circle big enough to cover
    // a car's length intrudes into the lane and bonks every drive along the
    // street's centre line, which is exactly what FR4 forbids — so even the
    // most charitable covering circle (half the car's length, ignoring its
    // width) has to fail where the box passes.
    for (const prop of parkedCars) {
      const neighbours = grid.roadNeighbours(prop.tile);
      expect(neighbours.length, `${prop.id}'s street runs both ways`).toBe(2);
      const [from, to] = neighbours.map((tile) => grid.tileToWorld(tile));
      if (from === undefined || to === undefined) {
        continue;
      }

      const box = town.find((obstacle) => obstacle.id === prop.id);
      expect(
        sweepObstacles(town, from, to, CAR_RADIUS)?.obstacle.id,
        `a centre-line drive past ${prop.id} stays clear`,
      ).not.toBe(prop.id);
      expect(box?.shape.kind).toBe('box');

      const coveringCircle: Obstacle = {
        id: `${prop.id}-as-circle`,
        solid: false,
        shape: {
          kind: 'circle',
          centre: prop.position,
          radius: PARKED_CAR_FIT / 2,
        },
      };
      expect(
        sweepObstacles([coveringCircle], from, to, CAR_RADIUS)?.obstacle.id,
        `a covering circle at ${prop.id} would intrude into the lane`,
      ).toBe(coveringCircle.id);
    }
  });

  it('reports a parked car as a crashable impact, never as a wall', () => {
    for (const prop of parkedCars) {
      const impact = sweepObstacles(town, streetCentre(prop), prop.position, CAR_RADIUS);
      expect(impact?.obstacle.id, `${prop.id} is what the car meets`).toBe(prop.id);
      expect(impact?.obstacle.solid, `${prop.id} bonks rather than stops`).toBe(false);
      expect(impact?.obstacle.shape.kind, `${prop.id} is boxed`).toBe('box');
    }
  });

  it('lists every prop exactly once, as exactly one shape', () => {
    // The bug this replaces: a prop with no radius was silently dropped from the
    // hitboxes altogether, so a parked car could be driven through without a
    // bonk. Every prop has to contribute something the sweep can hit.
    for (const prop of grid.props) {
      const listed = town.filter((obstacle) => obstacle.id === prop.id);
      expect(listed, `${prop.id} is listed once`).toHaveLength(1);
    }
  });

  it('refuses a prop with neither a radius nor a footprint, rather than dropping it', () => {
    const broken = {
      ...grid,
      props: [
        {
          id: 'ghost',
          kind: 'cone',
          tile: { x: 2, y: 2 },
          position: { x: 0, z: 0 },
        },
      ],
    } as unknown as TownGrid;

    // A prop nobody can hit is a prop the car drives through, so the data layer
    // has to fail loudly instead of quietly leaving it out.
    expect(() => collectObstacles(broken)).toThrow(/radius|footprint/i);
  });
});

describe('impact normal', () => {
  it('points from the obstacle back toward the car', () => {
    const cone = sweepObstacles([CONE], { x: -1, z: 0 }, { x: 3, z: 0 }, 0.25);
    const wall = sweepObstacles([HOUSE], { x: 2, z: 0 }, { x: -3, z: 0 }, 0.26);

    // Head-on into each kind: straight back along the approach.
    expect(cone?.normal.x).toBeCloseTo(-1, 6);
    expect(cone?.normal.z).toBeCloseTo(0, 6);
    expect(wall?.normal.x).toBeCloseTo(1, 6);
    expect(wall?.normal.z).toBeCloseTo(0, 6);
  });

  it('points away from a corner, not back the way the car came', () => {
    // The inflated box is square at the corners, so a glancing approach can be
    // reported as touching while the true shape is clear. The normal has to be
    // read off the geometry, or the recoil fires the car into the wall.
    const house: Obstacle = {
      id: 'house',
      solid: true,
      shape: { kind: 'box', centre: { x: 2, z: 0 }, halfX: 0.43, halfZ: 0.43 },
    };
    const impact = sweepObstacles([house], { x: 0.5, z: 0.5 }, { x: 1.5, z: 0.5 }, 0.26);

    expect(impact).toBeDefined();
    expect(Math.hypot(impact?.normal.x ?? 0, impact?.normal.z ?? 0)).toBeCloseTo(1, 6);
    // Away from the corner at (1.57, 0.43) — the car stopped short of it in x
    // and north of it in z, so the push must be west and north.
    expect(impact?.normal.x).toBeLessThan(-0.5);
    expect(impact?.normal.z).toBeGreaterThan(0);
    const corner = { x: 2 - 0.43, z: 0.43 };
    const away = impact?.point;
    const dot =
      (impact?.normal.x ?? 0) * ((away?.x ?? 0) - corner.x) +
      (impact?.normal.z ?? 0) * ((away?.z ?? 0) - corner.z);
    expect(dot).toBeGreaterThan(0);
  });
});

describe('depenetration', () => {
  it('reports nothing for a car that is already clear of either shape', () => {
    const house: Obstacle = {
      id: 'house',
      solid: true,
      shape: { kind: 'box', centre: { x: 2, z: 0 }, halfX: 0.43, halfZ: 0.43 },
    };

    expect(
      depenetration(
        { kind: 'circle', centre: { x: 0, z: 0 }, radius: 0.25 },
        { x: 1, z: 0 },
        0.26,
      ),
    ).toBeUndefined();
    // Near the house's west face, but not touching it.
    expect(depenetration(house.shape, { x: 1.2, z: 0 }, 0.26)).toBeUndefined();
  });

  it('pushes a circle out along the line between the centres', () => {
    const fix = depenetration(
      { kind: 'circle', centre: { x: 0, z: 0 }, radius: 0.25 },
      { x: 0.4, z: 0 },
      0.26,
    );

    // Pushed away from the obstacle, i.e. further out along +x.
    expect(fix?.distance).toBeCloseTo(0.51 - 0.4, 6);
    expect(fix?.normal.x).toBeCloseTo(1, 6);
  });

  it('takes the shortest way out of a box, whichever face that is', () => {
    const house: Obstacle = {
      id: 'house',
      solid: true,
      shape: { kind: 'box', centre: { x: 2, z: 0 }, halfX: 0.43, halfZ: 0.43 },
    };
    const cases: ReadonlyArray<{
      readonly at: { x: number; z: number };
      readonly axis: string;
    }> = [
      { at: { x: 2, z: -0.35 }, axis: 'north' },
      { at: { x: 2, z: 0.35 }, axis: 'south' },
      { at: { x: 1.65, z: 0 }, axis: 'west' },
      { at: { x: 2.35, z: 0 }, axis: 'east' },
    ];

    for (const { at, axis } of cases) {
      const fix = depenetration(house.shape, at, 0.26);
      const expected =
        axis === 'north'
          ? { x: 0, z: -1 }
          : axis === 'south'
            ? { x: 0, z: 1 }
            : axis === 'west'
              ? { x: -1, z: 0 }
              : { x: 1, z: 0 };
      expect(fix?.normal).toEqual(expected);
      expect(fix?.distance).toBeGreaterThan(0.26);
    }
  });

  it('points out of a box when the contact is inside it', () => {
    // A car that has to be picked up from inside a building still needs a
    // direction to be pushed in, and the shortest way out is the only sane one.
    const house: Obstacle = {
      id: 'house',
      solid: true,
      shape: { kind: 'box', centre: { x: 2, z: 0 }, halfX: 0.43, halfZ: 0.43 },
    };
    const impact = sweepObstacles([house], { x: 2.3, z: 0 }, { x: 2.5, z: 0 }, 0.26);

    expect(impact?.time).toBe(0);
    expect(impact?.normal.x).toBeCloseTo(1, 6);
  });

  it('still gives a direction when a car sits exactly on a prop', () => {
    // Degenerate but reachable: nothing between the two centres to point along,
    // and a normal of NaN would teleport the car to nowhere.
    const fix = depenetration(
      { kind: 'circle', centre: { x: 1, z: 1 }, radius: 0.25 },
      { x: 1, z: 1 },
      0.26,
    );

    expect(fix?.normal).toEqual({ x: 1, z: 0 });
    expect(fix?.distance).toBeCloseTo(0.51, 6);
  });

  it('pushes a circle out of a box the short way', () => {
    // Deep inside, near the east face: the shortest way out is east.
    const house: Obstacle = {
      id: 'house',
      solid: true,
      shape: { kind: 'box', centre: { x: 2, z: 0 }, halfX: 0.43, halfZ: 0.43 },
    };
    const fix = depenetration(house.shape, { x: 2.3, z: 0 }, 0.26);

    expect(fix?.normal.x).toBeCloseTo(1, 6);
    expect(fix?.normal.z).toBeCloseTo(0, 6);
    // Far enough that the car's surface clears the box's face at 2.43.
    expect(fix?.distance).toBeCloseTo(2.43 - 2.3 + 0.26, 6);
  });

  it('pushes a circle that is overlapping a wall from outside back onto it', () => {
    // The ordinary case: a car whose centre is still outside the wall but whose
    // body is inside it. It has to end up just touching, not halfway through.
    const house: Obstacle = {
      id: 'house',
      solid: true,
      shape: { kind: 'box', centre: { x: 2, z: 0 }, halfX: 0.43, halfZ: 0.43 },
    };
    const fix = depenetration(house.shape, { x: 1.4, z: 0 }, 0.26);

    expect(fix?.normal.x).toBeCloseTo(-1, 6);
    expect(fix?.normal.z).toBeCloseTo(0, 6);
    expect(fix?.distance).toBeCloseTo(0.26 - (1.57 - 1.4), 6);
  });
});

describe('sweepObstacles', () => {
  it('finds nothing when the path stays clear', () => {
    expect(sweepObstacles([HOUSE], { x: 0, z: 2 }, { x: 0, z: 3 }, 0.26)).toBeUndefined();
  });

  it('stops a circle exactly where the two circles touch', () => {
    const impact = sweepObstacles([CONE], { x: -1, z: 0 }, { x: 3, z: 0 }, 0.25);

    expect(impact?.obstacle.id).toBe('cone');
    // Contact at 2 - 0.25 - 0.25 = 1.5 along a 4-unit run, less the 1mm skin
    // that keeps the car from being considered inside on the next frame.
    expect(impact?.point.x).toBeCloseTo(1.499, 3);
    expect(impact?.point.z).toBeCloseTo(0, 6);
  });

  it('stops a circle exactly at a box wall, offset by the car radius', () => {
    const impact = sweepObstacles([HOUSE], { x: 2, z: 0 }, { x: -3, z: 0 }, 0.26);

    expect(impact?.obstacle.id).toBe('house');
    // The house's east face is at -1.5, so the car's centre stops at -1.24.
    expect(impact?.point.x).toBeCloseTo(-1.239, 3);
  });

  it('picks the first thing it meets, not the nearest thing overall', () => {
    const near: Obstacle = {
      id: 'near',
      solid: false,
      shape: { kind: 'circle', centre: { x: 0.5, z: 0 }, radius: 0.1 },
    };
    const impact = sweepObstacles([CONE, near], { x: -1, z: 0 }, { x: 3, z: 0 }, 0.25);

    expect(impact?.obstacle.id).toBe('near');
  });

  it('reports an immediate impact when the path starts inside', () => {
    const impact = sweepObstacles([CONE], { x: 2, z: 0 }, { x: 3, z: 0 }, 0.25);

    expect(impact?.time).toBe(0);
    expect(impact?.point).toEqual({ x: 2, z: 0 });
  });

  it('reports an immediate impact when the path starts inside a building', () => {
    // A car that ends up inside a hitbox (dropped there by a teleport, say) has
    // to be able to get out again rather than sliding along the inside for ever.
    const impact = sweepObstacles([HOUSE], { x: -2, z: 0 }, { x: 0, z: 0 }, 0.26);

    expect(impact?.time).toBe(0);
    expect(impact?.obstacle.id).toBe('house');
  });

  it('ignores a prop that is out of frame or already behind', () => {
    // One frame of travel is far shorter than the gap to most props, so the
    // quadratic's root lands past the end of the segment; a prop the car has
    // already passed has its root behind the start.
    expect(
      sweepObstacles([CONE], { x: 0, z: 0 }, { x: 0.3, z: 0 }, 0.25),
    ).toBeUndefined();
    expect(
      sweepObstacles([CONE], { x: 3, z: 0 }, { x: 3.3, z: 0 }, 0.25),
    ).toBeUndefined();
  });

  it('ignores a wall the frame does not reach', () => {
    // One frame's travel at 1.6 u/s is well under a tile, so most frames end
    // short of the thing they are heading for.
    expect(
      sweepObstacles([HOUSE], { x: 0, z: 0 }, { x: -0.3, z: 0 }, 0.26),
    ).toBeUndefined();
    // And a wall already behind the car is behind it.
    expect(
      sweepObstacles([HOUSE], { x: 1, z: 0 }, { x: 1.3, z: 0 }, 0.26),
    ).toBeUndefined();
  });

  it('starts a box sweep outside the inflated footprint, not inside it', () => {
    // Sliding along a face that the car is already touching reports no impact:
    // the slab test's entry is behind the start.
    const beside = sweepObstacles([HOUSE], { x: -1.2, z: -1.5 }, { x: -1.2, z: 0 }, 0.26);

    expect(beside).toBeUndefined();
  });

  it('skips obstacles the caller has already dealt with', () => {
    const ignore = new Set<string>(['cone']);

    expect(
      sweepObstacles([CONE], { x: -1, z: 0 }, { x: 3, z: 0 }, 0.25, ignore),
    ).toBeUndefined();
  });

  it('answers a standstill with nothing, even inside an obstacle', () => {
    // A car that is not moving cannot run into anything; the overlap query is
    // what reports a car that is already in the wrong place.
    expect(sweepObstacles([CONE], { x: 2, z: 0 }, { x: 2, z: 0 }, 0.25)).toBeUndefined();
    expect(overlapsObstacle([CONE], { x: 2, z: 0 }, 0.25)?.id).toBe('cone');
  });
});

describe('overlapsObstacle', () => {
  it('uses the true distance to a box, not an inflated one', () => {
    // A corner of HOUSE is at (-1.5, -0.5); a circle sitting diagonally clear of
    // it by more than the radius must not count as touching, even though it is
    // inside the box's inflated footprint.
    expect(overlapsObstacle([HOUSE], { x: -1.4, z: -0.6 }, 0.1)).toBeUndefined();
  });

  it('still reports a real corner touch', () => {
    expect(overlapsObstacle([HOUSE], { x: -1.4, z: -0.6 }, 0.2)?.id).toBe('house');
  });

  it('reports a circle that is inside an obstacle', () => {
    expect(overlapsObstacle([CONE], { x: 2.1, z: 0 }, 0.25)?.id).toBe('cone');
  });
});
