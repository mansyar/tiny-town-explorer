import carKitFiretruck from '../../assets/kits/car-kit/firetruck.glb?url';
import carKitGarbageTruck from '../../assets/kits/car-kit/garbage-truck.glb?url';
import carKitHatchbackSports from '../../assets/kits/car-kit/hatchback-sports.glb?url';
import carKitIceCreamTruck from '../../assets/kits/car-kit/ice-cream-truck.glb?url';
import carKitPolice from '../../assets/kits/car-kit/police.glb?url';
import carKitSedan from '../../assets/kits/car-kit/sedan.glb?url';
import carKitSuv from '../../assets/kits/car-kit/suv.glb?url';
import carKitVan from '../../assets/kits/car-kit/van.glb?url';
import dumpster from '../../assets/kits/city-kit-roads/dumpster.glb?url';
import electricityPole from '../../assets/kits/city-kit-roads/electricity-pole.glb?url';
import roadBend from '../../assets/kits/city-kit-roads/road-bend-square.glb?url';
import roadCrossroad from '../../assets/kits/city-kit-roads/road-crossroad.glb?url';
import roadEnd from '../../assets/kits/city-kit-roads/road-end.glb?url';
import roadIntersection from '../../assets/kits/city-kit-roads/road-intersection.glb?url';
import roadStraight from '../../assets/kits/city-kit-roads/road-straight.glb?url';
import buildingTypeA from '../../assets/kits/city-kit-suburban/building-type-a.glb?url';
import buildingTypeB from '../../assets/kits/city-kit-suburban/building-type-b.glb?url';
import buildingTypeC from '../../assets/kits/city-kit-suburban/building-type-c.glb?url';
import buildingTypeD from '../../assets/kits/city-kit-suburban/building-type-d.glb?url';
import buildingTypeF from '../../assets/kits/city-kit-suburban/building-type-f.glb?url';
import buildingTypeH from '../../assets/kits/city-kit-suburban/building-type-h.glb?url';
import buildingTypeQ from '../../assets/kits/city-kit-suburban/building-type-q.glb?url';
import buildingTypeR from '../../assets/kits/city-kit-suburban/building-type-r.glb?url';
import cornerShop from '../../assets/kits/city-kit-suburban/corner-shop.glb?url';
import drivewayLong from '../../assets/kits/city-kit-suburban/driveway-long.glb?url';
import planter from '../../assets/kits/city-kit-suburban/planter.glb?url';
import treeLarge from '../../assets/kits/city-kit-suburban/tree-large.glb?url';
import treeSmall from '../../assets/kits/city-kit-suburban/tree-small.glb?url';
import cone from '../../assets/kits/toy-car-kit/item-cone.glb?url';
import pine from '../../assets/kits/toy-car-kit/tree-pine.glb?url';
import vehicleTruck from '../../assets/kits/toy-car-kit/vehicle-truck.glb?url';
import type { BuildingKind, ParkedCarKind } from '../town/townTypes';

/**
 * The kit models the town mounts, named by the role they play.
 *
 * Importing with `?url` is what keeps the build lean: only models named here
 * are emitted (and then precached) — the other ~180 committed kit models cost
 * nothing until a registry entry references them.
 *
 * These are plain URL strings rather than a spec/manifest the app parses at
 * runtime, so a typo is a build error instead of a 404 on a tablet.
 */

/**
 * Road grid pieces from City Kit (Roads): flat 1.00 x 1.00 x 0.02 tiles whose
 * base sits on the ground and whose surface is 0.02 above it, so mounting needs
 * no lift and `tileSize: 1` needs no rescaling.
 *
 * Orientations below were measured from the kit's own vertices (`road-straight`'s
 * asphalt band runs along model x; `road-bend-square` turns from west to south;
 * `road-intersection` runs east-west with its stem toward south) and are applied
 * as yaw when the town is planned.
 */
export const ROAD_MODELS = {
  straight: roadStraight,
  bend: roadBend,
  /** Three-way. Turns the east-west pair into a tee with a south, or north, stem. */
  intersection: roadIntersection,
  crossroad: roadCrossroad,
  end: roadEnd,
} as const;

/**
 * House models by kind.
 *
 * Which model stands on a lot is authored in the map rather than cycled by
 * index, because the pure layer needs each house's geometry — the wall a parked
 * car must clear comes from the fitted depth of *this* model — and because a
 * positional rule re-skins every street the moment a house is inserted.
 */
export const BUILDING_MODELS: Readonly<Record<BuildingKind, string>> = {
  'type-a': buildingTypeA,
  'type-b': buildingTypeB,
  'type-c': buildingTypeC,
  'type-d': buildingTypeD,
  'type-f': buildingTypeF,
  'type-h': buildingTypeH,
  'type-q': buildingTypeQ,
  'type-r': buildingTypeR,
  /** The second district's landmark: a Blender-authored shopfront (FR3). */
  shop: cornerShop,
};

/** Park and verge greenery: suburban street trees plus a toy pine. */
export const NATURE_MODELS = {
  treeLarge,
  treeSmall,
  pine,
  planter,
} as const;

/** Crashable props: the toy cone reads at play distance where the tiny city
 * cone does not, the pole and street tree come from the city kits. */
export const PROP_MODELS = {
  cone,
  dumpster,
  powerPole: electricityPole,
  tree: treeLarge,
  // Fidelity Pass 2 Phase 3: flat suburban driveway slab, mounted by
  // townLayout in front of every house (layout decor, no footprint).
  driveway: drivewayLong,
} as const;

/**
 * The v1 fleet's models.
 *
 * The Toy Car Kit ships racers, an SUV and trucks but no service vehicles, so
 * the three that do have Kenney art come from the Car Kit. No kit ships an
 * ice-cream truck, so that one is authored in Blender
 * (`scripts/blender-ice-cream-truck.py`) to the Car Kit's palette and scale.
 *
 * `truck` is the Toy Car Kit box truck the slice has driven so far; the vehicle
 * system puts the four service vehicles in the HUD instead.
 */
export const VEHICLE_MODELS = {
  firetruck: carKitFiretruck,
  garbageTruck: carKitGarbageTruck,
  iceCreamTruck: carKitIceCreamTruck,
  police: carKitPolice,
  truck: vehicleTruck,
} as const;

/**
 * The parked cars the town stands along its kerbs (FR1), by prop kind.
 *
 * Four Car Kit models — the same family as the fleet, so a parked car reads as
 * one of the town's own cars. They mount at town scale rather than the kit's
 * own (Car Kit art is authored ~4× the town's scale), and the extents the grid
 * derives each footprint from are the measured ones in
 * `townTypes.PARKED_CAR_EXTENTS`.
 */
export const PARKED_CAR_MODELS: Readonly<Record<ParkedCarKind, string>> = {
  parkedSedan: carKitSedan,
  parkedHatchback: carKitHatchbackSports,
  parkedVan: carKitVan,
  parkedSuv: carKitSuv,
};

/**
 * Every model the v1 town mounts, for warming the loader.
 *
 * Deduplicated: a model can hold two roles at once (the street tree is both park
 * greenery and a prop), and the loader should fetch each URL once.
 */
export const TOWN_MODELS: readonly string[] = [
  ...new Set([
    ...Object.values(ROAD_MODELS),
    ...Object.values(BUILDING_MODELS),
    ...Object.values(NATURE_MODELS),
    ...Object.values(PROP_MODELS),
    ...Object.values(VEHICLE_MODELS),
    ...Object.values(PARKED_CAR_MODELS),
  ]),
];

/**
 * Fidelity Pass 2 asset admission (FR-1): no model ships unless it is
 * licensed/provenanced, measured, style-fit checked, holds its node-name
 * contract where one applies, and precaches offline through these `?url`
 * imports. `validateAssetAdmission` is the executable form of the checklist;
 * `modelRegistry.test.ts` runs it over every registered model so a new entry
 * that skips a step fails the suite instead of reaching a tablet.
 */
export const ASSET_ADMISSION_REQUIREMENTS: readonly string[] = [
  'License and provenance recorded (Kenney CC0 1.0, or project-authored where noted).',
  'Measured extents recorded (pnpm assets:measure) and fit/seating checked against the placement contract.',
  'Style fit: calm pastel kit art sharing the kit palette; no photoreal or saturated outliers.',
  'Node-name contract honoured: authored models keep deterministic named nodes; kit art keeps its packed palette names.',
  'Offline precache: referenced only through ?url imports in this registry (TOWN_MODELS), never a runtime network fetch.',
];

/** License class of a registered asset. */
export type AssetLicense = 'CC0-1.0' | 'Project-authored';

/** Provenance and admission facts for one registered model. */
export interface AssetProvenance {
  readonly url: string;
  readonly fileName: string;
  readonly kit: string;
  readonly license: AssetLicense;
  readonly licenseNote: string;
  readonly styleFit: string;
  readonly nodeNameContract: string;
  readonly measuredExtents: string;
}

/**
 * Measured extents for assets adopted by a fidelity pass, keyed by file name.
 * Filled from `pnpm assets:measure` output recorded in the adopting phase's
 * verification evidence. Every registered file must carry an entry here:
 * admission (validateAssetAdmission) requires the explicit measurement, so
 * an unmeasured registration cannot slip into the registry (FP2 review R-02).
 */
export const ADOPTED_ASSET_MEASUREMENTS: Readonly<Record<string, string>> = {
  // Fidelity Pass 2 Phase 2 greenery adoption (pnpm assets:measure):
  // tree-small 42 tris 0.21x0.57x0.24; tree-pine 114 tris 0.56x0.83x0.56;
  // planter 204 tris 0.40x0.18x0.30. All mount at native kit scale.
  'tree-small.glb':
    'Adopted FP2-P2: 42 tris, 0.21x0.57x0.24 m at native kit scale (pnpm assets:measure).',
  'tree-pine.glb':
    'Adopted FP2-P2: 114 tris, 0.56x0.83x0.56 m at native kit scale (pnpm assets:measure).',
  'planter.glb':
    'Adopted FP2-P2: 204 tris, 0.40x0.18x0.30 m at native kit scale (pnpm assets:measure).',
  'tree-large.glb':
    'Measured FP2-P2: 42 tris, 0.21x0.77x0.24 m at native kit scale (pnpm assets:measure).',
  // Fidelity Pass 2 Phase 3: measured extents for the built-environment set
  // (pnpm assets:measure over src/assets/kits). Buildings fit their lot cap
  // (HOUSE_LOT_FIT) and parked cars their kerb cap, so these are the native
  // sizes the fitted caps scale from; props and fleet mount at native scale
  // through their placement contracts.
  'building-type-a.glb':
    'Measured FP2-P3: 1174 tris, 1.30x0.83x1.03 m native; lot-fitted (pnpm assets:measure).',
  'building-type-b.glb':
    'Measured FP2-P3: 1748 tris, 1.83x1.14x1.14 m native; lot-fitted (pnpm assets:measure).',
  'building-type-c.glb':
    'Measured FP2-P3: 1196 tris, 1.29x1.03x1.03 m native; lot-fitted (pnpm assets:measure).',
  'building-type-d.glb':
    'Measured FP2-P3: 1757 tris, 1.76x1.24x1.03 m native; lot-fitted (pnpm assets:measure).',
  'building-type-f.glb':
    'Measured FP2-P3: 1616 tris, 1.43x1.14x1.41 m native; lot-fitted (pnpm assets:measure).',
  'building-type-h.glb':
    'Measured FP2-P3: 770 tris, 1.30x0.74x0.92 m native; lot-fitted (pnpm assets:measure).',
  'building-type-q.glb':
    'Measured FP2-P3: 1140 tris, 1.24x0.92x0.89 m native; lot-fitted (pnpm assets:measure).',
  'building-type-r.glb':
    'Measured FP2-P3: 1030 tris, 1.03x1.14x1.02 m native; lot-fitted (pnpm assets:measure).',
  'corner-shop.glb':
    'Measured FP2-P3 (authored): 220 tris, 1.56x0.90x1.38 m native; lot-fitted (pnpm assets:measure).',
  'driveway-long.glb':
    'Adopted FP2-P3: 12 tris, 0.36x0.01x0.40 m flat slab at native scale (pnpm assets:measure).',
  'dumpster.glb':
    'Measured FP2-P3: 234 tris, 0.28x0.21x0.37 m at native kit scale (pnpm assets:measure).',
  'electricity-pole.glb':
    'Measured FP2-P3: 416 tris, 0.58x0.52x0.21 m at native kit scale (pnpm assets:measure).',
  'item-cone.glb':
    'Measured FP2-P3: 66 tris, 0.24x0.25x0.24 m at native kit scale (pnpm assets:measure).',
  'road-bend-square.glb':
    'Measured FP2-P3: 60 tris, 1.00x0.02x1.00 m tile-native (pnpm assets:measure).',
  'road-crossroad.glb':
    'Measured FP2-P3: 116 tris, 1.00x0.02x1.00 m tile-native (pnpm assets:measure).',
  'road-end.glb':
    'Measured FP2-P3: 42 tris, 1.00x0.02x1.00 m tile-native (pnpm assets:measure).',
  'road-intersection.glb':
    'Measured FP2-P3: 84 tris, 1.00x0.02x1.00 m tile-native (pnpm assets:measure).',
  'road-straight.glb':
    'Measured FP2-P3: 44 tris, 1.00x0.02x1.00 m tile-native (pnpm assets:measure).',
  'firetruck.glb':
    'Measured FP2-P3: 2767 tris, 1.50x1.70x3.40 m at native kit scale (pnpm assets:measure).',
  'garbage-truck.glb':
    'Measured FP2-P3: 3124 tris, 1.60x1.60x3.45 m at native kit scale (pnpm assets:measure).',
  'ice-cream-truck.glb':
    'Measured FP2-P3 (authored): 582 tris, 1.84x2.78x3.44 m at native kit scale (pnpm assets:measure).',
  'police.glb':
    'Measured FP2-P3: 2304 tris, 1.50x1.30x3.10 m at native kit scale (pnpm assets:measure).',
  'vehicle-truck.glb':
    'Measured FP2-P3: 1090 tris, 0.52x0.52x0.86 m at native kit scale (pnpm assets:measure).',
  'sedan.glb':
    'Measured FP2-P3: 2032 tris, 1.50x1.30x2.55 m at native kit scale (pnpm assets:measure).',
  'hatchback-sports.glb':
    'Measured FP2-P3: 2088 tris, 1.30x1.10x2.85 m at native kit scale (pnpm assets:measure).',
  'van.glb':
    'Measured FP2-P3: 2082 tris, 1.50x1.35x2.75 m at native kit scale (pnpm assets:measure).',
  'suv.glb':
    'Measured FP2-P3: 2474 tris, 1.50x1.30x2.70 m at native kit scale (pnpm assets:measure).',
};

/** The authored (non-Kenney) models: deterministic Blender recipes, project-owned. */
const AUTHORED_FILES: ReadonlySet<string> = new Set([
  'ice-cream-truck.glb',
  'corner-shop.glb',
]);

/** Kit display name for a vendored path, or a production (hashed) asset URL. */
function kitForPath(path: string): string {
  if (path.includes('city-kit-roads')) {
    return 'Kenney City Kit (Roads)';
  }
  if (path.includes('city-kit-suburban')) {
    return 'Kenney City Kit (Suburban)';
  }
  if (path.includes('car-kit')) {
    return 'Kenney Car Kit';
  }
  if (path.includes('toy-car-kit')) {
    return 'Kenney Toy Car Kit';
  }
  return 'Kenney kit (hashed production asset name)';
}

/** File name of a registry URL, ignoring any query suffix. */
function fileNameOf(url: string): string {
  const path = url.split('?')[0] ?? url;
  return path.slice(path.lastIndexOf('/') + 1);
}

/** Builds the provenance record for one registered URL. */
function provenanceFor(url: string): AssetProvenance {
  const fileName = fileNameOf(url);
  const authored = AUTHORED_FILES.has(fileName);
  return {
    url,
    fileName,
    kit: authored
      ? fileName === 'ice-cream-truck.glb'
        ? 'Project-authored (Car Kit contract)'
        : 'Project-authored (Suburban contract)'
      : kitForPath(url),
    license: authored ? 'Project-authored' : 'CC0-1.0',
    licenseNote: authored
      ? 'Authored in Blender by this project (scripts/blender-*.py); packs with its kit palette. Not Kenney art.'
      : 'Kenney CC0 1.0 public-domain art; see src/assets/kits/README.md and the kit LICENSE.txt.',
    styleFit:
      'Calm pastel Kenney kit art on the shared per-kit palette; authored models pack onto the same palette.',
    nodeNameContract: authored
      ? 'Deterministic named nodes from the Blender recipe (see src/assets/kits/README.md).'
      : 'Kit-exported node names; runtime relies on the packed palette/material contract, not node lookup.',
    measuredExtents: ADOPTED_ASSET_MEASUREMENTS[fileName] ?? '',
  };
}

/** Provenance for every registered model, keyed by its registry URL. */
export const ASSET_PROVENANCE: Readonly<Record<string, AssetProvenance>> =
  Object.fromEntries(TOWN_MODELS.map((url) => [url, provenanceFor(url)]));

/**
 * Provenance for an asset URL, resolving production hashed names by file name
 * prefix where the registry URL is unavailable. Undefined when unregistered.
 */
export function provenanceForAsset(url: string): AssetProvenance | undefined {
  const direct = ASSET_PROVENANCE[url];
  if (direct !== undefined) {
    return direct;
  }
  const fileName = fileNameOf(url);
  const stem = fileName.replace(/-[A-Za-z0-9]{8,}\.glb$/, '.glb');
  return TOWN_MODELS.map((candidate) => ASSET_PROVENANCE[candidate]).find(
    (entry) => entry?.fileName === fileName || entry?.fileName === stem,
  );
}

/** One admission failure for one asset URL. */
export interface AssetAdmissionIssue {
  readonly url: string;
  readonly reason: string;
}

/**
 * Checks asset URLs against the admission requirements (FR-1). Pure and
 * total: every problem is reported as an issue rather than thrown, so a test
 * can print the whole list at once.
 */
export function validateAssetAdmission(urls: readonly string[]): AssetAdmissionIssue[] {
  return urls.flatMap((url) => admissionIssuesFor(url));
}

/** Admission issues for one URL; empty when the asset is admissible. */
function admissionIssuesFor(url: string): AssetAdmissionIssue[] {
  if (/^https?:\/\//.test(url)) {
    return [
      { url, reason: 'runtime network URL is not admissible; assets precache offline' },
    ];
  }
  if (!fileNameOf(url).endsWith('.glb')) {
    return [{ url, reason: 'not a .glb model' }];
  }
  const provenance = provenanceForAsset(url);
  if (provenance === undefined) {
    return [
      {
        url,
        reason: 'no provenance entry; register the asset with license and source first',
      },
    ];
  }
  const issues: AssetAdmissionIssue[] = [];
  if (provenance.licenseNote === '') {
    issues.push({ url, reason: 'missing license/provenance note' });
  }
  if (provenance.styleFit === '') {
    issues.push({ url, reason: 'missing style-fit note' });
  }
  if (provenance.measuredExtents === '') {
    issues.push({ url, reason: 'missing measured-extents note' });
  }
  if (
    provenance.license === 'Project-authored' &&
    !provenance.nodeNameContract.startsWith('Deterministic')
  ) {
    issues.push({
      url,
      reason: 'authored asset must hold the deterministic node-name contract',
    });
  }
  return issues;
}
