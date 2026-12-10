/**
 * The smiling sun that comes out when a fire is out.
 *
 * The spec's resolution is "confetti + a smiling sun": the confetti is a party
 * trick the car did, and the sun is the town itself being pleased. It rises
 * over the house that was burning, turns gently, and fades before a child can
 * get bored of it.
 *
 * Same shape as the rest of the feedback layer: the pop, the fade and the turn
 * are pure functions with tests, and the meshes (a disc, eight rays and a face)
 * hang off them. It faces the camera so the smile reads from any angle.
 */

import {
  CircleGeometry,
  ConeGeometry,
  Group,
  Mesh,
  MeshBasicMaterial,
  type Object3D,
  RingGeometry,
} from 'three';
import type { Vec2 } from '../town/townTypes';

/** How long the sun is up before the town goes back to normal. */
export const SUN_SECONDS = 2.2;

/** How high above the lot it rises, so it is never lost behind a roof. */
export const SUN_HEIGHT = 2.6;

export const SUN_COLOR = 0xffd34b;

export const SUN_FACE_COLOR = 0x4a3a1a;

/** The cream heart inside the gold disc. */
export const SUN_INNER_COLOR = 0xfff1c9;

/** The deeper amber every second ray is painted in, so the rays alternate. */
export const SUN_RAY_ACCENT_COLOR = 0xff9f2e;

export const SUN_RAY_COUNT = 8;

/** Radians per second of gentle turn. */
export const SUN_SPIN_RATE = 0.6;

/** How far the arrival overshoots, as a scale bump at mid-grow. */
export const SUN_OVERSHOOT = 0.08;

/**
 * Calm-motion shares (FR-5): the celebration sun still rises, holds and
 * fades on the same `SUN_SECONDS` schedule; it simply pops less, turns
 * slower and glows softer while it is up.
 */
export const CALM_SUN_OVERSHOOT = 0.02;
export const CALM_SUN_OPACITY_SHARE = 0.6;
export const CALM_SUN_TURN_SHARE = 0.3;

function clamp(value: number, low: number, high: number): number {
  return Math.min(Math.max(value, low), high);
}

export interface SunFrame {
  readonly scale: number;
  readonly opacity: number;
  readonly turn: number;
  readonly finished: boolean;
}

/** The sun's pop, fade and turn at a moment in its life. */
export function sunFrame(elapsedSeconds: number, calm = false): SunFrame {
  const progress = clamp(elapsedSeconds / SUN_SECONDS, 0, 1);

  // Rises quickly, overshoots a touch as it arrives, then holds; fades over the
  // last quarter rather than snapping off.
  const grow = clamp(progress / 0.25, 0, 1);
  const overshoot =
    Math.sin(grow * Math.PI) * (calm ? CALM_SUN_OVERSHOOT : SUN_OVERSHOOT);
  const fade = progress > 0.75 ? 1 - (progress - 0.75) / 0.25 : 1;

  return {
    scale: 1 + overshoot - 0.5 * (1 - grow) ** 3,
    opacity: clamp(fade, 0, 1) * (calm ? CALM_SUN_OPACITY_SHARE : 1),
    turn: progress * SUN_SECONDS * SUN_SPIN_RATE * (calm ? CALM_SUN_TURN_SHARE : 1),
    finished: progress >= 1,
  };
}

/**
 * The slice of a camera the sun needs to face the player. Three's `Object3D`
 * quaternion satisfies it structurally, so this module stays free of three's
 * camera type.
 */
export interface SunFacing {
  readonly quaternion: {
    readonly x: number;
    readonly y: number;
    readonly z: number;
    readonly w: number;
  };
}

export interface SunFx {
  readonly object: Object3D;
  /** Brings the sun out over a lot. */
  show(point: Vec2): void;
  hide(): void;
  isShowing(): boolean;
  /** `facing` keeps the face turned to the player; anything with a quaternion. */
  update(deltaSeconds: number, facing?: SunFacing): void;
  /** Calm motion: a softer, slower celebration — same rise/fade schedule. */
  setCalm(calm: boolean): void;
}

export function createSunFx(): SunFx {
  const object = new Group();
  object.name = 'sunFx';

  const discMaterial = new MeshBasicMaterial({
    color: SUN_COLOR,
    transparent: true,
  });
  const innerMaterial = new MeshBasicMaterial({
    color: SUN_INNER_COLOR,
    transparent: true,
  });
  const rayAccentMaterial = new MeshBasicMaterial({
    color: SUN_RAY_ACCENT_COLOR,
    transparent: true,
  });
  const faceMaterial = new MeshBasicMaterial({
    color: SUN_FACE_COLOR,
    transparent: true,
  });

  const disc = new Mesh(new CircleGeometry(1, 24), discMaterial);
  disc.name = 'sunDisc';
  object.add(disc);

  // The cream heart sits just in front of the gold disc and behind the
  // face, so the smile keeps its contrast while the disc gains a centre.
  const innerDisc = new Mesh(new CircleGeometry(0.78, 24), innerMaterial);
  innerDisc.name = 'sunDiscInner';
  innerDisc.position.z = 0.01;
  disc.add(innerDisc);

  const rayGeometry = new ConeGeometry(0.14, 0.42, 3);
  for (let index = 0; index < SUN_RAY_COUNT; index += 1) {
    const angle = (index / SUN_RAY_COUNT) * Math.PI * 2;
    const ray = new Mesh(rayGeometry, index % 2 === 0 ? discMaterial : rayAccentMaterial);
    ray.name = `sunRay-${index}`;
    ray.position.set(Math.cos(angle) * 1.28, Math.sin(angle) * 1.28, 0);
    ray.rotation.z = angle - Math.PI / 2;
    object.add(ray);
  }

  // The face sits just in front of the disc so it never z-fights with it.
  for (const [index, x] of [-0.3, 0.3].entries()) {
    const eye = new Mesh(new CircleGeometry(0.12, 12), faceMaterial);
    eye.name = `sunEye-${index}`;
    eye.position.set(x, 0.24, 0.02);
    object.add(eye);
  }
  const smile = new Mesh(
    new RingGeometry(0.34, 0.46, 16, 1, Math.PI * 1.15, Math.PI * 0.7),
    faceMaterial,
  );
  smile.name = 'sunSmile';
  smile.position.set(0, 0.02, 0.02);
  object.add(smile);

  object.visible = false;

  let elapsed = 0;
  let showing = false;
  let calmMotion = false;

  return {
    object,

    show: (point) => {
      object.position.set(point.x, SUN_HEIGHT, point.z);
      elapsed = 0;
      showing = true;
      object.visible = true;
      object.scale.setScalar(sunFrame(0, calmMotion).scale);
    },

    hide: () => {
      showing = false;
      object.visible = false;
    },

    isShowing: () => showing,

    update: (deltaSeconds, facing) => {
      if (!showing) {
        return;
      }

      elapsed += Math.max(deltaSeconds, 0);
      const frame = sunFrame(elapsed, calmMotion);
      // The turn accumulates on the group's own axis, so the smile sweeps
      // rather than wobbling back and forth.
      object.rotation.z = frame.turn;
      object.scale.setScalar(frame.scale);
      discMaterial.opacity = frame.opacity;
      innerMaterial.opacity = frame.opacity;
      rayAccentMaterial.opacity = frame.opacity;
      faceMaterial.opacity = frame.opacity;

      if (facing !== undefined) {
        // Face the player, keeping the sun's own turn.
        const { x, y, z, w } = facing.quaternion;
        object.quaternion.set(x, y, z, w);
        object.rotateZ(frame.turn);
      }

      if (frame.finished) {
        showing = false;
        object.visible = false;
      }
    },

    setCalm: (calm) => {
      calmMotion = calm;
    },
  };
}
