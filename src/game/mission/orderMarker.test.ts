import { Box3, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import {
  CONE_COLOR,
  CONE_RIM_COLOR,
  createOrderMarker,
  markerBounce,
  markerSway,
} from './orderMarker';

describe('the bounce', () => {
  it('rests at the base and lifts mid-cycle', () => {
    expect(markerBounce(0)).toBe(0);
    expect(markerBounce(0.35)).toBeGreaterThan(0.1);
  });

  it('comes back down every cycle, so the marker never drifts skyward', () => {
    for (const seconds of [0.7, 1.4, 2.1, 5.6]) {
      expect(markerBounce(seconds)).toBeGreaterThanOrEqual(0);
      expect(markerBounce(seconds)).toBeLessThanOrEqual(0.16);
    }
  });
});

describe('the sway', () => {
  it('leans both ways but never far', () => {
    expect(markerSway(0)).toBe(0);
    let sawLeft = false;
    let sawRight = false;
    for (let frame = 0; frame < 120; frame += 1) {
      const sway = markerSway(frame / 60);
      expect(Math.abs(sway)).toBeLessThanOrEqual(0.09);
      if (sway < -0.05) {
        sawLeft = true;
      }
      if (sway > 0.05) {
        sawRight = true;
      }
    }
    expect(sawLeft).toBe(true);
    expect(sawRight).toBe(true);
  });
});

describe('the marker object', () => {
  it('builds hidden, shows on command, and ticks without throwing', () => {
    const marker = createOrderMarker();
    expect(marker.isShowing()).toBe(false);

    marker.place({ x: 1.5, z: -0.5 });
    expect(marker.object.position.x).toBe(1.5);
    expect(marker.object.position.z).toBe(-0.5);

    marker.show();
    expect(marker.isShowing()).toBe(true);
    marker.update(1 / 60);
    marker.update(5);
    expect(marker.isShowing()).toBe(true);

    marker.hide();
    expect(marker.isShowing()).toBe(false);
    expect(marker.object.visible).toBe(false);
  });
});

describe('the cone treatment (FR4 richness, material only)', () => {
  it('rings the cone mouth with a deeper waffle rim', () => {
    const marker = createOrderMarker();
    const rim = marker.object.getObjectByName('orderConeRim');
    expect(rim).toBeDefined();
    const material = (rim as unknown as { material: { color: { getHex(): number } } })
      .material;
    expect(material.color.getHex()).toBe(CONE_RIM_COLOR);
    expect(CONE_RIM_COLOR).not.toBe(CONE_COLOR);
  });

  it('tops the scoop with a cherry', () => {
    const marker = createOrderMarker();
    expect(marker.object.getObjectByName('orderCherry')).toBeDefined();
  });
});

// FP2-P4 (FR-5): the 48px readability floor is a world-size contract. The
// camera never changes (FR-7), so a marker whose face stays this large in
// world units keeps its screen size at every authored framing.
describe('marker readability (FP2-P4)', () => {
  it('keeps a face at least 0.8 world units wide and 0.7 tall', () => {
    const marker = createOrderMarker();
    const size = new Box3().setFromObject(marker.object).getSize(new Vector3());
    expect(size.x).toBeGreaterThanOrEqual(0.8);
    expect(size.y).toBeGreaterThanOrEqual(0.7);
  });
});
