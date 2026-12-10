/**
 * The one per-session seed source (FR-1, NFR-2).
 *
 * Every seed this module publishes is an unsigned 32-bit integer in the
 * range 1..4294967295: raw 0 is degenerate for mulberry32-style generators,
 * so it (and every identity-equivalent value) maps to one non-degenerate
 * fallback instead. Nothing here is persisted or shown; the seed lives for
 * one app-load session, and explicit seeds replay exactly.
 */

/** Non-degenerate seed raw 0, non-finite, and absent inputs normalize to. */
const FALLBACK_SEED = 0x9e3779b9;

/**
 * Normalizes any input to a valid session seed: total-safe and deterministic.
 *
 * Valid unsigned 32-bit integers pass through exact. Floats truncate toward
 * zero and out-of-range values wrap modulo 2^32, except that `undefined`,
 * non-finite values, and anything wrapping to raw 0 become
 * {@link FALLBACK_SEED} — so the result is always an integer in
 * 1..4294967295 and this never throws, with or without `crypto`.
 */
export function normalizeSessionSeed(seed?: number): number {
  if (typeof seed !== 'number' || !Number.isFinite(seed)) {
    return FALLBACK_SEED;
  }
  const wrapped = Math.trunc(seed) >>> 0;
  return wrapped === 0 ? FALLBACK_SEED : wrapped;
}

/**
 * Produces a fresh session seed from the platform entropy source:
 * `crypto.getRandomValues` when available, `Math.random` otherwise.
 *
 * Total-safe (NFR-2): a missing or throwing platform RNG falls through to
 * the fallback source instead of failing the boot, and the draw is
 * normalized, so the result is always an integer in 1..4294967295.
 */
export function createSessionSeed(): number {
  try {
    const cryptoApi = globalThis.crypto;
    if (typeof cryptoApi?.getRandomValues === 'function') {
      const values = new Uint32Array(1);
      cryptoApi.getRandomValues(values);
      return normalizeSessionSeed(values[0] ?? 0);
    }
  } catch {
    // No platform entropy in this environment; the fallback below still
    // yields a valid seed, so boot continues.
  }
  return normalizeSessionSeed(Math.floor(Math.random() * 4294967296));
}

/**
 * Derives one surface's sub-seed from the session seed and a stable salt.
 *
 * Both inputs are normalized first, so hostile values stay total-safe. The
 * mix is a murmur3-style finalizer over `seed ^ salt * odd`: the multiplier
 * and every finalizer step are invertible modulo 2^32, so distinct salts
 * (or distinct session seeds) under the same other input derive distinct
 * sub-seeds — varying one surface never couples to another's arrangement.
 * The result is always an integer in 1..4294967295, never raw 0.
 */
export function deriveSubSeed(sessionSeed: number, salt: number): number {
  const seed = normalizeSessionSeed(sessionSeed);
  const normalizedSalt = normalizeSessionSeed(salt);
  let hash = (seed ^ Math.imul(normalizedSalt, 0x9e3779b1)) >>> 0;
  hash = Math.imul(hash ^ (hash >>> 16), 0x85ebca6b) >>> 0;
  hash ^= hash >>> 13;
  hash = Math.imul(hash, 0xc2b2ae35) >>> 0;
  hash ^= hash >>> 16;
  const derived = hash >>> 0;
  return derived === 0 ? FALLBACK_SEED : derived;
}
