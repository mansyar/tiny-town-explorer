import { afterEach, describe, expect, it, vi } from 'vitest';
import { createSessionSeed, deriveSubSeed, normalizeSessionSeed } from './sessionSeed';

const UINT32_MAX = 4294967295;

/** Every seed this module publishes is a non-degenerate unsigned 32-bit integer. */
function expectValidSeed(seed: number): void {
  expect(Number.isInteger(seed)).toBe(true);
  expect(seed).toBeGreaterThan(0);
  expect(seed).toBeLessThanOrEqual(UINT32_MAX);
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('normalizeSessionSeed (FR-1, NFR-2)', () => {
  it('keeps every valid unsigned 32-bit integer exact and deterministic', () => {
    for (const seed of [1, 7, 42, 20260923, UINT32_MAX]) {
      expect(normalizeSessionSeed(seed)).toBe(seed);
      expect(normalizeSessionSeed(seed)).toBe(normalizeSessionSeed(seed));
    }
  });

  it('is total-safe for hostile inputs and never yields 0, a negative, or a non-integer', () => {
    const hostile: (number | undefined)[] = [
      undefined,
      Number.NaN,
      Number.POSITIVE_INFINITY,
      Number.NEGATIVE_INFINITY,
      0,
      -0,
      -1,
      -42.5,
      3.9,
      4294967296,
      4294967297,
      1e20,
    ];
    for (const input of hostile) {
      const seed = normalizeSessionSeed(input);
      expectValidSeed(seed);
      expect(normalizeSessionSeed(input)).toBe(seed);
    }
  });

  it('maps seed 0 to a non-degenerate fallback, never raw 0', () => {
    const fallback = normalizeSessionSeed(0);
    expect(fallback).not.toBe(0);
    expectValidSeed(fallback);
    // Identity-equivalent values share the one fallback.
    expect(normalizeSessionSeed()).toBe(fallback);
    expect(normalizeSessionSeed(Number.NaN)).toBe(fallback);
    expect(normalizeSessionSeed(Number.POSITIVE_INFINITY)).toBe(fallback);
    expect(normalizeSessionSeed(4294967296)).toBe(fallback);
  });

  it('truncates floats and wraps negatives into the uint32 range', () => {
    expect(normalizeSessionSeed(3.9)).toBe(3);
    expect(normalizeSessionSeed(7.2)).toBe(7);
    expect(normalizeSessionSeed(-1)).toBe(UINT32_MAX);
  });
});

describe('createSessionSeed (FR-1, AC-5, NFR-2)', () => {
  it('always returns valid, non-constant integers over many samples', () => {
    const samples = Array.from({ length: 1000 }, () => createSessionSeed());
    for (const seed of samples) {
      expectValidSeed(seed);
    }
    expect(new Set(samples).size).toBeGreaterThan(1);
  });

  it('uses the platform getRandomValues source when one is available', () => {
    vi.stubGlobal('crypto', {
      getRandomValues: (values: Uint32Array) => {
        values[0] = 42;
        return values;
      },
    });
    expect(createSessionSeed()).toBe(42);
  });

  it('normalizes a platform draw of 0 to a non-degenerate seed', () => {
    vi.stubGlobal('crypto', {
      getRandomValues: (values: Uint32Array) => {
        values[0] = 0;
        return values;
      },
    });
    expect(createSessionSeed()).toBe(normalizeSessionSeed(0));
    expect(createSessionSeed()).not.toBe(0);
  });

  it('falls back to Math.random when crypto is unavailable', () => {
    vi.stubGlobal('crypto', undefined);
    vi.spyOn(Math, 'random').mockReturnValue(0.5);
    expect(createSessionSeed()).toBe(2147483648);
  });

  it('falls back to Math.random when getRandomValues is missing or throws', () => {
    vi.stubGlobal('crypto', {});
    vi.spyOn(Math, 'random').mockReturnValue(0.25);
    expect(createSessionSeed()).toBe(1073741824);

    vi.stubGlobal('crypto', {
      getRandomValues: () => {
        throw new Error('unavailable');
      },
    });
    expect(createSessionSeed()).toBe(1073741824);
  });

  it('still yields a valid seed when the Math.random fallback draws 0', () => {
    vi.stubGlobal('crypto', undefined);
    vi.spyOn(Math, 'random').mockReturnValue(0);
    const seed = createSessionSeed();
    expect(seed).toBe(normalizeSessionSeed(0));
    expectValidSeed(seed);
  });
});

describe('deriveSubSeed (FR-1)', () => {
  const sampleSeeds = [0, 1, 7, 42, 20260923, UINT32_MAX];
  const sampleSalts = [1, 2, 3, 42, 999];

  it('is deterministic and always valid for the same seed and salt', () => {
    for (const seed of sampleSeeds) {
      for (const salt of sampleSalts) {
        const derived = deriveSubSeed(seed, salt);
        expectValidSeed(derived);
        expect(deriveSubSeed(seed, salt)).toBe(derived);
      }
    }
  });

  it('gives independent sub-seeds per salt for every sample seed', () => {
    for (const seed of sampleSeeds) {
      const derived = sampleSalts.map((salt) => deriveSubSeed(seed, salt));
      expect(new Set(derived).size).toBe(sampleSalts.length);
    }
  });

  it('gives different sub-seeds for different session seeds under one salt', () => {
    const derived = sampleSeeds.map((seed) => deriveSubSeed(seed, 1));
    expect(new Set(derived).size).toBe(sampleSeeds.length);
  });

  it('normalizes its inputs before deriving', () => {
    expect(deriveSubSeed(0, 1)).toBe(deriveSubSeed(normalizeSessionSeed(0), 1));
    expect(deriveSubSeed(Number.NaN, 2)).toBe(deriveSubSeed(normalizeSessionSeed(), 2));
    expect(deriveSubSeed(7.9, 1)).toBe(deriveSubSeed(7, 1));
    expectValidSeed(deriveSubSeed(Number.NEGATIVE_INFINITY, 3));
  });

  it('keeps seed 0 non-degenerate: its per-salt sub-seeds still vary', () => {
    const derived = [1, 2, 3, 4, 5].map((salt) => deriveSubSeed(0, salt));
    for (const seed of derived) {
      expect(seed).not.toBe(0);
      expectValidSeed(seed);
    }
    expect(new Set(derived).size).toBe(derived.length);
  });
});
