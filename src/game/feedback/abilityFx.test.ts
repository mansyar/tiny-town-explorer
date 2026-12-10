import { Mesh } from 'three';
import { describe, expect, it } from 'vitest';
import {
  BIT_START_SCALE,
  BURST_PALETTES,
  BURST_PLANS,
  BURST_SECONDS,
  burstBitColor,
  burstBits,
  burstFrame,
  CALM_BURST_COUNT_SHARE,
  CALM_BURST_LIFT_SHARE,
  CALM_BURST_OPACITY_SHARE,
  CALM_BURST_SPEED_SHARE,
  CALM_FLASH_OPACITY_SHARE,
  createAbilityFx,
  FLASH_SECONDS,
  flashFrame,
  SIREN_COLORS,
} from './abilityFx';

describe('the burst fade', () => {
  it('starts full size and transparent-free, then fades out', () => {
    const start = burstFrame(0);
    expect(start.scale).toBe(BIT_START_SCALE);
    expect(start.opacity).toBe(1);
    expect(start.finished).toBe(false);
    expect(burstFrame(BURST_SECONDS / 2).opacity).toBeCloseTo(0.5);
  });

  it('is finished, and shrunk, once its time is up', () => {
    const end = burstFrame(BURST_SECONDS);
    expect(end.finished).toBe(true);
    expect(end.opacity).toBe(0);
    expect(end.scale).toBeLessThan(BIT_START_SCALE);
  });

  it('clamps a negative or over-long elapsed time', () => {
    expect(burstFrame(-5).opacity).toBe(1);
    expect(burstFrame(BURST_SECONDS * 10).finished).toBe(true);
  });
});

describe('the completion sparkle (FR4)', () => {
  it('has its own plan, distinct from the confetti it lands beside', () => {
    const sparkle = BURST_PLANS.sparkle;
    const confetti = BURST_PLANS.confetti;
    // The beat only reads as *its own* thing if the kid can tell it apart from
    // the celebration's confetti, which fires at the same spot a moment
    // earlier — so it is a different hue, fewer but chunkier bits, thrown up
    // higher. (The first cut was near-white and vanished against the road: the
    // hue is what makes it legible, the size is what makes it a pop.)
    expect(sparkle).toBeDefined();
    expect(sparkle.color).not.toBe(confetti.color);
    expect(sparkle.count).toBeLessThan(confetti.count);
    expect(sparkle.size).toBeGreaterThan(confetti.size);
    expect(sparkle.lift).toBeGreaterThan(confetti.lift);
  });
});

describe('the launch velocities', () => {
  it('throws one bit per plan', () => {
    for (const [kind, plan] of Object.entries(BURST_PLANS)) {
      expect(burstBits(kind as keyof typeof BURST_PLANS, 0)).toHaveLength(plan.count);
    }
  });

  it('always lifts, so a burst arcs instead of skidding', () => {
    for (const bit of burstBits('gulp', 0)) {
      expect(bit.y).toBeGreaterThan(0);
    }
  });

  it('is deterministic for a seed and different across seeds', () => {
    expect(burstBits('spray', 1.2, 7)).toEqual(burstBits('spray', 1.2, 7));
    expect(burstBits('spray', 1.2, 7)).not.toEqual(burstBits('spray', 1.2, 8));
  });

  it('aims the hose where the car is facing', () => {
    // Heading 0 is +z, so a narrow fan must travel that way, not backwards.
    for (const bit of burstBits('spray', 0)) {
      expect(bit.z).toBeGreaterThan(0);
    }
  });

  it('sprays the morph puff in every direction', () => {
    const bits = burstBits('poof', 0);
    expect(bits.some((bit) => bit.x < 0)).toBe(true);
    expect(bits.some((bit) => bit.x > 0)).toBe(true);
  });
});

describe('the burst palette (FR4 richness, material only)', () => {
  it('every palette starts at its plan colour, so the base hue never moves', () => {
    for (const kind of Object.keys(BURST_PLANS) as (keyof typeof BURST_PLANS)[]) {
      expect(BURST_PALETTES[kind][0], kind).toBe(BURST_PLANS[kind].color);
    }
  });

  it('cycles per bit, so a burst is multi-toned rather than flat', () => {
    const palette = BURST_PALETTES.confetti;
    expect(new Set(palette).size).toBeGreaterThanOrEqual(4);
    expect(burstBitColor('confetti', 0)).toBe(BURST_PLANS.confetti.color);
    expect(burstBitColor('confetti', palette.length)).toBe(BURST_PLANS.confetti.color);
    expect(burstBitColor('confetti', 1)).toBe(palette[1]);
  });

  it('keeps the sparkle in its own pink family, never the confetti gold', () => {
    for (const color of BURST_PALETTES.sparkle) {
      expect(color).not.toBe(BURST_PLANS.confetti.color);
    }
    expect(new Set(BURST_PALETTES.sparkle).size).toBeGreaterThan(1);
  });

  it('paints pooled bits from the palette, one tone per bit', () => {
    const fx = createAbilityFx();
    fx.burst('confetti', { x: 0, z: 0 }, 0);
    const colors = new Set<number>();
    fx.object.traverse((child) => {
      // Visible bits only: the hidden siren-flash ring shares the object.
      if (child instanceof Mesh && child.visible) {
        const material = child.material as { color?: { getHex(): number } };
        if (material.color !== undefined) {
          colors.add(material.color.getHex());
        }
      }
    });
    expect(colors.size).toBeGreaterThan(1);
    expect(colors.has(BURST_PLANS.confetti.color)).toBe(true);
    for (const color of colors) {
      expect(BURST_PALETTES.confetti).toContain(color);
    }
  });

  it('keeps every plan count, speed and lifetime untouched', () => {
    expect(BURST_PLANS.spray.count).toBe(20);
    expect(BURST_PLANS.confetti.count).toBe(22);
    expect(BURST_PLANS.sparkle.count).toBe(10);
    expect(BURST_SECONDS).toBe(0.7);
  });
});

describe('the siren wash', () => {
  it('blooms outward as it fades', () => {
    const start = flashFrame(0);
    const end = flashFrame(FLASH_SECONDS);
    expect(start.radius).toBeLessThan(end.radius);
    expect(end.opacity).toBe(0);
    expect(end.finished).toBe(true);
  });

  it('alternates the two police colours on the way out', () => {
    expect(flashFrame(0).color).toBe(SIREN_COLORS[0]);
    expect(flashFrame(FLASH_SECONDS * 0.3).color).toBe(SIREN_COLORS[1]);
    expect(flashFrame(FLASH_SECONDS * 0.6).color).toBe(SIREN_COLORS[0]);
  });

  it('clamps a negative elapsed time', () => {
    expect(flashFrame(-1).finished).toBe(false);
  });
});

describe('calm motion (FR-5)', () => {
  it('throws fewer, gentler bits from the same seed', () => {
    const normal = burstBits('confetti', 0.7, 5);
    const calm = burstBits('confetti', 0.7, 5, true);
    expect(calm).toHaveLength(Math.round(normal.length * CALM_BURST_COUNT_SHARE));
    calm.forEach((bit, index) => {
      const full = normal[index];
      expect(full).toBeDefined();
      if (full === undefined) {
        return;
      }
      expect(bit.x).toBeCloseTo(full.x * CALM_BURST_SPEED_SHARE, 6);
      expect(bit.z).toBeCloseTo(full.z * CALM_BURST_SPEED_SHARE, 6);
      expect(bit.y).toBeCloseTo(full.y * CALM_BURST_LIFT_SHARE, 6);
    });
  });

  it('fades bursts dimmer but finishes on the same schedule', () => {
    expect(burstFrame(0, 1, true).opacity).toBeCloseTo(CALM_BURST_OPACITY_SHARE, 6);
    expect(burstFrame(0, 1, true).scale).toBe(burstFrame(0).scale);
    expect(burstFrame(BURST_SECONDS, 1, true).finished).toBe(true);
    expect(burstFrame(BURST_SECONDS * 0.99, 1, true).finished).toBe(false);
  });

  it('dims the siren wash without moving its bloom or colours', () => {
    const calmStart = flashFrame(0, true);
    expect(calmStart.opacity).toBeCloseTo(CALM_FLASH_OPACITY_SHARE, 6);
    expect(calmStart.radius).toBe(flashFrame(0).radius);
    expect(calmStart.color).toBe(flashFrame(0).color);
    expect(flashFrame(FLASH_SECONDS, true).finished).toBe(true);
  });

  it('shows only the calm share of the pool, and restores it all when calm ends', () => {
    const fx = createAbilityFx();
    const visibleBits = (): number => {
      let count = 0;
      fx.object.traverse((child) => {
        if (child instanceof Mesh && child.visible) {
          count += 1;
        }
      });
      return count;
    };
    fx.setCalm(true);
    fx.burst('confetti', { x: 0, z: 0 }, 0);
    expect(visibleBits()).toBe(
      Math.round(BURST_PLANS.confetti.count * CALM_BURST_COUNT_SHARE),
    );
    fx.setCalm(false);
    fx.burst('confetti', { x: 0, z: 0 }, 0);
    expect(visibleBits()).toBe(BURST_PLANS.confetti.count);
  });
});
