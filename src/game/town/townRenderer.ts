import {
  Box3,
  type BufferGeometry,
  Group,
  type Material,
  Mesh,
  MeshLambertMaterial,
  MeshStandardMaterial,
  type Object3D,
  PlaneGeometry,
  type Texture,
  Vector3,
} from 'three';
import type { ModelLibrary } from '../assets/modelLibrary';
import type { TownGrid } from './townGrid';
import {
  type GroundPlacement,
  type ModelPlacement,
  planTown,
  type TownPlan,
} from './townLayout';
import { groundVariantFor, hashString, makeGroundTexture } from './townTextures';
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
  // that opts out (the road tiles, which are the ground itself) has to undo it
  // here — otherwise the ground would cast onto itself.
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
/**
 * Fidelity Pass 2 Phase 3 street-furniture finishes, keyed by the prop
 * placement names townLayout mints (`<kind>-<index>`): painted-metal
 * dumpster, weathered timber pole, satin plastic cone. Everything else
 * keeps the category roughness with metalness 0.
 */
function propFinishFor(
  placementName: string,
): { readonly roughness: number; readonly metalness: number } | undefined {
  if (placementName.startsWith('dumpster-')) {
    return { roughness: 0.55, metalness: 0.35 };
  }
  if (placementName.startsWith('powerPole-')) {
    return { roughness: 0.95, metalness: 0 };
  }
  if (placementName.startsWith('cone-')) {
    return { roughness: 0.65, metalness: 0 };
  }
  return undefined;
}

function enrichModelMaterials(
  object: Object3D,
  placement: ModelPlacement,
  ownedMaterials: Set<Material>,
): void {
  const isRoad = placement.name.startsWith('road-');
  const isParked = placement.name.startsWith('parked');
  const roughness = isRoad ? 0.94 : isParked ? 0.62 : placement.isBuilding ? 0.8 : 0.85;
  const propFinish = propFinishFor(placement.name);
  const finishRoughness = propFinish?.roughness ?? roughness;
  const finishMetalness = propFinish?.metalness ?? 0;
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
      standard.roughness = finishRoughness;
      standard.metalness = finishMetalness;
      enriched = standard;
    } else if (source instanceof MeshLambertMaterial) {
      enriched = new MeshStandardMaterial({
        color: source.color.clone(),
        map: source.map,
        emissive: source.emissive.clone(),
        emissiveIntensity: source.emissiveIntensity,
        roughness: finishRoughness,
        metalness: finishMetalness,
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

/** Uniform scale that brings a model's widest horizontal extent under a cap. */
function fitScale(cap: number, object: Object3D): number {
  const size = new Box3().setFromObject(object).getSize(new Vector3());
  const widest = Math.max(size.x, size.z);
  return widest > 0 ? Math.min(1, cap / widest) : 1;
}
