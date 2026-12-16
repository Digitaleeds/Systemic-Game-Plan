import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  clampMinimapWorldPoint,
  clampViewportCornerWorld,
  MINIMAP_WORLD_BOUNDS,
  minimapNormToWorld,
  tileBoundsToMinimapCanvasRect,
  worldToMinimapNorm,
} from './minimapMath';

describe('minimapMath — Leonida minimap coordinate projection', () => {
  it('round-trips world coordinates to normalized UV space and back within 0.2m', () => {
    const samples = [
      { x: -550, y: -60 }, // Downtown Vice City
      { x: 1620, y: 820 }, // Vice Beach
      { x: -6780, y: 3760 }, // Port Gellhorn
      { x: -2640, y: -5820 }, // Leonida Keys
      { x: -3320, y: 6250 }, // Mount Kalaga
    ];

    for (const pt of samples) {
      const uv = worldToMinimapNorm(pt);
      assert.ok(uv.u >= 0 && uv.u <= 1, `u out of bounds for ${JSON.stringify(pt)}`);
      assert.ok(uv.v >= 0 && uv.v <= 1, `v out of bounds for ${JSON.stringify(pt)}`);
      const back = minimapNormToWorld(uv.u, uv.v);
      assert.ok(Math.abs(back.x - pt.x) <= 0.2, `x drift too high: ${back.x} vs ${pt.x}`);
      assert.ok(Math.abs(back.y - pt.y) <= 0.2, `y drift too high: ${back.y} vs ${pt.y}`);
    }
  });

  it('maps north-west and south-east bounds to (0,0) and (1,1)', () => {
    const nw = worldToMinimapNorm({
      x: MINIMAP_WORLD_BOUNDS.minX,
      y: MINIMAP_WORLD_BOUNDS.maxY,
    });
    const se = worldToMinimapNorm({
      x: MINIMAP_WORLD_BOUNDS.maxX,
      y: MINIMAP_WORLD_BOUNDS.minY,
    });

    assert.equal(nw.u, 0);
    assert.equal(nw.v, 0);
    assert.equal(se.u, 1);
    assert.equal(se.v, 1);
  });

  it('clamps out-of-range UV pointer values and world points cleanly', () => {
    const topLeft = minimapNormToWorld(-0.4, -0.2);
    assert.equal(topLeft.x, MINIMAP_WORLD_BOUNDS.minX);
    assert.equal(topLeft.y, MINIMAP_WORLD_BOUNDS.maxY);

    const bottomRight = minimapNormToWorld(1.5, 2.0);
    assert.equal(bottomRight.x, MINIMAP_WORLD_BOUNDS.maxX);
    assert.equal(bottomRight.y, MINIMAP_WORLD_BOUNDS.minY);

    const clamped = clampMinimapWorldPoint({ x: -99999, y: 88888 });
    assert.equal(clamped.x, MINIMAP_WORLD_BOUNDS.minX);
    assert.equal(clamped.y, MINIMAP_WORLD_BOUNDS.maxY);
  });

  it('projects GTADB tile bounds into positive-sized minimap canvas rectangles', () => {
    const rect = tileBoundsToMinimapCanvasRect(
      {
        west: MINIMAP_WORLD_BOUNDS.minX,
        east: MINIMAP_WORLD_BOUNDS.maxX,
        north: MINIMAP_WORLD_BOUNDS.maxY,
        south: MINIMAP_WORLD_BOUNDS.minY,
      },
      168,
      184
    );

    assert.equal(Math.round(rect.x), 0);
    assert.equal(Math.round(rect.y), 0);
    assert.equal(Math.round(rect.w), 168);
    assert.equal(Math.round(rect.h), 184);
  });

  it('clamps extreme 3D horizon ray corners safely around the camera center', () => {
    const center = { x: -550, y: -60 };
    const clampedFar = clampViewportCornerWorld({ x: 450000, y: 450000 }, center, 6000);
    const dist = Math.hypot(clampedFar.x - center.x, clampedFar.y - center.y);
    assert.ok(dist <= 6005, `Expected clamped distance <= 6005m, got ${dist}`);

    const fallbackNull = clampViewportCornerWorld(null, center);
    assert.equal(fallbackNull.x, center.x);
    assert.equal(fallbackNull.y, center.y);
  });
});
