/**
 * The pond's waddling ducks (FR5): chunky low-poly primitives at the water's
 * edge in the puppy's pattern — shared materials, zero new art files,
 * ~200 triangles each. Scenery only: no collision, no tap, no sound. They
 * waddle in place with a gentle squash-and-stretch while the car splashes by.
 *
 * Scene/visual code — manual-verify per the workflow's Guiding Principle, no
 * red/green here.
 */

import type { Object3D } from 'three';
import { ConeGeometry, Group, Mesh, MeshStandardMaterial, SphereGeometry } from 'three';
import { normalizeSessionSeed } from './sessionSeed';
import type { TownGrid } from './townGrid';

/** Body yellow — the kit family's warm yellow swatch. */
export const DUCK_COLOR = 0xffe44b;
/** Bill and feet — the family's warm cone swatch. */
export const DUCK_BEAK_COLOR = 0xdba33d;
export const DUCK_EYE_COLOR = 0x2b2b2b;

/** Where the flock stands on its pond tile: near the edges, never the centre. */
const DUCK_SPOTS: readonly { readonly x: number; readonly y: number }[] = [
  { x: 0.26, y: -0.16 },
  { x: -0.24, y: -0.2 },
  { x: 0.02, y: 0.3 },
];

/**
 * The seeded edge band (FR-5), in tile-local units from the pond tile's
 * centre. The authored spots sit at radius ~0.30 (0.301–0.313 measured), so
 * a seeded spot is drawn at radius 0.22–0.38: never the centre, always
 * comparable to an authored spot. Any point in that band has |x| and |y|
 * below 0.38, so the spot itself stays on the pond tile (|x|, |y| < 0.5)
 * for every seed — validity-equivalent to the authored spots, which is the
 * only placement rule the flock has (scenery: no collision, no tap).
 */
const DUCK_EDGE_RADIUS_MIN = 0.22;
const DUCK_EDGE_RADIUS_MAX = 0.38;

/**
 * One mulberry32 draw stream, the same generator `trafficSystem` and
 * `townLayout` seed their surfaces with, so every seeded surface in the
 * game rolls the same way.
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

export interface PondDucks {
  readonly group: Object3D;
  /** Waddle-in-place: squash-and-stretch with a gentle sway. */
  update(deltaSeconds: number): void;
}

/** A low-poly duck facing +x: round body, small head, flat bill, stub tail. */
function createDuck(): Object3D {
  const group = new Group();
  group.name = 'duck';

  // Standard materials with a soft toy sheen: matte feathers, a satin bill,
  // and glossy eyes. Geometry and colours are unchanged, so the flock's
  // silhouette and spots on the pond tile stay exactly as authored.
  // Fidelity Pass 2 Phase 3 polish: feathers a touch more matte and the bill
  // a touch more satin, so the flock reads less plastic at play distance.
  const yellow = new MeshStandardMaterial({
    color: DUCK_COLOR,
    roughness: 0.62,
    metalness: 0,
  });
  const bill = new MeshStandardMaterial({
    color: DUCK_BEAK_COLOR,
    roughness: 0.42,
    metalness: 0,
  });
  const eye = new MeshStandardMaterial({
    color: DUCK_EYE_COLOR,
    roughness: 0.3,
    metalness: 0,
  });

  const body = new Mesh(new SphereGeometry(0.055, 8, 6), yellow);
  body.name = 'duck-body';
  body.scale.set(1.25, 0.9, 0.95);
  body.position.set(-0.01, 0.05, 0);
  group.add(body);

  const head = new Mesh(new SphereGeometry(0.034, 6, 4), yellow);
  head.name = 'duck-head';
  head.position.set(0.06, 0.1, 0);
  group.add(head);

  const beak = new Mesh(new ConeGeometry(0.016, 0.04, 6), bill);
  beak.name = 'duck-bill';
  beak.rotation.z = -Math.PI / 2;
  beak.position.set(0.1, 0.095, 0);
  group.add(beak);

  const tail = new Mesh(new ConeGeometry(0.018, 0.04, 5), yellow);
  tail.name = 'duck-tail';
  tail.position.set(-0.08, 0.08, 0);
  tail.rotation.z = 0.9;
  group.add(tail);

  // One eye per side, set wide so the face reads at play distance.
  for (const side of [-1, 1]) {
    const dot = new Mesh(new SphereGeometry(0.008, 4, 3), eye);
    dot.name = side < 0 ? 'duck-eye-l' : 'duck-eye-r';
    dot.position.set(0.08, 0.11, side * 0.02);
    group.add(dot);
  }

  // Real casters: the duck's own silhouette grounds it on the pond edge.
  group.traverse((node) => {
    if (node instanceof Mesh) {
      node.castShadow = true;
      node.receiveShadow = true;
    }
  });

  return group;
}

/**
 * The flock on the town's pond green: three ducks at the water's edge with
 * deterministic poses. An empty group on a town without a pond tile.
 *
 * An optional `seed` (FR-5, normalized, hostile values included) varies
 * each duck's start in duck order from one mulberry32 stream — angle,
 * radius within {@link DUCK_EDGE_RADIUS_MIN}–{@link DUCK_EDGE_RADIUS_MAX},
 * then facing — so boot varies the flock per session while an explicit
 * seed replays it exactly. Without a seed the authored spots and facings
 * are kept byte-identical, for existing callers and tests. Duck count,
 * construction and the waddle update are the same either way.
 */
export function createPondDucks(grid: TownGrid, seed?: number): PondDucks {
  const group = new Group();
  group.name = 'pond-ducks';

  // Map-driven like every derived placement: the pond is wherever the town
  // authors its 'pond' green, never a hardcoded tile.
  let pond: { x: number; y: number } | undefined;
  for (let y = 0; y < grid.size && pond === undefined; y += 1) {
    for (let x = 0; x < grid.size; x += 1) {
      if (grid.tileAt({ x, y }) === 'pond') {
        pond = { x, y };
        break;
      }
    }
  }

  const ducks: { readonly duck: Object3D; readonly facing: number }[] = [];
  if (pond !== undefined) {
    const centre = grid.tileToWorld(pond);
    // The seeded stream is consumed in duck order (angle, radius, facing
    // per duck), so one seed replays the whole flock exactly.
    const random =
      seed === undefined ? undefined : mulberry32(normalizeSessionSeed(seed));
    DUCK_SPOTS.forEach((spot, index) => {
      const duck = createDuck();
      let spotX = spot.x;
      let spotY = spot.y;
      let facing = -0.5 + index * 1.1;
      if (random !== undefined) {
        const angle = random() * Math.PI * 2;
        const radius =
          DUCK_EDGE_RADIUS_MIN + random() * (DUCK_EDGE_RADIUS_MAX - DUCK_EDGE_RADIUS_MIN);
        spotX = Math.cos(angle) * radius;
        spotY = Math.sin(angle) * radius;
        facing = random() * Math.PI * 2;
      }
      duck.position.set(
        centre.x + spotX * grid.tileSize,
        0,
        centre.z + spotY * grid.tileSize,
      );
      duck.rotation.y = facing;
      group.add(duck);
      ducks.push({ duck, facing });
    });
  }

  let time = 0;
  return {
    group,
    update: (deltaSeconds) => {
      time += deltaSeconds;
      for (const [index, entry] of ducks.entries()) {
        // Squash-and-stretch: as the body dips it spreads, as it rises it
        // stretches — a toy waddle on the spot, never a step away.
        const waddle = Math.sin(time * 3 + index * 2.1);
        entry.duck.scale.set(1 - waddle * 0.06, 1 + waddle * 0.08, 1 - waddle * 0.06);
        entry.duck.rotation.y = entry.facing + waddle * 0.1;
      }
    },
  };
}
