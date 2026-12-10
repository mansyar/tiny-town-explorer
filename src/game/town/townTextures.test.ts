import { describe, expect, it } from 'vitest';
import { groundVariantFor, makeGroundTexture } from './townTextures';

function texel(
  data: Uint8Array,
  size: number,
  x: number,
  y: number,
): readonly [number, number, number] {
  const index = (y * size + x) * 4;
  return [data[index] ?? 0, data[index + 1] ?? 0, data[index + 2] ?? 0];
}

describe('makeGroundTexture', () => {
  it('is deterministic for the same surface, colour and variant', () => {
    const a = makeGroundTexture('lot', 0x8ed08e, 1);
    const b = makeGroundTexture('lot', 0x8ed08e, 1);
    const dataA = a.image.data as Uint8Array;
    const dataB = b.image.data as Uint8Array;
    expect(Array.from(dataA)).toEqual(Array.from(dataB));
    expect(a.image.width).toBe(128);
    expect(a.image.height).toBe(128);
  });

  it('differs across variants and surfaces', () => {
    const lot = makeGroundTexture('lot', 0x8ed08e, 0);
    const lotOther = makeGroundTexture('lot', 0x8ed08e, 1);
    const park = makeGroundTexture('park', 0x8ed08e, 0);
    expect(Array.from(lot.image.data as Uint8Array)).not.toEqual(
      Array.from(lotOther.image.data as Uint8Array),
    );
    expect(Array.from(lot.image.data as Uint8Array)).not.toEqual(
      Array.from(park.image.data as Uint8Array),
    );
  });

  it('keeps the pond sandy at the corners and teal in the centre', () => {
    const pond = makeGroundTexture('pond', 0x87c9c3, 0);
    const data = pond.image.data as Uint8Array;
    const corner = texel(data, 128, 2, 2);
    expect(corner[0]).toBeGreaterThan(corner[2]);
    const centre = texel(data, 128, 64, 64);
    expect(centre[1]).toBeGreaterThan(centre[0]);
    expect(centre[1]).toBeGreaterThanOrEqual(centre[2]);
  });

  it('parks mown stripes stay soft (low contrast across a stripe boundary)', () => {
    const park = makeGroundTexture('park', 0xa9e0a9, 0);
    const data = park.image.data as Uint8Array;
    // Average green either side of the x=32 stripe edge over a calm row
    // band free of flower clusters is approximated by the median pair.
    let left = 0;
    let right = 0;
    let count = 0;
    for (let y = 8; y < 120; y += 8) {
      left += texel(data, 128, 30, y)[1] ?? 0;
      right += texel(data, 128, 34, y)[1] ?? 0;
      count++;
    }
    const ratio = right / count / (left / count);
    expect(ratio).toBeGreaterThan(0.96);
    expect(ratio).toBeLessThan(1.06);
  });
});

describe('groundVariantFor', () => {
  it('returns stable in-range variants per position', () => {
    const a = groundVariantFor({ x: 2, z: -4 });
    expect(a).toBe(groundVariantFor({ x: 2, z: -4 }));
    expect(a).toBeGreaterThanOrEqual(0);
    expect(a).toBeLessThan(4);
  });
});
