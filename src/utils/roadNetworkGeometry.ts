import type { ElevationGrid } from './gtadbGeo';
import { sampleElevationMeters } from './gtadbGeo';

export type RoadRenderTier =
  | 'highway'
  | 'major'
  | 'bus'
  | 'local'
  | 'path'
  | 'rail'
  | 'waterway'
  | 'aviation';

export const ALL_ROAD_RENDER_TIERS: RoadRenderTier[] = [
  'highway',
  'major',
  'bus',
  'local',
  'path',
  'rail',
  'waterway',
  'aviation',
];

/**
 * Procedural WebGL2 comic line-art pattern IDs rendered cleanly in ROAD_COMIC_FS:
 * 0 = solid inked road fill
 * 1 = highway center lane stripe (Sunset Coral-Gold over Hot Magenta)
 * 2 = MetroBus dashed transit blocks (Acid-Gold over dark plum ink)
 * 3 = backcountry trail dotted comic ticks
 * 4 = rail / metro perpendicular sleeper cross-ties
 * 5 = maritime ferry wave-dashed chevrons
 * 6 = airport runway crisp white centerline dashes
 */
export const ROAD_PATTERN_ID: Record<RoadRenderTier, number> = {
  highway: 1,
  major: 0,
  bus: 2,
  local: 0,
  path: 3,
  rail: 4,
  waterway: 5,
  aviation: 6,
};

export interface RawGtadbRoadGraph {
  nodes: Array<[number, number]>;
  edges: Array<[number, number, number, number, number?, number?]>;
  types: string[];
  names?: string[];
}

export interface RoadTierRibbonBuffers {
  tier: RoadRenderTier;
  /** Thick comic ink casing triangle list: 3 floats per vertex (x, y_elev, -z) */
  casingVertices: Float32Array;
  casingVertexCount: number;
  /**
   * High-contrast inner core triangle list: 5 floats per vertex
   * (x, y_elev, -z, alongMeters, acrossNorm[-1..+1]) for procedural HD comic patterns
   */
  coreVertices: Float32Array;
  coreVertexCount: number;
}

export interface GtadbRoadNetworkMeshes {
  highway: RoadTierRibbonBuffers;
  major: RoadTierRibbonBuffers;
  bus: RoadTierRibbonBuffers;
  local: RoadTierRibbonBuffers;
  path: RoadTierRibbonBuffers;
  rail: RoadTierRibbonBuffers;
  waterway: RoadTierRibbonBuffers;
  aviation: RoadTierRibbonBuffers;
  totalEdges: number;
  busEdges: number;
}

export type RgbaTuple = [number, number, number, number];

export interface RoadTierColorPair {
  casing: RgbaTuple;
  core: RgbaTuple;
  /** Secondary procedural comic ink / stripe / tie / dash accent */
  accent: RgbaTuple;
}

/**
 * 80s–90s Vice Comic High-Contrast Palette (Sunset Coral, Electric Cyan,
 * Lush Emerald, Hot Magenta & Acid Gold with bold deep-plum comic ink casings).
 * Every transportation purpose has a distinct hue + luminance + procedural pattern
 * so Bus Routes, Car Expressways, Car Arterials, Local Streets, Trails, Rail,
 * Ferry Waterways, and Airport Runways are unmistakable at a glance.
 */
export const VICE_ROAD_TIER_COLORS: Record<
  'dark' | 'light',
  Record<RoadRenderTier, RoadTierColorPair>
> = {
  dark: {
    // Car Expressways & Highways: Smooth Hot Vice Magenta ribbon with solid dark-plum ink border & soft rose sheen
    highway: {
      casing: [0.10, 0.02, 0.15, 1.0],
      core: [0.96, 0.22, 0.60, 1.0],
      accent: [1.0, 0.82, 0.92, 1.0],
    },
    // Major Car Arterials & State Routes: Smooth Sunset Coral-Tangerine ribbon with solid ink border
    major: {
      casing: [0.13, 0.03, 0.15, 1.0],
      core: [0.98, 0.49, 0.29, 1.0],
      accent: [1.0, 0.86, 0.70, 1.0],
    },
    // Dedicated MetroBus Transit Routes: Electric 80s Acid-Gold / Taxi Amber dashed blocks
    bus: {
      casing: [0.11, 0.03, 0.15, 1.0],
      core: [1.0, 0.86, 0.14, 1.0],
      accent: [0.16, 0.04, 0.22, 1.0],
    },
    // Local Residential & City Car Streets: Calm Lavender-Ivory over plum ink
    local: {
      casing: [0.13, 0.05, 0.20, 1.0],
      core: [0.89, 0.78, 0.95, 1.0],
      accent: [0.98, 0.92, 1.0, 1.0],
    },
    // Backcountry Trails, Dirt Roads & Footpaths: Warm Peach-Ochre with dark comic dots
    path: {
      casing: [0.16, 0.06, 0.12, 0.96],
      core: [0.93, 0.64, 0.44, 0.98],
      accent: [0.34, 0.12, 0.18, 1.0],
    },
    // Rail, Train, Metro & Metromover: Vivid Amethyst-Violet with crisp white-lilac ties
    rail: {
      casing: [0.08, 0.02, 0.20, 1.0],
      core: [0.64, 0.34, 1.0, 1.0],
      accent: [0.96, 0.88, 1.0, 1.0],
    },
    // Maritime Ferry & Water Transit Paths: Electric Neon Cyan wave-dashes
    waterway: {
      casing: [0.04, 0.08, 0.22, 0.92],
      core: [0.14, 0.94, 0.98, 0.98],
      accent: [0.94, 1.0, 1.0, 0.98],
    },
    // Airport Runways & Taxiways: Deep Graphite-Plum tarmac with crisp white dashes
    aviation: {
      casing: [0.09, 0.03, 0.14, 1.0],
      core: [0.34, 0.26, 0.44, 1.0],
      accent: [0.98, 0.96, 1.0, 1.0],
    },
  },
  light: {
    // Car Expressways & Highways: Smooth Vice Crimson-Magenta ribbon with solid dark-plum ink border & soft rose sheen
    highway: {
      casing: [0.15, 0.03, 0.21, 1.0],
      core: [0.86, 0.11, 0.48, 1.0],
      accent: [1.0, 0.78, 0.90, 1.0],
    },
    // Major Car Arterials & State Routes: Smooth Sunset Coral-Orange ribbon with solid ink border
    major: {
      casing: [0.19, 0.04, 0.18, 1.0],
      core: [0.94, 0.38, 0.18, 1.0],
      accent: [1.0, 0.84, 0.66, 1.0],
    },
    // Dedicated MetroBus Transit Routes: Sunlit 80s Taxi-Gold dashed transit ribbon
    bus: {
      casing: [0.16, 0.04, 0.20, 1.0],
      core: [0.98, 0.78, 0.06, 1.0],
      accent: [0.18, 0.04, 0.24, 1.0],
    },
    // Local Residential & City Car Streets: Crisp Rose-Pearl with dark plum ink outline
    local: {
      casing: [0.24, 0.10, 0.30, 1.0],
      core: [0.99, 0.93, 0.98, 1.0],
      accent: [1.0, 0.98, 1.0, 1.0],
    },
    // Backcountry Trails, Dirt Roads & Footpaths: Warm Apricot-Terracotta with comic dots
    path: {
      casing: [0.26, 0.10, 0.14, 0.96],
      core: [0.88, 0.54, 0.30, 0.98],
      accent: [0.34, 0.10, 0.16, 1.0],
    },
    // Rail, Train, Metro & Metromover: Deep Electric Violet with bright cross-ties
    rail: {
      casing: [0.14, 0.04, 0.30, 1.0],
      core: [0.48, 0.18, 0.92, 1.0],
      accent: [0.97, 0.92, 1.0, 1.0],
    },
    // Maritime Ferry & Water Transit Paths: High-contrast Electric Turquoise-Cyan wave dashes
    waterway: {
      casing: [0.05, 0.16, 0.32, 0.94],
      core: [0.04, 0.78, 0.88, 0.98],
      accent: [0.95, 1.0, 1.0, 0.98],
    },
    // Airport Runways & Taxiways: Satin Slate-Plum tarmac with crisp white dashes
    aviation: {
      casing: [0.14, 0.06, 0.20, 1.0],
      core: [0.44, 0.36, 0.54, 1.0],
      accent: [1.0, 0.99, 1.0, 1.0],
    },
  },
};

export const VICE_ROUTE_RIBBON_COLORS = {
  dark: {
    casing: [0.10, 0.02, 0.16, 0.99] as RgbaTuple,
    fastestCore: [1.0, 0.28, 0.68, 1.0] as RgbaTuple,
    fastestAccent: [1.0, 0.90, 0.36, 1.0] as RgbaTuple,
    scenicCore: [0.10, 0.92, 0.82, 1.0] as RgbaTuple,
    scenicAccent: [0.94, 1.0, 0.98, 1.0] as RgbaTuple,
    casingHex: 'rgba(26, 6, 40, 0.95)',
    fastestHex: '#FF47AD',
    scenicHex: '#1AEBD1',
  },
  light: {
    casing: [0.15, 0.03, 0.22, 0.98] as RgbaTuple,
    fastestCore: [0.86, 0.08, 0.46, 1.0] as RgbaTuple,
    fastestAccent: [1.0, 0.86, 0.28, 1.0] as RgbaTuple,
    scenicCore: [0.04, 0.72, 0.64, 1.0] as RgbaTuple,
    scenicAccent: [0.96, 1.0, 0.99, 1.0] as RgbaTuple,
    casingHex: 'rgba(38, 8, 56, 0.94)',
    fastestHex: '#DB1475',
    scenicHex: '#0AB8A3',
  },
} as const;

/**
 * Regional MetroBus service hubs used to identify real GTADB arterial corridors
 * carrying scheduled Leonida public bus lines across cities & the Keys.
 */
const METRO_BUS_HUBS: Array<{ x: number; y: number; radius: number }> = [
  { x: 180, y: 420, radius: 2250 }, // Vice City Downtown & Little Cuba
  { x: 1720, y: 900, radius: 1900 }, // Vice Beach & Ocean Drive
  { x: -6887, y: 3829, radius: 1850 }, // Port Gellhorn
  { x: -2812, y: 4021, radius: 1550 }, // Ambrosia
  { x: -2665, y: -5978, radius: 2400 }, // Leonida Keys Busway
];

/**
 * Maps GTADB transportation edge labels into primary cartographic hierarchy tiers.
 * Bus corridors are additionally extracted as a dedicated overlay tier from major
 * transit boulevards & arterial spines.
 */
export function classifyRoadTier(rawType: string): RoadRenderTier {
  const t = (rawType || '').toLowerCase().trim();
  if (
    t === 'bus' ||
    t === 'bus route' ||
    t === 'busway' ||
    t === 'transit' ||
    t.includes('bus')
  ) {
    return 'bus';
  }
  if (
    t === 'highway' ||
    t === 'highway link' ||
    t === 'freeway' ||
    t === 'motorway' ||
    t === 'expressway' ||
    t === 'race track'
  ) {
    return 'highway';
  }
  if (
    t === 'route' ||
    t === 'route link' ||
    t === 'primary' ||
    t === 'secondary' ||
    t === 'arterial' ||
    t === 'bridge'
  ) {
    return 'major';
  }
  if (
    t === 'train' ||
    t === 'metro' ||
    t === 'metro mover' ||
    t === 'rail' ||
    t === 'railway' ||
    t === 'subway' ||
    t === 'tram' ||
    t.includes('rail') ||
    t.includes('metro') ||
    t.includes('train')
  ) {
    return 'rail';
  }
  if (
    t === 'ferry' ||
    t === 'boat' ||
    t === 'waterway' ||
    t === 'water route' ||
    t === 'shipping' ||
    t.includes('ferry') ||
    t.includes('water')
  ) {
    return 'waterway';
  }
  if (
    t === 'runway' ||
    t === 'taxiway' ||
    t === 'apron' ||
    t === 'airstrip' ||
    t.includes('runway') ||
    t.includes('taxiway')
  ) {
    return 'aviation';
  }
  if (
    t === 'dirt road' ||
    t === 'offroad' ||
    t === 'bike lane' ||
    t === 'trail' ||
    t === 'path' ||
    t === 'footway' ||
    t === 'footpath' ||
    t === 'walkway' ||
    t === 'alleyway' ||
    t === 'track' ||
    t.includes('path') ||
    t.includes('trail') ||
    t.includes('dirt')
  ) {
    return 'path';
  }
  return 'local';
}

/**
 * Determines whether a road edge carries a MetroBus public transit corridor so
 * dedicated Acid-Gold dashed bus routes overlay cleanly over genuine arterials
 * and named city boulevards without obscuring private car streets.
 */
export function isMetroBusCorridorEdge(
  baseTier: RoadRenderTier,
  rawName: string,
  midX: number,
  midY: number
): boolean {
  if (baseTier === 'bus') return true;
  if (baseTier !== 'major' && baseTier !== 'local') return false;

  const cleanName = (rawName || '').toLowerCase();
  const isNamedTransitBoulevard =
    cleanName.includes('blvd') ||
    cleanName.includes('shore') ||
    cleanName.includes('ocean') ||
    cleanName.includes('ave') ||
    cleanName.includes('bus');

  if (baseTier === 'local' && !isNamedTransitBoulevard) {
    return false;
  }

  for (let i = 0; i < METRO_BUS_HUBS.length; i++) {
    const hub = METRO_BUS_HUBS[i];
    const dx = midX - hub.x;
    const dy = midY - hub.y;
    if (dx * dx + dy * dy <= hub.radius * hub.radius) {
      return true;
    }
  }
  return false;
}

const TIER_SPECS: Record<
  RoadRenderTier,
  {
    casingHalfW: number;
    coreHalfW: number;
    casingLift: number;
    coreLift: number;
    smoothIterations: number;
    maxCornerCut: number;
    sharpPinDot: number;
  }
> = {
  highway: {
    casingHalfW: 13.4,
    coreHalfW: 10.2,
    casingLift: 3.6,
    coreLift: 4.5,
    smoothIterations: 2,
    maxCornerCut: 28,
    sharpPinDot: -0.35,
  },
  major: {
    casingHalfW: 9.6,
    coreHalfW: 7.2,
    casingLift: 2.8,
    coreLift: 3.5,
    smoothIterations: 2,
    maxCornerCut: 22,
    sharpPinDot: -0.2,
  },
  bus: {
    casingHalfW: 5.2,
    coreHalfW: 3.6,
    casingLift: 4.0,
    coreLift: 4.8,
    smoothIterations: 2,
    maxCornerCut: 22,
    sharpPinDot: -0.2,
  },
  rail: {
    casingHalfW: 7.6,
    coreHalfW: 5.0,
    casingLift: 2.6,
    coreLift: 3.2,
    smoothIterations: 2,
    maxCornerCut: 24,
    sharpPinDot: -0.2,
  },
  aviation: {
    casingHalfW: 14.8,
    coreHalfW: 11.4,
    casingLift: 2.3,
    coreLift: 2.9,
    smoothIterations: 0,
    maxCornerCut: 0,
    sharpPinDot: 1.0,
  },
  waterway: {
    casingHalfW: 6.8,
    coreHalfW: 4.6,
    casingLift: 2.2,
    coreLift: 2.8,
    smoothIterations: 2,
    maxCornerCut: 30,
    sharpPinDot: -0.25,
  },
  local: {
    casingHalfW: 6.4,
    coreHalfW: 4.4,
    casingLift: 2.1,
    coreLift: 2.7,
    smoothIterations: 1,
    maxCornerCut: 12,
    sharpPinDot: 0.2,
  },
  path: {
    casingHalfW: 5.6,
    coreHalfW: 3.8,
    casingLift: 1.8,
    coreLift: 2.3,
    smoothIterations: 1,
    maxCornerCut: 12,
    sharpPinDot: 0.2,
  },
};

export interface StitchedPolylinePoint {
  x: number;
  y: number;
  /** True for endpoints & multi-way intersections whose exact position must remain pinned */
  pinned: boolean;
}

export interface StitchedPolylineChain {
  points: StitchedPolylinePoint[];
  isClosed: boolean;
}

interface TierEdgeRef {
  u: number;
  v: number;
}

/**
 * Stitches disconnected graph edges of the same tier into continuous ordered
 * polyline chains (and closed loops for roundabouts / race tracks) so highway
 * curves and transit corridors smooth and render as unbroken ribbons.
 */
export function stitchTierPolylines(
  nodes: Array<[number, number]>,
  edges: TierEdgeRef[]
): StitchedPolylineChain[] {
  if (edges.length === 0) return [];

  const adj = new Map<number, number[]>();
  const addAdj = (nodeId: number, edgeIdx: number) => {
    let list = adj.get(nodeId);
    if (!list) {
      list = [];
      adj.set(nodeId, list);
    }
    list.push(edgeIdx);
  };

  for (let i = 0; i < edges.length; i++) {
    addAdj(edges[i].u, i);
    addAdj(edges[i].v, i);
  }

  const visited = new Uint8Array(edges.length);
  const chains: StitchedPolylineChain[] = [];

  const otherNode = (edgeIdx: number, nodeId: number) => {
    const e = edges[edgeIdx];
    return e.u === nodeId ? e.v : e.u;
  };

  const pickBestNextEdge = (
    prevNode: number,
    currNode: number
  ): number => {
    const incident = adj.get(currNode);
    if (!incident) return -1;

    // Degree-2 node: continue directly along the only unvisited edge
    if (incident.length === 2) {
      for (let i = 0; i < 2; i++) {
        if (!visited[incident[i]]) return incident[i];
      }
      return -1;
    }

    // Multi-way junction (e.g. highway ramp merge): continue only along a nearly
    // straight main continuation (dot > 0.78) so ramps cleanly anchor at the junction
    const pPrev = nodes[prevNode];
    const pCurr = nodes[currNode];
    const inDx = pCurr[0] - pPrev[0];
    const inDy = pCurr[1] - pPrev[1];
    const inLen = Math.hypot(inDx, inDy);
    if (inLen < 1e-4) return -1;
    const inUx = inDx / inLen;
    const inUy = inDy / inLen;

    let bestEdge = -1;
    let bestDot = 0.78;
    for (let i = 0; i < incident.length; i++) {
      const eIdx = incident[i];
      if (visited[eIdx]) continue;
      const nextId = otherNode(eIdx, currNode);
      const pNext = nodes[nextId];
      const outDx = pNext[0] - pCurr[0];
      const outDy = pNext[1] - pCurr[1];
      const outLen = Math.hypot(outDx, outDy);
      if (outLen < 1e-4) continue;
      const dot = (inUx * outDx + inUy * outDy) / outLen;
      if (dot > bestDot) {
        bestDot = dot;
        bestEdge = eIdx;
      }
    }
    return bestEdge;
  };

  const traceFrom = (startNode: number, firstEdge: number) => {
    visited[firstEdge] = 1;
    const nodeSeq: number[] = [startNode];
    let prev = startNode;
    let curr = otherNode(firstEdge, startNode);
    nodeSeq.push(curr);

    while (curr !== startNode) {
      const nextEdge = pickBestNextEdge(prev, curr);
      if (nextEdge === -1) break;
      visited[nextEdge] = 1;
      const nextNode = otherNode(nextEdge, curr);
      prev = curr;
      curr = nextNode;
      nodeSeq.push(curr);
    }

    const isClosed =
      nodeSeq.length >= 4 &&
      nodeSeq[0] === nodeSeq[nodeSeq.length - 1] &&
      (adj.get(startNode)?.length ?? 0) === 2;

    if (isClosed) {
      // Remove duplicate closing node for cyclic smoothing
      nodeSeq.pop();
    }

    const points: StitchedPolylinePoint[] = nodeSeq.map((nid, idx) => {
      const pt = nodes[nid];
      const deg = adj.get(nid)?.length ?? 0;
      const isEndpoint = !isClosed && (idx === 0 || idx === nodeSeq.length - 1);
      return {
        x: pt[0],
        y: pt[1],
        pinned: isEndpoint || deg !== 2,
      };
    });

    if (points.length >= 2) {
      chains.push({ points, isClosed });
    }
  };

  // Phase 1: Start chains from endpoints and multi-way junctions (deg !== 2)
  for (const [nodeId, incident] of adj.entries()) {
    if (incident.length === 2) continue;
    for (let i = 0; i < incident.length; i++) {
      const eIdx = incident[i];
      if (!visited[eIdx]) {
        traceFrom(nodeId, eIdx);
      }
    }
  }

  // Phase 2: Trace any remaining pure closed loops (roundabouts, race tracks)
  for (let i = 0; i < edges.length; i++) {
    if (!visited[i]) {
      traceFrom(edges[i].u, i);
    }
  }

  return chains;
}

/**
 * Applies distance-clamped Chaikin corner-cutting subdivision so polygonal highway
 * bends and ramps become smooth curved splines while long straightaways stay
 * razor-straight and endpoints/multi-way junctions stay pinned to exact coordinates.
 */
export function smoothPolylineChain(
  chain: StitchedPolylineChain,
  iterations: number,
  maxCornerCutMeters: number,
  sharpPinDot: number
): StitchedPolylineChain {
  if (iterations <= 0 || chain.points.length < 3 || maxCornerCutMeters <= 0) {
    return chain;
  }

  let pts = chain.points;
  const isClosed = chain.isClosed;

  for (let iter = 0; iter < iterations; iter++) {
    const n = pts.length;
    if (n < 3) break;
    const nextPts: StitchedPolylinePoint[] = [];

    if (!isClosed) {
      nextPts.push(pts[0]);
      for (let i = 1; i < n - 1; i++) {
        const prev = pts[i - 1];
        const curr = pts[i];
        const next = pts[i + 1];

        if (curr.pinned) {
          nextPts.push(curr);
          continue;
        }

        const dx1 = prev.x - curr.x;
        const dy1 = prev.y - curr.y;
        const len1 = Math.hypot(dx1, dy1);
        const dx2 = next.x - curr.x;
        const dy2 = next.y - curr.y;
        const len2 = Math.hypot(dx2, dy2);

        if (len1 < 1.2 || len2 < 1.2) {
          nextPts.push(curr);
          continue;
        }

        // Tangent alignment along path: dirIn = (curr - prev), dirOut = (next - curr)
        const dot = (-dx1 * dx2 + -dy1 * dy2) / (len1 * len2);
        // Almost perfectly collinear or intentionally sharp corner -> keep as-is
        if (dot > 0.996 || dot < sharpPinDot) {
          nextPts.push(curr);
          continue;
        }

        const cut1 = Math.min(len1 * 0.28, maxCornerCutMeters);
        const cut2 = Math.min(len2 * 0.28, maxCornerCutMeters);
        nextPts.push({
          x: curr.x + (dx1 / len1) * cut1,
          y: curr.y + (dy1 / len1) * cut1,
          pinned: false,
        });
        nextPts.push({
          x: curr.x + (dx2 / len2) * cut2,
          y: curr.y + (dy2 / len2) * cut2,
          pinned: false,
        });
      }
      nextPts.push(pts[n - 1]);
    } else {
      for (let i = 0; i < n; i++) {
        const prev = pts[(i - 1 + n) % n];
        const curr = pts[i];
        const next = pts[(i + 1) % n];

        if (curr.pinned) {
          nextPts.push(curr);
          continue;
        }

        const dx1 = prev.x - curr.x;
        const dy1 = prev.y - curr.y;
        const len1 = Math.hypot(dx1, dy1);
        const dx2 = next.x - curr.x;
        const dy2 = next.y - curr.y;
        const len2 = Math.hypot(dx2, dy2);

        if (len1 < 1.2 || len2 < 1.2) {
          nextPts.push(curr);
          continue;
        }

        const dot = (-dx1 * dx2 + -dy1 * dy2) / (len1 * len2);
        if (dot > 0.996 || dot < sharpPinDot) {
          nextPts.push(curr);
          continue;
        }

        const cut1 = Math.min(len1 * 0.28, maxCornerCutMeters);
        const cut2 = Math.min(len2 * 0.28, maxCornerCutMeters);
        nextPts.push({
          x: curr.x + (dx1 / len1) * cut1,
          y: curr.y + (dy1 / len1) * cut1,
          pinned: false,
        });
        nextPts.push({
          x: curr.x + (dx2 / len2) * cut2,
          y: curr.y + (dy2 / len2) * cut2,
          pinned: false,
        });
      }
    }

    pts = nextPts;
  }

  return { points: pts, isClosed };
}

function subdivideLongSpansForRelief(
  chain: StitchedPolylineChain,
  maxSpanMeters: number
): StitchedPolylineChain {
  const pts = chain.points;
  const n = pts.length;
  if (n < 2) return chain;
  const out: StitchedPolylinePoint[] = [];
  const segCount = chain.isClosed ? n : n - 1;

  for (let i = 0; i < segCount; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % n];
    out.push(a);
    const dist = Math.hypot(b.x - a.x, b.y - a.y);
    if (dist > maxSpanMeters) {
      const steps = Math.ceil(dist / maxSpanMeters);
      for (let s = 1; s < steps; s++) {
        const t = s / steps;
        out.push({
          x: a.x + (b.x - a.x) * t,
          y: a.y + (b.y - a.y) * t,
          pinned: false,
        });
      }
    }
  }
  if (!chain.isClosed) {
    out.push(pts[n - 1]);
  }
  return { points: out, isClosed: chain.isClosed };
}

function pushCasingTri(
  out: number[],
  ax: number,
  ay: number,
  az: number,
  bx: number,
  by: number,
  bz: number,
  cx: number,
  cy: number,
  cz: number
) {
  out.push(ax, az, -ay, bx, bz, -by, cx, cz, -cy);
}

function pushCoreTri(
  out: number[],
  ax: number,
  ay: number,
  az: number,
  aAlong: number,
  aAcross: number,
  bx: number,
  by: number,
  bz: number,
  bAlong: number,
  bAcross: number,
  cx: number,
  cy: number,
  cz: number,
  cAlong: number,
  cAcross: number
) {
  out.push(
    ax,
    az,
    -ay,
    aAlong,
    aAcross,
    bx,
    bz,
    -by,
    bAlong,
    bAcross,
    cx,
    cz,
    -cy,
    cAlong,
    cAcross
  );
}

/**
 * Emits a watertight semicircular round cap at an open ribbon endpoint so ramps,
 * intersections, and cul-de-sacs never show protruding rectangular corner ears.
 */
function emitRoundCap(
  cx: number,
  cy: number,
  cz: number,
  nx: number,
  ny: number,
  tx: number,
  ty: number,
  halfW: number,
  isStart: boolean,
  alongVal: number,
  isCore: boolean,
  out: number[]
) {
  // Direction pointing outward away from the segment
  const dirX = isStart ? -tx : tx;
  const dirY = isStart ? -ty : ty;
  const segments = 4;
  // Sweep from +N around outward dir to -N
  const baseAngle = Math.atan2(ny, nx);
  const outAngle = Math.atan2(dirY, dirX);
  let delta = outAngle - baseAngle;
  while (delta > Math.PI) delta -= Math.PI * 2;
  while (delta < -Math.PI) delta += Math.PI * 2;
  const totalSweep = delta >= 0 ? Math.PI : -Math.PI;

  for (let s = 0; s < segments; s++) {
    const a0 = baseAngle + (totalSweep * s) / segments;
    const a1 = baseAngle + (totalSweep * (s + 1)) / segments;
    const p0x = cx + Math.cos(a0) * halfW;
    const p0y = cy + Math.sin(a0) * halfW;
    const p1x = cx + Math.cos(a1) * halfW;
    const p1y = cy + Math.sin(a1) * halfW;

    if (isCore) {
      // Signed across value projects smoothly from +1 at +N through 0 at tip to -1 at -N
      const ac0 = Math.cos((Math.PI * s) / segments);
      const ac1 = Math.cos((Math.PI * (s + 1)) / segments);
      pushCoreTri(
        out,
        cx,
        cy,
        cz,
        alongVal,
        0.0,
        p0x,
        p0y,
        cz,
        alongVal,
        ac0,
        p1x,
        p1y,
        cz,
        alongVal,
        ac1
      );
    } else {
      pushCasingTri(out, cx, cy, cz, p0x, p0y, cz, p1x, p1y, cz);
    }
  }
}

/**
 * Emits a continuous, non-overlapping mitered/beveled triangle ribbon (either
 * 3-float casing or 5-float UV-parametrized core) along a smoothed polyline.
 */
function emitContinuousRibbonLayer(
  pts: Array<{ x: number; y: number }>,
  elevs: Float32Array,
  isClosed: boolean,
  halfW: number,
  lift: number,
  isCore: boolean,
  out: number[]
) {
  const n = pts.length;
  if (n < 2) return;

  const segCount = isClosed ? n : n - 1;
  const tx = new Float32Array(segCount);
  const ty = new Float32Array(segCount);
  const nx = new Float32Array(segCount);
  const ny = new Float32Array(segCount);
  const segLen = new Float32Array(segCount);
  const along = new Float32Array(segCount + 1);

  let cumAlong = 0;
  for (let i = 0; i < segCount; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % n];
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const len = Math.hypot(dx, dy);
    const inv = len > 1e-5 ? 1 / len : 0;
    tx[i] = dx * inv;
    ty[i] = dy * inv;
    nx[i] = -ty[i];
    ny[i] = tx[i];
    segLen[i] = len;
    along[i] = cumAlong;
    cumAlong += len;
  }
  along[segCount] = cumAlong;

  // Per-segment left/right endpoint offsets so mitered bends share exact vertices
  // (zero overlap, zero gaps) and sharp bends emit clean rounded outer bevel fans
  const segStartLx = new Float32Array(segCount);
  const segStartLy = new Float32Array(segCount);
  const segStartRx = new Float32Array(segCount);
  const segStartRy = new Float32Array(segCount);
  const segEndLx = new Float32Array(segCount);
  const segEndLy = new Float32Array(segCount);
  const segEndRx = new Float32Array(segCount);
  const segEndRy = new Float32Array(segCount);

  for (let i = 0; i < segCount; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % n];
    const ox = nx[i] * halfW;
    const oy = ny[i] * halfW;
    segStartLx[i] = a.x + ox;
    segStartLy[i] = a.y + oy;
    segStartRx[i] = a.x - ox;
    segStartRy[i] = a.y - oy;
    segEndLx[i] = b.x + ox;
    segEndLy[i] = b.y + oy;
    segEndRx[i] = b.x - ox;
    segEndRy[i] = b.y - oy;
  }

  const joinStart = isClosed ? 0 : 1;
  const joinEnd = isClosed ? n : n - 1;

  for (let v = joinStart; v < joinEnd; v++) {
    const prevSeg = (v - 1 + segCount) % segCount;
    const nextSeg = v % segCount;
    const p = pts[v];
    const pz = elevs[v] + lift;

    const dot = tx[prevSeg] * tx[nextSeg] + ty[prevSeg] * ty[nextSeg];
    const cross = tx[prevSeg] * ty[nextSeg] - ty[prevSeg] * tx[nextSeg];

    let bx = nx[prevSeg] + nx[nextSeg];
    let by = ny[prevSeg] + ny[nextSeg];
    const bLen = Math.hypot(bx, by);

    if (dot > 0.35 && bLen > 1e-4) {
      // Smooth-to-moderate bend: single shared miter pair -> ZERO overlap & ZERO gaps
      bx /= bLen;
      by /= bLen;
      const denom = Math.max(0.5, bx * nx[prevSeg] + by * ny[prevSeg]);
      const maxMiterByLen =
        Math.min(segLen[prevSeg], segLen[nextSeg]) > 0.5
          ? Math.max(
              1.0,
              (Math.min(segLen[prevSeg], segLen[nextSeg]) * 0.48) /
                Math.max(0.5, halfW)
            )
          : 1.0;
      const miter = Math.min(1.55, maxMiterByLen, 1.0 / denom);
      const mx = bx * halfW * miter;
      const my = by * halfW * miter;

      segEndLx[prevSeg] = p.x + mx;
      segEndLy[prevSeg] = p.y + my;
      segEndRx[prevSeg] = p.x - mx;
      segEndRy[prevSeg] = p.y - my;

      segStartLx[nextSeg] = p.x + mx;
      segStartLy[nextSeg] = p.y + my;
      segStartRx[nextSeg] = p.x - mx;
      segStartRy[nextSeg] = p.y - my;
    } else {
      // Sharp corner (> ~70 deg): rounded 2-triangle outer bevel fan with zero jutting spikes
      const isRightTurn = cross < 0;
      const sign = isRightTurn ? 1 : -1; // outer normal side (+1 = left side, -1 = right side)
      const p0x = p.x + nx[prevSeg] * halfW * sign;
      const p0y = p.y + ny[prevSeg] * halfW * sign;
      const p1x = p.x + nx[nextSeg] * halfW * sign;
      const p1y = p.y + ny[nextSeg] * halfW * sign;

      let midNx = nx[prevSeg] + nx[nextSeg];
      let midNy = ny[prevSeg] + ny[nextSeg];
      const midLen = Math.hypot(midNx, midNy);
      if (midLen > 1e-4) {
        midNx = (midNx / midLen) * sign;
        midNy = (midNy / midLen) * sign;
      } else {
        // 180-deg hairpin fallback: bulge straight outward along prev tangent
        midNx = tx[prevSeg];
        midNy = ty[prevSeg];
      }
      const pMidX = p.x + midNx * halfW;
      const pMidY = p.y + midNy * halfW;
      const aVal = along[nextSeg];

      if (isCore) {
        pushCoreTri(
          out,
          p.x,
          p.y,
          pz,
          aVal,
          0.0,
          p0x,
          p0y,
          pz,
          aVal,
          sign,
          pMidX,
          pMidY,
          pz,
          aVal,
          sign
        );
        pushCoreTri(
          out,
          p.x,
          p.y,
          pz,
          aVal,
          0.0,
          pMidX,
          pMidY,
          pz,
          aVal,
          sign,
          p1x,
          p1y,
          pz,
          aVal,
          sign
        );
      } else {
        pushCasingTri(out, p.x, p.y, pz, p0x, p0y, pz, pMidX, pMidY, pz);
        pushCasingTri(out, p.x, p.y, pz, pMidX, pMidY, pz, p1x, p1y, pz);
      }
    }
  }

  // Emit continuous quads along each segment
  for (let i = 0; i < segCount; i++) {
    const az = elevs[i] + lift;
    const bz = elevs[(i + 1) % n] + lift;
    const a1x = segStartLx[i];
    const a1y = segStartLy[i];
    const a2x = segStartRx[i];
    const a2y = segStartRy[i];
    const b1x = segEndLx[i];
    const b1y = segEndLy[i];
    const b2x = segEndRx[i];
    const b2y = segEndRy[i];

    if (isCore) {
      const a0 = along[i];
      const a1 = along[i + 1];
      pushCoreTri(
        out,
        a1x,
        a1y,
        az,
        a0,
        1.0,
        a2x,
        a2y,
        az,
        a0,
        -1.0,
        b1x,
        b1y,
        bz,
        a1,
        1.0
      );
      pushCoreTri(
        out,
        b1x,
        b1y,
        bz,
        a1,
        1.0,
        a2x,
        a2y,
        az,
        a0,
        -1.0,
        b2x,
        b2y,
        bz,
        a1,
        -1.0
      );
    } else {
      pushCasingTri(out, a1x, a1y, az, a2x, a2y, az, b1x, b1y, bz);
      pushCasingTri(out, b1x, b1y, bz, a2x, a2y, az, b2x, b2y, bz);
    }
  }

  // Emit smooth semicircular endcaps on open chains
  if (!isClosed) {
    emitRoundCap(
      pts[0].x,
      pts[0].y,
      elevs[0] + lift,
      nx[0],
      ny[0],
      tx[0],
      ty[0],
      halfW,
      true,
      along[0],
      isCore,
      out
    );
    const lastSeg = segCount - 1;
    emitRoundCap(
      pts[n - 1].x,
      pts[n - 1].y,
      elevs[n - 1] + lift,
      nx[lastSeg],
      ny[lastSeg],
      tx[lastSeg],
      ty[lastSeg],
      halfW,
      false,
      along[segCount],
      isCore,
      out
    );
  }
}

/**
 * Deduplicates consecutive near-identical vertices so tangents and normals stay well-conditioned.
 */
function cleanChainPoints(
  points: StitchedPolylinePoint[],
  isClosed: boolean
): Array<{ x: number; y: number }> {
  const out: Array<{ x: number; y: number }> = [];
  for (let i = 0; i < points.length; i++) {
    const p = points[i];
    if (out.length === 0) {
      out.push({ x: p.x, y: p.y });
      continue;
    }
    const prev = out[out.length - 1];
    if (Math.hypot(p.x - prev.x, p.y - prev.y) >= 0.6) {
      out.push({ x: p.x, y: p.y });
    }
  }
  if (isClosed && out.length >= 2) {
    const first = out[0];
    const last = out[out.length - 1];
    if (Math.hypot(first.x - last.x, first.y - last.y) < 0.6) {
      out.pop();
    }
  }
  return out;
}

/**
 * Builds static GPU-ready 3D terrain-draped comic ribbon triangles for every GTADB road &
 * transportation edge, stitched into continuous curved splines with mitered/beveled joins,
 * round endcaps, solid clean ink casings, and continuous arc-length UVs.
 */
export function buildRoadNetworkMeshes(
  graph: RawGtadbRoadGraph,
  elevationGrid: ElevationGrid | null,
  showRelief: boolean,
  elevScale: number
): GtadbRoadNetworkMeshes {
  const tierEdges: Record<RoadRenderTier, TierEdgeRef[]> = {
    highway: [],
    major: [],
    bus: [],
    local: [],
    path: [],
    rail: [],
    waterway: [],
    aviation: [],
  };
  const tierEdgeSeen: Record<RoadRenderTier, Set<string>> = {
    highway: new Set(),
    major: new Set(),
    bus: new Set(),
    local: new Set(),
    path: new Set(),
    rail: new Set(),
    waterway: new Set(),
    aviation: new Set(),
  };

  const nodes = graph.nodes;
  const edges = graph.edges;
  const types = graph.types;
  const names = graph.names ?? [];

  const addTierEdge = (tier: RoadRenderTier, u: number, v: number): boolean => {
    const lo = u < v ? u : v;
    const hi = u < v ? v : u;
    const key = `${lo}:${hi}`;
    if (tierEdgeSeen[tier].has(key)) return false;
    tierEdgeSeen[tier].add(key);
    tierEdges[tier].push({ u, v });
    return true;
  };

  let totalEdges = 0;
  let busEdges = 0;

  for (let i = 0; i < edges.length; i++) {
    const edge = edges[i];
    const u = edge[0];
    const v = edge[1];
    const typeIdx = edge[2];
    const nameIdx = edge[4];
    const nu = nodes[u];
    const nv = nodes[v];
    if (!nu || !nv || u === v) continue;

    const len = Math.hypot(nv[0] - nu[0], nv[1] - nu[1]);
    if (len < 0.8) continue;

    const tier = classifyRoadTier(types[typeIdx] || 'road');
    if (addTierEdge(tier, u, v)) {
      totalEdges++;
    }

    if (tier === 'bus') {
      busEdges++;
    } else {
      const rawName =
        typeof nameIdx === 'number' && nameIdx >= 0 ? names[nameIdx] ?? '' : '';
      const midX = (nu[0] + nv[0]) * 0.5;
      const midY = (nu[1] + nv[1]) * 0.5;
      if (isMetroBusCorridorEdge(tier, rawName, midX, midY)) {
        if (addTierEdge('bus', u, v)) {
          busEdges++;
        }
      }
    }
  }

  const buildTierBuffers = (tier: RoadRenderTier): RoadTierRibbonBuffers => {
    const spec = TIER_SPECS[tier];
    const casingOut: number[] = [];
    const coreOut: number[] = [];

    const rawChains = stitchTierPolylines(nodes, tierEdges[tier]);
    for (let c = 0; c < rawChains.length; c++) {
      let chain = smoothPolylineChain(
        rawChains[c],
        spec.smoothIterations,
        spec.maxCornerCut,
        spec.sharpPinDot
      );
      if (showRelief && elevationGrid) {
        chain = subdivideLongSpansForRelief(chain, 72);
      }

      const pts = cleanChainPoints(chain.points, chain.isClosed);
      if (pts.length < 2) continue;

      const elevs = new Float32Array(pts.length);
      if (showRelief && elevationGrid) {
        for (let p = 0; p < pts.length; p++) {
          const raw =
            sampleElevationMeters(elevationGrid, pts[p].x, pts[p].y) ?? 0;
          elevs[p] = Math.max(0, raw) * elevScale;
        }
      }

      emitContinuousRibbonLayer(
        pts,
        elevs,
        chain.isClosed,
        spec.casingHalfW,
        spec.casingLift,
        false,
        casingOut
      );
      emitContinuousRibbonLayer(
        pts,
        elevs,
        chain.isClosed,
        spec.coreHalfW,
        spec.coreLift,
        true,
        coreOut
      );
    }

    const casingVertices = new Float32Array(casingOut);
    const coreVertices = new Float32Array(coreOut);
    return {
      tier,
      casingVertices,
      casingVertexCount: Math.floor(casingVertices.length / 3),
      coreVertices,
      coreVertexCount: Math.floor(coreVertices.length / 5),
    };
  };

  return {
    highway: buildTierBuffers('highway'),
    major: buildTierBuffers('major'),
    bus: buildTierBuffers('bus'),
    local: buildTierBuffers('local'),
    path: buildTierBuffers('path'),
    rail: buildTierBuffers('rail'),
    waterway: buildTierBuffers('waterway'),
    aviation: buildTierBuffers('aviation'),
    totalEdges,
    busEdges,
  };
}
