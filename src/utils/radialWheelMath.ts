import type { WheelCorner } from '../types/map';

/**
 * Ergonomic Dual-Arc Corner Pop-Out Geometry (Zero Stacked / Overlapping Icons):
 * - Inner arc (3 primary actions): radius 112px across 190°..260° (35° step -> ~67.4px chord spacing)
 * - Outer arc (3 secondary actions): radius 192px across 194°..256° (31° step -> ~102.6px chord spacing)
 * - Radial clearance between rings: 80px -> zero overlap even with 48px buttons + readable captions.
 */
export const RADIAL_WHEEL_INNER_RADIUS_PX = 112;
export const RADIAL_WHEEL_OUTER_RADIUS_PX = 192;
export const RADIAL_WHEEL_POP_OFFSET_PX = 14;
export const RADIAL_WHEEL_REST_RADIUS_PX = RADIAL_WHEEL_INNER_RADIUS_PX;
export const RADIAL_WHEEL_POP_RADIUS_PX =
  RADIAL_WHEEL_INNER_RADIUS_PX + RADIAL_WHEEL_POP_OFFSET_PX;
export const RADIAL_WHEEL_SWIPE_MIN_DIST_PX = 30;
export const RADIAL_WHEEL_SWIPE_MAX_DIST_PX = 270;
export const RADIAL_WHEEL_RING_SPLIT_PX = 152;

export interface RadialWheelItemGeometry {
  index: number;
  ring: 'inner' | 'outer';
  angleDeg: number;
  restRadius: number;
  popRadius: number;
  x: number;
  y: number;
  popX: number;
  popY: number;
}

/**
 * Computes non-overlapping dual-arc coordinates for corner pop-out options anchored
 * to either the bottom-right or bottom-left corner of the map viewport.
 *
 * Screen coordinates: +X right, +Y down.
 * - bottom-right fans strictly left (-X) and up (-Y) within 190°..260°.
 * - bottom-left fans strictly right (+X) and up (-Y) within 280°..350°.
 */
export function computeWheelItemGeometry(
  index: number,
  total: number,
  corner: WheelCorner,
  innerRadiusPx = RADIAL_WHEEL_INNER_RADIUS_PX,
  outerRadiusPx = RADIAL_WHEEL_OUTER_RADIUS_PX
): RadialWheelItemGeometry {
  const safeTotal = Math.max(1, total);

  // Split into inner arc (first half) and outer arc (second half) for >64px spacing on 4+ options
  const useDualRing = safeTotal >= 4;
  const innerCount = useDualRing ? Math.ceil(safeTotal / 2) : safeTotal;
  const outerCount = useDualRing ? safeTotal - innerCount : 0;
  const isOuter = useDualRing && index >= innerCount;

  const ring: 'inner' | 'outer' = isOuter ? 'outer' : 'inner';
  const slotIndex = isOuter ? index - innerCount : index;
  const ringTotal = isOuter ? outerCount : innerCount;
  const t = ringTotal <= 1 ? 0.5 : slotIndex / (ringTotal - 1);

  // Generous angular spread with edge padding so labels never clip viewport edges
  let startDeg: number;
  let endDeg: number;
  if (corner === 'bottom-right') {
    startDeg = isOuter ? 194 : 188;
    endDeg = isOuter ? 256 : 262;
  } else {
    startDeg = isOuter ? 284 : 278;
    endDeg = isOuter ? 346 : 352;
  }

  const angleDeg = startDeg + (endDeg - startDeg) * t;
  const rad = (angleDeg * Math.PI) / 180;
  const restRadius = isOuter ? outerRadiusPx : innerRadiusPx;
  const popRadius = restRadius + RADIAL_WHEEL_POP_OFFSET_PX;

  const cosA = Math.cos(rad);
  const sinA = Math.sin(rad);

  return {
    index,
    ring,
    angleDeg,
    restRadius,
    popRadius,
    x: cosA * restRadius,
    y: sinA * restRadius,
    popX: cosA * popRadius,
    popY: sinA * popRadius,
  };
}

/**
 * Normalizes any angle in degrees into [0, 360).
 */
export function normalizeAngle360(deg: number): number {
  return ((deg % 360) + 360) % 360;
}

/**
 * Resolves which corner pop-out option a user's finger or cursor is swiping toward
 * based on pointer offset (dx, dy) from the corner hub center.
 * Uses Euclidean proximity within the valid corner quadrant so both inner and outer
 * ring buttons are effortless to target with one thumb.
 */
export function resolveSwipeOptionIndex(
  dx: number,
  dy: number,
  total: number,
  corner: WheelCorner,
  minDistPx = RADIAL_WHEEL_SWIPE_MIN_DIST_PX,
  maxDistPx = RADIAL_WHEEL_SWIPE_MAX_DIST_PX
): number | null {
  if (total <= 0) return null;
  const dist = Math.hypot(dx, dy);
  if (dist < minDistPx || dist > maxDistPx) return null;

  const pointerDeg = normalizeAngle360((Math.atan2(dy, dx) * 180) / Math.PI);

  // Forgiving corner quadrant sector check
  const sectorMin = corner === 'bottom-right' ? 166 : 254;
  const sectorMax = corner === 'bottom-right' ? 286 : 374;

  let adjustedDeg = pointerDeg;
  if (corner === 'bottom-left' && adjustedDeg < 90) {
    adjustedDeg += 360;
  }

  if (adjustedDeg < sectorMin || adjustedDeg > sectorMax) {
    return null;
  }

  let bestIndex = 0;
  let bestScore = Infinity;

  for (let i = 0; i < total; i++) {
    const geom = computeWheelItemGeometry(i, total, corner);
    const euclidDist = Math.hypot(dx - geom.x, dy - geom.y);
    if (euclidDist < bestScore) {
      bestScore = euclidDist;
      bestIndex = i;
    }
  }

  return bestIndex;
}
