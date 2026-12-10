import { describe, expect, it } from 'vitest';
import { summarizeRenderWindow } from './renderMetrics';
import { buildContactSheetMetrics, CONTACT_SHEET_VIEWS } from './renderProbe';

/** A minimal context shared by every sample in a window. */
const context = {
  focusX: 0,
  focusZ: 0,
  viewportAspect: 1.6,
  zoom: 1,
  pixelRatio: 1,
  shadowPass: true,
};

describe('buildContactSheetMetrics', () => {
  it('aggregates per-view windows into the committed metrics document', () => {
    const metrics = buildContactSheetMetrics([
      {
        view: 'spawn',
        summary: summarizeRenderWindow('spawn', [
          { frame: 1, triangles: 100, calls: 10, context },
          { frame: 2, triangles: 300, calls: 20, context },
        ]),
        inventory: {
          meshes: 40,
          visibleMeshes: 38,
          frustumCulledFalse: 2,
          estimatedTriangles: 200,
        },
      },
      {
        view: 'park',
        summary: summarizeRenderWindow('park', [
          { frame: 1, triangles: 500, calls: 30, context },
        ]),
      },
    ]);
    expect(metrics.peakTriangles).toBe(500);
    expect(metrics.averageTriangles).toBe(350);
    expect(metrics.averageCalls).toBe(22.5);
    expect(metrics.totalMeshes).toBe(40);
    expect(metrics.views.map((entry) => entry.view)).toEqual(['spawn', 'park']);
  });

  it('reports zeroes for an empty capture instead of dividing by zero', () => {
    const metrics = buildContactSheetMetrics([]);
    expect(metrics).toMatchObject({
      averageTriangles: 0,
      peakTriangles: 0,
      averageCalls: 0,
      totalMeshes: 0,
    });
  });

  it('names the six standard evidence views', () => {
    expect(CONTACT_SHEET_VIEWS).toEqual([
      'spawn',
      'junction',
      'park',
      'pond',
      'shop',
      'vehicle',
    ]);
  });
});
