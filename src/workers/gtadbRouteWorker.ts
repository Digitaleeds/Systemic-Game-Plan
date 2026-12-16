/// <reference lib="webworker" />
import {
  formatGtadbRoadName,
  getGtadbRoadSpeedKmh,
  getScenicMultiplierForRoadType,
  isDrivableGtadbRoadType,
} from '../utils/gtadbRouteTypes';

interface RawRoadsGraph {
  nodes: Array<[number, number]>;
  edges: Array<[number, number, number, number, number?, number?]>;
  types: string[];
  names: string[];
  components: number[];
}

interface WorkerRouteStopInput {
  id: string;
  label: string;
  x: number;
  y: number;
}

interface WorkerRouteRequest {
  requestId: number;
  stops: WorkerRouteStopInput[];
  profile: 'fastest' | 'scenic';
}

interface WorkerRouteStep {
  instruction: string;
  distanceMeters: number;
  durationMillis: number;
  roadType: string;
}

interface WorkerRouteSuccess {
  requestId: number;
  ok: true;
  distanceMeters: number;
  durationMillis: number;
  inGameDurationMillis: number;
  elevationGainMeters: number;
  summaryLabel: string;
  worldPath: Array<[number, number]>;
  steps: WorkerRouteStep[];
}

interface WorkerRouteFailure {
  requestId: number;
  ok: false;
  error: string;
}

const ELEVATION_META = {
  width: 1536,
  height: 1748,
  scaleXY: 0.083188297074,
  zeroX: 1108.532445611,
  zeroY: 938.090772693,
  metersPerValue: 0.010814713959581938,
  elevationOffset: -303.1033271360121,
};

class MinHeap {
  items: Array<[number, number]> = [];

  push(priority: number, value: number): void {
    const item: [number, number] = [priority, value];
    let index = this.items.push(item) - 1;
    while (index > 0) {
      const parent = (index - 1) >> 1;
      if (this.items[parent][0] <= priority) break;
      this.items[index] = this.items[parent];
      index = parent;
    }
    this.items[index] = item;
  }

  pop(): [number, number] | null {
    if (!this.items.length) return null;
    const first = this.items[0];
    const last = this.items.pop()!;
    if (this.items.length) {
      let index = 0;
      while (true) {
        const left = index * 2 + 1;
        const right = left + 1;
        if (left >= this.items.length) break;
        const child =
          right < this.items.length && this.items[right][0] < this.items[left][0]
            ? right
            : left;
        if (this.items[child][0] >= last[0]) break;
        this.items[index] = this.items[child];
        index = child;
      }
      this.items[index] = last;
    }
    return first;
  }
}

let graph: RawRoadsGraph | null = null;
let adjFastest: Array<Array<[number, number, number, number]>> | null = null; // [next, edgeIdx, seconds, meters]
let adjScenic: Array<Array<[number, number, number, number]>> | null = null;
let drivableNodeIndices: number[] = [];
let drivableComp: Int32Array = new Int32Array(0);
let mainDrivableComp = -1;
let inDegree: Uint16Array = new Uint16Array(0);
let outDegree: Uint16Array = new Uint16Array(0);
let elevationPixels: Uint16Array | null = null;
let loadPromise: Promise<void> | null = null;

function sampleElev(x: number, y: number): number | null {
  if (!elevationPixels) return null;
  const hx = ELEVATION_META.zeroX + x * ELEVATION_META.scaleXY;
  const hy = ELEVATION_META.zeroY - y * ELEVATION_META.scaleXY;
  if (
    hx < 0 ||
    hx > ELEVATION_META.width - 1 ||
    hy < 0 ||
    hy > ELEVATION_META.height - 1
  ) {
    return null;
  }
  const ix = Math.round(hx);
  const iy = Math.round(hy);
  return (
    elevationPixels[iy * ELEVATION_META.width + ix] *
      ELEVATION_META.metersPerValue +
    ELEVATION_META.elevationOffset
  );
}

async function ensureLoaded(): Promise<void> {
  if (graph && adjFastest && adjScenic) return;
  if (loadPromise) return loadPromise;

  loadPromise = (async () => {
    const [roadsRes, elevRes] = await Promise.all([
      fetch('/api/gtadb/data/roads.json'),
      fetch('/api/gtadb/data/elevation.bin').catch(() => null),
    ]);

    if (!roadsRes.ok) {
      throw new Error(`Unable to load GTADB road network (${roadsRes.status}).`);
    }

    graph = (await roadsRes.json()) as RawRoadsGraph;

    if (elevRes && elevRes.ok) {
      const buf = await elevRes.arrayBuffer();
      const total = ELEVATION_META.width * ELEVATION_META.height;
      if (buf.byteLength >= total * 2) {
        const dv = new DataView(buf);
        const px = new Uint16Array(total);
        for (let i = 0; i < total; i++) px[i] = dv.getUint16(i * 2, true);
        elevationPixels = px;
      }
    }

    const nodeCount = graph.nodes.length;
    const fast: Array<Array<[number, number, number, number]>> = Array.from(
      { length: nodeCount },
      () => []
    );
    const scenic: Array<Array<[number, number, number, number]>> = Array.from(
      { length: nodeCount },
      () => []
    );
    const undirAdj: number[][] = Array.from({ length: nodeCount }, () => []);
    const inDeg = new Uint16Array(nodeCount);
    const outDeg = new Uint16Array(nodeCount);
    const drivableFlag = new Uint8Array(nodeCount);

    for (let eIdx = 0; eIdx < graph.edges.length; eIdx++) {
      const [u, v, typeIdx, direction] = graph.edges[eIdx];
      const type = graph.types[typeIdx] || 'road';
      if (!isDrivableGtadbRoadType(type)) continue;

      const nu = graph.nodes[u];
      const nv = graph.nodes[v];
      if (!nu || !nv) continue;

      const distMeters = Math.hypot(nv[0] - nu[0], nv[1] - nu[1]);
      const speedKmh = getGtadbRoadSpeedKmh(type);
      const baseSeconds = (distMeters * 3.6) / speedKmh;
      const scenicSeconds = baseSeconds * getScenicMultiplierForRoadType(type);

      drivableFlag[u] = 1;
      drivableFlag[v] = 1;
      undirAdj[u].push(v);
      undirAdj[v].push(u);

      if (direction === 0 || direction === 1) {
        fast[u].push([v, eIdx, baseSeconds, distMeters]);
        scenic[u].push([v, eIdx, scenicSeconds, distMeters]);
        outDeg[u]++;
        inDeg[v]++;
      }
      if (direction === 0 || direction === 2) {
        fast[v].push([u, eIdx, baseSeconds, distMeters]);
        scenic[v].push([u, eIdx, scenicSeconds, distMeters]);
        outDeg[v]++;
        inDeg[u]++;
      }
    }

    const compArr = new Int32Array(nodeCount);
    compArr.fill(-1);
    let nextCid = 0;
    let largestCid = -1;
    let largestSize = 0;
    for (let i = 0; i < nodeCount; i++) {
      if (compArr[i] !== -1 || drivableFlag[i] === 0) continue;
      const queue: number[] = [i];
      compArr[i] = nextCid;
      let head = 0;
      while (head < queue.length) {
        const u = queue[head++];
        const neighbors = undirAdj[u];
        for (let k = 0; k < neighbors.length; k++) {
          const v = neighbors[k];
          if (compArr[v] === -1) {
            compArr[v] = nextCid;
            queue.push(v);
          }
        }
      }
      if (queue.length > largestSize) {
        largestSize = queue.length;
        largestCid = nextCid;
      }
      nextCid++;
    }

    const indices: number[] = [];
    for (let i = 0; i < nodeCount; i++) {
      if (drivableFlag[i] === 1 && (fast[i].length > 0 || inDeg[i] > 0)) {
        indices.push(i);
      }
    }

    adjFastest = fast;
    adjScenic = scenic;
    drivableNodeIndices = indices;
    drivableComp = compArr;
    mainDrivableComp = largestCid;
    inDegree = inDeg;
    outDegree = outDeg;
  })().catch((err) => {
    loadPromise = null;
    throw err;
  });

  return loadPromise;
}

function findNearestNode(
  x: number,
  y: number,
  preferredComponent?: number,
  requireTwoWay = false
): number {
  if (!graph) return -1;
  let bestNode = -1;
  let bestDistSq = Infinity;

  for (let i = 0; i < drivableNodeIndices.length; i++) {
    const idx = drivableNodeIndices[i];
    if (
      preferredComponent !== undefined &&
      preferredComponent !== -1 &&
      drivableComp[idx] !== preferredComponent
    ) {
      continue;
    }
    if (requireTwoWay && (inDegree[idx] === 0 || outDegree[idx] === 0)) {
      continue;
    }
    const pt = graph.nodes[idx];
    const dx = pt[0] - x;
    const dy = pt[1] - y;
    const d2 = dx * dx + dy * dy;
    if (d2 < bestDistSq) {
      bestDistSq = d2;
      bestNode = idx;
    }
  }
  return bestNode;
}

function runShortestLeg(
  startNode: number,
  endNode: number,
  adjacency: Array<Array<[number, number, number, number]>>
): { nodes: number[]; edges: number[]; meters: number; realSeconds: number } | null {
  if (!graph) return null;
  const count = graph.nodes.length;
  const costs = new Float64Array(count);
  costs.fill(Infinity);
  const prevNode = new Int32Array(count);
  const prevEdge = new Int32Array(count);
  prevNode.fill(-1);
  prevEdge.fill(-1);

  const queue = new MinHeap();
  costs[startNode] = 0;
  queue.push(0, startNode);

  while (queue.items.length > 0) {
    const popped = queue.pop()!;
    const [cost, u] = popped;
    if (cost !== costs[u]) continue;
    if (u === endNode) break;

    const neighbors = adjacency[u];
    for (let i = 0; i < neighbors.length; i++) {
      const [v, edgeIdx, weightCost] = neighbors[i];
      const nextCost = cost + weightCost;
      if (nextCost < costs[v]) {
        costs[v] = nextCost;
        prevNode[v] = u;
        prevEdge[v] = edgeIdx;
        queue.push(nextCost, v);
      }
    }
  }

  if (!Number.isFinite(costs[endNode])) {
    return null;
  }

  const nodes: number[] = [endNode];
  const edges: number[] = [];
  for (let cur = endNode; cur !== startNode; cur = prevNode[cur]) {
    const pEdge = prevEdge[cur];
    const pNode = prevNode[cur];
    if (pNode === -1 || pEdge === -1) return null;
    edges.push(pEdge);
    nodes.push(pNode);
  }
  nodes.reverse();
  edges.reverse();

  let meters = 0;
  let realSeconds = 0;
  for (let i = 0; i < edges.length; i++) {
    const edge = graph.edges[edges[i]];
    const a = graph.nodes[edge[0]];
    const b = graph.nodes[edge[1]];
    const d = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const type = graph.types[edge[2]] || 'road';
    const speed = getGtadbRoadSpeedKmh(type);
    meters += d;
    realSeconds += (d * 3.6) / speed;
  }

  return { nodes, edges, meters, realSeconds };
}

function getTurnPrefix(
  prevPt: [number, number],
  currPt: [number, number],
  nextPt: [number, number]
): string {
  const ax = currPt[0] - prevPt[0];
  const ay = currPt[1] - prevPt[1];
  const bx = nextPt[0] - currPt[0];
  const by = nextPt[1] - currPt[1];
  const cross = ax * by - ay * bx;
  const dot = ax * bx + ay * by;
  const angleDeg = (Math.atan2(cross, dot) * 180) / Math.PI;
  if (angleDeg > 32) return 'Turn left onto';
  if (angleDeg < -32) return 'Turn right onto';
  return 'Continue onto';
}

function buildStepsForLeg(
  legNodes: number[],
  legEdges: number[],
  destLabel: string
): WorkerRouteStep[] {
  if (!graph || legEdges.length === 0) return [];
  const steps: WorkerRouteStep[] = [];
  let currentLabel = '';
  let currentType = '';
  let accumMeters = 0;
  let accumSeconds = 0;
  let currentPrefix = 'Head along';

  for (let i = 0; i < legEdges.length; i++) {
    const edge = graph.edges[legEdges[i]];
    const type = graph.types[edge[2]] || 'road';
    const rawName = edge[4] !== undefined ? graph.names[edge[4]] || '' : '';
    const roadLabel = formatGtadbRoadName(type, rawName);

    const p0 = graph.nodes[legNodes[i]];
    const p1 = graph.nodes[legNodes[i + 1]];
    const dist = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]);
    const speed = getGtadbRoadSpeedKmh(type);
    const secs = (dist * 3.6) / speed;

    if (!currentLabel) {
      currentLabel = roadLabel;
      currentType = type;
      accumMeters = dist;
      accumSeconds = secs;
      continue;
    }

    if (roadLabel === currentLabel && type === currentType) {
      accumMeters += dist;
      accumSeconds += secs;
    } else {
      steps.push({
        instruction: `${currentPrefix} ${currentLabel}`,
        distanceMeters: Math.round(accumMeters),
        durationMillis: Math.round(accumSeconds * 1000),
        roadType: currentType,
      });

      const prevPt = graph.nodes[legNodes[Math.max(0, i - 1)]];
      currentPrefix = getTurnPrefix(prevPt, p0, p1);
      currentLabel = roadLabel;
      currentType = type;
      accumMeters = dist;
      accumSeconds = secs;
    }
  }

  if (currentLabel) {
    steps.push({
      instruction: `${currentPrefix} ${currentLabel}`,
      distanceMeters: Math.round(accumMeters),
      durationMillis: Math.round(accumSeconds * 1000),
      roadType: currentType,
    });
  }

  steps.push({
    instruction: `Arrive at ${destLabel}`,
    distanceMeters: 0,
    durationMillis: 0,
    roadType: 'destination',
  });

  return steps;
}

self.onmessage = async (ev: MessageEvent<WorkerRouteRequest>) => {
  const { requestId, stops, profile } = ev.data;
  try {
    await ensureLoaded();
    if (!graph || !adjFastest || !adjScenic) {
      throw new Error('Road graph unavailable.');
    }
    if (!stops || stops.length < 2) {
      throw new Error('At least two route stops are required.');
    }

    const adjacency = profile === 'scenic' ? adjScenic : adjFastest;
    const allWorldPath: Array<[number, number]> = [];
    const allSteps: WorkerRouteStep[] = [];
    let totalMeters = 0;
    let totalRealSeconds = 0;

    // Snap first stop to nearest well-connected node on the main drivable network
    let firstNode = findNearestNode(stops[0].x, stops[0].y, mainDrivableComp, true);
    if (firstNode === -1) {
      firstNode = findNearestNode(stops[0].x, stops[0].y, mainDrivableComp, false);
    }
    if (firstNode === -1) {
      firstNode = findNearestNode(stops[0].x, stops[0].y);
    }
    if (firstNode === -1) {
      throw new Error('Could not find a nearby drivable road for the start point.');
    }
    const primaryComp = drivableComp[firstNode];

    let prevNodeIdx = firstNode;
    allWorldPath.push([stops[0].x, stops[0].y]);

    for (let sIdx = 1; sIdx < stops.length; sIdx++) {
      const targetStop = stops[sIdx];
      let targetNode = findNearestNode(targetStop.x, targetStop.y, primaryComp, true);
      if (targetNode === -1) {
        targetNode = findNearestNode(targetStop.x, targetStop.y, primaryComp, false);
      }
      if (targetNode === -1) {
        targetNode = findNearestNode(targetStop.x, targetStop.y);
      }
      if (targetNode === -1) {
        throw new Error(`No drivable road near ${targetStop.label}.`);
      }

      if (prevNodeIdx === targetNode) {
        allWorldPath.push([targetStop.x, targetStop.y]);
        continue;
      }

      const leg = runShortestLeg(prevNodeIdx, targetNode, adjacency);
      if (!leg) {
        throw new Error(
          `No connected driving route found between ${stops[sIdx - 1].label} and ${targetStop.label}.`
        );
      }

      totalMeters += leg.meters;
      totalRealSeconds += leg.realSeconds;

      for (let i = 0; i < leg.nodes.length; i++) {
        const pt = graph.nodes[leg.nodes[i]];
        allWorldPath.push([pt[0], pt[1]]);
      }
      allWorldPath.push([targetStop.x, targetStop.y]);

      const legSteps = buildStepsForLeg(leg.nodes, leg.edges, targetStop.label);
      allSteps.push(...legSteps);
      prevNodeIdx = targetNode;
    }

    // Compute total positive elevation gain along the route from elevation.bin
    let elevationGainMeters = 0;
    let lastElev: number | null = null;
    for (let i = 0; i < allWorldPath.length; i += 2) {
      const e = sampleElev(allWorldPath[i][0], allWorldPath[i][1]);
      if (e !== null) {
        if (lastElev !== null && e > lastElev + 0.4) {
          elevationGainMeters += e - lastElev;
        }
        lastElev = e;
      }
    }

    // Thin dense polylines slightly if extremely long (>1600 pts) to keep rendering silky smooth
    let outputPath = allWorldPath;
    if (allWorldPath.length > 1600) {
      const stride = Math.ceil(allWorldPath.length / 1400);
      outputPath = allWorldPath.filter(
        (_, idx) => idx === 0 || idx === allWorldPath.length - 1 || idx % stride === 0
      );
    }

    const durationMillis = Math.max(1000, Math.round(totalRealSeconds * 1000));
    const inGameDurationMillis = durationMillis * 12;

    const response: WorkerRouteSuccess = {
      requestId,
      ok: true,
      distanceMeters: Math.round(totalMeters),
      durationMillis,
      inGameDurationMillis,
      elevationGainMeters: Math.round(elevationGainMeters),
      summaryLabel:
        profile === 'scenic'
          ? 'Scenic GTADB coastal & surface roads'
          : 'Fastest GTADB Leonida road network',
      worldPath: outputPath,
      steps: allSteps.slice(0, 28),
    };
    self.postMessage(response);
  } catch (err) {
    const failure: WorkerRouteFailure = {
      requestId,
      ok: false,
      error:
        err instanceof Error ? err.message : 'Unable to compute Leonida route.',
    };
    self.postMessage(failure);
  }
};
