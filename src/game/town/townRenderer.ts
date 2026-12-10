import {
  Box3,
  type BufferGeometry,
  DataTexture,
  Group,
  LinearFilter,
  LinearMipmapLinearFilter,
  type Material,
  Mesh,
  MeshLambertMaterial,
  MeshStandardMaterial,
  type Object3D,
  PlaneGeometry,
  SRGBColorSpace,
  type Texture,
  Vector3,
} from 'three';
import type { ModelLibrary } from '../assets/modelLibrary';
import type { TownGrid } from './townGrid';
import {
  type GroundPlacement,
  type GroundSurface,
  type ModelPlacement,
  planTown,
  type TownPlan,
} from './townLayout';
import type { HouseFootprint } from './townTypes';

/**
 * Mounts a town plan: ground quads plus one instantiated kit model per
 * placement.
 *
 * Two things every kit model needs are handled here rather than trusted to
 * authoring, because the kits disagree with each other about both:
 *
 * - **Seating.** Models are measured and lifted so their lowest point rests on
 *   the ground. City Kit (Roads) already stands on its origin, while the Toy
 *   Car Kit's connectable track hangs a full unit below it; measuring makes the
 *   difference invisible to the caller.
 * - **Fitting.** A placement may cap its footprint (`fitWithin`). Kit buildings
 *   run up to 1.83 units wide against one-tile lots, so they are uniformly
 *   scaled down rather than allowed to overhang the road.
 * - **Surfaces.** Ground quads carry small generated textures (mown variation,
 *   flower speckle, a sandy pond shore) instead of one flat panel per colour,
 *   and every mounted model's materials are re-roughened per instance with a
 *   slight deterministic tint, so no two houses or cars read as stamps of one
 *   another. Enrichment clones materials — the library's shared templates are
 *   never mutated — and the clones are owned (and disposed) here.
 */

/** The mounted town plus the teardown for everything it owns. */
export interface TownMount {
  readonly group: Group;
  /**
   * World-space half extents of every building it mounted, keyed by house id.
   *
   * Published so collision can sweep the art the car actually meets: a building
   * is capped on its widest axis alone, so its footprint is not the cap square.
   */
  readonly houseFootprints: ReadonlyMap<string, HouseFootprint>;
  /** Frees ground geometry/materials and empties the group. Models are owned by
   * the library that loaded them. */
  dispose(): void;
}

/** Optional seam for showing the synchronous town base before models load. */
export interface TownMountOptions {
  readonly onBaseReady?: (group: Group) => void;
}

/**
 * Builds the town's scene graph.
 *
 * @param grid Authored town data.
 * @param library Source of kit models (shared templates, cloned instances).
 * @param plan Precomputed plan, defaulting to {@link planTown}.
 */
export async function mountTown(
  grid: TownGrid,
  library: ModelLibrary,
  plan: TownPlan = planTown(grid),
  options: TownMountOptions = {},
): Promise<TownMount> {
  const group = new Group();
  group.name = 'town';

  // One unit plane shared by every ground tile; each mesh lays it flat and
  // scales it to its tile, which keeps setup cost flat as the map grows.
  const groundGeometry = new PlaneGeometry(1, 1);
  const groundMaterials = new Map<string, Material>();
  const groundTextures = new Set<Texture>();
  const enrichedMaterials = new Set<Material>();

  const groundMaterial = (placement: GroundPlacement): Material => {
    const surface = placement.surface ?? 'lot';
    const variant = groundVariantFor(placement.position);
    const key = `${surface}|${placement.color}|${variant}`;
    const existing = groundMaterials.get(key);
    if (existing !== undefined) {
      return existing;
    }
    const texture = makeGroundTexture(surface, placement.color, variant);
    groundTextures.add(texture);
    const material = new MeshLambertMaterial({ map: texture });
    groundMaterials.set(key, material);
    return material;
  };

  const houseFootprints = new Map<string, HouseFootprint>();
  const modelPlacements: ModelPlacement[] = [];

  // Ground is synchronous, so mount every base quad before the first awaited
  // model. Keeping the model list preserves authored model order while letting
  // the browser edge add this group to the scene as soon as the base is ready.
  for (const placement of plan.placements) {
    if (placement.kind === 'ground') {
      group.add(mountGround(placement, groundGeometry, groundMaterial(placement)));
    } else {
      modelPlacements.push(placement);
    }
  }

  options.onBaseReady?.(group);

  for (const placement of modelPlacements) {
    const object = await mountModel(placement, library, enrichedMaterials);
    group.add(object);
    // Measured after fitting and turning, so the footprint is the mounted art
    // rather than the cap code could have predicted from the lot alone. Only
    // buildings publish: a parked car takes a cap too, but it already publishes
    // its own footprint, and a second hitbox keyed to the same prop would be a
    // competing answer to the same question (FR9).
    if (placement.isBuilding === true) {
      const size = new Box3().setFromObject(object).getSize(new Vector3());
      houseFootprints.set(placement.name, { halfX: size.x / 2, halfZ: size.z / 2 });
    }
  }

  return {
    group,
    houseFootprints,
    dispose(): void {
      groundGeometry.dispose();
      for (const material of groundMaterials.values()) {
        material.dispose();
      }
      groundMaterials.clear();
      for (const texture of groundTextures) {
        texture.dispose();
      }
      groundTextures.clear();
      for (const material of enrichedMaterials) {
        material.dispose();
      }
      enrichedMaterials.clear();
      group.clear();
    },
  };
}

function mountGround(
  placement: {
    readonly name: string;
    readonly position: { x: number; z: number };
    readonly size: number;
  },
  geometry: BufferGeometry,
  material: Material,
): Mesh {
  const mesh = new Mesh(geometry, material);
  mesh.name = placement.name;
  mesh.position.set(placement.position.x, 0, placement.position.z);
  // The plane is authored in XY; lay it flat, then stretch it in its own x/y so
  // the quad covers the tile in world x/z.
  mesh.rotation.x = -Math.PI / 2;
  mesh.scale.set(placement.size, placement.size, 1);
  mesh.receiveShadow = true;
  return mesh;
}

async function mountModel(
  placement: ModelPlacement,
  library: ModelLibrary,
  ownedMaterials: Set<Material>,
): Promise<Object3D> {
  const object = await library.instantiate(placement.url);
  enrichModelMaterials(object, placement, ownedMaterials);

  if (placement.fitWithin !== undefined) {
    const scale = fitScale(placement.fitWithin, object);
    if (scale < 1) {
      object.scale.multiplyScalar(scale);
    }
  }
  // Seat on the ground, or at the placement's own height above it: measuring the
  // model's lowest point is what makes the kits' different origins (and a bob
  // authored into the art) invisible to the caller.
  object.position.y +=
    (placement.seatHeight ?? 0) - new Box3().setFromObject(object).min.y;
  object.position.x += placement.position.x;
  object.position.z += placement.position.z;
  object.rotation.y = placement.yaw;
  object.name = placement.name;
  // The library sets a shadow flag on every mesh it prepares, so a placement
  // that opts out has to undo it here — an opted-out car that still cast would
  // pay for the shadow pass it exists to avoid, and its blob would double up
  // with a real shadow on the same patch of ground (FR7).
  if (placement.castsShadow !== undefined) {
    object.traverse((node) => {
      if (node instanceof Mesh) {
        node.castShadow = placement.castsShadow === true;
      }
    });
  }
  return object;
}

/**
 * Gives one mounted instance its own materials: the library shares template
 * materials across every clone, so roughness and tint have to be applied to
 * per-instance clones or the last mount would rewrite all the others.
 * Lambert templates (the stubs, some kit pieces) upgrade to standard material
 * so the roughness actually lands; standard templates keep their maps and
 * texture transforms untouched and only change finish. Clones are registered
 * in `ownedMaterials` for {@link TownMount.dispose}.
 */
function enrichModelMaterials(
  object: Object3D,
  placement: ModelPlacement,
  ownedMaterials: Set<Material>,
): void {
  const isRoad = placement.name.startsWith('road-');
  const isParked = placement.name.startsWith('parked');
  const roughness = isRoad ? 0.94 : isParked ? 0.62 : placement.isBuilding ? 0.8 : 0.85;
  const unit = hashString(placement.name) / 4294967296;
  const tint = isRoad
    ? 0.94 + 0.1 * unit
    : placement.isBuilding
      ? 0.96 + 0.07 * unit
      : 0.94 + 0.11 * unit;
  const clones = new Map<Material, Material>();
  const enrichOne = (source: Material): Material => {
    const existing = clones.get(source);
    if (existing !== undefined) {
      return existing;
    }
    let enriched: Material;
    if (source instanceof MeshStandardMaterial) {
      const standard = source.clone();
      standard.roughness = roughness;
      standard.metalness = 0;
      enriched = standard;
    } else if (source instanceof MeshLambertMaterial) {
      enriched = new MeshStandardMaterial({
        color: source.color.clone(),
        map: source.map,
        emissive: source.emissive.clone(),
        emissiveIntensity: source.emissiveIntensity,
        roughness,
        metalness: 0,
      });
      enriched.name = source.name;
      enriched.side = source.side;
      enriched.transparent = source.transparent;
      enriched.opacity = source.opacity;
    } else {
      enriched = source.clone();
    }
    (enriched as MeshStandardMaterial).color?.multiplyScalar(tint);
    clones.set(source, enriched);
    ownedMaterials.add(enriched);
    return enriched;
  };
  object.traverse((node) => {
    if (!(node instanceof Mesh)) {
      return;
    }
    const source = node.material;
    node.material = Array.isArray(source)
      ? source.map((material) => enrichOne(material))
      : enrichOne(source);
  });
}

/** Edge length of one generated ground tile, in texels. */
const GROUND_TEXTURE_SIZE = 128;

/** Deterministic texture variants cycled across tiles of one surface. */
const GROUND_VARIANTS = 4;

const FLOWER_TINTS = [
  [255, 240, 170],
  [255, 255, 255],
  [255, 190, 210],
] as const;

const POND_SHORE = [232, 214, 160] as const;

/** FNV-1a hash, for seedable-but-stable names and positions. */
function hashString(value: string): number {
  let hash = 2166136261;
  for (let index = 0; index < value.length; index++) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function hash2(x: number, y: number, seed: number): number {
  let hash = seed ^ Math.imul(x, 374761393) ^ Math.imul(y, 668265263);
  hash = Math.imul(hash ^ (hash >>> 13), 1274126177);
  return (hash ^ (hash >>> 16)) >>> 0;
}

function mulberry32(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

/** Which of the surface's variants a tile at this position carries. */
function groundVariantFor(position: { readonly x: number; readonly z: number }): number {
  const gx = Math.round(position.x * 2);
  const gz = Math.round(position.z * 2);
  return hash2(gx, gz, 0x9e3779b9) % GROUND_VARIANTS;
}

/**
 * One generated ground tile: the placement's base colour broken up by soft
 * blotches and per-texel grain, mowing checks on park grass, flower speckle on
 * lots and park, and on the pond a rippled teal centre ringed by a sandy shore
 * baked toward the tile edge. Pure and seeded, so every mount lays the same
 * town and two neighbouring tiles still differ.
 */
interface GroundBlotch {
  readonly x: number;
  readonly y: number;
  readonly radius: number;
  readonly light: number;
}

interface GroundFlower {
  readonly x: number;
  readonly y: number;
  readonly tint: readonly [number, number, number];
}

/** Soft uneven light at one texel from every blotch (gaussian falloff). */
function blotchLightAt(x: number, y: number, blotches: readonly GroundBlotch[]): number {
  let light = 0;
  for (const spot of blotches) {
    const dx = x - spot.x;
    const dy = y - spot.y;
    light +=
      spot.light * Math.exp(-(dx * dx + dy * dy) / ((spot.radius * spot.radius) / 2));
  }
  return light;
}

/**
 * Pond shading for one texel: rippled, deepened water toward the centre,
 * blending to the sandy shore colour as the tile edge approaches.
 */
function pondShaded(
  r: number,
  g: number,
  b: number,
  nx: number,
  ny: number,
  blotch: number,
): readonly [number, number, number] {
  const edge = Math.max(Math.abs(nx), Math.abs(ny));
  const ripple = 1 + Math.sin(Math.hypot(nx, ny) * 26 + blotch * 30) * 0.02;
  const depth = ripple * (1 - 0.1 * (1 - edge));
  const shore = Math.min(1, Math.max(0, (edge - 0.7) / 0.2));
  const shoreBlend = shore * shore * (3 - 2 * shore) * 0.9;
  const shaded = (channel: number, sandy: number): number =>
    channel * depth + (sandy - channel * depth) * shoreBlend;
  return [
    shaded(r, POND_SHORE[0] ?? 0),
    shaded(g, POND_SHORE[1] ?? 0),
    shaded(b, POND_SHORE[2] ?? 0),
  ];
}

/** Speckles the flower crosses over a finished tile. */
function paintFlowers(
  data: Uint8Array,
  flowers: readonly GroundFlower[],
  size: number,
): void {
  for (const flower of flowers) {
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        if (Math.abs(dx) + Math.abs(dy) > 1) {
          continue;
        }
        const px = flower.x + dx;
        const py = flower.y + dy;
        if (px < 0 || py < 0 || px >= size || py >= size) {
          continue;
        }
        const index = (py * size + px) * 4;
        data[index] = flower.tint[0];
        data[index + 1] = flower.tint[1];
        data[index + 2] = flower.tint[2];
        data[index + 3] = 255;
      }
    }
  }
}

function makeBlotches(rng: () => number, size: number): GroundBlotch[] {
  return Array.from({ length: 18 }, () => ({
    x: rng() * size,
    y: rng() * size,
    radius: 8 + rng() * 22,
    light: (rng() * 2 - 1) * 0.1,
  }));
}

function makeFlowers(
  surface: GroundSurface,
  rng: () => number,
  size: number,
): GroundFlower[] {
  const flowerCount = surface === 'pond' ? 0 : surface === 'park' ? 16 : 10;
  return Array.from({ length: flowerCount }, () => ({
    x: 4 + Math.floor(rng() * (size - 8)),
    y: 4 + Math.floor(rng() * (size - 8)),
    tint: FLOWER_TINTS[Math.floor(rng() * FLOWER_TINTS.length)] ?? FLOWER_TINTS[0],
  }));
}

/** One shaded texel of a ground tile, before rounding. */
function groundPixel(
  surface: GroundSurface,
  x: number,
  y: number,
  size: number,
  seed: number,
  base: readonly number[],
  blotches: readonly GroundBlotch[],
): readonly [number, number, number] {
  const blotch = blotchLightAt(x, y, blotches);
  let factor = 1 + blotch + ((hash2(x, y, seed) % 13) - 6) / 200;
  if (surface === 'park') {
    // Mowing stripes along one axis, kept soft: a two-tone checker at this
    // tilt aliases into a diamond quilt that shouts over the pastel palette.
    factor *= (x >> 5) & 1 ? 1.035 : 0.99;
  }
  const r = (base[0] ?? 0) * factor;
  const g = (base[1] ?? 0) * factor;
  const b = (base[2] ?? 0) * factor;
  if (surface !== 'pond') {
    return [r, g, b];
  }
  const nx = (x / (size - 1)) * 2 - 1;
  const ny = (y / (size - 1)) * 2 - 1;
  return pondShaded(r, g, b, nx, ny, blotch);
}

function makeGroundTexture(
  surface: GroundSurface,
  color: number,
  variant: number,
): DataTexture {
  const size = GROUND_TEXTURE_SIZE;
  const data = new Uint8Array(size * size * 4);
  const seed = hashString(`${surface}-${color}-${variant}`);
  const rng = mulberry32(seed);
  const base = [(color >> 16) & 255, (color >> 8) & 255, color & 255];
  const blotches = makeBlotches(rng, size);
  const flowers = makeFlowers(surface, rng, size);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const [r, g, b] = groundPixel(surface, x, y, size, seed, base, blotches);
      const index = (y * size + x) * 4;
      data[index] = Math.round(Math.min(255, Math.max(0, r)));
      data[index + 1] = Math.round(Math.min(255, Math.max(0, g)));
      data[index + 2] = Math.round(Math.min(255, Math.max(0, b)));
      data[index + 3] = 255;
    }
  }

  paintFlowers(data, flowers, size);

  const texture = new DataTexture(data, size, size);
  texture.name = `town-ground-${surface}-${variant}`;
  texture.colorSpace = SRGBColorSpace;
  texture.magFilter = LinearFilter;
  texture.minFilter = LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.needsUpdate = true;
  return texture;
}

/** Uniform scale that brings a model's widest horizontal extent under a cap. */
function fitScale(cap: number, object: Object3D): number {
  const size = new Box3().setFromObject(object).getSize(new Vector3());
  const widest = Math.max(size.x, size.z);
  return widest > 0 ? Math.min(1, cap / widest) : 1;
}
