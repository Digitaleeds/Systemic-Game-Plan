import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  clampSpotlightAnchorWorld,
  clampSpotlightMagnification,
  clampSpotlightScreenPosition,
  computeSpotlightDockDragPosition,
  computeTwoFingerMapGesture,
  computeTwoFingerSpotlightPosition,
  getRegularHexagonVertices,
  getTapMoveThresholdPx,
  isPointInsideHexagon,
  isSpotlightDoubleTap,
  partitionSpotlightHexPois,
  projectPointInMagnifiedHexagon,
  SPOTLIGHT_DOUBLE_TAP_MS,
  SPOTLIGHT_MAX_MAGNIFICATION,
  SPOTLIGHT_MIN_MAGNIFICATION,
} from './spotlightGestures';

describe('Hexagonal Spotlight tabletop magnifier, dock drag & intuitive touch gestures', () => {
  it('detects valid double taps within pointer-type-aware time and distance thresholds', () => {
    const first = { x: 420, y: 310, ts: 1000, pointerType: 'mouse' };

    assert.equal(
      isSpotlightDoubleTap(first, {
        x: 432,
        y: 318,
        ts: 1210,
        pointerType: 'mouse',
      }),
      true
    );

    assert.equal(
      isSpotlightDoubleTap(first, {
        x: 422,
        y: 312,
        ts: 1000 + SPOTLIGHT_DOUBLE_TAP_MS + 40,
        pointerType: 'mouse',
      }),
      false
    );

    assert.equal(
      isSpotlightDoubleTap(first, {
        x: 490,
        y: 310,
        ts: 1120,
        pointerType: 'mouse',
      }),
      false
    );

    // Touch double-taps allow natural fingertip spread up to 48px
    const touchFirst = { x: 300, y: 300, ts: 2000, pointerType: 'touch' };
    assert.equal(
      isSpotlightDoubleTap(touchFirst, {
        x: 344,
        y: 300,
        ts: 2240,
        pointerType: 'touch',
      }),
      true
    );

    assert.ok(getTapMoveThresholdPx('touch') > getTapMoveThresholdPx('mouse'));
    assert.equal(isSpotlightDoubleTap(null, first), false);
  });

  it('evaluates regular flat-top hexagon vertices and point-in-hexagon membership accurately', () => {
    const verts = getRegularHexagonVertices(500, 400, 160);
    assert.equal(verts.length, 6);
    assert.ok(Math.abs(verts[0].x - 660) < 0.01);
    assert.ok(Math.abs(verts[0].y - 400) < 0.01);

    // Center & inner points are inside
    assert.equal(isPointInsideHexagon(500, 400, 500, 400, 160), true);
    assert.equal(isPointInsideHexagon(655, 400, 500, 400, 160), true);

    // Points inside a circle of radius 160 at 45° corners are OUTSIDE a flat-top regular hexagon
    assert.equal(isPointInsideHexagon(612, 512, 500, 400, 160), false);
    // Above the flat top edge (height/2 = 138.56) is outside
    assert.equal(isPointInsideHexagon(500, 545, 500, 400, 160), false);
  });

  it('wakes only POIs inside the magnified hexagonal lens and projects them 1:1 with lens magnification', () => {
    const pois = [
      { id: 'center', sx: 500, sy: 400 },
      { id: 'inside-mag', sx: 550, sy: 400 },
      { id: 'outside-mag', sx: 610, sy: 400 },
      { id: 'selected-far', sx: 80, sy: 50, alwaysWake: true },
    ];

    const res = partitionSpotlightHexPois(pois, { x: 500, y: 400 }, 160, 2.0);
    assert.deepEqual(
      res.awake.map((p) => p.id),
      ['center', 'inside-mag', 'selected-far']
    );
    assert.equal(res.sleepingCount, 1);

    const magPoi = res.awake.find((p) => p.id === 'inside-mag')!;
    assert.equal(magPoi.displaySx, 600);
    assert.equal(magPoi.displaySy, 400);

    const directProj = projectPointInMagnifiedHexagon(
      { x: 520, y: 410 },
      { x: 500, y: 400 },
      2.0
    );
    assert.deepEqual(directProj, { x: 540, y: 420 });
  });

  it('smoothly drags Spotlight lens via the zoom dock handle and clamps inside safe viewport bounds', () => {
    const dragged = computeSpotlightDockDragPosition(
      { x: 500, y: 400 },
      { x: 500, y: 560 },
      { x: 640, y: 510 },
      { width: 1280, height: 800 }
    );
    assert.deepEqual(dragged, { x: 640, y: 350 });

    // Clamps safely near bottom edge so zoom dock never disappears off-screen
    const bottomClamped = computeSpotlightDockDragPosition(
      { x: 500, y: 600 },
      { x: 500, y: 720 },
      { x: 500, y: 980 },
      { width: 1280, height: 800 }
    );
    assert.equal(bottomClamped.y, 800 - 112);

    const topClamped = clampSpotlightScreenPosition(
      { x: -40, y: -20 },
      { width: 1280, height: 800 }
    );
    assert.deepEqual(topClamped, { x: 64, y: 64 });
  });

  it('handles parallel 2-finger vertical drag to tilt 3D pitch smoothly', () => {
    // Two fingers slide upward in parallel (-80px) -> enters tilt intent and increases 3D pitch
    const resUp = computeTwoFingerMapGesture({
      startP0: { x: 400, y: 400 },
      startP1: { x: 520, y: 400 },
      currentP0: { x: 402, y: 320 },
      currentP1: { x: 521, y: 320 },
      startWorldX: 0,
      startWorldY: 0,
      startZoom: 14.5,
      startHeading: 0,
      startTilt: 20,
      startPixelsPerMeter: 0.25,
      currentIntent: 'pending',
    });

    assert.equal(resUp.intent, 'tilt');
    assert.ok(resUp.tilt > 40 && resUp.tilt <= 65);
    assert.equal(resUp.zoom, 14.5);
    assert.equal(resUp.heading, 0);

    // Sliding two fingers downward flattens toward 2D (0°)
    const resDown = computeTwoFingerMapGesture({
      startP0: { x: 400, y: 300 },
      startP1: { x: 520, y: 300 },
      currentP0: { x: 400, y: 460 },
      currentP1: { x: 520, y: 460 },
      startWorldX: 0,
      startWorldY: 0,
      startZoom: 14.5,
      startHeading: 0,
      startTilt: 30,
      startPixelsPerMeter: 0.25,
      currentIntent: 'tilt',
    });

    assert.equal(resDown.tilt, 0);
  });

  it('handles 2-finger pinch zoom anchored at midpoint and twist rotation with deadzone', () => {
    // Spread fingers 2x wider -> +1.0 zoom, anchored toward pinchAnchorWorld (200, 100)
    const pinchRes = computeTwoFingerMapGesture({
      startP0: { x: 450, y: 400 },
      startP1: { x: 550, y: 400 },
      currentP0: { x: 400, y: 400 },
      currentP1: { x: 600, y: 400 },
      startWorldX: 0,
      startWorldY: 0,
      startZoom: 14.0,
      startHeading: 0,
      startTilt: 0,
      startPixelsPerMeter: 0.5,
      pinchAnchorWorld: { x: 200, y: 100 },
      currentIntent: 'pending',
    });

    assert.equal(pinchRes.intent, 'transform');
    assert.ok(Math.abs(pinchRes.zoom - 15.0) < 0.001);
    // Zooming in 2x toward anchor (200, 100) pulls center halfway from (0,0) to (200,100) -> (100, 50)
    assert.ok(Math.abs(pinchRes.worldX - 100) < 0.01);
    assert.ok(Math.abs(pinchRes.worldY - 50) < 0.01);
    assert.equal(pinchRes.heading, 0);

    // Twist fingers 30° clockwise -> heading rotates smoothly beyond 4.5° deadzone
    const rad30 = (30 * Math.PI) / 180;
    const twistRes = computeTwoFingerMapGesture({
      startP0: { x: 400, y: 400 },
      startP1: { x: 500, y: 400 },
      currentP0: {
        x: 450 - Math.cos(rad30) * 50,
        y: 400 - Math.sin(rad30) * 50,
      },
      currentP1: {
        x: 450 + Math.cos(rad30) * 50,
        y: 400 + Math.sin(rad30) * 50,
      },
      startWorldX: 0,
      startWorldY: 0,
      startZoom: 14.0,
      startHeading: 100,
      startTilt: 20,
      startPixelsPerMeter: 0.5,
      currentIntent: 'pending',
    });

    assert.equal(twistRes.intent, 'transform');
    // 100 - (30 - 4.5) = 74.5°
    assert.ok(Math.abs(twistRes.heading - 74.5) < 0.15);
  });

  it('computes clamped two-finger spotlight movement and magnification bounds', () => {
    const moved = computeTwoFingerSpotlightPosition(
      { x: 500, y: 400 },
      { x: 300, y: 300 },
      { x: 420, y: 350 },
      { width: 1280, height: 800 }
    );
    assert.deepEqual(moved, { x: 620, y: 450 });

    const clampedEdge = computeTwoFingerSpotlightPosition(
      { x: 100, y: 100 },
      { x: 300, y: 300 },
      { x: 50, y: 50 },
      { width: 1280, height: 800 },
      60
    );
    assert.deepEqual(clampedEdge, { x: 60, y: 60 });

    assert.equal(
      clampSpotlightMagnification(0.5),
      SPOTLIGHT_MIN_MAGNIFICATION
    );
    assert.equal(
      clampSpotlightMagnification(6.0),
      SPOTLIGHT_MAX_MAGNIFICATION
    );

    const clampedWorld = clampSpotlightAnchorWorld({ x: 25000, y: -18000 });
    assert.deepEqual(clampedWorld, { x: 15500, y: -15500 });
  });
});
