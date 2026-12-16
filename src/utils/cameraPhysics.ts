import type { GtadbWorldPoint } from '../types/map';
import { GTADB_MAP_ZERO } from './gtadbGeo';

export interface LiveCameraPose {
  worldX: number;
  worldY: number;
  zoom: number;
  tilt: number;
  heading: number;
}

export interface CameraVelocity {
  vx: number; // world meters / sec
  vy: number; // world meters / sec
  vHeading: number; // deg / sec
  vTilt: number; // deg / sec
}

export interface CameraStepResult {
  pose: LiveCameraPose;
  velocity: CameraVelocity;
  settled: boolean;
}

/**
 * Framerate-independent exponential damping (works identically at 60Hz, 120Hz, 144Hz+).
 */
export function dampValue(
  current: number,
  target: number,
  lambda: number,
  dtSeconds: number
): number {
  const dt = Math.max(0, Math.min(0.08, dtSeconds));
  const factor = 1 - Math.exp(-lambda * dt);
  return current + (target - current) * factor;
}

/**
 * Shortest-arc angular damping across the 0°/360° wraparound boundary.
 */
export function dampAngleDeg(
  currentDeg: number,
  targetDeg: number,
  lambda: number,
  dtSeconds: number
): number {
  const dt = Math.max(0, Math.min(0.08, dtSeconds));
  const cur = ((currentDeg % 360) + 360) % 360;
  const tgt = ((targetDeg % 360) + 360) % 360;
  let delta = tgt - cur;
  if (delta > 180) delta -= 360;
  if (delta < -180) delta += 360;
  const factor = 1 - Math.exp(-lambda * dt);
  return (((cur + delta * factor) % 360) + 360) % 360;
}

export function clampWorldCoord(val: number): number {
  const limit = GTADB_MAP_ZERO - 250;
  return Math.max(-limit, Math.min(limit, val));
}

export function clampLivePose(pose: LiveCameraPose): LiveCameraPose {
  return {
    worldX: clampWorldCoord(pose.worldX),
    worldY: clampWorldCoord(pose.worldY),
    zoom: Math.max(11.0, Math.min(19.5, pose.zoom)),
    tilt: Math.max(0, Math.min(65, pose.tilt)),
    heading: ((pose.heading % 360) + 360) % 360,
  };
}

/**
 * Advances live 3D map camera physics by `dtSeconds` with:
 * - Exponential friction inertia after pan/orbit release
 * - Critically damped interpolation toward target pose (wheel zoom, fly-to, reset North)
 * - Automatic sleep detection (`settled: true`) so idle CPU usage drops to 0%
 */
export function stepCameraPhysics(
  current: LiveCameraPose,
  target: LiveCameraPose,
  velocity: CameraVelocity,
  dtSeconds: number,
  options?: {
    isInteracting?: boolean;
    hasFlyTarget?: boolean;
    dampingLambda?: number;
  }
): CameraStepResult {
  const dt = Math.max(0.001, Math.min(0.05, dtSeconds));
  const isInteracting = options?.isInteracting ?? false;
  const hasFlyTarget = options?.hasFlyTarget ?? false;
  const lambda = options?.dampingLambda ?? (isInteracting ? 26 : 13.5);

  let nextVx = velocity.vx;
  let nextVy = velocity.vy;
  let nextVHeading = velocity.vHeading;
  let nextVTilt = velocity.vTilt;

  let nextTargetX = target.worldX;
  let nextTargetY = target.worldY;
  let nextTargetHeading = target.heading;
  let nextTargetTilt = target.tilt;

  // Apply inertial coasting when not dragging and not flying to an explicit POI target
  if (!isInteracting && !hasFlyTarget) {
    const panDecay = Math.exp(-7.5 * dt);
    const rotDecay = Math.exp(-9.0 * dt);

    if (Math.hypot(nextVx, nextVy) > 0.5) {
      nextTargetX = clampWorldCoord(nextTargetX + nextVx * dt);
      nextTargetY = clampWorldCoord(nextTargetY + nextVy * dt);
      nextVx *= panDecay;
      nextVy *= panDecay;
    } else {
      nextVx = 0;
      nextVy = 0;
    }

    if (Math.abs(nextVHeading) > 0.2) {
      nextTargetHeading =
        (((nextTargetHeading + nextVHeading * dt) % 360) + 360) % 360;
      nextVHeading *= rotDecay;
    } else {
      nextVHeading = 0;
    }

    if (Math.abs(nextVTilt) > 0.1) {
      nextTargetTilt = Math.max(0, Math.min(65, nextTargetTilt + nextVTilt * dt));
      nextVTilt *= rotDecay;
    } else {
      nextVTilt = 0;
    }
  }

  const nextPose = clampLivePose({
    worldX: dampValue(current.worldX, nextTargetX, lambda, dt),
    worldY: dampValue(current.worldY, nextTargetY, lambda, dt),
    zoom: dampValue(current.zoom, target.zoom, lambda, dt),
    tilt: dampValue(current.tilt, nextTargetTilt, lambda, dt),
    heading: dampAngleDeg(current.heading, nextTargetHeading, lambda, dt),
  });

  // Update target in place if inertia moved it
  target.worldX = nextTargetX;
  target.worldY = nextTargetY;
  target.heading = nextTargetHeading;
  target.tilt = nextTargetTilt;

  let headingErr = Math.abs(
    ((((target.heading - nextPose.heading) % 360) + 540) % 360) - 180
  );
  if (Number.isNaN(headingErr)) headingErr = 0;

  const posErr = Math.hypot(
    target.worldX - nextPose.worldX,
    target.worldY - nextPose.worldY
  );
  const zoomErr = Math.abs(target.zoom - nextPose.zoom);
  const tiltErr = Math.abs(target.tilt - nextPose.tilt);
  const speed =
    Math.hypot(nextVx, nextVy) + Math.abs(nextVHeading) + Math.abs(nextVTilt);

  const settled =
    !isInteracting &&
    posErr < 0.35 &&
    zoomErr < 0.0015 &&
    tiltErr < 0.04 &&
    headingErr < 0.06 &&
    speed < 0.5;

  if (settled) {
    return {
      pose: clampLivePose(target),
      velocity: { vx: 0, vy: 0, vHeading: 0, vTilt: 0 },
      settled: true,
    };
  }

  return {
    pose: nextPose,
    velocity: {
      vx: nextVx,
      vy: nextVy,
      vHeading: nextVHeading,
      vTilt: nextVTilt,
    },
    settled: false,
  };
}

/**
 * Computes the world-space focus shift needed to zoom smoothly toward a cursor world anchor.
 */
export function computeCursorAnchoredZoomCenter(
  currentCenter: GtadbWorldPoint,
  cursorWorld: GtadbWorldPoint,
  currentZoom: number,
  targetZoom: number
): GtadbWorldPoint {
  const scaleRatio = Math.pow(2, currentZoom - targetZoom);
  return {
    x: clampWorldCoord(
      cursorWorld.x + (currentCenter.x - cursorWorld.x) * scaleRatio
    ),
    y: clampWorldCoord(
      cursorWorld.y + (currentCenter.y - cursorWorld.y) * scaleRatio
    ),
  };
}
