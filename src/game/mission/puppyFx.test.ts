/**
 * The puppy's treatment (FR4 richness, material only): the build keeps its
 * authored silhouette and colours; what changes is the lit material family
 * and a collar with a tag, so the pup reads as somebody's dog at play
 * distance. Geometry positions are unchanged — only materials and the two
 * added details are pinned here.
 */

import { Mesh, MeshStandardMaterial } from 'three';
import { describe, expect, it } from 'vitest';
import { COLLAR_COLOR, createPuppy, TAG_COLOR } from './puppyFx';

describe('the puppy treatment', () => {
  it('wears a red collar with a gold tag', () => {
    const puppy = createPuppy();

    const collar = puppy.getObjectByName('puppy-collar') as Mesh | undefined;
    expect(collar).toBeDefined();
    const collarMaterial = collar?.material as MeshStandardMaterial;
    expect(collarMaterial).toBeInstanceOf(MeshStandardMaterial);
    expect(collarMaterial.color.getHex()).toBe(COLLAR_COLOR);

    const tag = puppy.getObjectByName('puppy-tag') as Mesh | undefined;
    expect(tag).toBeDefined();
    const tagMaterial = tag?.material as MeshStandardMaterial;
    expect(tagMaterial.color.getHex()).toBe(TAG_COLOR);
    expect(TAG_COLOR).not.toBe(COLLAR_COLOR);
  });

  it('builds the whole pup in the lit standard material family', () => {
    const puppy = createPuppy();
    let meshes = 0;
    puppy.traverse((child) => {
      if (child instanceof Mesh) {
        meshes += 1;
        expect(child.material).toBeInstanceOf(MeshStandardMaterial);
      }
    });
    expect(meshes).toBeGreaterThan(0);
  });
});
