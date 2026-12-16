import type { CameraState, GtadbWorldPoint } from '../types/map';
import {
  GTADB_DEFAULT_WORLD_CENTER,
  uiZoomToPixelsPerMeter,
} from './gtadbGeo';

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export interface GtadbCameraMatrices {
  width: number;
  height: number;
  aspect: number;
  fovYRad: number;
  tanHalfFov: number;
  near: number;
  far: number;
  distance: number;
  pixelsPerMeter: number;
  eye: Vec3;
  target: Vec3;
  right: Vec3;
  up: Vec3;
  forward: Vec3;
  viewMatrix: Float32Array;
  projMatrix: Float32Array;
  viewProjMatrix: Float32Array;
}

export interface ProjectedScreenPoint {
  sx: number;
  sy: number;
  ndcZ: number;
  clipW: number;
  visible: boolean;
}

const FOV_Y_DEG = 44;

function multiplyMat4(a: Float32Array, b: Float32Array): Float32Array {
  const out = new Float32Array(16);
  for (let col = 0; col < 4; col++) {
    const b0 = b[col * 4];
    const b1 = b[col * 4 + 1];
    const b2 = b[col * 4 + 2];
    const b3 = b[col * 4 + 3];
    out[col * 4] = a[0] * b0 + a[4] * b1 + a[8] * b2 + a[12] * b3;
    out[col * 4 + 1] = a[1] * b0 + a[5] * b1 + a[9] * b2 + a[13] * b3;
    out[col * 4 + 2] = a[2] * b0 + a[6] * b1 + a[10] * b2 + a[14] * b3;
    out[col * 4 + 3] = a[3] * b0 + a[7] * b1 + a[11] * b2 + a[15] * b3;
  }
  return out;
}

/**
 * Builds singularity-free WebGL Y-up view & projection matrices for the GTADB world.
 * Coordinate convention: GTADB (x East, y North, z Up) -> GL (x, z, -y).
 */
export function buildGtadbCameraMatrices(
  camera: CameraState,
  width: number,
  height: number,
  targetElevationMeters = 0
): GtadbCameraMatrices {
  const safeW = Math.max(1, width);
  const safeH = Math.max(1, height);
  const aspect = safeW / safeH;
  const fovYRad = (FOV_Y_DEG * Math.PI) / 180;
  const tanHalfFov = Math.tan(fovYRad / 2);

  const worldCenter = camera.worldCenter ?? GTADB_DEFAULT_WORLD_CENTER;
  const pixelsPerMeter = uiZoomToPixelsPerMeter(camera.zoom);
  const rawDistance = safeH / (2 * pixelsPerMeter * tanHalfFov);
  const distance = Math.max(110, Math.min(28000, rawDistance));

  const headingRad = (camera.heading * Math.PI) / 180;
  const tiltRad = (Math.max(0, Math.min(68, camera.tilt)) * Math.PI) / 180;

  const sinH = Math.sin(headingRad);
  const cosH = Math.cos(headingRad);
  const sinT = Math.sin(tiltRad);
  const cosT = Math.cos(tiltRad);

  // Singularity-free camera orthonormal basis in GL coordinates (+X East, +Y Up, -Z North)
  const right: Vec3 = { x: cosH, y: 0, z: sinH };
  const forward: Vec3 = {
    x: sinH * sinT,
    y: -cosT,
    z: -cosH * sinT,
  };
  // up = right x forward
  const up: Vec3 = {
    x: right.y * forward.z - right.z * forward.y,
    y: right.z * forward.x - right.x * forward.z,
    z: right.x * forward.y - right.y * forward.x,
  };

  const target: Vec3 = {
    x: worldCenter.x,
    y: targetElevationMeters,
    z: -worldCenter.y,
  };

  const eye: Vec3 = {
    x: target.x - forward.x * distance,
    y: target.y - forward.y * distance,
    z: target.z - forward.z * distance,
  };

  // Column-major view matrix
  const zAxis: Vec3 = { x: -forward.x, y: -forward.y, z: -forward.z };
  const viewMatrix = new Float32Array(16);
  viewMatrix[0] = right.x;
  viewMatrix[1] = up.x;
  viewMatrix[2] = zAxis.x;
  viewMatrix[3] = 0;

  viewMatrix[4] = right.y;
  viewMatrix[5] = up.y;
  viewMatrix[6] = zAxis.y;
  viewMatrix[7] = 0;

  viewMatrix[8] = right.z;
  viewMatrix[9] = up.z;
  viewMatrix[10] = zAxis.z;
  viewMatrix[11] = 0;

  viewMatrix[12] = -(right.x * eye.x + right.y * eye.y + right.z * eye.z);
  viewMatrix[13] = -(up.x * eye.x + up.y * eye.y + up.z * eye.z);
  viewMatrix[14] = -(zAxis.x * eye.x + zAxis.y * eye.y + zAxis.z * eye.z);
  viewMatrix[15] = 1;

  // Column-major perspective matrix
  const near = Math.max(8, distance * 0.015);
  const far = Math.max(48000, distance * 12);
  const f = 1 / tanHalfFov;
  const nf = 1 / (near - far);

  const projMatrix = new Float32Array(16);
  projMatrix[0] = f / aspect;
  projMatrix[5] = f;
  projMatrix[10] = (far + near) * nf;
  projMatrix[11] = -1;
  projMatrix[14] = 2 * far * near * nf;

  const viewProjMatrix = multiplyMat4(projMatrix, viewMatrix);

  return {
    width: safeW,
    height: safeH,
    aspect,
    fovYRad,
    tanHalfFov,
    near,
    far,
    distance,
    pixelsPerMeter,
    eye,
    target,
    right,
    up,
    forward,
    viewMatrix,
    projMatrix,
    viewProjMatrix,
  };
}

/**
 * Projects a GTADB world meter coordinate (x East, y North, z Up) to viewport CSS pixels.
 */
export function projectWorldToScreen(
  cam: GtadbCameraMatrices,
  worldX: number,
  worldY: number,
  worldZ = 0
): ProjectedScreenPoint {
  const m = cam.viewProjMatrix;
  const gx = worldX;
  const gy = worldZ;
  const gz = -worldY;

  const clipX = m[0] * gx + m[4] * gy + m[8] * gz + m[12];
  const clipY = m[1] * gx + m[5] * gy + m[9] * gz + m[13];
  const clipZ = m[2] * gx + m[6] * gy + m[10] * gz + m[14];
  const clipW = m[3] * gx + m[7] * gy + m[11] * gz + m[15];

  if (clipW <= 0.5) {
    return { sx: -9999, sy: -9999, ndcZ: 2, clipW, visible: false };
  }

  const ndcX = clipX / clipW;
  const ndcY = clipY / clipW;
  const ndcZ = clipZ / clipW;

  const sx = (ndcX * 0.5 + 0.5) * cam.width;
  const sy = (0.5 - ndcY * 0.5) * cam.height;
  const visible = ndcZ >= -1 && ndcZ <= 1.02;

  return { sx, sy, ndcZ, clipW, visible };
}

/**
 * Casts a screen-space ray onto the horizontal plane y = groundZ (in meters)
 * and returns the GTADB world coordinate (x East, y North).
 */
export function unprojectScreenToWorld(
  cam: GtadbCameraMatrices,
  sx: number,
  sy: number,
  groundZ = 0
): GtadbWorldPoint | null {
  const ndcX = (sx / cam.width) * 2 - 1;
  const ndcY = 1 - (sy / cam.height) * 2;

  const rx =
    cam.forward.x +
    cam.right.x * (ndcX * cam.aspect * cam.tanHalfFov) +
    cam.up.x * (ndcY * cam.tanHalfFov);
  const ry =
    cam.forward.y +
    cam.right.y * (ndcX * cam.aspect * cam.tanHalfFov) +
    cam.up.y * (ndcY * cam.tanHalfFov);
  const rz =
    cam.forward.z +
    cam.right.z * (ndcX * cam.aspect * cam.tanHalfFov) +
    cam.up.z * (ndcY * cam.tanHalfFov);

  if (ry >= -0.02) {
    // Ray points near or above the horizon; clamp to far ground edge
    return null;
  }

  const t = (groundZ - cam.eye.y) / ry;
  if (t <= 0 || t > 60000) return null;

  const hitX = cam.eye.x + rx * t;
  const hitZ = cam.eye.z + rz * t;

  return {
    x: Math.max(-16200, Math.min(16200, hitX)),
    y: Math.max(-16200, Math.min(16200, -hitZ)),
  };
}

/**
 * Computes approximate visible GTADB world bounding box for tile culling.
 */
export function computeVisibleWorldBounds(
  cam: GtadbCameraMatrices
): { minX: number; maxX: number; minY: number; maxY: number } {
  const samplePoints: Array<[number, number]> = [
    [0, 0],
    [cam.width * 0.5, 0],
    [cam.width, 0],
    [0, cam.height * 0.35],
    [cam.width, cam.height * 0.35],
    [0, cam.height],
    [cam.width * 0.5, cam.height],
    [cam.width, cam.height],
    [cam.width * 0.5, cam.height * 0.5],
  ];

  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  let hits = 0;

  for (const [sx, sy] of samplePoints) {
    const wp = unprojectScreenToWorld(cam, sx, sy, 0);
    if (!wp) continue;
    hits++;
    if (wp.x < minX) minX = wp.x;
    if (wp.x > maxX) maxX = wp.x;
    if (wp.y < minY) minY = wp.y;
    if (wp.y > maxY) maxY = wp.y;
  }

  // Always include a generous radius around camera target so horizon tilt views don't miss tiles
  const cx = cam.target.x;
  const cy = -cam.target.z;
  const fallbackSpan = Math.min(18000, Math.max(1200, cam.distance * 2.2));
  if (hits < 4) {
    return {
      minX: Math.max(-16384, cx - fallbackSpan),
      maxX: Math.min(16384, cx + fallbackSpan),
      minY: Math.max(-16384, cy - fallbackSpan),
      maxY: Math.min(16384, cy + fallbackSpan),
    };
  }

  // Clamp extreme horizon stretch so we don't fetch dozens of distant low-value tiles
  const maxSpan = Math.min(18000, Math.max(2500, cam.distance * 3.8));
  return {
    minX: Math.max(-16384, Math.max(cx - maxSpan, minX)),
    maxX: Math.min(16384, Math.min(cx + maxSpan, maxX)),
    minY: Math.max(-16384, Math.max(cy - maxSpan, minY)),
    maxY: Math.min(16384, Math.min(cy + maxSpan, maxY)),
  };
}
