import {
  Box3,
  BoxGeometry,
  DataTexture,
  Group,
  Mesh,
  MeshLambertMaterial,
  MeshStandardMaterial,
} from 'three';
import { describe, expect, it, vi } from 'vitest';
import type { ModelLibrary } from '../assets/modelLibrary';
import type { Obstacle } from '../collision/collision';
import {
  createVehicleActor,
  IMPACT_SQUASH,
  MODEL_FACING_YAW,
  ROAD_SURFACE_HEIGHT,
  VEHICLE_DETAIL_ROUGHNESS,
  VEHICLE_GLASS_ROUGHNESS,
  VEHICLE_HUB_ROUGHNESS,
  VEHICLE_PAINT_ROUGHNESS,
  VEHICLE_TIRE_ROUGHNESS,
} from './vehicleActor';
import { createVehicleMotor } from './vehicleMotor';

/** A car-shaped box standing on its origin, like the kit vehicles. */
function standingModel(): Group {
  const group = new Group();
  group.add(new Mesh(new BoxGeometry(0.5, 0.5, 0.9), new MeshLambertMaterial()));
  return group;
}

/** A model authored a unit below the origin, like the kit's connectable track. */
function hangingModel(): Group {
  const group = new Group();
  const mesh = new Mesh(new BoxGeometry(0.5, 0.5, 0.9), new MeshLambertMaterial());
  mesh.position.y = -1;
  group.add(mesh);
  return group;
}

function shadowCastingModel(): Group {
  const group = standingModel();
  group.traverse((node) => {
    if (node instanceof Mesh) {
      node.castShadow = true;
    }
  });
  return group;
}

const library = (make: () => Group): ModelLibrary => ({
  load: async () => make(),
  instantiate: async () => make(),
  dispose: () => undefined,
});

/** Lowest point of an actor's model, in world units. */
function baseHeight(actor: Awaited<ReturnType<typeof createVehicleActor>>): number {
  actor.object.updateMatrixWorld(true);
  return new Box3().setFromObject(actor.object).min.y;
}

describe('createVehicleActor', () => {
  it('seats the model on the asphalt, whatever frame the kit authored it in', async () => {
    const standing = await createVehicleActor(
      library(standingModel),
      'car.glb',
      createVehicleMotor(),
    );
    const hanging = await createVehicleActor(
      library(hangingModel),
      'car.glb',
      createVehicleMotor(),
    );

    expect(baseHeight(standing)).toBeCloseTo(ROAD_SURFACE_HEIGHT, 6);
    // A model hanging 1.25 units below its origin gets lifted, not buried.
    expect(baseHeight(hanging)).toBeCloseTo(ROAD_SURFACE_HEIGHT, 6);
  });

  it('can keep the hero model out of the shadow-map pass', async () => {
    const actor = await createVehicleActor(
      library(shadowCastingModel),
      'car.glb',
      createVehicleMotor(),
      { castsShadow: false },
    );

    actor.object.traverse((node) => {
      if (node instanceof Mesh) {
        expect(node.castShadow).toBe(false);
      }
    });
  });

  it('turns the kit’s rear-facing model around to face the car’s nose', async () => {
    const actor = await createVehicleActor(
      library(standingModel),
      'car.glb',
      createVehicleMotor(),
    );

    expect(actor.object.children[0]?.rotation.y).toBeCloseTo(MODEL_FACING_YAW, 10);
  });

  it('starts where the car already is', async () => {
    const motor = createVehicleMotor({ position: { x: 2, z: -1 }, heading: Math.PI / 2 });
    const actor = await createVehicleActor(library(standingModel), 'car.glb', motor);

    expect(actor.object.position.x).toBeCloseTo(2, 10);
    expect(actor.object.position.z).toBeCloseTo(-1, 10);
    expect(actor.object.rotation.y).toBeCloseTo(Math.PI / 2, 10);
  });

  it('squashes flat while the car is bouncing, and stands straight again after', async () => {
    const wall: Obstacle = {
      id: 'wall',
      solid: true,
      shape: { kind: 'box', centre: { x: 1.5, z: 0 }, halfX: 0.43, halfZ: 0.43 },
    };
    const motor = createVehicleMotor({ heading: Math.PI / 2, obstacles: [wall] });
    const actor = await createVehicleActor(library(standingModel), 'car.glb', motor);
    const model = actor.object.children[0];
    expect(model).toBeDefined();
    motor.setPath({ waypoints: [], destination: { x: 5, z: 0 } });

    const step = 1 / 120;
    for (let frame = 0; frame < 600 && !motor.isBouncing(); frame++) {
      motor.update(step);
      actor.sync();
    }
    expect(motor.isBouncing()).toBe(true);

    // Half a recoil in is the peak of the squash.
    for (let frame = 0; frame < 24; frame++) {
      motor.update(step);
      actor.sync();
    }
    expect(model?.scale.y).toBeCloseTo(1 - IMPACT_SQUASH, 2);
    // Flattening spreads the toy sideways, so it reads as squashed cardboard
    // rather than as a shrinking car.
    expect(model?.scale.x).toBeGreaterThan(1);
    expect(model?.scale.z).toBeGreaterThan(1);

    for (let frame = 0; frame < 600 && motor.isBouncing(); frame++) {
      motor.update(step);
      actor.sync();
    }
    actor.sync();

    expect(motor.bounceProgress()).toBeUndefined();
    expect(model?.scale.y).toBeCloseTo(1, 6);
    expect(model?.scale.x).toBeCloseTo(1, 6);
  });

  it('gives paint, glass, tires and hubs their own finishes without mutating the template', async () => {
    const templateMaterial = new MeshLambertMaterial({ color: 0xcc3322 });
    const model = new Group();
    for (const name of [
      'body',
      'wheel-front-left',
      'wheel-back-right',
      'cab-window-left',
      'grill',
    ]) {
      const part = new Mesh(new BoxGeometry(0.5, 0.5, 0.9), templateMaterial);
      part.name = name;
      model.add(part);
    }
    const actor = await createVehicleActor(
      library(() => model.clone(true)),
      'car.glb',
      createVehicleMotor(),
    );

    const finishOf = (name: string): MeshStandardMaterial => {
      const mesh = actor.object.getObjectByName(name) as Mesh | undefined;
      expect(mesh, name).toBeInstanceOf(Mesh);
      const material = mesh?.material as MeshStandardMaterial;
      expect(material).toBeInstanceOf(MeshStandardMaterial);
      expect(material).not.toBe(templateMaterial);
      return material;
    };

    expect(finishOf('body').roughness).toBeCloseTo(VEHICLE_PAINT_ROUGHNESS);
    expect(finishOf('wheel-front-left').roughness).toBeCloseTo(VEHICLE_TIRE_ROUGHNESS);
    expect(finishOf('wheel-back-right').roughness).toBeCloseTo(VEHICLE_TIRE_ROUGHNESS);
    expect(finishOf('cab-window-left').roughness).toBeCloseTo(VEHICLE_GLASS_ROUGHNESS);
    expect(finishOf('grill').roughness).toBeCloseTo(VEHICLE_DETAIL_ROUGHNESS);
    expect(VEHICLE_GLASS_ROUGHNESS).toBeLessThan(VEHICLE_PAINT_ROUGHNESS);
    expect(VEHICLE_PAINT_ROUGHNESS).toBeLessThan(VEHICLE_TIRE_ROUGHNESS);
    expect(VEHICLE_HUB_ROUGHNESS).toBeLessThan(VEHICLE_TIRE_ROUGHNESS);

    // Fidelity Pass 2 Phase 3 vehicle finish enrichment (FR-4): glossier
    // candy paint with a pearlescent sheen, crisper glass, satin detail —
    // finish only, so fit, seating and silhouettes are unchanged.
    expect(VEHICLE_PAINT_ROUGHNESS).toBeLessThanOrEqual(0.34);
    expect(VEHICLE_GLASS_ROUGHNESS).toBeLessThanOrEqual(0.12);
    expect(VEHICLE_DETAIL_ROUGHNESS).toBeLessThanOrEqual(0.5);
    expect(finishOf('body').metalness).toBeGreaterThanOrEqual(0.1);

    // One shared template material still yields one clone per finish, and the
    // template itself keeps its own type and colour: enrichment is per actor.
    expect(finishOf('body')).not.toBe(finishOf('wheel-front-left'));
    expect(finishOf('wheel-front-left')).toBe(finishOf('wheel-back-right'));
    expect(templateMaterial).toBeInstanceOf(MeshLambertMaterial);
    expect(templateMaterial.color.getHex()).toBe(0xcc3322);
  });

  it('keeps a standard template’s map while changing only its finish', async () => {
    const map = new DataTexture(new Uint8Array([255, 0, 0, 255]), 1, 1);
    const templateMaterial = new MeshStandardMaterial({
      color: 0x889988,
      map,
      roughness: 0.9,
    });
    const model = new Group();
    const mesh = new Mesh(new BoxGeometry(0.5, 0.5, 0.9), templateMaterial);
    mesh.name = 'body';
    model.add(mesh);
    const actor = await createVehicleActor(
      library(() => model.clone(true)),
      'car.glb',
      createVehicleMotor(),
    );

    const enriched = actor.object.getObjectByName('body') as Mesh | undefined;
    const material = enriched?.material as MeshStandardMaterial;
    expect(material).toBeInstanceOf(MeshStandardMaterial);
    expect(material.map).toBe(map);
    expect(material.roughness).toBeCloseTo(VEHICLE_PAINT_ROUGHNESS);
    expect(templateMaterial.roughness).toBeCloseTo(0.9);
    expect(material).not.toBe(templateMaterial);
  });

  it('frees the enriched clones on dispose, leaving the template alone', async () => {
    const templateMaterial = new MeshLambertMaterial({ color: 0xcc3322 });
    const model = new Group();
    const mesh = new Mesh(new BoxGeometry(0.5, 0.5, 0.9), templateMaterial);
    mesh.name = 'body';
    model.add(mesh);
    const actor = await createVehicleActor(
      library(() => model.clone(true)),
      'car.glb',
      createVehicleMotor(),
    );
    const enriched = (actor.object.getObjectByName('body') as Mesh)
      .material as MeshStandardMaterial;
    const enrichedSpy = vi.spyOn(enriched, 'dispose');
    const templateSpy = vi.spyOn(templateMaterial, 'dispose');

    actor.dispose?.();

    expect(enrichedSpy).toHaveBeenCalledTimes(1);
    expect(templateSpy).not.toHaveBeenCalled();
    vi.restoreAllMocks();
  });

  it('follows the car as it drives', async () => {
    const motor = createVehicleMotor({ position: { x: 0, z: 0 }, heading: Math.PI / 2 });
    const actor = await createVehicleActor(library(standingModel), 'car.glb', motor);
    motor.setPath({ waypoints: [], destination: { x: 2, z: 0 } });

    for (const _frame of Array.from({ length: 30 })) {
      motor.update(1 / 60);
    }
    actor.sync();

    expect(actor.object.position.x).toBeCloseTo(motor.position.x, 10);
    expect(actor.object.position.z).toBeCloseTo(motor.position.z, 10);
    expect(actor.object.rotation.y).toBeCloseTo(motor.heading(), 10);
    expect(actor.object.position.x).toBeGreaterThan(0);
  });
});
