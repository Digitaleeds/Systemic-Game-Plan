import type {
  GtadbWorldPoint,
  LayerId,
  ResolvedLocation,
} from '../types/map';
import type { ElevationGrid } from './gtadbGeo';
import {
  legacyMapPointToGtadbWorld,
  sampleElevationMeters,
  uiZoomToPixelsPerMeter,
} from './gtadbGeo';

const WORLD_CELL_METERS = 512;

export interface IndexedPoi {
  loc: ResolvedLocation;
  wx: number;
  wy: number;
  /** Pre-sampled ground elevation in meters (cached once per elevationGrid load) */
  elevMeters: number;
  prominence: number;
}

export interface PoiSpatialIndex {
  cells: Map<string, IndexedPoi[]>;
  alwaysKeep: IndexedPoi[];
  byId: Map<string, IndexedPoi>;
  totalCount: number;
}

export interface ProjectedPoiItem {
  indexed: IndexedPoi;
  loc: ResolvedLocation;
  sx: number;
  sy: number;
  accent: string;
  isSelected: boolean;
  isHighlighted?: boolean;
  isDiscovered: boolean;
}

export interface PoiCluster {
  id: string;
  sx: number;
  sy: number;
  worldCenter: GtadbWorldPoint;
  worldBounds: {
    minX: number;
    maxX: number;
    minY: number;
    maxY: number;
  };
  members: ProjectedPoiItem[];
  count: number;
  categoryCounts: Partial<Record<LayerId, number>>;
  dominantLayerId: LayerId;
  areaLabel: string;
  discoveredCount: number;
}

export interface ClusterResult {
  singles: ProjectedPoiItem[];
  clusters: PoiCluster[];
  renderedNodeCount: number;
  groupedPoiCount: number;
}

/**
 * Builds a static 512m x 512m world-space spatial hash index with pre-sampled
 * elevation values so camera frames never scan off-screen POIs or re-sample
 * the heightmap on every render.
 */
export function buildPoiSpatialIndex(
  locations: ResolvedLocation[],
  elevationGrid: ElevationGrid | null
): PoiSpatialIndex {
  const cells = new Map<string, IndexedPoi[]>();
  const alwaysKeep: IndexedPoi[] = [];
  const byId = new Map<string, IndexedPoi>();

  for (const loc of locations) {
    const wp = loc.worldPoint ?? legacyMapPointToGtadbWorld(loc.mapPoint);
    const elevMeters =
      typeof loc.groundElevation === 'number' &&
      Number.isFinite(loc.groundElevation)
        ? Math.max(0, loc.groundElevation)
        : elevationGrid
          ? Math.max(0, sampleElevationMeters(elevationGrid, wp.x, wp.y) ?? 0)
          : 0;
    const item: IndexedPoi = {
      loc,
      wx: wp.x,
      wy: wp.y,
      elevMeters,
      prominence: loc.prominence ?? (loc.isCustomWaypoint ? 10 : 1),
    };

    byId.set(loc.seed.id, item);

    if (loc.isCustomWaypoint) {
      alwaysKeep.push(item);
    }

    const cx = Math.floor(wp.x / WORLD_CELL_METERS);
    const cy = Math.floor(wp.y / WORLD_CELL_METERS);
    const key = `${cx}:${cy}`;
    let bucket = cells.get(key);
    if (!bucket) {
      bucket = [];
      cells.set(key, bucket);
    }
    bucket.push(item);
  }

  return {
    cells,
    alwaysKeep,
    byId,
    totalCount: locations.length,
  };
}

/**
 * Queries only the spatial grid cells intersecting the camera's visible world
 * bounds, skipping 85-95% of off-screen POIs when zoomed into neighborhoods.
 */
export function queryVisiblePois(
  index: PoiSpatialIndex,
  visBounds: { minX: number; maxX: number; minY: number; maxY: number },
  selectedLocationId: string | null,
  highlightedLocationId?: string | null
): IndexedPoi[] {
  // Small world-space margin so tilted horizon edges stay populated cleanly
  const pad = 256;
  const minCx = Math.floor((visBounds.minX - pad) / WORLD_CELL_METERS);
  const maxCx = Math.floor((visBounds.maxX + pad) / WORLD_CELL_METERS);
  const minCy = Math.floor((visBounds.minY - pad) / WORLD_CELL_METERS);
  const maxCy = Math.floor((visBounds.maxY + pad) / WORLD_CELL_METERS);

  const seen = new Set<string>();
  const candidates: IndexedPoi[] = [];

  // Always include selected POI, highlighted POI, and custom waypoints
  if (selectedLocationId) {
    const sel = index.byId.get(selectedLocationId);
    if (sel) {
      seen.add(sel.loc.seed.id);
      candidates.push(sel);
    }
  }
  if (highlightedLocationId && !seen.has(highlightedLocationId)) {
    const hl = index.byId.get(highlightedLocationId);
    if (hl) {
      seen.add(hl.loc.seed.id);
      candidates.push(hl);
    }
  }
  for (const item of index.alwaysKeep) {
    if (!seen.has(item.loc.seed.id)) {
      seen.add(item.loc.seed.id);
      candidates.push(item);
    }
  }

  // If the camera is zoomed all the way out covering most cells, iterate existing buckets directly
  const cellSpan = (maxCx - minCx + 1) * (maxCy - minCy + 1);
  if (cellSpan > index.cells.size * 1.4) {
    for (const bucket of index.cells.values()) {
      for (const item of bucket) {
        if (
          item.wx < visBounds.minX - pad ||
          item.wx > visBounds.maxX + pad ||
          item.wy < visBounds.minY - pad ||
          item.wy > visBounds.maxY + pad
        ) {
          continue;
        }
        if (!seen.has(item.loc.seed.id)) {
          seen.add(item.loc.seed.id);
          candidates.push(item);
        }
      }
    }
    return candidates;
  }

  for (let cy = minCy; cy <= maxCy; cy++) {
    for (let cx = minCx; cx <= maxCx; cx++) {
      const bucket = index.cells.get(`${cx}:${cy}`);
      if (!bucket) continue;
      for (const item of bucket) {
        if (!seen.has(item.loc.seed.id)) {
          seen.add(item.loc.seed.id);
          candidates.push(item);
        }
      }
    }
  }

  return candidates;
}

export interface ClusterOptions {
  zoom: number;
  isSearching: boolean;
  focusClarityMode?: boolean;
  viewportWidth?: number;
  viewportHeight?: number;
  expandedClusterAnchorId?: string | null;
  /** When set, removes all POIs outside this selected cluster until the viewer zooms back out */
  isolatedMemberIds?: ReadonlySet<string> | null;
  /** Screen-edge culling margin in CSS pixels (default 12px so only screen-visible clusters mount) */
  viewportMarginPx?: number;
}

/**
 * Returns true only when a projected screen point lies inside the visible viewport area.
 */
export function isStrictlyInViewport(
  sx: number,
  sy: number,
  viewportWidth?: number,
  viewportHeight?: number,
  marginPx = 12
): boolean {
  if (viewportWidth === undefined || viewportHeight === undefined) return true;
  return (
    sx >= -marginPx &&
    sx <= viewportWidth + marginPx &&
    sy >= -marginPx &&
    sy <= viewportHeight + marginPx
  );
}

/**
 * Removes every POI outside the active selected cluster so the viewer can focus
 * exclusively on that cluster with minimal DOM & projection cost.
 */
export function filterToIsolatedCluster(
  candidates: IndexedPoi[],
  isolatedMemberIds: ReadonlySet<string> | null | undefined
): IndexedPoi[] {
  if (!isolatedMemberIds || isolatedMemberIds.size === 0) return candidates;
  const out: IndexedPoi[] = [];
  for (const item of candidates) {
    if (isolatedMemberIds.has(item.loc.seed.id)) {
      out.push(item);
    }
  }
  return out;
}

/**
 * Returns true once the viewer zooms back out below the cluster's zoom-out threshold,
 * signaling that full screen-area cluster collections should repopulate.
 */
export function shouldReleaseClusterIsolation(
  currentZoom: number,
  zoomOutThreshold: number
): boolean {
  return currentZoom <= zoomOutThreshold;
}

/**
 * Groups nearby POIs into Sunset Category-Arc Clusters using a deterministic
 * WORLD-SPACE spatial grid quantized to discrete half-step zoom tiers.
 *
 * Because clustering operates in world meters rather than shifting screen-pixel
 * cells, panning, orbiting, and tilting around 3D buildings NEVER causes pins to
 * flip across cell borders or flicker between single pins and clusters.
 */
export function clusterProjectedPois(
  items: ProjectedPoiItem[],
  options: ClusterOptions
): ClusterResult {
  const {
    zoom,
    isSearching,
    focusClarityMode = false,
    viewportWidth,
    viewportHeight,
    isolatedMemberIds = null,
    viewportMarginPx = 12,
  } = options;

  const isIsolated = Boolean(isolatedMemberIds && isolatedMemberIds.size > 0);
  const sourceItems = isIsolated
    ? items.filter((item) => isolatedMemberIds!.has(item.loc.seed.id))
    : items;

  // Quantize zoom to 0.5-step tiers so minor scroll/tilt adjustments keep cluster membership rock-solid
  const zoomTier = Math.floor(zoom * 2) / 2;
  const targetScreenPx = isSearching
    ? 38
    : focusClarityMode
      ? zoomTier >= 16.5
        ? 56
        : 78
      : zoomTier >= 17.0
        ? 44
        : zoomTier >= 15.5
          ? 56
          : zoomTier >= 14.0
            ? 66
            : 76;

  const pxPerMeter = Math.max(0.015, uiZoomToPixelsPerMeter(zoomTier));
  const worldRadiusMeters = Math.max(10, targetScreenPx / pxPerMeter);
  const worldRadiusSq = worldRadiusMeters * worldRadiusMeters;

  const maxMarkers = isSearching
    ? 44
    : focusClarityMode
      ? zoomTier >= 16.5
        ? 20
        : 14
      : zoomTier >= 17.0
        ? 36
        : zoomTier >= 15.0
          ? 28
          : 22;

  // Separate pinned hero items (selected, highlighted & custom waypoints) so they are never swallowed into clusters
  const pinnedSingles: ProjectedPoiItem[] = [];
  const clusterable: ProjectedPoiItem[] = [];

  for (const item of sourceItems) {
    if (item.isSelected || item.isHighlighted || item.loc.isCustomWaypoint) {
      pinnedSingles.push({
        ...item,
        sx: Math.round(item.sx),
        sy: Math.round(item.sy),
      });
    } else {
      clusterable.push(item);
    }
  }

  // Deterministic prominence + ID sort so the exact same landmark always anchors each cluster
  clusterable.sort(
    (a, b) =>
      b.indexed.prominence - a.indexed.prominence ||
      a.loc.seed.id.localeCompare(b.loc.seed.id)
  );

  interface MutableBucket {
    anchor: ProjectedPoiItem;
    anchorWx: number;
    anchorWy: number;
    members: ProjectedPoiItem[];
    sumSx: number;
    sumSy: number;
    sumWx: number;
    sumWy: number;
    minX: number;
    maxX: number;
    minY: number;
    maxY: number;
    categoryCounts: Partial<Record<LayerId, number>>;
    districtCounts: Map<string, number>;
    discoveredCount: number;
  }

  const buckets: MutableBucket[] = [];
  const worldGrid = new Map<string, MutableBucket[]>();

  for (const item of clusterable) {
    const gx = Math.floor(item.indexed.wx / worldRadiusMeters);
    const gy = Math.floor(item.indexed.wy / worldRadiusMeters);

    let bestBucket: MutableBucket | null = null;
    let bestDistSq = worldRadiusSq;

    // Search 3x3 world-space neighborhood against fixed anchor coordinates (pan & orbit invariant)
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        const list = worldGrid.get(`${gx + dx}:${gy + dy}`);
        if (!list) continue;
        for (const b of list) {
          const ddx = item.indexed.wx - b.anchorWx;
          const ddy = item.indexed.wy - b.anchorWy;
          const d2 = ddx * ddx + ddy * ddy;
          if (d2 <= bestDistSq) {
            bestDistSq = d2;
            bestBucket = b;
          }
        }
      }
    }

    if (bestBucket) {
      bestBucket.members.push(item);
      bestBucket.sumSx += item.sx;
      bestBucket.sumSy += item.sy;
      bestBucket.sumWx += item.indexed.wx;
      bestBucket.sumWy += item.indexed.wy;
      if (item.indexed.wx < bestBucket.minX) bestBucket.minX = item.indexed.wx;
      if (item.indexed.wx > bestBucket.maxX) bestBucket.maxX = item.indexed.wx;
      if (item.indexed.wy < bestBucket.minY) bestBucket.minY = item.indexed.wy;
      if (item.indexed.wy > bestBucket.maxY) bestBucket.maxY = item.indexed.wy;
      const lid = item.loc.seed.layerId;
      bestBucket.categoryCounts[lid] = (bestBucket.categoryCounts[lid] ?? 0) + 1;
      const dist = item.loc.seed.gameDistrict || item.loc.seed.regionName;
      bestBucket.districtCounts.set(
        dist,
        (bestBucket.districtCounts.get(dist) ?? 0) + 1
      );
      if (item.isDiscovered) bestBucket.discoveredCount++;
    } else {
      const dist = item.loc.seed.gameDistrict || item.loc.seed.regionName;
      const districtCounts = new Map<string, number>();
      districtCounts.set(dist, 1);
      const nb: MutableBucket = {
        anchor: item,
        anchorWx: item.indexed.wx,
        anchorWy: item.indexed.wy,
        members: [item],
        sumSx: item.sx,
        sumSy: item.sy,
        sumWx: item.indexed.wx,
        sumWy: item.indexed.wy,
        minX: item.indexed.wx,
        maxX: item.indexed.wx,
        minY: item.indexed.wy,
        maxY: item.indexed.wy,
        categoryCounts: { [item.loc.seed.layerId]: 1 },
        districtCounts,
        discoveredCount: item.isDiscovered ? 1 : 0,
      };
      buckets.push(nb);
      const key = `${gx}:${gy}`;
      let list = worldGrid.get(key);
      if (!list) {
        list = [];
        worldGrid.set(key, list);
      }
      list.push(nb);
    }
  }

  // Strict screen-area viewport culling: only clusters/singles inside the visible screen mount in DOM
  const inViewport = (sx: number, sy: number): boolean =>
    isStrictlyInViewport(
      sx,
      sy,
      viewportWidth,
      viewportHeight,
      viewportMarginPx
    );

  const visibleBuckets = buckets.filter((b) => {
    const n = b.members.length;
    return inViewport(b.sumSx / n, b.sumSy / n);
  });

  // Deterministic ordering by cluster size, prominence, and anchor ID so markers never swap frames
  visibleBuckets.sort((a, b) => {
    if (a.members.length > 1 && b.members.length === 1) return -1;
    if (b.members.length > 1 && a.members.length === 1) return 1;
    if (b.members.length !== a.members.length) {
      return b.members.length - a.members.length;
    }
    const promDiff = b.anchor.indexed.prominence - a.anchor.indexed.prominence;
    if (promDiff !== 0) return promDiff;
    return a.anchor.loc.seed.id.localeCompare(b.anchor.loc.seed.id);
  });

  const singles: ProjectedPoiItem[] = pinnedSingles.filter((p) =>
    inViewport(p.sx, p.sy)
  );
  const clusters: PoiCluster[] = [];
  let groupedPoiCount = 0;

  const budget = Math.max(6, maxMarkers - singles.length);

  for (
    let i = 0;
    i < visibleBuckets.length &&
    clusters.length + (singles.length - pinnedSingles.length) < budget;
    i++
  ) {
    const b = visibleBuckets[i];
    if (b.members.length === 1) {
      singles.push({
        ...b.anchor,
        sx: Math.round(b.anchor.sx),
        sy: Math.round(b.anchor.sy),
      });
      continue;
    }

    const n = b.members.length;
    let dominantLayerId: LayerId = b.anchor.loc.seed.layerId;
    let topCatCount = 0;
    for (const [lid, cnt] of Object.entries(b.categoryCounts) as Array<[LayerId, number]>) {
      if (cnt > topCatCount) {
        topCatCount = cnt;
        dominantLayerId = lid;
      }
    }

    let areaLabel = b.anchor.loc.seed.gameDistrict || b.anchor.loc.seed.regionName;
    let topDistCount = 0;
    for (const [dName, cnt] of b.districtCounts.entries()) {
      if (cnt > topDistCount) {
        topDistCount = cnt;
        areaLabel = dName;
      }
    }

    groupedPoiCount += n;
    clusters.push({
      id: `cluster-${b.anchor.loc.seed.id}`,
      sx: Math.round(b.sumSx / n),
      sy: Math.round(b.sumSy / n),
      worldCenter: { x: b.sumWx / n, y: b.sumWy / n },
      worldBounds: {
        minX: b.minX,
        maxX: b.maxX,
        minY: b.minY,
        maxY: b.maxY,
      },
      members: b.members,
      count: n,
      categoryCounts: b.categoryCounts,
      dominantLayerId,
      areaLabel,
      discoveredCount: b.discoveredCount,
    });
  }

  // Deterministic depth sort (screen Y, then stable ID tie-break)
  singles.sort(
    (a, b) => a.sy - b.sy || a.loc.seed.id.localeCompare(b.loc.seed.id)
  );
  clusters.sort((a, b) => a.sy - b.sy || a.id.localeCompare(b.id));

  return {
    singles,
    clusters,
    renderedNodeCount: singles.length + clusters.length,
    groupedPoiCount,
  };
}

export type RadialLabelAnchor = 'top' | 'bottom' | 'left' | 'right';

export interface RadialFanLabelBox {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

export interface RadialFanSlot {
  x: number;
  y: number;
  angleRad: number;
  /** Outward directional anchor so labels radiate away from the cluster wheel */
  labelAnchor: RadialLabelAnchor;
  /** Screen coordinates of the label anchor point after vertical collision relaxation */
  labelX: number;
  labelY: number;
  /** Approximate pixel bounding box of the placed label for collision avoidance */
  labelBox: RadialFanLabelBox;
  /** True when relaxation nudged the label vertically away from the pin head */
  needsLeaderTick: boolean;
}

const FAN_LABEL_HEIGHT_PX = 24;
const FAN_LABEL_VERTICAL_GAP_PX = 6;
const FAN_LABEL_MIN_STEP_Y = FAN_LABEL_HEIGHT_PX + FAN_LABEL_VERTICAL_GAP_PX;
const FAN_LABEL_MAX_WIDTH_PX = 152;
const FAN_PIN_HEAD_OFFSET_Y = 16;

function estimateFanLabelWidth(label?: string): number {
  if (!label) return 132;
  const trimmed = label.trim();
  return Math.min(
    FAN_LABEL_MAX_WIDTH_PX,
    Math.max(66, Math.round(trimmed.length * 6.5 + 22))
  );
}

function buildLabelBox(
  anchor: RadialLabelAnchor,
  labelX: number,
  labelY: number,
  width: number
): RadialFanLabelBox {
  const halfH = FAN_LABEL_HEIGHT_PX * 0.5;
  if (anchor === 'right') {
    return {
      left: labelX,
      right: labelX + width,
      top: labelY - halfH,
      bottom: labelY + halfH,
    };
  }
  if (anchor === 'left') {
    return {
      left: labelX - width,
      right: labelX,
      top: labelY - halfH,
      bottom: labelY + halfH,
    };
  }
  if (anchor === 'top') {
    return {
      left: labelX - width * 0.5,
      right: labelX + width * 0.5,
      top: labelY - FAN_LABEL_HEIGHT_PX,
      bottom: labelY,
    };
  }
  // bottom
  return {
    left: labelX - width * 0.5,
    right: labelX + width * 0.5,
    top: labelY,
    bottom: labelY + FAN_LABEL_HEIGHT_PX,
  };
}

function horizontalOverlap(a: RadialFanLabelBox, b: RadialFanLabelBox): boolean {
  return a.left < b.right + 6 && a.right + 6 > b.left;
}

/**
 * Computes evenly spaced radial burst coordinates around a cluster center on an
 * adaptive wider ring, assigning outward-aligned non-overlapping label positions
 * (top, bottom, left, right) with vertical collision relaxation so badges never
 * collide with neighboring pins, each other, or the central close hub.
 */
export function computeRadialFanPositions(
  centerX: number,
  centerY: number,
  count: number,
  viewportWidth: number,
  viewportHeight: number,
  labels?: string[]
): {
  anchorX: number;
  anchorY: number;
  ringRadius: number;
  slots: RadialFanSlot[];
} {
  if (count <= 0) {
    return { anchorX: centerX, anchorY: centerY, ringRadius: 0, slots: [] };
  }

  const desiredRadius =
    count <= 2 ? 74 : count <= 3 ? 82 : count <= 5 ? 94 : count <= 7 ? 106 : 118;
  const maxSafeRadius = Math.max(
    56,
    Math.min(viewportWidth * 0.24, viewportHeight * 0.26)
  );
  const ringRadius = Math.round(Math.min(desiredRadius, maxSafeRadius));

  const horizPad = Math.min(viewportWidth * 0.44, ringRadius + 164);
  const topPad = Math.min(viewportHeight * 0.36, ringRadius + 78);
  const bottomPad = Math.min(viewportHeight * 0.36, ringRadius + 58);

  const anchorX = Math.max(
    horizPad,
    Math.min(Math.max(horizPad, viewportWidth - horizPad), centerX)
  );
  const anchorY = Math.max(
    topPad,
    Math.min(Math.max(topPad, viewportHeight - bottomPad), centerY)
  );

  interface WorkingSlot {
    x: number;
    y: number;
    angleRad: number;
    labelAnchor: RadialLabelAnchor;
    labelX: number;
    labelY: number;
    initialLabelY: number;
    estWidth: number;
  }

  const working: WorkingSlot[] = [];
  for (let i = 0; i < count; i++) {
    const angleRad = -Math.PI / 2 + (i / count) * Math.PI * 2;
    const cosA = Math.cos(angleRad);
    const sinA = Math.sin(angleRad);
    const x = anchorX + cosA * ringRadius;
    const y = anchorY + sinA * ringRadius;

    let labelAnchor: RadialLabelAnchor;
    if (Math.abs(cosA) < 0.22 && sinA < 0) {
      labelAnchor = 'top';
    } else if (Math.abs(cosA) < 0.22 && sinA > 0) {
      labelAnchor = 'bottom';
    } else if (cosA >= 0) {
      labelAnchor = 'right';
    } else {
      labelAnchor = 'left';
    }

    const estWidth = estimateFanLabelWidth(labels?.[i]);
    let labelX = x;
    let labelY = y - FAN_PIN_HEAD_OFFSET_Y;

    if (labelAnchor === 'right') {
      labelX = x + 22;
      labelY = y - FAN_PIN_HEAD_OFFSET_Y;
    } else if (labelAnchor === 'left') {
      labelX = x - 22;
      labelY = y - FAN_PIN_HEAD_OFFSET_Y;
    } else if (labelAnchor === 'top') {
      labelX = x;
      labelY = y - 42;
    } else {
      labelX = x;
      labelY = y + 10;
    }

    working.push({
      x,
      y,
      angleRad,
      labelAnchor,
      labelX,
      labelY,
      initialLabelY: labelY,
      estWidth,
    });
  }

  // Deterministic vertical relaxation pass for left and right outward label columns
  const relaxSideColumn = (side: 'left' | 'right') => {
    const col = working.filter((s) => s.labelAnchor === side);
    if (col.length <= 1) return;

    col.sort((a, b) => a.labelY - b.labelY);
    const origMeanY =
      col.reduce((sum, s) => sum + s.labelY, 0) / col.length;

    // 1. Forward push to guarantee minimum center-to-center spacing
    for (let i = 1; i < col.length; i++) {
      const minAllowed = col[i - 1].labelY + FAN_LABEL_MIN_STEP_Y;
      if (col[i].labelY < minAllowed) {
        col[i].labelY = minAllowed;
      }
    }

    // 2. Re-center column around its natural average Y to preserve ring symmetry
    const newMeanY =
      col.reduce((sum, s) => sum + s.labelY, 0) / col.length;
    const shift = origMeanY - newMeanY;
    for (const s of col) {
      s.labelY += shift;
    }

    // 3. Soft-clamp inside viewport vertically while preserving spacing
    const minY = 24;
    const maxY = Math.max(minY + FAN_LABEL_MIN_STEP_Y * (col.length - 1), viewportHeight - 24);
    if (col[0].labelY < minY) {
      const pushDown = minY - col[0].labelY;
      for (const s of col) s.labelY += pushDown;
    }
    if (col[col.length - 1].labelY > maxY) {
      const pushUp = col[col.length - 1].labelY - maxY;
      for (const s of col) s.labelY -= pushUp;
    }
    // Final guarantee sweep
    for (let i = 1; i < col.length; i++) {
      const minAllowed = col[i - 1].labelY + FAN_LABEL_MIN_STEP_Y;
      if (col[i].labelY < minAllowed) {
        col[i].labelY = minAllowed;
      }
    }
  };

  relaxSideColumn('right');
  relaxSideColumn('left');

  // Ensure top and bottom apex labels stay cleanly clear of upper/lower side column badges
  const sideBoxes = working
    .filter((s) => s.labelAnchor === 'left' || s.labelAnchor === 'right')
    .map((s) => buildLabelBox(s.labelAnchor, s.labelX, s.labelY, s.estWidth));

  for (const s of working) {
    if (s.labelAnchor === 'top') {
      let box = buildLabelBox('top', s.labelX, s.labelY, s.estWidth);
      for (const sb of sideBoxes) {
        if (
          horizontalOverlap(box, sb) &&
          box.bottom > sb.top - FAN_LABEL_VERTICAL_GAP_PX
        ) {
          s.labelY = sb.top - FAN_LABEL_VERTICAL_GAP_PX;
          box = buildLabelBox('top', s.labelX, s.labelY, s.estWidth);
        }
      }
      if (s.labelY - FAN_LABEL_HEIGHT_PX < 10) {
        s.labelY = FAN_LABEL_HEIGHT_PX + 10;
      }
    } else if (s.labelAnchor === 'bottom') {
      let box = buildLabelBox('bottom', s.labelX, s.labelY, s.estWidth);
      for (const sb of sideBoxes) {
        if (
          horizontalOverlap(box, sb) &&
          box.top < sb.bottom + FAN_LABEL_VERTICAL_GAP_PX
        ) {
          s.labelY = sb.bottom + FAN_LABEL_VERTICAL_GAP_PX;
          box = buildLabelBox('bottom', s.labelX, s.labelY, s.estWidth);
        }
      }
      if (s.labelY + FAN_LABEL_HEIGHT_PX > viewportHeight - 10) {
        s.labelY = Math.max(10, viewportHeight - 10 - FAN_LABEL_HEIGHT_PX);
      }
    }
  }

  const slots: RadialFanSlot[] = working.map((s) => {
    const labelBox = buildLabelBox(
      s.labelAnchor,
      s.labelX,
      s.labelY,
      s.estWidth
    );
    return {
      x: s.x,
      y: s.y,
      angleRad: s.angleRad,
      labelAnchor: s.labelAnchor,
      labelX: s.labelX,
      labelY: s.labelY,
      labelBox,
      needsLeaderTick:
        (s.labelAnchor === 'left' || s.labelAnchor === 'right') &&
        Math.abs(s.labelY - s.initialLabelY) > 6,
    };
  });

  return { anchorX, anchorY, ringRadius, slots };
}

export interface HexClusterTileSlot {
  /** Axial honeycomb coordinates relative to the central close hex (0, 0) */
  q: number;
  r: number;
  /** Honeycomb ring index (1 = inner 6 conjoined tiles, 2 = outer spiraling ring) */
  ring: number;
  /** Zero-based spiral slot index */
  index: number;
  /** Pixel offset from the honeycomb center hex */
  dx: number;
  dy: number;
  /** Clamped screen center X/Y in CSS pixels */
  x: number;
  y: number;
  /** Staggered spring pop-out delay in milliseconds */
  delayMs: number;
}

export interface HexClusterLayout {
  /** Clamped screen center of the central close hex */
  anchorX: number;
  anchorY: number;
  /** Original projected map screen point before viewport edge clamping */
  originX: number;
  originY: number;
  /** Pixel distance between clamped hub and original map point (for subtle anchor tether) */
  tetherDistance: number;
  /** Flat-top hexagon circumradius in CSS pixels for outer POI tiles */
  hexRadius: number;
  /** Flat-top hexagon full width (2 * R) and height (sqrt(3) * R) for outer POI tiles */
  hexWidth: number;
  hexHeight: number;
  /** Smaller flat-top hexagon circumradius & dimensions for the central close hub */
  centerHexRadius: number;
  centerHexWidth: number;
  centerHexHeight: number;
  /** Uniform interlocking seam gap between adjacent conjoined hex edges */
  seamGap: number;
  /** Exact screen bounding box of the popped-out honeycomb */
  boundsLeft: number;
  boundsRight: number;
  boundsTop: number;
  boundsBottom: number;
  /** Screen anchor (center X, top Y) for the compact count dock positioned right below the hive */
  dockX: number;
  dockY: number;
  /** Ordered spiraling honeycomb slots for each displayed POI */
  slots: HexClusterTileSlot[];
  /** Optional conjoined Zoom-In hex slot when the cluster has more POIs than displayed */
  overflowSlot: HexClusterTileSlot | null;
}

const SQRT3 = Math.sqrt(3);

/**
 * Deterministic clockwise flat-top axial spiral starting from Ring 1 (12 o'clock)
 * and continuing cleanly around Ring 2 so every tile interlocks seamlessly around
 * the central close hex at (0, 0).
 */
const HEX_SPIRAL_COORDS: ReadonlyArray<{ q: number; r: number; ring: number }> = [
  // Ring 1 — 6 hexes directly sharing edges with the center close hex
  { q: 0, r: -1, ring: 1 }, // 12 o'clock
  { q: 1, r: -1, ring: 1 }, // 2 o'clock
  { q: 1, r: 0, ring: 1 },  // 4 o'clock
  { q: 0, r: 1, ring: 1 },  // 6 o'clock
  { q: -1, r: 1, ring: 1 }, // 8 o'clock
  { q: -1, r: 0, ring: 1 }, // 10 o'clock
  // Ring 2 — 12 outer spiraling hexes interlocking cleanly onto Ring 1
  { q: 0, r: -2, ring: 2 },
  { q: 1, r: -2, ring: 2 },
  { q: 2, r: -2, ring: 2 },
  { q: 2, r: -1, ring: 2 },
  { q: 2, r: 0, ring: 2 },
  { q: 1, r: 1, ring: 2 },
  { q: 0, r: 2, ring: 2 },
  { q: -1, r: 2, ring: 2 },
  { q: -2, r: 2, ring: 2 },
  { q: -2, r: 1, ring: 2 },
  { q: -2, r: 0, ring: 2 },
  { q: -1, r: -1, ring: 2 },
];

/**
 * Computes an interlocking flat-top hexagonal honeycomb centered on a smaller Close hex at (0, 0),
 * expanding in spiraling rings so every marker has a generous non-overlapping tile for its
 * icon and two-line name, clamped cleanly inside HUD-safe viewport bounds with room underneath
 * for the docked count bar.
 */
export function computeHexHoneycombLayout(
  originX: number,
  originY: number,
  count: number,
  viewportWidth: number,
  viewportHeight: number,
  hasOverflow = false
): HexClusterLayout {
  const seamGap = 4;
  const totalOuterCells = Math.min(
    HEX_SPIRAL_COORDS.length,
    Math.max(0, count) + (hasOverflow ? 1 : 0)
  );
  const usesRing2 = totalOuterCells > 6;

  // Responsive flat-top hex circumradius ensuring generous readable 2-line titles
  // while keeping multi-ring hives comfortably inside desktop and mobile viewports
  let hexRadius = usesRing2 ? 48 : 52;
  if (viewportWidth < 520 || viewportHeight < 520) {
    hexRadius = usesRing2 ? 38 : 42;
  } else if (viewportWidth < 768 || viewportHeight < 640) {
    hexRadius = usesRing2 ? 43 : 47;
  }

  const hexWidth = hexRadius * 2;
  const hexHeight = hexRadius * SQRT3;
  // Compact jewel-like center close hex (~52% of outer POI hex radius, >= 44px width for accessible tap)
  const centerHexRadius = Math.max(22, Math.round(hexRadius * 0.52));
  const centerHexWidth = centerHexRadius * 2;
  const centerHexHeight = centerHexRadius * SQRT3;
  const pitchR = hexRadius + seamGap / SQRT3;

  const toOffset = (q: number, r: number) => ({
    dx: pitchR * 1.5 * q,
    dy: pitchR * SQRT3 * (r + q * 0.5),
  });

  // Compute exact honeycomb bounding box around (0, 0) including center hex + all outer cells
  let minOx = -centerHexRadius;
  let maxOx = centerHexRadius;
  let minOy = -centerHexHeight * 0.5;
  let maxOy = centerHexHeight * 0.5;

  const rawCells: Array<{
    q: number;
    r: number;
    ring: number;
    index: number;
    dx: number;
    dy: number;
    delayMs: number;
  }> = [];

  for (let i = 0; i < totalOuterCells; i++) {
    const coord = HEX_SPIRAL_COORDS[i];
    const { dx, dy } = toOffset(coord.q, coord.r);
    if (dx - hexRadius < minOx) minOx = dx - hexRadius;
    if (dx + hexRadius > maxOx) maxOx = dx + hexRadius;
    if (dy - hexHeight * 0.5 < minOy) minOy = dy - hexHeight * 0.5;
    if (dy + hexHeight * 0.5 > maxOy) maxOy = dy + hexHeight * 0.5;

    const delayMs =
      coord.ring === 1 ? i * 24 : 115 + Math.min(i - 6, 8) * 24;

    rawCells.push({
      q: coord.q,
      r: coord.r,
      ring: coord.ring,
      index: i,
      dx,
      dy,
      delayMs,
    });
  }

  // Clamp hive center cleanly inside HUD-safe viewport bounds, reserving room below
  // for the compact count dock directly underneath the popped-out honeycomb
  const padLeft = 16;
  const padRight = 16;
  const padTop = 68;
  const padBottom = Math.min(112, Math.max(86, Math.round(viewportHeight * 0.15)));

  const minAnchorX = padLeft - minOx;
  const maxAnchorX = viewportWidth - padRight - maxOx;
  const anchorX =
    minAnchorX <= maxAnchorX
      ? Math.max(minAnchorX, Math.min(maxAnchorX, originX))
      : (viewportWidth - (minOx + maxOx)) * 0.5;

  const minAnchorY = padTop - minOy;
  const maxAnchorY = viewportHeight - padBottom - maxOy;
  const anchorY =
    minAnchorY <= maxAnchorY
      ? Math.max(minAnchorY, Math.min(maxAnchorY, originY))
      : (viewportHeight - (minOy + maxOy)) * 0.5;

  const poiSlotCount = Math.min(count, HEX_SPIRAL_COORDS.length - (hasOverflow ? 1 : 0));
  const slots: HexClusterTileSlot[] = [];

  for (let i = 0; i < poiSlotCount; i++) {
    const c = rawCells[i];
    slots.push({
      ...c,
      x: anchorX + c.dx,
      y: anchorY + c.dy,
    });
  }

  let overflowSlot: HexClusterTileSlot | null = null;
  if (hasOverflow && rawCells.length > poiSlotCount) {
    const c = rawCells[poiSlotCount];
    overflowSlot = {
      ...c,
      x: anchorX + c.dx,
      y: anchorY + c.dy,
    };
  }

  const boundsLeft = anchorX + minOx;
  const boundsRight = anchorX + maxOx;
  const boundsTop = anchorY + minOy;
  const boundsBottom = anchorY + maxOy;

  const dockHalfSafety = Math.min(124, Math.max(72, viewportWidth * 0.3));
  const dockX =
    dockHalfSafety <= viewportWidth - dockHalfSafety
      ? Math.max(dockHalfSafety, Math.min(viewportWidth - dockHalfSafety, anchorX))
      : viewportWidth * 0.5;
  const dockY = Math.min(Math.max(padTop, viewportHeight - 54), boundsBottom + 10);

  return {
    anchorX,
    anchorY,
    originX,
    originY,
    tetherDistance: Math.hypot(anchorX - originX, anchorY - originY),
    hexRadius,
    hexWidth,
    hexHeight,
    centerHexRadius,
    centerHexWidth,
    centerHexHeight,
    seamGap,
    boundsLeft,
    boundsRight,
    boundsTop,
    boundsBottom,
    dockX,
    dockY,
    slots,
    overflowSlot,
  };
}
