import { Mesh } from 'three';
import { describe, expect, it } from 'vitest';
import { createPondDucks } from './pondDucks';
import { createTownGrid } from './townGrid';
import { TOWN_MAP } from './townMap';
import type { TownMapSpec } from './townTypes';

/** One duck's start: tile-local spot on its pond tile, plus its facing. */
interface DuckStart {
  readonly x: number;
  readonly y: number;
  readonly facing: number;
}

function pondCentre(grid: ReturnType<typeof createTownGrid>): { x: number; z: number } {
  for (let y = 0; y < grid.size; y += 1) {
    for (let x = 0; x < grid.size; x += 1) {
      if (grid.tileAt({ x, y }) === 'pond') {
        return grid.tileToWorld({ x, y });
      }
    }
  }
  throw new Error('test town has no pond tile');
}

/** The flock's starts as tile-local spots and facings, in duck order. */
function duckStarts(
  grid: ReturnType<typeof createTownGrid>,
  ducks: ReturnType<typeof createPondDucks>,
): DuckStart[] {
  const centre = pondCentre(grid);
  return ducks.group.children
    .filter((child) => child.name === 'duck')
    .map((duck) => ({
      x: (duck.position.x - centre.x) / grid.tileSize,
      y: (duck.position.z - centre.z) / grid.tileSize,
      facing: duck.rotation.y,
    }));
}

describe('pond ducks', () => {
  it('mounts the flock on the pond tile, every mesh casting a real shadow', () => {
    const ducks = createPondDucks(createTownGrid(TOWN_MAP));
    const meshes: Mesh[] = [];
    ducks.group.traverse((node) => {
      if (node instanceof Mesh) {
        meshes.push(node);
      }
    });
    expect(meshes.length).toBeGreaterThan(0);
    for (const mesh of meshes) {
      expect(mesh.castShadow).toBe(true);
      expect(mesh.receiveShadow).toBe(true);
    }
  });
});

describe('pond ducks — session variety (FR-5)', () => {
  const grid = createTownGrid(TOWN_MAP);
  // Seeds 0..99 include the required 0 and 1; hostile values ride along in
  // the invariant sweep because `normalizeSessionSeed` must tame them all.
  const hostileSeeds = [
    -1,
    -42,
    1.9,
    -1.9,
    4294967296,
    Number.MAX_SAFE_INTEGER,
    Number.NaN,
    Number.POSITIVE_INFINITY,
    Number.NEGATIVE_INFINITY,
  ];
  const seeds = [...Array.from({ length: 100 }, (_, seed) => seed), ...hostileSeeds];

  it('without a seed keeps the authored spots and facings exactly', () => {
    const starts = duckStarts(grid, createPondDucks(grid));
    expect(starts).toHaveLength(3);
    const authored = [
      { x: 0.26, y: -0.16, facing: -0.5 },
      { x: -0.24, y: -0.2, facing: 0.6 },
      { x: 0.02, y: 0.3, facing: 1.7 },
    ] as const;
    starts.forEach((start, index) => {
      const spot = authored[index];
      expect(spot, `duck ${index}`).toBeDefined();
      expect(start.x, `duck ${index} x`).toBeCloseTo(spot?.x ?? 0, 6);
      expect(start.y, `duck ${index} y`).toBeCloseTo(spot?.y ?? 0, 6);
      expect(start.facing, `duck ${index} facing`).toBeCloseTo(spot?.facing ?? 0, 6);
    });
  });

  it('varies the duck starts across seeds', () => {
    const first = duckStarts(grid, createPondDucks(grid, 1));
    const second = duckStarts(grid, createPondDucks(grid, 42));
    expect(first).toHaveLength(3);
    expect(second).toHaveLength(3);
    expect(second).not.toEqual(first);
  });

  it('reproduces the identical starts for the same seed, 0 and hostile values included', () => {
    for (const seed of [0, 1, 42, ...hostileSeeds]) {
      expect(duckStarts(grid, createPondDucks(grid, seed)), `seed ${seed}`).toEqual(
        duckStarts(grid, createPondDucks(grid, seed)),
      );
    }
  });

  it('keeps every seeded spot on the pond tile, in the edge band, for every seed', () => {
    for (const seed of seeds) {
      const starts = duckStarts(grid, createPondDucks(grid, seed));
      // The flock's count never varies with the seed (NFR-3: no new mounts).
      expect(starts, `seed ${seed} count`).toHaveLength(3);
      for (const [index, start] of starts.entries()) {
        // On the pond tile: the spot itself is inside the tile's extent.
        expect(Math.abs(start.x), `seed ${seed} duck ${index} x`).toBeLessThan(0.5);
        expect(Math.abs(start.y), `seed ${seed} duck ${index} y`).toBeLessThan(0.5);
        // In the documented edge band (radius 0.22..0.38 from the centre,
        // the authored spots' ~0.30 neighbourhood): near the edge, never
        // the centre. The epsilon absorbs hypot rounding at the bounds.
        const radius = Math.hypot(start.x, start.y);
        expect(radius, `seed ${seed} duck ${index} radius`).toBeGreaterThanOrEqual(
          0.22 - 1e-12,
        );
        expect(radius, `seed ${seed} duck ${index} radius`).toBeLessThanOrEqual(
          0.38 + 1e-12,
        );
      }
    }
  });

  it('mounts no ducks on a town without a pond tile, seeded or not', () => {
    const noPondSpec: TownMapSpec = {
      tileSize: 1,
      rows: ['...', '...', '...'],
      houses: [],
      props: [],
      hidingSpots: [],
      parkSlots: [],
      spawnPoints: [],
    };
    const noPondGrid = createTownGrid(noPondSpec);
    expect(createPondDucks(noPondGrid, 42).group.children).toHaveLength(0);
    expect(createPondDucks(noPondGrid).group.children).toHaveLength(0);
  });
});
