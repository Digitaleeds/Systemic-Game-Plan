import type { GtadbWorldPoint } from '../types/map';

/**
 * Tight bounding box around the navigable State of Leonida island mosaic in GTADB world meters.
 * Covers all 7 major regions (Vice City, Vice Beach, Port Gellhorn, Ambrosia, Grassrivers,
 * Leonida Keys, and Mount Kalaga) plus coastal shoals without wasted deep-ocean margins.
 */
export const MINIMAP_WORLD_BOUNDS = {
  minX: -10200,
  maxX: 4600,
  minY: -8600,
  maxY: 9200,
} as const;

export const MINIMAP_WORLD_WIDTH =
  MINIMAP_WORLD_BOUNDS.maxX - MINIMAP_WORLD_BOUNDS.minX;
export const MINIMAP_WORLD_HEIGHT =
  MINIMAP_WORLD_BOUNDS.maxY - MINIMAP_WORLD_BOUNDS.minY;

export interface MinimapNormPoint {
  /** Normalized horizontal coordinate [0..1], 0 = West, 1 = East */
  u: number;
  /** Normalized vertical coordinate [0..1], 0 = North (top), 1 = South (bottom) */
  v: number;
}

export function clampMinimapWorldPoint(world: GtadbWorldPoint): GtadbWorldPoint {
  return {
    x: Number(
      Math.max(
        MINIMAP_WORLD_BOUNDS.minX,
        Math.min(MINIMAP_WORLD_BOUNDS.maxX, world.x)
      ).toFixed(1)
    ),
    y: Number(
      Math.max(
        MINIMAP_WORLD_BOUNDS.minY,
        Math.min(MINIMAP_WORLD_BOUNDS.maxY, world.y)
      ).toFixed(1)
    ),
  };
}

/** Converts a GTADB world coordinate (meters, +X East, +Y North) into minimap [0..1] UV space. */
export function worldToMinimapNorm(world: GtadbWorldPoint): MinimapNormPoint {
  const u = (world.x - MINIMAP_WORLD_BOUNDS.minX) / MINIMAP_WORLD_WIDTH;
  const v = (MINIMAP_WORLD_BOUNDS.maxY - world.y) / MINIMAP_WORLD_HEIGHT;
  return { u, v };
}

/** Converts a clamped minimap [0..1] UV pointer coordinate back into GTADB world meters. */
export function minimapNormToWorld(u: number, v: number): GtadbWorldPoint {
  const cu = Math.max(0, Math.min(1, u));
  const cv = Math.max(0, Math.min(1, v));
  const x = MINIMAP_WORLD_BOUNDS.minX + cu * MINIMAP_WORLD_WIDTH;
  const y = MINIMAP_WORLD_BOUNDS.maxY - cv * MINIMAP_WORLD_HEIGHT;
  return {
    x: Number(x.toFixed(1)),
    y: Number(y.toFixed(1)),
  };
}

/** Projects a GTADB tile world bounding box into pixel coordinates on a minimap canvas. */
export function tileBoundsToMinimapCanvasRect(
  bounds: { west: number; east: number; north: number; south: number },
  canvasWidth: number,
  canvasHeight: number
): { x: number; y: number; w: number; h: number } {
  const topLeft = worldToMinimapNorm({ x: bounds.west, y: bounds.north });
  const bottomRight = worldToMinimapNorm({ x: bounds.east, y: bounds.south });
  return {
    x: topLeft.u * canvasWidth,
    y: topLeft.v * canvasHeight,
    w: (bottomRight.u - topLeft.u) * canvasWidth,
    h: (bottomRight.v - topLeft.v) * canvasHeight,
  };
}

/**
 * Clamps projected screen-corner world coordinates so extreme 3D horizon rays never blow up
 * the minimap viewport polygon outside the minimap frame.
 */
export function clampViewportCornerWorld(
  corner: GtadbWorldPoint | null,
  centerWorld: GtadbWorldPoint,
  maxRadiusMeters = 12500
): GtadbWorldPoint {
  if (!corner || !Number.isFinite(corner.x) || !Number.isFinite(corner.y)) {
    return clampMinimapWorldPoint(centerWorld);
  }
  const dx = corner.x - centerWorld.x;
  const dy = corner.y - centerWorld.y;
  const dist = Math.hypot(dx, dy);
  let wx = corner.x;
  let wy = corner.y;
  if (dist > maxRadiusMeters && dist > 1e-3) {
    const scale = maxRadiusMeters / dist;
    wx = centerWorld.x + dx * scale;
    wy = centerWorld.y + dy * scale;
  }
  return {
    x: Number(
      Math.max(
        MINIMAP_WORLD_BOUNDS.minX - 2400,
        Math.min(MINIMAP_WORLD_BOUNDS.maxX + 2400, wx)
      ).toFixed(1)
    ),
    y: Number(
      Math.max(
        MINIMAP_WORLD_BOUNDS.minY - 2400,
        Math.min(MINIMAP_WORLD_BOUNDS.maxY + 2400, wy)
      ).toFixed(1)
    ),
  };
}
