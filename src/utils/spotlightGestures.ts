import type { GtadbWorldPoint } from '../types/map';

export const SPOTLIGHT_DOUBLE_TAP_MS = 360;
export const SPOTLIGHT_DOUBLE_TAP_MAX_DIST_PX = 38;
export const SPOTLIGHT_TOUCH_DOUBLE_TAP_MAX_DIST_PX = 48;
export const SPOTLIGHT_HEX_RADIUS_PX = 166;
export const SPOTLIGHT_MIN_MAGNIFICATION = 1.35;
export const SPOTLIGHT_DEFAULT_MAGNIFICATION = 1.85;
export const SPOTLIGHT_MAX_MAGNIFICATION = 2.85;

export type SpotlightTwoFingerTarget = 'spotlight' | 'map';
export type TwoFingerGestureIntent = 'pending' | 'tilt' | 'transform';

export interface CanvasTapSample {
  x: number;
  y: number;
  ts: number;
  pointerType?: string;
}

export interface Point2D {
  x: number;
  y: number;
}

/**
 * Returns pointer-type-aware movement slop before a tap becomes a drag.
 * Touchscreens naturally exhibit 5-9px fingertip roll during a quick tap/double-tap.
 */
export function getTapMoveThresholdPx(pointerType?: string): number {
  if (pointerType === 'touch') return 11;
  if (pointerType === 'pen') return 8;
  return 5;
}

/**
 * Determines whether two consecutive map canvas taps qualify as a Double Tap
 * to activate & place the hexagonal Spotlight lens at that area.
 */
export function isSpotlightDoubleTap(
  previousTap: CanvasTapSample | null,
  currentTap: CanvasTapSample
): boolean {
  if (!previousTap) return false;
  const elapsed = currentTap.ts - previousTap.ts;
  if (elapsed < 0 || elapsed > SPOTLIGHT_DOUBLE_TAP_MS) {
    return false;
  }
  const dist = Math.hypot(
    currentTap.x - previousTap.x,
    currentTap.y - previousTap.y
  );
  const maxDist =
    currentTap.pointerType === 'touch' || previousTap.pointerType === 'touch'
      ? SPOTLIGHT_TOUCH_DOUBLE_TAP_MAX_DIST_PX
      : SPOTLIGHT_DOUBLE_TAP_MAX_DIST_PX;
  return dist <= maxDist;
}

/**
 * Generates the 6 vertices of a regular flat-top hexagon centered at (cx, cy) with circumradius R.
 * Flat-top width = 2*R, height = sqrt(3)*R.
 */
export function getRegularHexagonVertices(
  cx: number,
  cy: number,
  radius: number
): Point2D[] {
  const verts: Point2D[] = [];
  for (let i = 0; i < 6; i++) {
    const angleRad = (Math.PI / 3) * i; // 0°, 60°, 120°, 180°, 240°, 300°
    verts.push({
      x: cx + Math.cos(angleRad) * radius,
      y: cy + Math.sin(angleRad) * radius,
    });
  }
  return verts;
}

/**
 * Formats SVG polygon points string for a regular flat-top hexagon.
 */
export function getRegularHexagonSvgPoints(
  cx: number,
  cy: number,
  radius: number
): string {
  return getRegularHexagonVertices(cx, cy, radius)
    .map((v) => `${v.x.toFixed(2)},${v.y.toFixed(2)}`)
    .join(' ');
}

/**
 * Exact point-in-regular-flat-top-hexagon test using axial symmetry.
 * A flat-top regular hexagon of circumradius R has:
 *   |dy| <= (sqrt(3) / 2) * R
 *   |dx| + |dy| / sqrt(3) <= R
 */
export function isPointInsideHexagon(
  px: number,
  py: number,
  cx: number,
  cy: number,
  radius: number
): boolean {
  if (radius <= 0) return false;
  const ax = Math.abs(px - cx);
  const ay = Math.abs(py - cy);
  const halfHeight = radius * 0.8660254037844386; // sqrt(3) / 2
  if (ay > halfHeight || ax > radius) return false;
  return ax + ay * 0.5773502691896257 <= radius + 1e-6; // 1 / sqrt(3)
}

/**
 * Projects a screen-space POI point through the tabletop hexagonal magnifier lens.
 * Points inside the unmagnified source hexagon scale outward around the lens center
 * by `magnification`, matching the optical glass zoom blit 1:1.
 */
export function projectPointInMagnifiedHexagon(
  pt: Point2D,
  lensCenter: Point2D,
  magnification: number
): Point2D {
  const mag = clampSpotlightMagnification(magnification);
  return {
    x: lensCenter.x + (pt.x - lensCenter.x) * mag,
    y: lensCenter.y + (pt.y - lensCenter.y) * mag,
  };
}

export function clampSpotlightMagnification(value: number): number {
  if (!Number.isFinite(value)) return SPOTLIGHT_DEFAULT_MAGNIFICATION;
  return Number(
    Math.max(
      SPOTLIGHT_MIN_MAGNIFICATION,
      Math.min(SPOTLIGHT_MAX_MAGNIFICATION, value)
    ).toFixed(2)
  );
}

/**
 * Clamps a Spotlight lens screen center cleanly inside the map viewport so
 * both the hexagonal magnifier and its bottom zoom dock remain reachable.
 */
export function clampSpotlightScreenPosition(
  pos: Point2D,
  viewport: { width: number; height: number },
  marginX = 64,
  marginTop = 64,
  marginBottom = 112
): Point2D {
  const safeMinX = Math.min(marginX, viewport.width / 2);
  const safeMaxX = Math.max(safeMinX, viewport.width - safeMinX);
  const safeMinY = Math.min(marginTop, viewport.height / 2);
  const safeMaxY = Math.max(safeMinY, viewport.height - marginBottom);
  return {
    x: Math.max(safeMinX, Math.min(safeMaxX, pos.x)),
    y: Math.max(safeMinY, Math.min(safeMaxY, pos.y)),
  };
}

/**
 * Computes the next Spotlight screen position when grabbing & dragging the
 * zoom dock handle smoothly across the map.
 */
export function computeSpotlightDockDragPosition(
  startLensPos: Point2D,
  startPointer: Point2D,
  currentPointer: Point2D,
  viewport: { width: number; height: number }
): Point2D {
  return clampSpotlightScreenPosition(
    {
      x: startLensPos.x + (currentPointer.x - startPointer.x),
      y: startLensPos.y + (currentPointer.y - startPointer.y),
    },
    viewport
  );
}

/**
 * Computes the next Spotlight screen position from a two-finger drag midpoint delta,
 * clamped safely inside the map viewport margins.
 */
export function computeTwoFingerSpotlightPosition(
  startLensPos: Point2D,
  startMid: Point2D,
  currentMid: Point2D,
  viewport: { width: number; height: number },
  marginPx = 56
): Point2D {
  const rawX = startLensPos.x + (currentMid.x - startMid.x);
  const rawY = startLensPos.y + (currentMid.y - startMid.y);
  const maxX = Math.max(marginPx, viewport.width - marginPx);
  const maxY = Math.max(marginPx, viewport.height - marginPx);
  return {
    x: Math.max(marginPx, Math.min(maxX, rawX)),
    y: Math.max(marginPx, Math.min(maxY, rawY)),
  };
}

export interface TwoFingerMapGestureInput {
  startP0: Point2D;
  startP1: Point2D;
  currentP0: Point2D;
  currentP1: Point2D;
  startWorldX: number;
  startWorldY: number;
  startZoom: number;
  startHeading: number;
  startTilt: number;
  startPixelsPerMeter: number;
  pinchAnchorWorld?: GtadbWorldPoint | null;
  currentIntent: TwoFingerGestureIntent;
}

export interface TwoFingerMapGestureResult {
  intent: TwoFingerGestureIntent;
  worldX: number;
  worldY: number;
  zoom: number;
  heading: number;
  tilt: number;
}

function normalizeAngleDeltaDeg(deltaRad: number): number {
  let deg = (deltaRad * 180) / Math.PI;
  while (deg > 180) deg -= 360;
  while (deg < -180) deg += 360;
  return deg;
}

/**
 * Computes intuitive simultaneous 2-finger map gestures:
 * - Parallel 2-finger vertical drag smoothly tilts 3D camera pitch (up -> 3D 65°, down -> 2D 0°).
 * - Pinch zooms smoothly around the two-finger focal midpoint.
 * - Twist rotates heading smoothly with a subtle deadzone so pure pinches stay steady.
 * - Two-finger pan glides the map 1:1 with finger movement.
 */
export function computeTwoFingerMapGesture(
  input: TwoFingerMapGestureInput
): TwoFingerMapGestureResult {
  const startDx = input.startP1.x - input.startP0.x;
  const startDy = input.startP1.y - input.startP0.y;
  const curDx = input.currentP1.x - input.currentP0.x;
  const curDy = input.currentP1.y - input.currentP0.y;

  const startDist = Math.max(12, Math.hypot(startDx, startDy));
  const curDist = Math.max(12, Math.hypot(curDx, curDy));
  const startAngle = Math.atan2(startDy, startDx);
  const curAngle = Math.atan2(curDy, curDx);

  const startMidX = (input.startP0.x + input.startP1.x) / 2;
  const startMidY = (input.startP0.y + input.startP1.y) / 2;
  const curMidX = (input.currentP0.x + input.currentP1.x) / 2;
  const curMidY = (input.currentP0.y + input.currentP1.y) / 2;

  const panDx = curMidX - startMidX;
  const panDy = curMidY - startMidY;
  const dy0 = input.currentP0.y - input.startP0.y;
  const dy1 = input.currentP1.y - input.startP1.y;

  const zoomDelta = Math.log2(curDist / startDist);
  const rawAngleDeltaDeg = normalizeAngleDeltaDeg(curAngle - startAngle);

  let intent: TwoFingerGestureIntent = input.currentIntent;

  if (intent === 'pending') {
    const bothSameVerticalDir =
      dy0 * dy1 > 0 && Math.abs(dy0) >= 12 && Math.abs(dy1) >= 12;
    const verticalDominates =
      Math.abs(panDy) >= 16 && Math.abs(panDy) > Math.abs(panDx) * 1.35;
    const lowPinchAndTwist =
      Math.abs(zoomDelta) < 0.16 && Math.abs(rawAngleDeltaDeg) < 10;

    if (bothSameVerticalDir && verticalDominates && lowPinchAndTwist) {
      intent = 'tilt';
    } else if (
      Math.abs(zoomDelta) >= 0.12 ||
      Math.abs(rawAngleDeltaDeg) >= 9 ||
      Math.hypot(panDx, panDy) >= 20
    ) {
      intent = 'transform';
    }
  }

  // Parallel 2-finger vertical tilt (swipe up -> steeper 3D pitch, swipe down -> flat 2D)
  if (intent === 'tilt') {
    const nextTilt = Math.max(0, Math.min(65, input.startTilt - panDy * 0.28));
    return {
      intent,
      worldX: input.startWorldX,
      worldY: input.startWorldY,
      zoom: input.startZoom,
      heading: input.startHeading,
      tilt: Number(nextTilt.toFixed(2)),
    };
  }

  const nextZoom = Math.max(11.0, Math.min(19.5, input.startZoom + zoomDelta));

  // Subtle rotation deadzone (4.5°) prevents accidental heading spin during straight pinch-zoom
  const ROTATE_DEADZONE_DEG = 4.5;
  let effectiveRotateDeg = 0;
  if (Math.abs(rawAngleDeltaDeg) > ROTATE_DEADZONE_DEG) {
    effectiveRotateDeg =
      rawAngleDeltaDeg - Math.sign(rawAngleDeltaDeg) * ROTATE_DEADZONE_DEG;
  }
  const nextHeading =
    (((input.startHeading - effectiveRotateDeg) % 360) + 360) % 360;

  // Anchor zoom around the two-finger pinch focal point so the terrain between fingertips stays put
  let baseWorldX = input.startWorldX;
  let baseWorldY = input.startWorldY;
  if (input.pinchAnchorWorld && Math.abs(nextZoom - input.startZoom) > 1e-4) {
    const scaleFactor = Math.pow(2, nextZoom - input.startZoom);
    baseWorldX =
      input.pinchAnchorWorld.x +
      (input.startWorldX - input.pinchAnchorWorld.x) / scaleFactor;
    baseWorldY =
      input.pinchAnchorWorld.y +
      (input.startWorldY - input.pinchAnchorWorld.y) / scaleFactor;
  }

  // Apply smooth 2-finger midpoint pan scaled by current zoom
  const tiltCos = Math.max(0.4, Math.cos((input.startTilt * Math.PI) / 180));
  const currentPpm = Math.max(
    0.018,
    input.startPixelsPerMeter * Math.pow(2, nextZoom - input.startZoom)
  );
  const metersPerPxX = 1 / currentPpm;
  const metersPerPxY = metersPerPxX / tiltCos;
  const hRad = (nextHeading * Math.PI) / 180;
  const cosH = Math.cos(hRad);
  const sinH = Math.sin(hRad);
  const moveRight = -panDx * metersPerPxX;
  const moveUp = panDy * metersPerPxY;

  const nextWorldX = Math.max(
    -15500,
    Math.min(15500, baseWorldX + moveRight * cosH + moveUp * sinH)
  );
  const nextWorldY = Math.max(
    -15500,
    Math.min(15500, baseWorldY - moveRight * sinH + moveUp * cosH)
  );

  return {
    intent,
    worldX: nextWorldX,
    worldY: nextWorldY,
    zoom: nextZoom,
    heading: nextHeading,
    tilt: input.startTilt,
  };
}

export interface SpotlightCandidatePoint {
  id: string;
  sx: number;
  sy: number;
  alwaysWake?: boolean;
}

/**
 * Pure filter verifying that the hexagonal tabletop Spotlight wakes ONLY POIs
 * whose magnified position falls inside the regular hexagon lens (plus explicitly
 * pinned/selected items) while keeping all distant pins asleep.
 */
export function partitionSpotlightHexPois<T extends SpotlightCandidatePoint>(
  items: T[],
  lensCenter: Point2D,
  hexRadiusPx: number,
  magnification = 1
): { awake: Array<T & { displaySx: number; displaySy: number; insideLens: boolean }>; sleepingCount: number } {
  const mag = Math.max(1, magnification);
  const sourceRadius = hexRadiusPx / mag;
  const awake: Array<T & { displaySx: number; displaySy: number; insideLens: boolean }> = [];
  let sleepingCount = 0;

  for (const item of items) {
    const inside = isPointInsideHexagon(
      item.sx,
      item.sy,
      lensCenter.x,
      lensCenter.y,
      sourceRadius
    );
    if (inside) {
      const magPt = projectPointInMagnifiedHexagon(
        { x: item.sx, y: item.sy },
        lensCenter,
        mag
      );
      awake.push({
        ...item,
        displaySx: magPt.x,
        displaySy: magPt.y,
        insideLens: true,
      });
    } else if (item.alwaysWake) {
      awake.push({
        ...item,
        displaySx: item.sx,
        displaySy: item.sy,
        insideLens: false,
      });
    } else {
      sleepingCount++;
    }
  }

  return { awake, sleepingCount };
}

export function clampSpotlightAnchorWorld(
  pt: GtadbWorldPoint
): GtadbWorldPoint {
  return {
    x: Math.max(-15500, Math.min(15500, Number(pt.x.toFixed(1)))),
    y: Math.max(-15500, Math.min(15500, Number(pt.y.toFixed(1)))),
  };
}
