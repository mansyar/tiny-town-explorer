import { existsSync } from 'node:fs';
import { basename, join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { createModelLibrary } from './modelLibrary';
import {
  ADOPTED_ASSET_MEASUREMENTS,
  ASSET_PROVENANCE,
  BUILDING_MODELS,
  NATURE_MODELS,
  PARKED_CAR_MODELS,
  PROP_MODELS,
  provenanceForAsset,
  ROAD_MODELS,
  TOWN_MODELS,
  VEHICLE_MODELS,
  validateAssetAdmission,
} from './modelRegistry';

/**
 * The registry is the only thing that decides which kit models ship, so a typo
 * here surfaces as a runtime 404 on a tablet unless something checks it. This
 * resolves each URL back to the committed file; `?url` imports keep the
 * project-relative path in development, which is enough to catch a bad name.
 */
function resolveVendoredPath(url: string): string {
  const path = url.split('?')[0] ?? url;
  const marker = '/assets/kits/';
  const index = path.indexOf(marker);
  expect(index, `not a vendored kit path: ${url}`).toBeGreaterThanOrEqual(0);
  return join('src', path.slice(index + 1));
}

describe('modelRegistry', () => {
  it('registers models that exist on disk', () => {
    const missing = TOWN_MODELS.filter((url) => !existsSync(resolveVendoredPath(url)));
    expect(missing).toEqual([]);
  });

  it('covers every group exactly once', () => {
    const groups = [
      ...Object.values(ROAD_MODELS),
      ...Object.values(BUILDING_MODELS),
      ...Object.values(NATURE_MODELS),
      ...Object.values(PROP_MODELS),
      ...Object.values(VEHICLE_MODELS),
      ...Object.values(PARKED_CAR_MODELS),
    ];
    expect(new Set(TOWN_MODELS)).toEqual(new Set(groups));
    expect(new Set(TOWN_MODELS).size).toBe(TOWN_MODELS.length);
  });

  it('gives every registry entry a distinct kit model file', () => {
    const names = TOWN_MODELS.map((url) => basename(resolveVendoredPath(url)));
    expect(new Set(names).size).toBe(names.length);
  });

  it('admits every registered model under the Fidelity Pass 2 checklist', () => {
    expect(validateAssetAdmission(TOWN_MODELS)).toEqual([]);
    for (const url of TOWN_MODELS) {
      const provenance = ASSET_PROVENANCE[url];
      expect(provenance, url).toBeDefined();
      expect(provenance?.licenseNote).not.toBe('');
      expect(provenance?.styleFit).toContain('pastel');
      expect(provenance?.measuredExtents).not.toBe('');
      // FP2 review R-02: the measured-extents note must come from an explicit
      // ADOPTED_ASSET_MEASUREMENTS entry, never a synthesized fallback — an
      // unmeasured registration has to fail admission.
      expect(ADOPTED_ASSET_MEASUREMENTS[provenance?.fileName ?? ''], url).toBe(
        provenance?.measuredExtents,
      );
    }
  });

  it('resolves production hashed file names by stem, mixed case included', () => {
    const entry = Object.values(ASSET_PROVENANCE)[0];
    expect(entry).toBeDefined();
    const hashed = (entry?.fileName ?? '').replace('.glb', '-aB12Cd34Ef.glb');
    expect(provenanceForAsset(`/assets/${hashed}`)?.fileName).toBe(entry?.fileName);
  });

  it('records the authored models as project-owned with the node contract', () => {
    const truck = provenanceForAsset(
      TOWN_MODELS.find((url) => url.includes('ice-cream-truck')) ?? '',
    );
    expect(truck?.license).toBe('Project-authored');
    expect(truck?.kit).toContain('Project-authored');
    expect(truck?.nodeNameContract).toContain('Deterministic');
    const shop = provenanceForAsset(
      TOWN_MODELS.find((url) => url.includes('corner-shop')) ?? '',
    );
    expect(shop?.license).toBe('Project-authored');
    expect(shop?.kit).toContain('Project-authored');
  });

  it('rejects unregistered, network, and non-model URLs at admission', () => {
    const issues = validateAssetAdmission([
      'https://example.invalid/model.glb',
      '/assets/kits/car-kit/not-registered.glb',
      '/assets/kits/car-kit/sedan.png',
    ]);
    expect(issues.map((issue) => issue.reason)).toEqual([
      'runtime network URL is not admissible; assets precache offline',
      'no provenance entry; register the asset with license and source first',
      'not a .glb model',
    ]);
  });

  it('library admission gate rejects before fetching and does not cache', async () => {
    let fetches = 0;
    const library = createModelLibrary({
      admissionCheck: (url) => (url.includes('blocked') ? 'test refusal' : undefined),
      source: {
        loadAsync: async () => {
          fetches += 1;
          throw new Error('stub fetch must not run');
        },
      },
    });
    await expect(library.load('/blocked.glb')).rejects.toThrow(/Asset not admitted/);
    await expect(library.load('/blocked.glb')).rejects.toThrow(/test refusal/);
    expect(fetches).toBe(0);
  });
});
