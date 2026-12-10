import {
  Box3,
  BoxGeometry,
  DataTexture,
  Group,
  Mesh,
  MeshLambertMaterial,
  MeshStandardMaterial,
  type Object3D,
  type Texture,
} from 'three';
import { describe, expect, it, vi } from 'vitest';
import type { ModelLibrary } from '../assets/modelLibrary';
import { createTownGrid } from './townGrid';
import type { TownPlan } from './townLayout';
import { planTown } from './townLayout';
import { TOWN_MAP } from './townMap';
import { mountTown } from './townRenderer';

const grid = createTownGrid(TOWN_MAP);

/** A 2 x 1 x 2 box standing on its origin, like a kit building. */
function boxModel(name: string): Group {
  const group = new Group();
  group.name = name;
  group.add(
    new Mesh(new BoxGeometry(2, 1, 2), new MeshLambertMaterial({ name: `${name}-mat` })),
  );
  return group;
}

/** A model hanging below the origin, like the Toy Car Kit's track pieces. */
function hangingModel(name: string): Group {
  const group = new Group();
  group.name = name;
  const mesh = new Mesh(new BoxGeometry(1, 0.5, 1), new MeshLambertMaterial());
  mesh.position.y = -1;
  group.add(mesh);
  return group;
}

/** A model already narrower than a one-tile lot, so no fitting is needed. */
function smallModel(name: string): Group {
  const group = new Group();
  group.name = name;
  group.add(new Mesh(new BoxGeometry(0.5, 1, 0.5), new MeshLambertMaterial()));
  return group;
}

/** A building twice as deep as it is wide, so fitting and turning are visible. */
function deepModel(name: string): Group {
  const group = new Group();
  group.name = name;
  group.add(new Mesh(new BoxGeometry(1, 1, 2), new MeshLambertMaterial()));
  return group;
}

/** A model whose meshes start out casting and receiving, like the library's. */
function litModel(name: string): Group {
  const group = new Group();
  group.name = name;
  const mesh = new Mesh(new BoxGeometry(0.5, 1, 0.5), new MeshLambertMaterial());
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  group.add(mesh);
  return group;
}

/** The shadow flags every mesh under `root` carries. */
function meshFlags(
  root: Object3D | undefined,
): { castShadow: boolean; receiveShadow: boolean }[] {
  const flags: { castShadow: boolean; receiveShadow: boolean }[] = [];
  root?.traverse((node) => {
    if (node instanceof Mesh) {
      flags.push({ castShadow: node.castShadow, receiveShadow: node.receiveShadow });
    }
  });
  return flags;
}

/** The generated surface texture laid under one ground quad. */
function groundTexture(town: Object3D, name: string): Texture {
  const mesh = town.getObjectByName(name);
  expect(mesh).toBeInstanceOf(Mesh);
  const material = (mesh as Mesh).material as MeshLambertMaterial;
  expect(material.map).toBeInstanceOf(DataTexture);
  return material.map as Texture;
}

function textureBytes(texture: Texture): Uint8Array {
  return (texture.image as { data: Uint8Array }).data;
}

/** The material of the first mesh under `root`, for enrichment assertions. */
function firstMeshMaterial(root: Object3D | undefined): MeshLambertMaterial {
  let found: MeshLambertMaterial | undefined;
  root?.traverse((node) => {
    if (found === undefined && node instanceof Mesh) {
      found = node.material as MeshLambertMaterial;
    }
  });
  expect(found).toBeDefined();
  return found as MeshLambertMaterial;
}

/** A model with no footprint at all — a degenerate export. */
function flatModel(name: string): Group {
  const group = new Group();
  group.name = name;
  group.add(new Mesh(new BoxGeometry(0, 2, 0), new MeshLambertMaterial()));
  return group;
}

interface StubLibrary {
  readonly library: ModelLibrary;
  readonly urls: string[];
}

function stubLibrary(make: (url: string) => Group = boxModel): StubLibrary {
  const urls: string[] = [];
  return {
    urls,
    library: {
      load: async (url: string) => make(url),
      instantiate: async (url: string) => {
        urls.push(url);
        return make(url).clone(true);
      },
      dispose: () => undefined,
    },
  };
}

interface Deferred<T> {
  readonly promise: Promise<T>;
  resolve(value: T): void;
  reject(reason: unknown): void;
}

function deferred<T>(): Deferred<T> {
  let resolve!: (value: T) => void;
  let reject!: (reason: unknown) => void;
  const promise = new Promise<T>((resolvePromise, rejectPromise) => {
    resolve = resolvePromise;
    reject = rejectPromise;
  });
  return { promise, resolve, reject };
}

function progressiveLibrary(
  requests: ReadonlyMap<string, Deferred<Group>>,
  urls: string[],
): ModelLibrary {
  return {
    load: async (url: string) => boxModel(url),
    instantiate: async (url: string) => {
      urls.push(url);
      const request = requests.get(url);
      if (request === undefined) {
        throw new Error(`unexpected model ${url}`);
      }
      return (await request.promise).clone(true);
    },
    dispose: () => undefined,
  };
}

async function flushPromises(): Promise<void> {
  await Promise.resolve();
  await Promise.resolve();
}

function progressivePlan(): TownPlan {
  return {
    placements: [
      {
        kind: 'model',
        name: 'house-1',
        url: 'house.glb',
        position: { x: 1, z: 2 },
        yaw: 0.25,
        fitWithin: 1,
        isBuilding: true,
      },
      {
        kind: 'ground',
        name: 'ground-first',
        position: { x: 0, z: 0 },
        size: 1,
        color: 0x7cba45,
      },
      {
        kind: 'model',
        name: 'cone-1',
        url: 'cone.glb',
        position: { x: -1, z: 0 },
        yaw: 0,
      },
      {
        kind: 'ground',
        name: 'ground-second',
        position: { x: 0, z: 1 },
        size: 1,
        color: 0x7cba45,
      },
    ],
  };
}

describe('mountTown progressive base', () => {
  it('mounts every ground and signals the base before the first model resolves', async () => {
    const house = deferred<Group>();
    const cone = deferred<Group>();
    const urls: string[] = [];
    const baseReady = vi.fn<(group: Group) => void>();
    const mountPromise = mountTown(
      grid,
      progressiveLibrary(
        new Map([
          ['house.glb', house],
          ['cone.glb', cone],
        ]),
        urls,
      ),
      progressivePlan(),
      { onBaseReady: baseReady },
    );

    try {
      await flushPromises();

      expect(baseReady).toHaveBeenCalledTimes(1);
      const base = baseReady.mock.calls[0]?.[0];
      expect(base?.children.map((child) => child.name)).toEqual([
        'ground-first',
        'ground-second',
      ]);
      expect(urls).toEqual(['house.glb']);
      expect(base?.getObjectByName('house-1')).toBeUndefined();

      house.resolve(boxModel('house-1'));
      await flushPromises();
      expect(base?.getObjectByName('house-1')).toBeDefined();
      expect(urls).toEqual(['house.glb', 'cone.glb']);

      cone.resolve(smallModel('cone-1'));
      const town = await mountPromise;

      expect(town.group.children.map((child) => child.name)).toEqual([
        'ground-first',
        'ground-second',
        'house-1',
        'cone-1',
      ]);
      const mountedHouse = town.group.getObjectByName('house-1');
      expect(mountedHouse?.position.x).toBeCloseTo(1);
      expect(mountedHouse?.position.z).toBeCloseTo(2);
      expect(mountedHouse?.rotation.y).toBeCloseTo(0.25);
      const rotatedHalfExtent = 0.5 * (Math.cos(0.25) + Math.sin(0.25));
      expect(town.houseFootprints.get('house-1')?.halfX).toBeCloseTo(rotatedHalfExtent);
      expect(town.houseFootprints.get('house-1')?.halfZ).toBeCloseTo(rotatedHalfExtent);

      town.dispose();
      expect(town.group.children).toHaveLength(0);
    } finally {
      house.resolve(boxModel('house-1'));
      cone.resolve(smallModel('cone-1'));
      await mountPromise.catch(() => undefined);
    }
  });

  it('rejects the mount when a progressive model fails', async () => {
    const house = deferred<Group>();
    const baseReady = vi.fn<(group: Group) => void>();
    const mountPromise = mountTown(
      grid,
      progressiveLibrary(new Map([['house.glb', house]]), []),
      progressivePlan(),
      { onBaseReady: baseReady },
    );
    const rejection = mountPromise.catch((error: unknown) => error);

    try {
      await flushPromises();
      expect(baseReady).toHaveBeenCalledTimes(1);
      house.reject(new Error('house failed'));
      await expect(rejection).resolves.toEqual(new Error('house failed'));
    } finally {
      house.reject(new Error('house failed'));
      await rejection;
    }
  });
});

describe('mountTown shadow casting', () => {
  it('leaves a placement that asks for nothing casting, as the library set it', async () => {
    const plan: TownPlan = {
      placements: [
        {
          kind: 'model',
          name: 'house-1',
          url: 'type-a.glb',
          position: { x: 0, z: 0 },
          yaw: 0,
          castsShadow: true,
        },
      ],
    };
    const town = await mountTown(grid, stubLibrary(litModel).library, plan);
    const house = town.group.getObjectByName('house-1');
    expect(meshFlags(house).every((flags) => flags.castShadow)).toBe(true);
    town.dispose();
  });

  it('turns casting off for a placement that opts out, keeping what it receives', async () => {
    // The road tiles opt out: they are the ground itself, so casting would
    // shadow the street they pave.
    const plan: TownPlan = {
      placements: [
        {
          kind: 'model',
          name: 'parkedSedan-1',
          url: 'sedan.glb',
          position: { x: 0, z: 0 },
          yaw: 0,
          castsShadow: false,
        },
      ],
    };
    const town = await mountTown(grid, stubLibrary(litModel).library, plan);
    const car = town.group.getObjectByName('parkedSedan-1');
    const flags = meshFlags(car);
    expect(flags.length).toBeGreaterThan(0);
    expect(flags.every((entry) => !entry.castShadow)).toBe(true);
    // Receiving stays on: a car parked in a house's shadow should darken.
    expect(flags.every((entry) => entry.receiveShadow)).toBe(true);
    town.dispose();
  });
});

describe('mountTown', () => {
  it('mounts a node per placement, named after the plan', async () => {
    const stub = stubLibrary();
    const plan = planTown(grid);
    const town = await mountTown(grid, stub.library);

    expect(town.group.children).toHaveLength(plan.placements.length);
    for (const name of ['ground-0-0', 'road-0-0', 'house-1', 'cone-1']) {
      expect(town.group.getObjectByName(name), name).toBeDefined();
    }
    expect(stub.urls).toHaveLength(
      plan.placements.filter((placement) => placement.kind === 'model').length,
    );

    town.dispose();
  });

  it('lays ground quads flat and receiving shadow', async () => {
    const town = await mountTown(grid, stubLibrary().library);
    const ground = town.group.getObjectByName('ground-0-0');

    expect(ground).toBeInstanceOf(Mesh);
    expect(ground?.rotation.x).toBeCloseTo(-Math.PI / 2);
    const centre = grid.tileToWorld({ x: 0, y: 0 });
    expect(ground?.position.x).toBeCloseTo(centre.x);
    expect(ground?.position.z).toBeCloseTo(centre.z);
    expect((ground as Mesh).receiveShadow).toBe(true);
    // One plane geometry shared by every ground tile keeps setup cost flat.
    const first = town.group.getObjectByName('ground-0-0') as Mesh;
    const second = town.group.getObjectByName('ground-1-1') as Mesh;
    expect(first.geometry).toBe(second.geometry);

    town.dispose();
  });

  it('applies each road tile’s planned position and rotation', async () => {
    const town = await mountTown(grid, stubLibrary().library);
    const ring = town.group.getObjectByName('road-1-0');
    const cross = town.group.getObjectByName('road-3-2');

    expect(ring?.rotation.y).toBeCloseTo(0);
    expect(cross?.rotation.y).toBeCloseTo(Math.PI / 2);
    const centre = grid.tileToWorld({ x: 3, y: 2 });
    expect(cross?.position.x).toBeCloseTo(centre.x);
    expect(cross?.position.z).toBeCloseTo(centre.z);

    town.dispose();
  });

  it('scales an oversized house down to its lot, and leaves kit-sized models alone', async () => {
    const town = await mountTown(grid, stubLibrary().library);
    const house = town.group.getObjectByName('house-1');
    const road = town.group.getObjectByName('road-0-0');

    // A 2-unit-wide building capped at 0.86 units of lot.
    expect(house?.scale.x).toBeCloseTo(0.43);
    expect(house?.scale.x).toBe(house?.scale.z);
    expect(road?.scale.x).toBe(1);

    town.dispose();
  });

  it('publishes the mounted building’s own footprint, not the lot cap', async () => {
    const plan: TownPlan = {
      placements: [
        {
          kind: 'model',
          name: 'house-1',
          url: 'house.glb',
          position: { x: 0, z: 0 },
          yaw: 0,
          fitWithin: 1,
          isBuilding: true,
        },
      ],
    };
    const town = await mountTown(grid, stubLibrary(deepModel).library, plan);

    // A 1 x 2 building capped at 1 unit is 0.5 x 1 on the ground: the footprint
    // follows the model's aspect rather than the cap on both axes.
    const footprint = town.houseFootprints.get('house-1');
    expect(footprint?.halfX).toBeCloseTo(0.25);
    expect(footprint?.halfZ).toBeCloseTo(0.5);
    // Roads and props are not buildings, so nothing is published for them.
    expect(town.houseFootprints.has('road-0-0')).toBe(false);

    town.dispose();
  });

  it('publishes nothing for a fitted, non-building placement (FR9)', async () => {
    // A parked car takes the same cap as a house but is not a building: it
    // publishes its own footprint, and a second hitbox keyed to the same prop
    // would be a competing answer to the same question.
    const plan: TownPlan = {
      placements: [
        {
          kind: 'model',
          name: 'parkedSedan-1',
          url: 'sedan.glb',
          position: { x: 0, z: 0 },
          yaw: 0,
          fitWithin: 0.55,
          seatHeight: 0.02,
        },
      ],
    };
    const town = await mountTown(grid, stubLibrary(deepModel).library, plan);

    expect(town.houseFootprints.size).toBe(0);
    expect(town.group.getObjectByName('parkedSedan-1')?.scale.x).toBeCloseTo(0.275);

    town.dispose();
  });

  it('seats a parked car on the kerb top and everything else on the ground', async () => {
    // Parked cars sit on the kerb top, not the ground: their footprint crosses
    // lawn, kerb and asphalt, and the kerb is the highest of the three.
    const town = await mountTown(grid, stubLibrary(deepModel).library);
    const car = town.group.getObjectByName('parkedSedan-1');
    const road = town.group.getObjectByName('road-0-0');

    // Measured from the mounted object, not from its origin: a kit model may be
    // authored around its centre, so the origin's height says nothing about
    // where the wheels are.
    expect(car).toBeDefined();
    expect(new Box3().setFromObject(car ?? new Group()).min.y).toBeCloseTo(0.02, 6);
    // Everything that asks for nothing still rests on the ground.
    expect(new Box3().setFromObject(road ?? new Group()).min.y).toBeCloseTo(0, 6);
    town.dispose();
  });

  it('publishes one footprint per planned house', async () => {
    const town = await mountTown(grid, stubLibrary().library);

    expect([...town.houseFootprints.keys()].sort()).toEqual(
      grid.houses.map((house) => house.id).sort(),
    );

    town.dispose();
  });

  it('leaves a model that already fits its lot at the kit’s own scale', async () => {
    const plan: TownPlan = {
      placements: [
        {
          kind: 'model',
          name: 'house-1',
          url: 'house.glb',
          position: { x: 0, z: 0 },
          yaw: 0,
          fitWithin: 1,
        },
      ],
    };
    const town = await mountTown(grid, stubLibrary(smallModel).library, plan);

    expect(town.group.getObjectByName('house-1')?.scale.x).toBe(1);

    town.dispose();
  });

  it('never divides by a degenerate footprint', async () => {
    const plan: TownPlan = {
      placements: [
        {
          kind: 'model',
          name: 'house-1',
          url: 'house.glb',
          position: { x: 0, z: 0 },
          yaw: 0,
          fitWithin: 1,
        },
      ],
    };
    const town = await mountTown(grid, stubLibrary(flatModel).library, plan);
    const node = town.group.getObjectByName('house-1');

    // No horizontal extent to fit: mount it as authored rather than collapsing
    // it to zero or scaling it to infinity.
    expect(node?.scale.x).toBe(1);
    // Its 2-tall body is centred on the origin, so seating lifts it by 1.
    expect(node?.position.y).toBeCloseTo(1);

    town.dispose();
  });

  it('seats models on the ground whatever frame the kit authored them in', async () => {
    const town = await mountTown(grid, stubLibrary(hangingModel).library);
    const node = town.group.getObjectByName('road-0-0');

    // The 0.5-tall body is centred a unit below the origin, so its lowest point
    // sits 1.25 under: seating lifts it by exactly that, whatever the kit's own
    // origin convention was.
    expect(node?.position.y).toBeCloseTo(1.25);

    town.dispose();
  });

  it('lays ground quads with crafted deterministic surface textures', async () => {
    const town = await mountTown(grid, stubLibrary(smallModel).library);

    const lot = textureBytes(groundTexture(town.group, 'ground-0-0'));
    const park = textureBytes(groundTexture(town.group, 'ground-1-1'));
    const pond = textureBytes(groundTexture(town.group, 'ground-7-7'));

    // Each surface kind carries its own crafted variation, so no two reads as
    // the same flat panel even where neighbouring lots share a base colour.
    expect(Array.from(park)).not.toEqual(Array.from(lot));
    expect(Array.from(pond)).not.toEqual(Array.from(lot));

    // The pond reads as water ringed by a sandy shore: its corner pixels are
    // warm and light, its centre stays teal, and the two differ.
    const corner = [pond[0], pond[1], pond[2]];
    const centreIndex = (64 * 128 + 64) * 4;
    const centre = [pond[centreIndex], pond[centreIndex + 1], pond[centreIndex + 2]];
    expect(corner).not.toEqual(centre);
    expect((corner[0] ?? 0) > (corner[2] ?? 0)).toBe(true);
    expect((centre[2] ?? 0) > (centre[0] ?? 0)).toBe(true);

    const second = await mountTown(grid, stubLibrary(smallModel).library);
    expect(Array.from(textureBytes(groundTexture(second.group, 'ground-0-0')))).toEqual(
      Array.from(lot),
    );

    town.dispose();
    second.dispose();
  });

  it('enriches mounted model materials per instance without mutating templates', async () => {
    const standardSpy = vi.spyOn(MeshStandardMaterial.prototype, 'dispose');
    const textureSpy = vi.spyOn(DataTexture.prototype, 'dispose');
    const templateMaterial = new MeshLambertMaterial({ color: 0x889988 });
    const template = new Group();
    template.add(new Mesh(new BoxGeometry(0.5, 1, 0.5), templateMaterial));
    const library: ModelLibrary = {
      load: async () => template,
      instantiate: async () => template.clone(true),
      dispose: () => undefined,
    };
    const town = await mountTown(grid, library);

    const road = firstMeshMaterial(town.group.getObjectByName('road-0-0'));
    expect(road).toBeInstanceOf(MeshStandardMaterial);
    expect((road as unknown as MeshStandardMaterial).roughness).toBeCloseTo(0.94);

    const building = firstMeshMaterial(town.group.getObjectByName('house-1'));
    expect(building).toBeInstanceOf(MeshStandardMaterial);
    expect((building as unknown as MeshStandardMaterial).roughness).toBeCloseTo(0.8);

    // Fidelity Pass 2 Phase 3 street-furniture finishes: the dumpster reads
    // as painted metal and the cones as satin plastic, whatever the shared
    // template material was.
    const byPrefix = (prefix: string) =>
      town.group.children.find((child) => child.name.startsWith(prefix));
    const dumpster = firstMeshMaterial(byPrefix('dumpster-')) as unknown as
      | MeshStandardMaterial
      | undefined;
    expect(dumpster?.roughness).toBeCloseTo(0.55);
    expect(dumpster?.metalness).toBeCloseTo(0.35);
    const cone = firstMeshMaterial(byPrefix('cone-')) as unknown as
      | MeshStandardMaterial
      | undefined;
    expect(cone?.roughness).toBeCloseTo(0.65);
    expect(cone?.metalness).toBeCloseTo(0);
    const pole = firstMeshMaterial(byPrefix('powerPole-')) as unknown as
      | MeshStandardMaterial
      | undefined;
    expect(pole?.roughness).toBeCloseTo(0.95);
    expect(pole?.metalness).toBeCloseTo(0);

    // The shared template keeps its own material and colour: enrichment is a
    // per-instance clone, so the library's cache never drifts between mounts.
    expect(templateMaterial).toBeInstanceOf(MeshLambertMaterial);
    expect(templateMaterial.color.getHex()).toBe(0x889988);
    expect(road).not.toBe(templateMaterial);
    expect(building).not.toBe(templateMaterial);

    town.dispose();
    expect(standardSpy).toHaveBeenCalled();
    expect(textureSpy).toHaveBeenCalled();
    vi.restoreAllMocks();
  });

  it('dispose frees ground resources and empties the group', async () => {
    const geometrySpy = vi.spyOn(BoxGeometry.prototype, 'dispose');
    const materialSpy = vi.spyOn(MeshLambertMaterial.prototype, 'dispose');
    const town = await mountTown(grid, stubLibrary().library);

    expect(town.group.children.length).toBeGreaterThan(0);
    town.dispose();

    expect(geometrySpy).not.toHaveBeenCalled();
    expect(materialSpy).toHaveBeenCalled();
    expect(town.group.children).toHaveLength(0);
    vi.restoreAllMocks();
  });
});
