import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  computeCursorAnchoredZoomCenter,
  dampAngleDeg,
  stepCameraPhysics,
} from './cameraPhysics';
import {
  computeWheelItemGeometry,
  RADIAL_WHEEL_INNER_RADIUS_PX,
  RADIAL_WHEEL_OUTER_RADIUS_PX,
  RADIAL_WHEEL_POP_OFFSET_PX,
  resolveSwipeOptionIndex,
} from './radialWheelMath';

describe('Corner Radial Wheel math (zero icon stacking) & 60+ FPS camera physics', () => {
  it('lays out 6 dual-arc options with zero icon overlap on both bottom-right and bottom-left corners', () => {
    for (const corner of ['bottom-right', 'bottom-left'] as const) {
      const geoms = Array.from({ length: 6 }, (_, i) =>
        computeWheelItemGeometry(i, 6, corner)
      );

      // Verify strict corner quadrant direction (always upward, and inward from corner)
      for (const g of geoms) {
        assert.ok(g.y < -10, `expected upward offset for ${corner} item ${g.index}`);
        if (corner === 'bottom-right') {
          assert.ok(g.x < -10, `expected leftward offset for bottom-right item ${g.index}`);
        } else {
          assert.ok(g.x > 10, `expected rightward offset for bottom-left item ${g.index}`);
        }

        // Popped position extends smoothly outward by RADIAL_WHEEL_POP_OFFSET_PX
        const restDist = Math.hypot(g.x, g.y);
        const popDist = Math.hypot(g.popX, g.popY);
        const expectedRest =
          g.ring === 'inner'
            ? RADIAL_WHEEL_INNER_RADIUS_PX
            : RADIAL_WHEEL_OUTER_RADIUS_PX;
        assert.ok(Math.abs(restDist - expectedRest) < 0.5);
        assert.ok(Math.abs(popDist - (expectedRest + RADIAL_WHEEL_POP_OFFSET_PX)) < 0.5);
      }

      // CRITICAL: Guarantee ZERO stacked/overlapping icons (48px buttons need >= 64px center-to-center spacing)
      for (let i = 0; i < geoms.length; i++) {
        for (let j = i + 1; j < geoms.length; j++) {
          const dist = Math.hypot(
            geoms[i].x - geoms[j].x,
            geoms[i].y - geoms[j].y
          );
          assert.ok(
            dist >= 64,
            `Expected >= 64px spacing between options ${i} and ${j} on ${corner}, got ${dist.toFixed(1)}px`
          );
        }
      }
    }
  });

  it('resolves finger swipe vectors accurately across inner and outer rings and respects deadzone', () => {
    // Inside center cancel deadzone -> null
    assert.equal(resolveSwipeOptionIndex(-10, -10, 6, 'bottom-right'), null);

    // Swiping directly toward each option selects that exact index on both corners
    for (const corner of ['bottom-right', 'bottom-left'] as const) {
      for (let i = 0; i < 6; i++) {
        const g = computeWheelItemGeometry(i, 6, corner);
        assert.equal(resolveSwipeOptionIndex(g.x, g.y, 6, corner), i);
      }
    }

    // Swiping down-right away from a bottom-right fan cancels selection
    assert.equal(resolveSwipeOptionIndex(90, 90, 6, 'bottom-right'), null);
  });

  it('interpolates camera heading along shortest wraparound arc and settles cleanly to 0% idle', () => {
    const mid = dampAngleDeg(350, 10, 12, 1 / 60);
    assert.ok(mid > 350 || mid < 10);

    let pose = { worldX: 0, worldY: 0, zoom: 14, tilt: 40, heading: 350 };
    const target = { worldX: 500, worldY: -300, zoom: 16, tilt: 52, heading: 0 };
    let velocity = { vx: 0, vy: 0, vHeading: 0, vTilt: 0 };
    let settled = false;

    for (let frame = 0; frame < 180; frame++) {
      const res = stepCameraPhysics(pose, target, velocity, 1 / 60, {
        hasFlyTarget: true,
      });
      pose = res.pose;
      velocity = res.velocity;
      if (res.settled) {
        settled = true;
        break;
      }
    }

    assert.equal(settled, true);
    assert.equal(Math.round(pose.worldX), 500);
    assert.equal(Math.round(pose.worldY), -300);
    assert.equal(Math.round(pose.heading), 0);

    const zoomedCenter = computeCursorAnchoredZoomCenter(
      { x: 0, y: 0 },
      { x: 1000, y: 0 },
      14,
      15
    );
    assert.equal(Math.round(zoomedCenter.x), 500);
  });
});
