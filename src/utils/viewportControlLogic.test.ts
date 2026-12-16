import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  CAMERA_PERSPECTIVE_PRESETS,
  clampTiltDeg,
  computeNextBuildingModelState,
  formatCardinalDirection,
  normalizeHeadingDeg,
  resolveBuildingModelControlState,
  resolveViewPerspectiveMode,
  rotateHeadingBy,
} from './viewportControlLogic.ts';

describe('viewportControlLogic', () => {
  it('defines 2D View, 3D View, and 3D Skyline presets', () => {
    assert.deepEqual(
      CAMERA_PERSPECTIVE_PRESETS.map((p) => [p.id, p.targetTilt]),
      [
        ['2d', 0],
        ['3d', 45],
        ['skyline', 58],
      ]
    );
  });

  it('clamps camera tilt cleanly within [0, 65]', () => {
    assert.equal(clampTiltDeg(-12), 0);
    assert.equal(clampTiltDeg(0), 0);
    assert.equal(clampTiltDeg(42.4), 42);
    assert.equal(clampTiltDeg(95), 65);
    assert.equal(clampTiltDeg(Number.NaN), 0);
  });

  it('normalizes and rotates heading around 360 degrees', () => {
    assert.equal(normalizeHeadingDeg(0), 0);
    assert.equal(normalizeHeadingDeg(360), 0);
    assert.equal(normalizeHeadingDeg(-15), 345);
    assert.equal(normalizeHeadingDeg(405), 45);
    assert.equal(rotateHeadingBy(350, 45), 35);
    assert.equal(rotateHeadingBy(10, -45), 325);
  });

  it('maps heading degrees to 8-point cardinal labels', () => {
    assert.equal(formatCardinalDirection(0), 'N');
    assert.equal(formatCardinalDirection(359), 'N');
    assert.equal(formatCardinalDirection(45), 'NE');
    assert.equal(formatCardinalDirection(90), 'E');
    assert.equal(formatCardinalDirection(135), 'SE');
    assert.equal(formatCardinalDirection(180), 'S');
    assert.equal(formatCardinalDirection(225), 'SW');
    assert.equal(formatCardinalDirection(270), 'W');
    assert.equal(formatCardinalDirection(315), 'NW');
  });

  it('resolves perspective mode from tilt angle', () => {
    assert.equal(resolveViewPerspectiveMode(0), '2d');
    assert.equal(resolveViewPerspectiveMode(2), '2d');
    assert.equal(resolveViewPerspectiveMode(35), '3d');
    assert.equal(resolveViewPerspectiveMode(45), '3d');
    assert.equal(resolveViewPerspectiveMode(58), 'skyline');
  });

  it('reports 3D building state accurately across wireframes, zoom tier, and legend overrides', () => {
    const active = resolveBuildingModelControlState({
      show3DWireframes: true,
      effectiveBuildingsVisible: true,
      legendBuildingsOverride: undefined,
      zoom: 14.6,
    });
    assert.equal(active.is3DBuildingsEnabled, true);
    assert.equal(active.statusSummary, 'Active');

    const muted = resolveBuildingModelControlState({
      show3DWireframes: true,
      effectiveBuildingsVisible: false,
      legendBuildingsOverride: 'off',
      zoom: 15.0,
    });
    assert.equal(muted.is3DBuildingsEnabled, false);
    assert.equal(muted.isMutedByLegend, true);
    assert.equal(muted.statusSummary, 'Muted in Legend');

    const zoomedOut = resolveBuildingModelControlState({
      show3DWireframes: true,
      effectiveBuildingsVisible: false,
      legendBuildingsOverride: undefined,
      zoom: 12.5,
    });
    assert.equal(zoomedOut.is3DBuildingsEnabled, false);
    assert.equal(zoomedOut.isHiddenByZoomOut, true);
  });

  it('pins 3D buildings when toggled ON while zoomed out, and cleanly disables when toggled OFF', () => {
    assert.deepEqual(computeNextBuildingModelState(false, 12.2), {
      nextShow3DWireframes: true,
      nextBuildingsOverride: 'on',
    });
    assert.deepEqual(computeNextBuildingModelState(false, 15.0), {
      nextShow3DWireframes: true,
      nextBuildingsOverride: undefined,
    });
    assert.deepEqual(computeNextBuildingModelState(true, 12.2), {
      nextShow3DWireframes: false,
      nextBuildingsOverride: undefined,
    });
  });
});
