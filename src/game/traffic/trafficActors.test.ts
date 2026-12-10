import { Box3, BoxGeometry, Group, Mesh, MeshStandardMaterial, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import type { ModelLibrary } from '../assets/modelLibrary';
import { ROAD_SURFACE_HEIGHT } from '../vehicle/vehicleActor';
import { mountTrafficActors } from './trafficActors';
import type { TrafficPose } from './trafficSystem';

/** A box standing on its origin, for the civilian-car poses in these cases. */
function carModel(): Group {
  const group = new Group();
  const mesh = new Mesh(new BoxGeometry(0.5, 0.4, 0.9));
  // Mirror the real library, which prepares every model casting shadows.
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  group.add(mesh);
  return group;
}

const library: ModelLibrary = {
  load: async () => carModel(),
  instantiate: async () => carModel(),
  dispose: () => undefined,
};

/** A stationary creature pose at the origin, facing the town’s +z. */
function creaturePose(kind: 'cat' | 'rabbit'): TrafficPose {
  return {
    id: `creature-${kind}-0`,
    kind,
    position: { x: 0, z: 0 },
    heading: () => 0,
    bounceProgress: () => undefined,
  };
}

/** Every mesh material under `root`, flattened to standard materials. */
function standardMaterials(root: Group): MeshStandardMaterial[] {
  const found: MeshStandardMaterial[] = [];
  root.traverse((node) => {
    if (node instanceof Mesh) {
      expect(node.material).toBeInstanceOf(MeshStandardMaterial);
      found.push(node.material as MeshStandardMaterial);
      // Creatures ground themselves with real shadow-map casts.
      expect(node.castShadow).toBe(true);
    }
  });
  return found;
}

describe('mountTrafficActors creatures', () => {
  it('mounts the cat with crafted standard-material surfacing inside its fitted box', async () => {
    const actors = await mountTrafficActors(library, [creaturePose('cat')]);
    actors.sync(0);
    const cat = actors.objects[0];
    expect(cat?.name).toBe('ambient-creature-cat');

    const materials = standardMaterials(cat as Group);
    // Fur, belly, nose and eyes: at least the fur/belly/eye finishes by part.
    expect(materials.length).toBeGreaterThanOrEqual(3);
    expect(materials.every((material) => material.roughness > 0)).toBe(true);

    const size = new Box3().setFromObject(cat as Group).getSize(new Vector3());
    // The fitted box the traffic system publishes (half 0.12 x 0.18, height to
    // the ear tips 0.26): surfacing must not grow the creature past it.
    expect(size.x).toBeLessThanOrEqual(0.24 + 0.02);
    expect(size.z).toBeLessThanOrEqual(0.36 + 0.02);
    expect(size.y).toBeLessThanOrEqual(0.26 + 0.02);
    expect(cat?.position.y).toBeCloseTo(ROAD_SURFACE_HEIGHT, 6);
  });

  it('mounts the rabbit with crafted surfacing inside its fitted box', async () => {
    const actors = await mountTrafficActors(library, [creaturePose('rabbit')]);
    actors.sync(0);
    const rabbit = actors.objects[0];
    expect(rabbit?.name).toBe('ambient-creature-rabbit');

    const materials = standardMaterials(rabbit as Group);
    expect(materials.length).toBeGreaterThanOrEqual(3);

    const size = new Box3().setFromObject(rabbit as Group).getSize(new Vector3());
    // Half 0.11 x 0.17, height to the ear tips 0.37.
    expect(size.x).toBeLessThanOrEqual(0.22 + 0.02);
    expect(size.z).toBeLessThanOrEqual(0.34 + 0.02);
    expect(size.y).toBeLessThanOrEqual(0.37 + 0.02);
  });

  it('mounts the civilian cars casting real shadow-map shadows', async () => {
    const pose: TrafficPose = {
      id: 'traffic-0',
      kind: 'parkedSedan',
      position: { x: 1, z: 2 },
      heading: () => Math.PI / 2,
      bounceProgress: () => undefined,
    };
    const actors = await mountTrafficActors(library, [pose]);
    actors.sync(0);
    const car = actors.objects[0];
    expect(car?.position.x).toBeCloseTo(1, 6);
    expect(car?.position.z).toBeCloseTo(2, 6);
    // Ambient cars cast real silhouette shadows, like the hero fleet.
    car?.traverse((node) => {
      if (node instanceof Mesh) {
        expect(node.castShadow).toBe(true);
      }
    });
  });
});
