import {
  DataTexture,
  LinearFilter,
  LinearMipmapLinearFilter,
  SRGBColorSpace,
} from 'three';
import type { GroundSurface } from './townLayout';

/**
 * Generated ground-tile textures for the town surfaces (Fidelity Pass 2,
 * Phase 2; extracted from `townRenderer.ts` so the surface craft lives in
 * one place). Pure and seeded: two neighbouring tiles still differ via the
 * variant, but every mount of the same tile lays identical texels.
 *
 * Fidelity Pass 2 enrichment over the Pass 1 textures, all at the same
 * 128x128 texel budget and the same seeded determinism:
 *
 * - **Lots** gain warm dirt patches and grass-tuft speckle under the flower
 *   speckle, so empty town lots read as trodden grass rather than flat
 *   panels.
 * - **Park** mowing stripes are softened further (the Pass 1 diamond-quilt
 *   lesson), flowers now grow in small clusters, and a faint clover speckle
 *   breaks up the lawn.
 * - **Pond** gets a wider sandy shore, a two-harmonic ripple, and sparse
 *   sun sparkle texels in the open water.
 *
 * Road tiles keep their kit palette maps (they carry the markings); only
 * the generated `lot`/`park`/`pond` ground quads use these textures.
 */

/** Edge length of one generated ground tile, in texels. */
const GROUND_TEXTURE_SIZE = 128;

/** Deterministic texture variants cycled across tiles of one surface. */
const GROUND_VARIANTS = 4;

const FLOWER_TINTS = [
  [255, 240, 170],
  [255, 255, 255],
  [255, 190, 210],
] as const;

const POND_SHORE = [232, 214, 160] as const;

/** Warm bare-earth tint for the lot dirt patches. */
const LOT_DIRT = [196, 172, 128] as const;

/** FNV-1a hash, for seedable-but-stable names and positions. */
export function hashString(value: string): number {
  let hash = 2166136261;
  for (let index = 0; index < value.length; index++) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function hash2(x: number, y: number, seed: number): number {
  let hash = seed ^ Math.imul(x, 374761393) ^ Math.imul(y, 668265263);
  hash = Math.imul(hash ^ (hash >>> 13), 1274126177);
  return (hash ^ (hash >>> 16)) >>> 0;
}

function mulberry32(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

/** Which of the surface's variants a tile at this position carries. */
export function groundVariantFor(position: {
  readonly x: number;
  readonly z: number;
}): number {
  const gx = Math.round(position.x * 2);
  const gz = Math.round(position.z * 2);
  return hash2(gx, gz, 0x9e3779b9) % GROUND_VARIANTS;
}

interface GroundBlotch {
  readonly x: number;
  readonly y: number;
  readonly radius: number;
  readonly light: number;
}

interface GroundFlower {
  readonly x: number;
  readonly y: number;
  readonly tint: readonly [number, number, number];
}

/** Soft uneven light at one texel from every blotch (gaussian falloff). */
function blotchLightAt(x: number, y: number, blotches: readonly GroundBlotch[]): number {
  let light = 0;
  for (const spot of blotches) {
    const dx = x - spot.x;
    const dy = y - spot.y;
    light +=
      spot.light * Math.exp(-(dx * dx + dy * dy) / ((spot.radius * spot.radius) / 2));
  }
  return light;
}

/**
 * Pond shading for one texel: rippled, deepened water toward the centre,
 * blending to the sandy shore colour as the tile edge approaches. Fidelity
 * Pass 2 widens the shore band (0.7 -> 0.62 edge) and adds a second ripple
 * harmonic so the water reads as moving surface at gameplay scale.
 */
function pondShaded(
  r: number,
  g: number,
  b: number,
  nx: number,
  ny: number,
  blotch: number,
): readonly [number, number, number] {
  const edge = Math.max(Math.abs(nx), Math.abs(ny));
  const dist = Math.hypot(nx, ny);
  const ripple =
    1 +
    Math.sin(dist * 26 + blotch * 30) * 0.03 +
    Math.sin(dist * 47 - blotch * 20) * 0.012;
  const depth = ripple * (1 - 0.1 * (1 - edge));
  const shore = Math.min(1, Math.max(0, (edge - 0.62) / 0.24));
  const shoreBlend = shore * shore * (3 - 2 * shore) * 0.9;
  const shaded = (channel: number, sandy: number): number =>
    channel * depth + (sandy - channel * depth) * shoreBlend;
  return [
    shaded(r, POND_SHORE[0] ?? 0),
    shaded(g, POND_SHORE[1] ?? 0),
    shaded(b, POND_SHORE[2] ?? 0),
  ];
}

/** Speckles the flower crosses over a finished tile. */
function paintFlowers(
  data: Uint8Array,
  flowers: readonly GroundFlower[],
  size: number,
): void {
  for (const flower of flowers) {
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        if (Math.abs(dx) + Math.abs(dy) > 1) {
          continue;
        }
        const px = flower.x + dx;
        const py = flower.y + dy;
        if (px < 0 || py < 0 || px >= size || py >= size) {
          continue;
        }
        const index = (py * size + px) * 4;
        data[index] = flower.tint[0];
        data[index + 1] = flower.tint[1];
        data[index + 2] = flower.tint[2];
        data[index + 3] = 255;
      }
    }
  }
}

function makeBlotches(rng: () => number, size: number): GroundBlotch[] {
  return Array.from({ length: 18 }, () => ({
    x: rng() * size,
    y: rng() * size,
    radius: 8 + rng() * 22,
    light: (rng() * 2 - 1) * 0.1,
  }));
}

/** Warm dirt patches for lots: small gaussian spots blended toward LOT_DIRT. */
function makeDirtSpots(rng: () => number, size: number): GroundBlotch[] {
  return Array.from({ length: 6 }, () => ({
    x: rng() * size,
    y: rng() * size,
    radius: 5 + rng() * 8,
    light: 0.5,
  }));
}

function makeFlowers(
  surface: GroundSurface,
  rng: () => number,
  size: number,
): GroundFlower[] {
  const tint = (): readonly [number, number, number] =>
    FLOWER_TINTS[Math.floor(rng() * FLOWER_TINTS.length)] ?? FLOWER_TINTS[0];
  const lone = (x: number, y: number): GroundFlower => ({ x, y, tint: tint() });
  if (surface === 'pond') {
    return [];
  }
  if (surface === 'lot') {
    return Array.from({ length: 14 }, () =>
      lone(4 + Math.floor(rng() * (size - 8)), 4 + Math.floor(rng() * (size - 8))),
    );
  }
  // Park: flowers grow in clusters (five beds of five) plus a few loners,
  // which reads as planted beds rather than uniform confetti.
  const flowers: GroundFlower[] = [];
  for (let bed = 0; bed < 5; bed++) {
    const cx = 10 + Math.floor(rng() * (size - 20));
    const cy = 10 + Math.floor(rng() * (size - 20));
    for (let i = 0; i < 5; i++) {
      flowers.push(
        lone(
          Math.min(size - 3, Math.max(2, cx + Math.floor(rng() * 15) - 7)),
          Math.min(size - 3, Math.max(2, cy + Math.floor(rng() * 15) - 7)),
        ),
      );
    }
  }
  for (let i = 0; i < 6; i++) {
    flowers.push(
      lone(4 + Math.floor(rng() * (size - 8)), 4 + Math.floor(rng() * (size - 8))),
    );
  }
  return flowers;
}

/** Gaussian dirt-patch coverage at one texel (0 outside every patch). */
function dirtLightAt(x: number, y: number, dirtSpots: readonly GroundBlotch[]): number {
  let dirt = 0;
  for (const spot of dirtSpots) {
    const dx = x - spot.x;
    const dy = y - spot.y;
    dirt += Math.exp(-(dx * dx + dy * dy) / ((spot.radius * spot.radius) / 2));
  }
  return dirt;
}

/** One shaded texel of a ground tile, before rounding. */
function groundPixel(
  surface: GroundSurface,
  x: number,
  y: number,
  size: number,
  seed: number,
  base: readonly number[],
  blotches: readonly GroundBlotch[],
  dirtSpots: readonly GroundBlotch[],
): readonly [number, number, number] {
  const blotch = blotchLightAt(x, y, blotches);
  let factor = 1 + blotch + ((hash2(x, y, seed) % 13) - 6) / 200;
  if (surface === 'park') {
    // Mowing stripes along one axis, kept very soft: a two-tone checker at
    // this tilt aliases into a diamond quilt that shouts over the palette.
    factor *= (x >> 5) & 1 ? 1.02 : 0.995;
    // Faint clover speckle breaks the lawn up without reading as noise.
    if (hash2(x, y, seed ^ 0x51ab) % 113 === 0) {
      factor *= 0.94;
    }
  }
  if (surface === 'lot' && hash2(x, y, seed ^ 0x3c9d) % 89 === 0) {
    // Sparse darker grass tufts.
    factor *= 0.93;
  }
  let r = (base[0] ?? 0) * factor;
  let g = (base[1] ?? 0) * factor;
  let b = (base[2] ?? 0) * factor;
  if (surface === 'lot') {
    // Blended toward warm bare earth inside the dirt patches.
    const blend = Math.min(0.55, dirtLightAt(x, y, dirtSpots) * 0.5);
    r += (LOT_DIRT[0] - r) * blend;
    g += (LOT_DIRT[1] - g) * blend;
    b += (LOT_DIRT[2] - b) * blend;
    return [r, g, b];
  }
  if (surface !== 'pond') {
    return [r, g, b];
  }
  const nx = (x / (size - 1)) * 2 - 1;
  const ny = (y / (size - 1)) * 2 - 1;
  const shaded = pondShaded(r, g, b, nx, ny, blotch);
  // Sparse sun sparkle in the open water (away from the shore band).
  const edge = Math.max(Math.abs(nx), Math.abs(ny));
  if (edge < 0.55 && hash2(x, y, seed ^ 0x77c3) % 211 === 0) {
    return [
      shaded[0] + (255 - shaded[0]) * 0.25,
      shaded[1] + (255 - shaded[1]) * 0.25,
      shaded[2] + (255 - shaded[2]) * 0.25,
    ];
  }
  return shaded;
}

export function makeGroundTexture(
  surface: GroundSurface,
  color: number,
  variant: number,
): DataTexture {
  const size = GROUND_TEXTURE_SIZE;
  const data = new Uint8Array(size * size * 4);
  const seed = hashString(`${surface}-${color}-${variant}`);
  const rng = mulberry32(seed);
  const base = [(color >> 16) & 255, (color >> 8) & 255, color & 255];
  const blotches = makeBlotches(rng, size);
  const dirtSpots = surface === 'lot' ? makeDirtSpots(rng, size) : [];
  const flowers = makeFlowers(surface, rng, size);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const [r, g, b] = groundPixel(surface, x, y, size, seed, base, blotches, dirtSpots);
      const index = (y * size + x) * 4;
      data[index] = Math.round(Math.min(255, Math.max(0, r)));
      data[index + 1] = Math.round(Math.min(255, Math.max(0, g)));
      data[index + 2] = Math.round(Math.min(255, Math.max(0, b)));
      data[index + 3] = 255;
    }
  }

  paintFlowers(data, flowers, size);

  const texture = new DataTexture(data, size, size);
  texture.name = `town-ground-${surface}-${variant}`;
  texture.colorSpace = SRGBColorSpace;
  texture.magFilter = LinearFilter;
  texture.minFilter = LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.needsUpdate = true;
  return texture;
}
