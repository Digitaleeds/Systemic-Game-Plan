import type {
  MapCoord2D,
  RouteProfile,
  RouteStepSummary,
  RouteStop,
  RouteSummary,
  TrafficDensity,
} from '../types/map';

interface RoadNode {
  id: string;
  label: string;
  point: MapCoord2D;
}

interface RoadEdge {
  from: string;
  to: string;
  roadName: string;
  roadType: 'highway' | 'coastal' | 'scenic';
  /** Simulated traffic congestion factor (1.0 = free-flow, 1.45 = heavy rush hour) */
  trafficFactor: number;
}

/**
 * Road graph aligned pixel-for-pixel with the highways, causeways, levee roads,
 * and bridges rendered on the State of Leonida Atlas & Satellite map backgrounds.
 */
const LEONIDA_ROAD_NODES: RoadNode[] = [
  { id: 'kal-nw', label: 'Mount Kalaga West Pass', point: { x: 38.62, y: 14.44 } },
  { id: 'kal-peak', label: 'Mount Kalaga Ridge Trail', point: { x: 45.31, y: 15.02 } },
  { id: 'kal-ne', label: 'Kalaga East Highway', point: { x: 49.99, y: 11.84 } },
  { id: 'east-north', label: 'North Coast Expressway', point: { x: 76.5, y: 24.0 } },
  { id: 'pgh-north', label: 'Port Gellhorn North Piers', point: { x: 23.43, y: 31.71 } },
  { id: 'pgh-center', label: 'Port Gellhorn Gulf Strip', point: { x: 25.14, y: 29.34 } },
  { id: 'pgh-south', label: 'Port Gellhorn Cloverleaf', point: { x: 26.8, y: 36.5 } },
  { id: 'amb-west', label: 'Lake Leonida West Shore', point: { x: 45.5, y: 28.0 } },
  { id: 'amb-south', label: 'Lake Leonida South Ring', point: { x: 50.36, y: 27.55 } },
  { id: 'amb-east', label: 'Ambrosia Refinery Bypass', point: { x: 48.16, y: 32.3 } },
  { id: 'vc-north', label: 'North Vice Expressway (I-97)', point: { x: 67.75, y: 38.75 } },
  { id: 'vc-midbeach', label: 'Mid-Beach Barrier Strip', point: { x: 82.52, y: 41.06 } },
  { id: 'vc-midtown', label: 'Bayside Midtown Cloverleaf', point: { x: 66.21, y: 44.26 } },
  { id: 'vc-cross', label: 'Cross-Leonida Turnpike East', point: { x: 58.0, y: 48.0 } },
  { id: 'vc-airport', label: 'Vice International Airport Loop', point: { x: 51.67, y: 51.95 } },
  { id: 'vc-littlecuba', label: 'Calle Ocho Corridor', point: { x: 60.39, y: 51.54 } },
  { id: 'vc-downtown', label: 'Downtown Vice City', point: { x: 64.7, y: 51.81 } },
  { id: 'vc-causeway', label: 'Starfish & Waxman Island Causeway', point: { x: 73.18, y: 49.4 } },
  { id: 'vc-port', label: 'Port Vice City Piers', point: { x: 76.2, y: 52.8 } },
  { id: 'vc-beach', label: 'Ocean View Strip (Vice Beach)', point: { x: 82.38, y: 47.72 } },
  { id: 'vc-southbeach', label: 'South Vice Beach Jetty', point: { x: 81.96, y: 54.86 } },
  { id: 'vc-south', label: 'South Vice Bayfront Hwy', point: { x: 62.5, y: 62.0 } },
  { id: 'gr-west', label: 'Gellhorn Raceway South Loop', point: { x: 22.53, y: 42.0 } },
  { id: 'gr-center', label: 'Grassrivers Pelican Valley Trail', point: { x: 41.38, y: 75.59 } },
  { id: 'gr-south', label: 'Leonida Bay Marsh Track', point: { x: 50.54, y: 78.61 } },
  { id: 'keys-gate', label: 'Overseas Highway Gateway', point: { x: 54.0, y: 82.5 } },
  { id: 'keys-upper', label: 'Goose Key Span', point: { x: 21.77, y: 88.37 } },
  { id: 'keys-mid', label: 'Permit Keys Causeway', point: { x: 29.36, y: 87.16 } },
  { id: 'keys-west', label: 'Riquezas West Keys Bridge', point: { x: 13.64, y: 85.42 } },
];

const LEONIDA_ROAD_EDGES: RoadEdge[] = [
  // Northern Highlands & Gulf Coast
  { from: 'kal-nw', to: 'kal-peak', roadName: 'Kalaga Forest Road', roadType: 'scenic', trafficFactor: 1.0 },
  { from: 'kal-peak', to: 'kal-ne', roadName: 'Mount Kalaga Ridge Hwy', roadType: 'scenic', trafficFactor: 1.0 },
  { from: 'kal-ne', to: 'east-north', roadName: 'North Leonida Parkway', roadType: 'highway', trafficFactor: 1.05 },
  { from: 'kal-nw', to: 'pgh-north', roadName: 'Gulf Coast Highway', roadType: 'highway', trafficFactor: 1.12 },
  { from: 'kal-peak', to: 'amb-west', roadName: 'Kalaga Valley Trail', roadType: 'scenic', trafficFactor: 1.0 },
  { from: 'east-north', to: 'vc-north', roadName: 'Interstate I-97 South', roadType: 'highway', trafficFactor: 1.18 },

  // Port Gellhorn & Ambrosia
  { from: 'pgh-north', to: 'pgh-center', roadName: 'Port Gellhorn Harbor Blvd', roadType: 'coastal', trafficFactor: 1.24 },
  { from: 'pgh-center', to: 'pgh-south', roadName: 'Gellhorn Strip Hwy', roadType: 'highway', trafficFactor: 1.22 },
  { from: 'pgh-north', to: 'amb-west', roadName: 'Lake Leonida West Pkwy', roadType: 'scenic', trafficFactor: 1.06 },
  { from: 'amb-west', to: 'amb-south', roadName: 'Lake Leonida Dike Road', roadType: 'scenic', trafficFactor: 1.04 },
  { from: 'amb-south', to: 'amb-east', roadName: 'Ambrosia Sugar Mill Road', roadType: 'highway', trafficFactor: 1.1 },
  { from: 'amb-east', to: 'vc-north', roadName: 'Heartland Connector', roadType: 'highway', trafficFactor: 1.12 },
  { from: 'amb-south', to: 'vc-cross', roadName: 'Leonida Turnpike South', roadType: 'highway', trafficFactor: 1.15 },

  // Cross-Leonida & Grassrivers
  { from: 'pgh-south', to: 'vc-cross', roadName: 'Cross-Leonida Turnpike', roadType: 'highway', trafficFactor: 1.1 },
  { from: 'pgh-south', to: 'gr-west', roadName: 'Pelican Marsh Scenic Road', roadType: 'scenic', trafficFactor: 1.02 },
  { from: 'gr-west', to: 'gr-center', roadName: 'Grassrivers Levee Trail', roadType: 'scenic', trafficFactor: 1.0 },
  { from: 'gr-center', to: 'vc-airport', roadName: 'Tamiami Wetlands Road', roadType: 'scenic', trafficFactor: 1.08 },
  { from: 'gr-center', to: 'gr-south', roadName: 'Cottonmouth Airboat Track', roadType: 'scenic', trafficFactor: 1.0 },
  { from: 'gr-south', to: 'keys-gate', roadName: 'Southern Swamp Cutoff', roadType: 'scenic', trafficFactor: 1.0 },

  // Vice City Metro & Vice Beach
  { from: 'vc-north', to: 'vc-midbeach', roadName: 'Oceanfront Scenic A1A', roadType: 'coastal', trafficFactor: 1.15 },
  { from: 'vc-north', to: 'vc-midtown', roadName: 'Interstate I-97 Metro', roadType: 'highway', trafficFactor: 1.38 },
  { from: 'vc-cross', to: 'vc-midtown', roadName: 'Midtown Expressway', roadType: 'highway', trafficFactor: 1.32 },
  { from: 'vc-cross', to: 'vc-airport', roadName: 'Airport Expressway', roadType: 'highway', trafficFactor: 1.28 },
  { from: 'vc-airport', to: 'vc-littlecuba', roadName: 'Calle Ocho East', roadType: 'coastal', trafficFactor: 1.24 },
  { from: 'vc-littlecuba', to: 'vc-downtown', roadName: 'Downtown Bayfront Blvd', roadType: 'highway', trafficFactor: 1.42 },
  { from: 'vc-midtown', to: 'vc-downtown', roadName: 'Biscayne Boulevard', roadType: 'highway', trafficFactor: 1.45 },
  { from: 'vc-midbeach', to: 'vc-beach', roadName: 'Collins Boardwalk Drive', roadType: 'coastal', trafficFactor: 1.2 },
  { from: 'vc-downtown', to: 'vc-causeway', roadName: 'Venetian Causeway', roadType: 'scenic', trafficFactor: 1.15 },
  { from: 'vc-causeway', to: 'vc-beach', roadName: 'Starfish Island Span', roadType: 'scenic', trafficFactor: 1.18 },
  { from: 'vc-downtown', to: 'vc-port', roadName: 'Port Vice Tunnel', roadType: 'highway', trafficFactor: 1.35 },
  { from: 'vc-port', to: 'vc-southbeach', roadName: 'MacArthur Causeway', roadType: 'highway', trafficFactor: 1.36 },
  { from: 'vc-beach', to: 'vc-southbeach', roadName: 'Ocean View Drive', roadType: 'coastal', trafficFactor: 1.26 },
  { from: 'vc-downtown', to: 'vc-south', roadName: 'U.S. 1 South Dixie Hwy', roadType: 'highway', trafficFactor: 1.3 },
  { from: 'vc-airport', to: 'vc-south', roadName: 'South Metro Bypass', roadType: 'highway', trafficFactor: 1.16 },

  // Leonida Keys Overseas Highway
  { from: 'vc-south', to: 'keys-gate', roadName: 'Overseas Highway (U.S. 1)', roadType: 'coastal', trafficFactor: 1.12 },
  { from: 'keys-gate', to: 'keys-upper', roadName: 'Goose Key Bridge', roadType: 'coastal', trafficFactor: 1.08 },
  { from: 'keys-upper', to: 'keys-mid', roadName: 'Mariana Reef Causeway', roadType: 'coastal', trafficFactor: 1.05 },
  { from: 'keys-mid', to: 'keys-west', roadName: 'Seven Mile Bridge Span', roadType: 'coastal', trafficFactor: 1.04 },
];

export interface LeonidaTrafficOverlaySegment {
  id: string;
  from: MapCoord2D;
  to: MapCoord2D;
  density: TrafficDensity;
}

const NODE_BY_ID = new Map(LEONIDA_ROAD_NODES.map((n) => [n.id, n]));

export const LEONIDA_TRAFFIC_SEGMENTS: LeonidaTrafficOverlaySegment[] =
  LEONIDA_ROAD_EDGES.map((edge, idx) => {
    const a = NODE_BY_ID.get(edge.from)!;
    const b = NODE_BY_ID.get(edge.to)!;
    const density: TrafficDensity =
      edge.trafficFactor >= 1.34
        ? 'Heavy'
        : edge.trafficFactor >= 1.16
          ? 'Moderate'
          : 'Light';
    return {
      id: `traffic-${idx}`,
      from: a.point,
      to: b.point,
      density,
    };
  });

function dist2D(a: MapCoord2D, b: MapCoord2D): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  return Math.hypot(dx, dy);
}

function findNearestRoadNode(point: MapCoord2D): RoadNode {
  let best = LEONIDA_ROAD_NODES[0];
  let bestD = Infinity;
  for (const node of LEONIDA_ROAD_NODES) {
    const d = dist2D(point, node.point);
    if (d < bestD) {
      bestD = d;
      best = node;
    }
  }
  return best;
}


/**
 * Computes a Fastest (traffic-aware highway) or Scenic (coastal/backroad) route
 * across the State of Leonida road network using Dijkstra shortest path.
 */
export function computeLeonidaGameRoute(
  origin: RouteStop,
  destination: RouteStop,
  profile: RouteProfile
): RouteSummary {
  const startNode = findNearestRoadNode(origin.mapPoint);
  const endNode = findNearestRoadNode(destination.mapPoint);

  // Build adjacency list
  const adj = new Map<string, Array<{ to: string; edge: RoadEdge }>>();
  for (const node of LEONIDA_ROAD_NODES) {
    adj.set(node.id, []);
  }
  for (const edge of LEONIDA_ROAD_EDGES) {
    adj.get(edge.from)?.push({ to: edge.to, edge });
    adj.get(edge.to)?.push({ to: edge.from, edge });
  }

  // Dijkstra
  const dist = new Map<string, number>();
  const prev = new Map<string, { nodeId: string; edge: RoadEdge }>();
  const unvisited = new Set<string>(LEONIDA_ROAD_NODES.map((n) => n.id));

  for (const id of unvisited) dist.set(id, Infinity);
  dist.set(startNode.id, 0);

  while (unvisited.size > 0) {
    let currId: string | null = null;
    let currBest = Infinity;
    for (const id of unvisited) {
      const d = dist.get(id) ?? Infinity;
      if (d < currBest) {
        currBest = d;
        currId = id;
      }
    }
    if (!currId || currId === endNode.id) break;
    unvisited.delete(currId);

    const currNode = NODE_BY_ID.get(currId)!;
    for (const { to, edge } of adj.get(currId) ?? []) {
      if (!unvisited.has(to)) continue;
      const toNode = NODE_BY_ID.get(to)!;
      const baseLen = dist2D(currNode.point, toNode.point);

      let weight = baseLen;
      if (profile === 'fastest') {
        const speedMultiplier =
          edge.roadType === 'highway'
            ? 0.68
            : edge.roadType === 'coastal'
              ? 0.92
              : 1.22;
        weight = baseLen * speedMultiplier * edge.trafficFactor;
      } else {
        // Scenic prefers coastal/scenic roads & penalizes busy urban highways
        const scenicMultiplier =
          edge.roadType === 'scenic'
            ? 0.62
            : edge.roadType === 'coastal'
              ? 0.72
              : 1.55;
        weight = baseLen * scenicMultiplier;
      }

      const alt = currBest + weight;
      if (alt < (dist.get(to) ?? Infinity)) {
        dist.set(to, alt);
        prev.set(to, { nodeId: currId, edge });
      }
    }
  }

  // Reconstruct path
  const pathNodes: RoadNode[] = [];
  const usedEdges: RoadEdge[] = [];
  let cursor: string | undefined = endNode.id;
  while (cursor) {
    const node = NODE_BY_ID.get(cursor);
    if (node) pathNodes.unshift(node);
    const p = prev.get(cursor);
    if (!p) break;
    usedEdges.unshift(p.edge);
    cursor = p.nodeId;
  }

  const leonidaPath: MapCoord2D[] = [
    origin.mapPoint,
    ...pathNodes.map((n) => n.point),
    destination.mapPoint,
  ];

  // Convert normalized Leonida map units into realistic Leonida scale (1 unit ≈ 360 meters)
  const METERS_PER_UNIT = 360;
  let totalMeters = 0;
  let totalStaticMillis = 0;
  let totalTrafficMillis = 0;
  const steps: RouteStepSummary[] = [];

  for (let i = 0; i < usedEdges.length; i++) {
    const edge = usedEdges[i];
    const fromPt = pathNodes[i].point;
    const toPt = pathNodes[i + 1].point;
    const segMeters = Math.round(dist2D(fromPt, toPt) * METERS_PER_UNIT);
    const speedMps =
      edge.roadType === 'highway' ? 28 : edge.roadType === 'coastal' ? 20 : 15;
    const staticMs = Math.round((segMeters / speedMps) * 1000);
    const trafficMs = Math.round(staticMs * edge.trafficFactor);

    totalMeters += segMeters;
    totalStaticMillis += staticMs;
    totalTrafficMillis += trafficMs;

    steps.push({
      instruction: `Take ${edge.roadName} toward ${pathNodes[i + 1].label}`,
      distanceMeters: segMeters,
      durationMillis: trafficMs,
    });
  }

  // Add short local connector legs from exact origin/destination to road graph
  const connectorMeters = Math.round(
    (dist2D(origin.mapPoint, startNode.point) +
      dist2D(endNode.point, destination.mapPoint)) *
      METERS_PER_UNIT
  );
  totalMeters += connectorMeters;
  const connectorMs = Math.round((connectorMeters / 14) * 1000);
  totalStaticMillis += connectorMs;
  totalTrafficMillis += connectorMs;

  if (steps.length === 0) {
    steps.push({
      instruction: `Head directly along local streets to ${destination.label}`,
      distanceMeters: Math.max(250, totalMeters),
      durationMillis: Math.max(60000, totalTrafficMillis),
    });
  }

  const ratio =
    totalStaticMillis > 0 ? totalTrafficMillis / totalStaticMillis : 1;
  const trafficDensity: TrafficDensity =
    ratio >= 1.32 ? 'Heavy' : ratio >= 1.14 ? 'Moderate' : 'Light';

  const primaryRoad = usedEdges[0]?.roadName ?? 'Local Leonida Streets';

  return {
    profile,
    originLabel: origin.label,
    destinationLabel: destination.label,
    distanceMeters: Math.max(250, totalMeters),
    durationMillis: Math.max(60000, totalTrafficMillis),
    staticDurationMillis: Math.max(60000, totalStaticMillis),
    trafficDensity,
    summaryLabel:
      profile === 'scenic'
        ? `Scenic via ${primaryRoad}`
        : `Fastest via ${primaryRoad}`,
    steps,
    leonidaPath,
  };
}
