import type {
  CalibrationLayerId,
  GtadbSection,
  GtadbTileStyle,
  GtadbWireframeDataset,
  GtadbWorldPoint,
  MapCalibrationConfig,
  PoiSnapRules,
  PoiSnapSource,
  RecalibrationReport,
  ResolvedLocation,
  StyleCalibrationProfile,
} from '../types/map';
import {
  type ElevationGrid,
  gtadbWorldToLegacyMapPoint,
  legacyMapPointToGtadbWorld,
  sampleElevationMeters,
} from './gtadbGeo';
import {
  classifyRoadTier,
  type RawGtadbRoadGraph,
  type RoadRenderTier,
} from './roadNetworkGeometry';

export const CALIBRATION_LAYER_IDS: CalibrationLayerId[] = [
  'pois',
  'wireframes',
  'roads',
  'districts',
  'elevation',
  'minimap',
];

export const ALL_GTADB_TILE_STYLES: GtadbTileStyle[] = [
  'illustrated',
  'day',
  'yanis,18',
  'dupzor,51',
];

export const MAP_CALIBRATION_STORAGE_KEY = 'ifruit-maps-recalibration-v1';

export interface ResolvedLayerTransform {
  dx: number;
  dy: number;
  scale: number;
  elevationOffset: number;
  elevationScale: number;
}

export function createDefaultStyleCalibrationProfile(): StyleCalibrationProfile {
  return {
    global: {
      dx: 0,
      dy: 0,
      scale: 1,
      elevationOffset: 0,
      elevationScale: 1,
    },
    layers: {
      pois: { dx: 0, dy: 0 },
      wireframes: { dx: 0, dy: 0 },
      roads: { dx: 0, dy: 0 },
      districts: { dx: 0, dy: 0 },
      elevation: { dx: 0, dy: 0 },
      minimap: { dx: 0, dy: 0 },
    },
  };
}

export function createDefaultPoiSnapRules(): PoiSnapRules {
  return {
    terrainMask: true,
    roadSnapping: true,
    buildingSnapping: true,
    clusterSeparation: true,
    elevationGrounding: true,
  };
}

export function createDefaultMapCalibrationConfig(): MapCalibrationConfig {
  return {
    enabled: true,
    linkAllLayers: true,
    showAlignmentOverlay: false,
    snapRules: createDefaultPoiSnapRules(),
    byTileStyle: {
      illustrated: createDefaultStyleCalibrationProfile(),
      day: createDefaultStyleCalibrationProfile(),
      'yanis,18': createDefaultStyleCalibrationProfile(),
      'dupzor,51': createDefaultStyleCalibrationProfile(),
    },
  };
}

function clampFinite(
  value: unknown,
  fallback: number,
  min: number,
  max: number
): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return fallback;
  return Math.max(min, Math.min(max, value));
}

function sanitizeStyleProfile(
  raw: unknown,
  fallback: StyleCalibrationProfile
): StyleCalibrationProfile {
  const out = createDefaultStyleCalibrationProfile();
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return {
      global: { ...fallback.global },
      layers: {
        pois: { ...fallback.layers.pois },
        wireframes: { ...fallback.layers.wireframes },
        roads: { ...fallback.layers.roads },
        districts: { ...fallback.layers.districts },
        elevation: { ...fallback.layers.elevation },
        minimap: { ...fallback.layers.minimap },
      },
    };
  }
  const obj = raw as Record<string, unknown>;
  const rawGlobal =
    obj.global && typeof obj.global === 'object' && !Array.isArray(obj.global)
      ? (obj.global as Record<string, unknown>)
      : {};
  out.global = {
    dx: clampFinite(rawGlobal.dx, fallback.global.dx, -1200, 1200),
    dy: clampFinite(rawGlobal.dy, fallback.global.dy, -1200, 1200),
    scale: clampFinite(rawGlobal.scale, fallback.global.scale, 0.9, 1.1),
    elevationOffset: clampFinite(
      rawGlobal.elevationOffset,
      fallback.global.elevationOffset,
      -80,
      80
    ),
    elevationScale: clampFinite(
      rawGlobal.elevationScale,
      fallback.global.elevationScale,
      0.35,
      2.5
    ),
  };

  const rawLayers =
    obj.layers && typeof obj.layers === 'object' && !Array.isArray(obj.layers)
      ? (obj.layers as Record<string, unknown>)
      : {};
  for (const layerId of CALIBRATION_LAYER_IDS) {
    const entry =
      rawLayers[layerId] &&
      typeof rawLayers[layerId] === 'object' &&
      !Array.isArray(rawLayers[layerId])
        ? (rawLayers[layerId] as Record<string, unknown>)
        : {};
    out.layers[layerId] = {
      dx: clampFinite(entry.dx, fallback.layers[layerId].dx, -600, 600),
      dy: clampFinite(entry.dy, fallback.layers[layerId].dy, -600, 600),
    };
  }

  return out;
}

export function sanitizeMapCalibrationConfig(
  raw: unknown,
  fallback: MapCalibrationConfig = createDefaultMapCalibrationConfig()
): MapCalibrationConfig {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return {
      enabled: fallback.enabled,
      linkAllLayers: fallback.linkAllLayers,
      showAlignmentOverlay: fallback.showAlignmentOverlay,
      snapRules: { ...fallback.snapRules },
      byTileStyle: {
        illustrated: sanitizeStyleProfile(null, fallback.byTileStyle.illustrated),
        day: sanitizeStyleProfile(null, fallback.byTileStyle.day),
        'yanis,18': sanitizeStyleProfile(null, fallback.byTileStyle['yanis,18']),
        'dupzor,51': sanitizeStyleProfile(
          null,
          fallback.byTileStyle['dupzor,51']
        ),
      },
    };
  }
  const obj = raw as Record<string, unknown>;
  const rawSnap =
    obj.snapRules &&
    typeof obj.snapRules === 'object' &&
    !Array.isArray(obj.snapRules)
      ? (obj.snapRules as Record<string, unknown>)
      : {};

  const rawByStyle =
    obj.byTileStyle &&
    typeof obj.byTileStyle === 'object' &&
    !Array.isArray(obj.byTileStyle)
      ? (obj.byTileStyle as Record<string, unknown>)
      : {};

  return {
    enabled: typeof obj.enabled === 'boolean' ? obj.enabled : fallback.enabled,
    linkAllLayers:
      typeof obj.linkAllLayers === 'boolean'
        ? obj.linkAllLayers
        : fallback.linkAllLayers,
    showAlignmentOverlay:
      typeof obj.showAlignmentOverlay === 'boolean'
        ? obj.showAlignmentOverlay
        : fallback.showAlignmentOverlay,
    snapRules: {
      terrainMask:
        typeof rawSnap.terrainMask === 'boolean'
          ? rawSnap.terrainMask
          : fallback.snapRules.terrainMask,
      roadSnapping:
        typeof rawSnap.roadSnapping === 'boolean'
          ? rawSnap.roadSnapping
          : fallback.snapRules.roadSnapping,
      buildingSnapping:
        typeof rawSnap.buildingSnapping === 'boolean'
          ? rawSnap.buildingSnapping
          : fallback.snapRules.buildingSnapping,
      clusterSeparation:
        typeof rawSnap.clusterSeparation === 'boolean'
          ? rawSnap.clusterSeparation
          : fallback.snapRules.clusterSeparation,
      elevationGrounding:
        typeof rawSnap.elevationGrounding === 'boolean'
          ? rawSnap.elevationGrounding
          : fallback.snapRules.elevationGrounding,
    },
    byTileStyle: {
      illustrated: sanitizeStyleProfile(
        rawByStyle.illustrated,
        fallback.byTileStyle.illustrated
      ),
      day: sanitizeStyleProfile(rawByStyle.day, fallback.byTileStyle.day),
      'yanis,18': sanitizeStyleProfile(
        rawByStyle['yanis,18'],
        fallback.byTileStyle['yanis,18']
      ),
      'dupzor,51': sanitizeStyleProfile(
        rawByStyle['dupzor,51'],
        fallback.byTileStyle['dupzor,51']
      ),
    },
  };
}

export function resolveLayerTransform(
  config: MapCalibrationConfig | null | undefined,
  tileStyle: GtadbTileStyle,
  layerId: CalibrationLayerId
): ResolvedLayerTransform {
  if (!config || !config.enabled) {
    return { dx: 0, dy: 0, scale: 1, elevationOffset: 0, elevationScale: 1 };
  }
  const styleProfile =
    config.byTileStyle[tileStyle] ?? config.byTileStyle.day;
  const g = styleProfile.global;
  const l = styleProfile.layers[layerId] ?? { dx: 0, dy: 0 };
  return {
    dx: g.dx + l.dx,
    dy: g.dy + l.dy,
    scale: g.scale,
    elevationOffset: g.elevationOffset,
    elevationScale: g.elevationScale,
  };
}

export function isIdentityLayerTransform(t: ResolvedLayerTransform): boolean {
  return (
    Math.abs(t.dx) < 1e-4 &&
    Math.abs(t.dy) < 1e-4 &&
    Math.abs(t.scale - 1) < 1e-5 &&
    Math.abs(t.elevationOffset) < 1e-4 &&
    Math.abs(t.elevationScale - 1) < 1e-5
  );
}

export function hasCustomOffsetsForStyle(
  config: MapCalibrationConfig,
  tileStyle: GtadbTileStyle
): boolean {
  const p = config.byTileStyle[tileStyle] ?? config.byTileStyle.day;
  if (
    Math.abs(p.global.dx) > 1e-3 ||
    Math.abs(p.global.dy) > 1e-3 ||
    Math.abs(p.global.scale - 1) > 1e-5 ||
    Math.abs(p.global.elevationOffset) > 1e-3 ||
    Math.abs(p.global.elevationScale - 1) > 1e-4
  ) {
    return true;
  }
  for (const lid of CALIBRATION_LAYER_IDS) {
    const l = p.layers[lid];
    if (Math.abs(l.dx) > 1e-3 || Math.abs(l.dy) > 1e-3) return true;
  }
  return false;
}

export function transformWorldPoint(
  pt: GtadbWorldPoint,
  transform: ResolvedLayerTransform
): GtadbWorldPoint {
  return {
    x: pt.x * transform.scale + transform.dx,
    y: pt.y * transform.scale + transform.dy,
  };
}

export function inverseTransformWorldPoint(
  pt: GtadbWorldPoint,
  transform: ResolvedLayerTransform
): GtadbWorldPoint {
  const safeScale =
    Math.abs(transform.scale) > 1e-5 ? transform.scale : 1;
  return {
    x: (pt.x - transform.dx) / safeScale,
    y: (pt.y - transform.dy) / safeScale,
  };
}

/**
 * Column-major 4x4 WebGL2 model matrix mapping raw GTADB world space (x, elev, -y)
 * into calibrated world space (x*s + dx, elev*elevScale + elevOffset, -(y*s + dy)).
 */
export function buildLayerModelMatrix(
  transform: ResolvedLayerTransform
): Float32Array {
  const m = new Float32Array(16);
  const s = transform.scale;
  m[0] = s;
  m[5] = transform.elevationScale;
  m[10] = s;
  m[12] = transform.dx;
  m[13] = transform.elevationOffset;
  m[14] = -transform.dy;
  m[15] = 1;
  return m;
}

/** Column-major 4x4 matrix multiplication: out = a * b */
export function multiplyMat4(a: Float32Array, b: Float32Array): Float32Array {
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

export function buildCalibratedViewProj(
  baseViewProj: Float32Array,
  transform: ResolvedLayerTransform
): Float32Array {
  if (isIdentityLayerTransform(transform)) return baseViewProj;
  return multiplyMat4(baseViewProj, buildLayerModelMatrix(transform));
}

export function transformSectionWithCalibration(
  section: GtadbSection,
  transform: ResolvedLayerTransform
): GtadbSection {
  if (isIdentityLayerTransform(transform)) return section;
  const points: Array<[number, number]> = section.points.map(([x, y]) => [
    x * transform.scale + transform.dx,
    y * transform.scale + transform.dy,
  ]);
  const [minX, minY, maxX, maxY] = section.bounds;
  return {
    ...section,
    bounds: [
      minX * transform.scale + transform.dx,
      minY * transform.scale + transform.dy,
      maxX * transform.scale + transform.dx,
      maxY * transform.scale + transform.dy,
    ],
    points,
    center: transformWorldPoint(section.center, transform),
  };
}

// ---------------------------------------------------------------------------
// Fast Uniform Spatial Hash Indices for Road Segments & 3D Building Footprints
// ---------------------------------------------------------------------------

const SPATIAL_CELL_METERS = 180;

export interface RoadSnapSegment {
  ax: number;
  ay: number;
  bx: number;
  by: number;
  tier: RoadRenderTier;
}

export interface RoadSpatialIndex {
  cells: Map<string, RoadSnapSegment[]>;
  segmentCount: number;
}

export interface BuildingFootprintAnchor {
  x: number;
  y: number;
  baseZ: number;
  topZ: number;
  radius: number;
}

export interface BuildingSpatialIndex {
  cells: Map<string, BuildingFootprintAnchor[]>;
  buildingCount: number;
}

export function buildRoadSpatialIndex(
  graph: RawGtadbRoadGraph | null
): RoadSpatialIndex | null {
  if (!graph || graph.nodes.length === 0 || graph.edges.length === 0) {
    return null;
  }
  const cells = new Map<string, RoadSnapSegment[]>();
  const { nodes, edges, types } = graph;
  let segmentCount = 0;

  for (let i = 0; i < edges.length; i++) {
    const edge = edges[i];
    const nu = nodes[edge[0]];
    const nv = nodes[edge[1]];
    if (!nu || !nv) continue;
    const dx = nv[0] - nu[0];
    const dy = nv[1] - nu[1];
    if (dx * dx + dy * dy < 1) continue;

    const tier = classifyRoadTier(types[edge[2]] || 'road');
    const seg: RoadSnapSegment = {
      ax: nu[0],
      ay: nu[1],
      bx: nv[0],
      by: nv[1],
      tier,
    };

    const minCx = Math.floor(Math.min(nu[0], nv[0]) / SPATIAL_CELL_METERS);
    const maxCx = Math.floor(Math.max(nu[0], nv[0]) / SPATIAL_CELL_METERS);
    const minCy = Math.floor(Math.min(nu[1], nv[1]) / SPATIAL_CELL_METERS);
    const maxCy = Math.floor(Math.max(nu[1], nv[1]) / SPATIAL_CELL_METERS);

    for (let cy = minCy; cy <= maxCy; cy++) {
      for (let cx = minCx; cx <= maxCx; cx++) {
        const key = `${cx}:${cy}`;
        let bucket = cells.get(key);
        if (!bucket) {
          bucket = [];
          cells.set(key, bucket);
        }
        bucket.push(seg);
      }
    }
    segmentCount++;
  }

  return { cells, segmentCount };
}

export function buildBuildingSpatialIndex(
  dataset: GtadbWireframeDataset | null
): BuildingSpatialIndex | null {
  if (
    !dataset ||
    (dataset.groups.length === 0 && (!dataset.meshes || dataset.meshes.length === 0))
  ) {
    return null;
  }

  // Group wireframe vertices into 44m architectural footprint cells (matching buildingExtrusion.ts)
  interface Accum {
    sumX: number;
    sumY: number;
    minX: number;
    maxX: number;
    minY: number;
    maxY: number;
    minZ: number;
    maxZ: number;
    count: number;
  }

  const footprints = new Map<string, Accum>();
  if (dataset.meshes && dataset.meshes.length > 0) {
    for (const m of dataset.meshes) {
      const pos = m.positions;
      if (pos.length < 3) continue;
      let sumX = 0;
      let sumY = 0;
      let minX = pos[0];
      let maxX = pos[0];
      let minY = pos[1];
      let maxY = pos[1];
      let minZ = pos[2];
      let maxZ = pos[2];
      const vCount = Math.floor(pos.length / 3);
      for (let i = 0; i < pos.length; i += 3) {
        const x = pos[i];
        const y = pos[i + 1];
        const z = pos[i + 2];
        sumX += x;
        sumY += y;
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
        if (z < minZ) minZ = z;
        if (z > maxZ) maxZ = z;
      }
      const cx = sumX / vCount;
      const cy = sumY / vCount;
      const key = `${Math.floor(cx / 44)}:${Math.floor(cy / 44)}`;
      footprints.set(key, {
        sumX,
        sumY,
        minX,
        maxX,
        minY,
        maxY,
        minZ,
        maxZ,
        count: vCount,
      });
    }
  }

  for (const group of dataset.groups) {
    const src = group.vertices;
    for (let i = 0; i + 5 < src.length; i += 6) {
      const x1 = src[i];
      const y1 = src[i + 1];
      const z1 = src[i + 2];
      const x2 = src[i + 3];
      const y2 = src[i + 4];
      const z2 = src[i + 5];

      const mx = (x1 + x2) * 0.5;
      const my = (y1 + y2) * 0.5;
      const key = `${Math.floor(mx / 44)}:${Math.floor(my / 44)}`;
      let acc = footprints.get(key);
      if (!acc) {
        acc = {
          sumX: 0,
          sumY: 0,
          minX: x1,
          maxX: x1,
          minY: y1,
          maxY: y1,
          minZ: Math.min(z1, z2),
          maxZ: Math.max(z1, z2),
          count: 0,
        };
        footprints.set(key, acc);
      }
      acc.sumX += x1 + x2;
      acc.sumY += y1 + y2;
      acc.count += 2;
      if (x1 < acc.minX) acc.minX = x1;
      if (x2 < acc.minX) acc.minX = x2;
      if (x1 > acc.maxX) acc.maxX = x1;
      if (x2 > acc.maxX) acc.maxX = x2;
      if (y1 < acc.minY) acc.minY = y1;
      if (y2 < acc.minY) acc.minY = y2;
      if (y1 > acc.maxY) acc.maxY = y1;
      if (y2 > acc.maxY) acc.maxY = y2;
      const lo = Math.min(z1, z2);
      const hi = Math.max(z1, z2);
      if (lo < acc.minZ) acc.minZ = lo;
      if (hi > acc.maxZ) acc.maxZ = hi;
    }
  }

  const cells = new Map<string, BuildingFootprintAnchor[]>();
  let buildingCount = 0;

  for (const acc of footprints.values()) {
    if (acc.count < 4) continue;
    const x = acc.sumX / acc.count;
    const y = acc.sumY / acc.count;
    const radius = Math.max(
      6,
      Math.min(36, Math.hypot(acc.maxX - acc.minX, acc.maxY - acc.minY) * 0.35)
    );
    const anchor: BuildingFootprintAnchor = {
      x,
      y,
      baseZ: Math.max(0, acc.minZ),
      topZ: Math.max(acc.minZ, acc.maxZ),
      radius,
    };
    const key = `${Math.floor(x / SPATIAL_CELL_METERS)}:${Math.floor(y / SPATIAL_CELL_METERS)}`;
    let bucket = cells.get(key);
    if (!bucket) {
      bucket = [];
      cells.set(key, bucket);
    }
    bucket.push(anchor);
    buildingCount++;
  }

  return { cells, buildingCount };
}

// ---------------------------------------------------------------------------
// Category-Aware POI Grounding Classification
// ---------------------------------------------------------------------------

export type PoiGroundingProfile =
  | 'custom'
  | 'verified'
  | 'offshore'
  | 'coastal'
  | 'road'
  | 'building'
  | 'terrain';

const OFFSHORE_SUBCATEGORIES = new Set([
  'underwater-discovery',
  'shipwreck',
]);

const COASTAL_SUBCATEGORIES = new Set([
  'fishing-hotspot',
  'ferry-terminal',
  'gold-doubloon',
]);

const ROAD_SUBCATEGORIES = new Set([
  'bus-stop',
  'gas-station',
  'pay-n-spray',
  'mod-shop',
  'car-wash',
  'electric-charger',
  'race',
  'standout-vehicle',
  'randy-vehicle',
  'moses-vehicle',
  'wymans-untowables',
  'random-event',
  'roadside-encounter',
  'taxi-depot',
  'toll-plaza',
  'stunt-jump',
]);

const BUILDING_SUBCATEGORIES = new Set([
  'story-mission',
  'mission-item',
  'bank',
  'big-bank',
  'club',
  'ammu-nation',
  'gym',
  'pawn-shop',
  'convenience-store',
  'fast-food',
  'liquor-store',
  'safe',
  'atm',
  'barber',
  'clothing',
  'tattoo',
  'hair-salon',
  'arcade-machine',
  'pool-table',
  'shooting-range',
  'strip-club',
  'bowling-alley',
  'cinema',
  'store',
  'hospital',
  'police-station',
  'safehouse',
]);

export function classifyPoiGroundingProfile(
  loc: ResolvedLocation
): PoiGroundingProfile {
  if (loc.isCustomWaypoint || loc.isCustomSearch) return 'custom';

  // Preserve verified live GTADB named landmarks that have a live GTADB ID
  if (
    loc.seed.sourceTag === 'GTADB Live' &&
    Boolean(loc.gtadbId) &&
    !loc.seed.id.startsWith('leonida-')
  ) {
    return 'verified';
  }

  const sub = (loc.seed.subCategoryId ?? '').toLowerCase();
  if (OFFSHORE_SUBCATEGORIES.has(sub)) return 'offshore';
  if (COASTAL_SUBCATEGORIES.has(sub)) return 'coastal';
  if (ROAD_SUBCATEGORIES.has(sub)) return 'road';
  if (BUILDING_SUBCATEGORIES.has(sub)) return 'building';

  const group = loc.seed.poiGroupId;
  if (group === 'vehicles') return 'road';
  if (group === 'robberies' || group === 'style') return 'building';

  const label = loc.seed.gameLabel.toLowerCase();
  if (label.includes('shipwreck') || label.includes('underwater')) {
    return 'offshore';
  }
  if (label.includes('ferry') || label.includes('fishing') || label.includes('pier')) {
    return 'coastal';
  }
  if (label.includes('race') || label.includes('gas ') || label.includes('bus ')) {
    return 'road';
  }
  if (loc.seed.layerId === 'businesses' || loc.seed.layerId === 'safehouses') {
    return 'building';
  }

  return 'terrain';
}

// ---------------------------------------------------------------------------
// Stage A: Category-Aware Road, Building & Elevation Grounding Engine
// ---------------------------------------------------------------------------

function closestPointOnSegment(
  px: number,
  py: number,
  ax: number,
  ay: number,
  bx: number,
  by: number
): { x: number; y: number; distSq: number } {
  const abx = bx - ax;
  const aby = by - ay;
  const lenSq = abx * abx + aby * aby;
  if (lenSq <= 1e-6) {
    const dx = px - ax;
    const dy = py - ay;
    return { x: ax, y: ay, distSq: dx * dx + dy * dy };
  }
  const t = Math.max(0, Math.min(1, ((px - ax) * abx + (py - ay) * aby) / lenSq));
  const cx = ax + abx * t;
  const cy = ay + aby * t;
  const dx = px - cx;
  const dy = py - cy;
  return { x: cx, y: cy, distSq: dx * dx + dy * dy };
}

function findNearestRoadPoint(
  roadIndex: RoadSpatialIndex | null,
  wx: number,
  wy: number,
  maxDistMeters: number
): { x: number; y: number; dist: number } | null {
  if (!roadIndex || roadIndex.segmentCount === 0) return null;
  const cellSpan = Math.max(1, Math.ceil(maxDistMeters / SPATIAL_CELL_METERS));
  const baseCx = Math.floor(wx / SPATIAL_CELL_METERS);
  const baseCy = Math.floor(wy / SPATIAL_CELL_METERS);

  let bestDistSq = maxDistMeters * maxDistMeters;
  let bestX = wx;
  let bestY = wy;
  let found = false;

  for (let cy = baseCy - cellSpan; cy <= baseCy + cellSpan; cy++) {
    for (let cx = baseCx - cellSpan; cx <= baseCx + cellSpan; cx++) {
      const bucket = roadIndex.cells.get(`${cx}:${cy}`);
      if (!bucket) continue;
      for (let i = 0; i < bucket.length; i++) {
        const seg = bucket[i];
        const res = closestPointOnSegment(
          wx,
          wy,
          seg.ax,
          seg.ay,
          seg.bx,
          seg.by
        );
        if (res.distSq < bestDistSq) {
          bestDistSq = res.distSq;
          bestX = res.x;
          bestY = res.y;
          found = true;
        }
      }
    }
  }

  return found
    ? {
        x: Number(bestX.toFixed(2)),
        y: Number(bestY.toFixed(2)),
        dist: Math.sqrt(bestDistSq),
      }
    : null;
}

function findNearestBuildingEdge(
  buildingIndex: BuildingSpatialIndex | null,
  wx: number,
  wy: number,
  maxDistMeters: number
): { x: number; y: number; dist: number } | null {
  if (!buildingIndex || buildingIndex.buildingCount === 0) return null;
  const cellSpan = Math.max(1, Math.ceil(maxDistMeters / SPATIAL_CELL_METERS));
  const baseCx = Math.floor(wx / SPATIAL_CELL_METERS);
  const baseCy = Math.floor(wy / SPATIAL_CELL_METERS);

  let bestDistSq = maxDistMeters * maxDistMeters;
  let bestTarget: BuildingFootprintAnchor | null = null;

  for (let cy = baseCy - cellSpan; cy <= baseCy + cellSpan; cy++) {
    for (let cx = baseCx - cellSpan; cx <= baseCx + cellSpan; cx++) {
      const bucket = buildingIndex.cells.get(`${cx}:${cy}`);
      if (!bucket) continue;
      for (let i = 0; i < bucket.length; i++) {
        const b = bucket[i];
        const dx = wx - b.x;
        const dy = wy - b.y;
        const distSq = dx * dx + dy * dy;
        if (distSq < bestDistSq) {
          bestDistSq = distSq;
          bestTarget = b;
        }
      }
    }
  }

  if (!bestTarget) return null;
  const dx = wx - bestTarget.x;
  const dy = wy - bestTarget.y;
  const centerDist = Math.hypot(dx, dy);
  const edgeOffset = bestTarget.radius + 4;
  // Place POI cleanly on the entrance perimeter facing the original coordinate
  const ux = centerDist > 1e-3 ? dx / centerDist : 1;
  const uy = centerDist > 1e-3 ? dy / centerDist : 0;
  const snapX = Number((bestTarget.x + ux * edgeOffset).toFixed(2));
  const snapY = Number((bestTarget.y + uy * edgeOffset).toFixed(2));

  return {
    x: snapX,
    y: snapY,
    dist: Math.hypot(snapX - wx, snapY - wy),
  };
}

function findNearestElevationMaskPoint(
  elevationGrid: ElevationGrid | null,
  wx: number,
  wy: number,
  predicate: (elevMeters: number) => boolean,
  maxRadiusMeters: number,
  stepMeters = 20
): { x: number; y: number; elev: number } | null {
  if (!elevationGrid) return null;
  const startElev = sampleElevationMeters(elevationGrid, wx, wy);
  if (startElev !== null && predicate(startElev)) {
    return { x: wx, y: wy, elev: startElev };
  }

  for (let r = stepMeters; r <= maxRadiusMeters; r += stepMeters) {
    const angularSteps = Math.max(12, Math.min(32, Math.round((2 * Math.PI * r) / stepMeters)));
    for (let k = 0; k < angularSteps; k++) {
      const theta = (k / angularSteps) * Math.PI * 2;
      const cx = wx + Math.cos(theta) * r;
      const cy = wy + Math.sin(theta) * r;
      const elev = sampleElevationMeters(elevationGrid, cx, cy);
      if (elev !== null && predicate(elev)) {
        return {
          x: Number(cx.toFixed(2)),
          y: Number(cy.toFixed(2)),
          elev,
        };
      }
    }
  }
  return null;
}

export interface AutoSnapResult {
  locations: ResolvedLocation[];
  report: RecalibrationReport;
}

export function autoSnapLocations(params: {
  locations: ResolvedLocation[];
  elevationGrid: ElevationGrid | null;
  roadIndex: RoadSpatialIndex | null;
  buildingIndex: BuildingSpatialIndex | null;
  enabled: boolean;
  snapRules: PoiSnapRules;
}): AutoSnapResult {
  const {
    locations,
    elevationGrid,
    roadIndex,
    buildingIndex,
    enabled,
    snapRules,
  } = params;

  const datasetsReady = {
    elevation: Boolean(elevationGrid),
    roads: Boolean(roadIndex && roadIndex.segmentCount > 0),
    wireframes: Boolean(buildingIndex && buildingIndex.buildingCount > 0),
  };

  let verifiedPreserved = 0;
  let roadSnapped = 0;
  let buildingSnapped = 0;
  let terrainCorrected = 0;
  let shorelineSnapped = 0;
  let deoverlapped = 0;

  const working: Array<{
    loc: ResolvedLocation;
    raw: GtadbWorldPoint;
    profile: PoiGroundingProfile;
    wx: number;
    wy: number;
    snapSource: PoiSnapSource;
  }> = new Array(locations.length);

  for (let i = 0; i < locations.length; i++) {
    const loc = locations[i];
    const raw =
      loc.rawWorldPoint ??
      loc.worldPoint ??
      legacyMapPointToGtadbWorld(loc.mapPoint);

    let wx = Number(raw.x.toFixed(2));
    let wy = Number(raw.y.toFixed(2));
    const profile = classifyPoiGroundingProfile(loc);
    let snapSource: PoiSnapSource = 'raw';

    if (!enabled) {
      snapSource = 'raw';
    } else if (profile === 'custom') {
      snapSource = 'custom';
    } else if (profile === 'verified') {
      snapSource = 'verified';
      verifiedPreserved++;
    } else if (profile === 'road') {
      const roadHit =
        snapRules.roadSnapping && roadIndex
          ? findNearestRoadPoint(roadIndex, wx, wy, 260)
          : null;
      if (roadHit) {
        if (Math.hypot(roadHit.x - wx, roadHit.y - wy) > 0.25) {
          wx = roadHit.x;
          wy = roadHit.y;
          roadSnapped++;
        }
        snapSource = 'road';
      } else if (snapRules.terrainMask && elevationGrid) {
        const dryHit = findNearestElevationMaskPoint(
          elevationGrid,
          wx,
          wy,
          (e) => e > 0.2,
          600
        );
        if (dryHit && Math.hypot(dryHit.x - wx, dryHit.y - wy) > 0.25) {
          wx = dryHit.x;
          wy = dryHit.y;
          terrainCorrected++;
        }
        snapSource = 'terrain';
      }
    } else if (profile === 'building') {
      const bldgHit =
        snapRules.buildingSnapping && buildingIndex
          ? findNearestBuildingEdge(buildingIndex, wx, wy, 220)
          : null;
      if (bldgHit) {
        if (Math.hypot(bldgHit.x - wx, bldgHit.y - wy) > 0.25) {
          wx = bldgHit.x;
          wy = bldgHit.y;
          buildingSnapped++;
        }
        snapSource = 'building';
      } else if (snapRules.terrainMask && elevationGrid) {
        const dryHit = findNearestElevationMaskPoint(
          elevationGrid,
          wx,
          wy,
          (e) => e > 0.2,
          600
        );
        if (dryHit && Math.hypot(dryHit.x - wx, dryHit.y - wy) > 0.25) {
          wx = dryHit.x;
          wy = dryHit.y;
          terrainCorrected++;
        }
        snapSource = 'terrain';
      }
    } else if (profile === 'coastal') {
      snapSource = 'shoreline';
      if (snapRules.terrainMask && elevationGrid) {
        const curElev = sampleElevationMeters(elevationGrid, wx, wy);
        if (curElev === null || curElev < -1.5 || curElev > 4.0) {
          const shoreHit = findNearestElevationMaskPoint(
            elevationGrid,
            wx,
            wy,
            (e) => e >= -1.5 && e <= 3.8,
            440,
            16
          );
          if (shoreHit && Math.hypot(shoreHit.x - wx, shoreHit.y - wy) > 0.25) {
            wx = shoreHit.x;
            wy = shoreHit.y;
            shorelineSnapped++;
          }
        }
      }
    } else if (profile === 'offshore') {
      snapSource = 'water';
      if (snapRules.terrainMask && elevationGrid) {
        const curElev = sampleElevationMeters(elevationGrid, wx, wy);
        if (curElev !== null && curElev > -0.3) {
          const waterHit = findNearestElevationMaskPoint(
            elevationGrid,
            wx,
            wy,
            (e) => e <= -0.6,
            650,
            20
          );
          if (waterHit && Math.hypot(waterHit.x - wx, waterHit.y - wy) > 0.25) {
            wx = waterHit.x;
            wy = waterHit.y;
            terrainCorrected++;
          }
        }
      }
    } else {
      snapSource = elevationGrid ? 'terrain' : 'raw';
      if (snapRules.terrainMask && elevationGrid) {
        const curElev = sampleElevationMeters(elevationGrid, wx, wy);
        if (curElev !== null && curElev <= 0.15) {
          const dryHit = findNearestElevationMaskPoint(
            elevationGrid,
            wx,
            wy,
            (e) => e > 0.3,
            650,
            20
          );
          if (dryHit && Math.hypot(dryHit.x - wx, dryHit.y - wy) > 0.25) {
            wx = dryHit.x;
            wy = dryHit.y;
            terrainCorrected++;
          }
        }
      }
    }

    working[i] = { loc, raw, profile, wx, wy, snapSource };
  }

  // Deterministic dense-cluster separation (non-verified, non-custom, non-offshore POIs)
  if (enabled && snapRules.clusterSeparation) {
    const MIN_CLUSTER_GAP = 18;
    const CELL_SIZE = 36;
    const grid = new Map<string, number[]>();

    for (let i = 0; i < working.length; i++) {
      const item = working[i];
      const baseCx = Math.floor(item.wx / CELL_SIZE);
      const baseCy = Math.floor(item.wy / CELL_SIZE);

      if (
        item.profile !== 'verified' &&
        item.profile !== 'custom' &&
        item.profile !== 'offshore'
      ) {
        let pushed = false;
        for (let cy = baseCy - 1; cy <= baseCy + 1; cy++) {
          for (let cx = baseCx - 1; cx <= baseCx + 1; cx++) {
            const bucket = grid.get(`${cx}:${cy}`);
            if (!bucket) continue;
            for (let bIdx = 0; bIdx < bucket.length; bIdx++) {
              const other = working[bucket[bIdx]];
              const dx = item.wx - other.wx;
              const dy = item.wy - other.wy;
              const dist = Math.hypot(dx, dy);
              if (dist < MIN_CLUSTER_GAP) {
                const angle =
                  dist > 1e-3 ? Math.atan2(dy, dx) : ((i % 12) * Math.PI) / 6;
                const candX = Number(
                  (other.wx + Math.cos(angle) * MIN_CLUSTER_GAP).toFixed(2)
                );
                const candY = Number(
                  (other.wy + Math.sin(angle) * MIN_CLUSTER_GAP).toFixed(2)
                );
                const candElev =
                  snapRules.terrainMask && elevationGrid
                    ? sampleElevationMeters(elevationGrid, candX, candY)
                    : 1;
                if (candElev === null || candElev > 0.1) {
                  item.wx = candX;
                  item.wy = candY;
                  pushed = true;
                  break;
                }
              }
            }
            if (pushed) break;
          }
          if (pushed) break;
        }
        if (pushed) {
          deoverlapped++;
        }
      }

      const finalCx = Math.floor(item.wx / CELL_SIZE);
      const finalCy = Math.floor(item.wy / CELL_SIZE);
      const cellKey = `${finalCx}:${finalCy}`;
      let list = grid.get(cellKey);
      if (!list) {
        list = [];
        grid.set(cellKey, list);
      }
      list.push(i);
    }
  }

  let shiftSum = 0;
  let shiftedCount = 0;
  let maxShiftMeters = 0;
  const output: ResolvedLocation[] = new Array(working.length);

  for (let i = 0; i < working.length; i++) {
    const item = working[i];
    const finalWorld: GtadbWorldPoint = {
      x: Number(item.wx.toFixed(2)),
      y: Number(item.wy.toFixed(2)),
    };
    const shiftMeters =
      item.profile === 'verified' || item.profile === 'custom'
        ? 0
        : Number(
            Math.hypot(finalWorld.x - item.raw.x, finalWorld.y - item.raw.y).toFixed(
              2
            )
          );
    if (shiftMeters > 0) {
      shiftSum += shiftMeters;
      shiftedCount++;
      if (shiftMeters > maxShiftMeters) maxShiftMeters = shiftMeters;
    }

    const sampledElev =
      elevationGrid !== null
        ? sampleElevationMeters(elevationGrid, finalWorld.x, finalWorld.y) ?? 0
        : item.loc.groundElevation ?? 0;

    const groundElevation = enabled
      ? snapRules.elevationGrounding
        ? item.profile === 'offshore'
          ? 0
          : Math.max(0, sampledElev)
        : 0
      : sampledElev;

    output[i] = {
      ...item.loc,
      rawWorldPoint: item.raw,
      worldPoint: finalWorld,
      mapPoint: gtadbWorldToLegacyMapPoint(finalWorld),
      groundElevation,
      snapSource: item.snapSource,
      recalibrationShiftMeters: shiftMeters,
    };
  }

  return {
    locations: output,
    report: {
      totalPois: locations.length,
      roadSnapped,
      buildingSnapped,
      terrainCorrected,
      shorelineSnapped,
      deoverlapped,
      verifiedPreserved,
      averageShiftMeters:
        shiftedCount > 0 ? Number((shiftSum / shiftedCount).toFixed(2)) : 0,
      maxShiftMeters,
      datasetsReady,
      calibratedAt: new Date().toISOString(),
    },
  };
}

// ---------------------------------------------------------------------------
// Stage B: Sub-millisecond Live Affine Transform for POI Layer Offsets
// ---------------------------------------------------------------------------

export function applyPoiLayerTransform(
  snappedLocations: ResolvedLocation[],
  transform: ResolvedLayerTransform
): ResolvedLocation[] {
  if (isIdentityLayerTransform(transform)) {
    return snappedLocations;
  }

  const out: ResolvedLocation[] = new Array(snappedLocations.length);
  for (let i = 0; i < snappedLocations.length; i++) {
    const loc = snappedLocations[i];
    const baseWorld =
      loc.worldPoint ??
      loc.rawWorldPoint ??
      legacyMapPointToGtadbWorld(loc.mapPoint);
    const calibratedWorld: GtadbWorldPoint = {
      x: Number((baseWorld.x * transform.scale + transform.dx).toFixed(2)),
      y: Number((baseWorld.y * transform.scale + transform.dy).toFixed(2)),
    };
    const rawElev = loc.groundElevation ?? 0;
    const calibratedElev = Math.max(
      0,
      rawElev * transform.elevationScale + transform.elevationOffset
    );

    out[i] = {
      ...loc,
      worldPoint: calibratedWorld,
      mapPoint: gtadbWorldToLegacyMapPoint(calibratedWorld),
      groundElevation: calibratedElev,
    };
  }
  return out;
}
