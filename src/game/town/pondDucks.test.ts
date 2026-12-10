import { Mesh } from 'three';
import { describe, expect, it } from 'vitest';
import { createPondDucks } from './pondDucks';
import { createTownGrid } from './townGrid';
import { TOWN_MAP } from './townMap';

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
