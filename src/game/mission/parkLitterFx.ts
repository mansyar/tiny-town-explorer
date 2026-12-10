/**
 * What the park's litter looks like (FR1): two small primitive builds — a
 * tied bag and a crumpled sheet of paper — in the props' lit material family,
 * flat colours chosen to stay readable at 48 px on a tablet.
 *
 * Each factory returns a group whose origin sits at the ground plane, so a
 * piece drops flush wherever `spawnParkLitter` placed it and the idle bounce
 * (Phase 5) can bob it from its own base. Named meshes, no textures: the
 * whole point of primitives is that they cost nothing and never 404.
 *
 * The primitives are scene/visual code — manual-verify per the workflow's
 * Guiding Principle. The disposal contract (FR7) is the one logic-bearing rule
 * in here, and it is red/green in `parkLitterFx.test.ts`.
 */

import {
  type BufferGeometry,
  ConeGeometry,
  Group,
  IcosahedronGeometry,
  type Material,
  Mesh,
  MeshStandardMaterial,
  SphereGeometry,
  TorusGeometry,
} from 'three';
import type { LitterPiece } from './parkLitter';

/** Lifted just above the grass so a piece never z-fights its tile. */
export const LITTER_SURFACE_HEIGHT = 0.02;

/** Roughly a fifth of a tile: a clear target without cluttering the park. */
export const LITTER_SIZE = 0.22;

/** The darker blue-grey the bag's tie band and knot are painted in. */
export const LITTER_TIE_COLOR = 0xb9cdd6;

/** A tied carrier bag: pale, slumped, with a pinched knot on top. */
export function createTiedBag(): Group {
  const group = new Group();
  group.name = 'parkTiedBag';

  // FP2-P4 finish polish: a slight plastic sheen on the bag so it reads as a
  // bag rather than paper, and a satin tie band that catches the light.
  const material = new MeshStandardMaterial({
    color: 0xe8eef2,
    roughness: 0.55,
    metalness: 0,
  });
  const tieMaterial = new MeshStandardMaterial({
    color: LITTER_TIE_COLOR,
    roughness: 0.45,
    metalness: 0,
  });

  const body = new Mesh(new SphereGeometry(0.1, 8, 6), material);
  body.name = 'parkTiedBag-body';
  body.scale.set(1, 0.75, 0.9);
  body.position.y = 0.075;
  group.add(body);

  const knot = new Mesh(new ConeGeometry(0.03, 0.05, 5), tieMaterial);
  knot.name = 'parkTiedBag-knot';
  knot.position.y = 0.16;
  group.add(knot);

  // The tightened tie band under the knot, in the same darker tone: the
  // two-tone pinch is what reads as "tied bag" rather than "pale blob".
  const tie = new Mesh(new TorusGeometry(0.045, 0.016, 6, 12), tieMaterial);
  tie.name = 'parkTiedBag-tie';
  tie.rotation.x = Math.PI / 2;
  tie.position.y = 0.14;
  group.add(tie);

  return group;
}

/** A crumpled sheet: flat-shaded facets so it catches light like scrunched paper. */
export function createCrumpledPaper(): Group {
  const group = new Group();
  group.name = 'parkCrumpledPaper';

  const material = new MeshStandardMaterial({
    color: 0xf4e9c8,
    flatShading: true,
    // FP2-P4: fully matte crumple, the foil to the bag's sheen.
    roughness: 0.9,
    metalness: 0,
  });

  const wad = new Mesh(new IcosahedronGeometry(0.1, 0), material);
  wad.name = 'parkCrumpledPaper-wad';
  wad.scale.set(1, 0.55, 0.9);
  wad.position.y = 0.055;
  wad.rotation.set(0.3, 0.7, 0.1);
  group.add(wad);

  return group;
}

/** Seconds per idle bounce — slow enough to read as waiting, not jumping. */
const FIELD_BOUNCE_SECONDS = 1.1;
/** How far a bounce lifts a piece, in world units. */
const FIELD_BOUNCE_HEIGHT = 0.045;

/**
 * Calm-motion share of the bounce height (FR-5): pieces still bob on the
 * same period — the rhythm a child scans by is untouched — they simply
 * lift less far.
 */
export const CALM_LITTER_BOUNCE_SHARE = 0.3;

/** One laid-out piece of litter: a mesh bobbing on its own phase. */
interface FieldEntry {
  readonly node: Group;
  readonly base: number;
  readonly phase: number;
}

/**
 * The whole field as one scene object (FR1's pieces "bounce gently"): pieces
 * sit at their `spawnParkLitter` positions, each bobs on a staggered phase,
 * and a collected piece simply leaves. `main.ts` owns *when* it is built.
 */
export interface LitterField {
  readonly object: Group;
  /** A piece was collected: it stops bouncing and leaves the show. */
  remove(id: string): void;
  /** Advances every remaining piece's bounce. */
  update(deltaSeconds: number): void;
  /** Calm motion: the same gentle bob, lifted a third as far. */
  setCalm(calm: boolean): void;
  /**
   * Releases every geometry and material the field allocated (FR7). The field
   * is rebuilt each round, so without this what it left behind stays on the
   * GPU for the rest of the session.
   */
  dispose(): void;
}

export function createLitterField(pieces: readonly LitterPiece[]): LitterField {
  const object = new Group();
  object.name = 'parkLitterField';

  // What this field put on the GPU, claimed as each piece is built so the
  // teardown can free all of it — including a piece `remove()` already took
  // out of the bounce set. A tied bag shares one material across its two
  // meshes, so the claim is per resource, not per mesh.
  const ownedGeometries = new Set<BufferGeometry>();
  const ownedMaterials = new Set<Material>();

  const active = new Map<string, FieldEntry>();
  pieces.forEach((piece, index) => {
    const node = index % 2 === 0 ? createTiedBag() : createCrumpledPaper();
    node.position.set(piece.position.x, LITTER_SURFACE_HEIGHT, piece.position.z);
    node.traverse((child) => {
      if (!(child instanceof Mesh)) {
        return;
      }
      ownedGeometries.add(child.geometry);
      for (const material of Array.isArray(child.material)
        ? child.material
        : [child.material]) {
        ownedMaterials.add(material);
      }
    });
    object.add(node);
    active.set(piece.id, {
      node,
      base: LITTER_SURFACE_HEIGHT,
      phase: (index / Math.max(1, pieces.length)) * FIELD_BOUNCE_SECONDS,
    });
  });

  let seconds = 0;
  let calmMotion = false;
  return {
    object,

    remove(id): void {
      const entry = active.get(id);
      if (entry === undefined) {
        return;
      }
      entry.node.visible = false;
      active.delete(id);
    },

    update(deltaSeconds): void {
      seconds += Math.max(0, deltaSeconds);
      const height = FIELD_BOUNCE_HEIGHT * (calmMotion ? CALM_LITTER_BOUNCE_SHARE : 1);
      for (const entry of active.values()) {
        const cycle =
          ((seconds + entry.phase) % FIELD_BOUNCE_SECONDS) / FIELD_BOUNCE_SECONDS;
        // Half-cosine: always back at the surface each cycle, never drifting.
        entry.node.position.y =
          entry.base + height * (0.5 - 0.5 * Math.cos(cycle * Math.PI * 2));
      }
    },

    setCalm(calm): void {
      calmMotion = calm;
    },

    dispose(): void {
      // Every allocation the field made, freed once each — and the bounce set
      // cleared, so nothing of a disposed field keeps animating (FR7).
      for (const geometry of ownedGeometries) {
        geometry.dispose();
      }
      for (const material of ownedMaterials) {
        material.dispose();
      }
      ownedGeometries.clear();
      ownedMaterials.clear();
      active.clear();
    },
  };
}
