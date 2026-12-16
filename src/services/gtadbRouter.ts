import type { RouteProfile, RouteStop, RouteSummary } from '../types/map';
import {
  gtadbWorldToLegacyMapPoint,
  legacyMapPointToGtadbWorld,
} from '../utils/gtadbGeo';

interface WorkerResponseSuccess {
  requestId: number;
  ok: true;
  distanceMeters: number;
  durationMillis: number;
  inGameDurationMillis: number;
  elevationGainMeters: number;
  summaryLabel: string;
  worldPath: Array<[number, number]>;
  steps: Array<{
    instruction: string;
    distanceMeters: number;
    durationMillis: number;
    roadType: string;
  }>;
}

interface WorkerResponseFailure {
  requestId: number;
  ok: false;
  error: string;
}

type WorkerResponse = WorkerResponseSuccess | WorkerResponseFailure;

let sharedWorker: Worker | null = null;
let nextRequestId = 1;
const pendingRequests = new Map<
  number,
  {
    resolve: (res: WorkerResponseSuccess) => void;
    reject: (err: Error) => void;
  }
>();

function getRouteWorker(): Worker {
  if (!sharedWorker) {
    sharedWorker = new Worker(
      new URL('../workers/gtadbRouteWorker.ts', import.meta.url),
      { type: 'module' }
    );
    sharedWorker.onmessage = (ev: MessageEvent<WorkerResponse>) => {
      const data = ev.data;
      const entry = pendingRequests.get(data.requestId);
      if (!entry) return;
      pendingRequests.delete(data.requestId);
      if (data.ok) {
        entry.resolve(data);
      } else {
        entry.reject(new Error(data.error));
      }
    };
    sharedWorker.onerror = (ev) => {
      for (const [, entry] of pendingRequests) {
        entry.reject(new Error(ev.message || 'Route worker failed.'));
      }
      pendingRequests.clear();
      sharedWorker?.terminate();
      sharedWorker = null;
    };
  }
  return sharedWorker;
}

export async function computeGtadbMultiStopRoute(
  stops: RouteStop[],
  profile: RouteProfile
): Promise<RouteSummary> {
  if (stops.length < 2) {
    throw new Error('Select at least a starting point and destination.');
  }

  const workerStops = stops.map((s) => {
    const wp = s.worldPoint ?? legacyMapPointToGtadbWorld(s.mapPoint);
    return {
      id: s.id,
      label: s.label,
      x: wp.x,
      y: wp.y,
    };
  });

  const requestId = nextRequestId++;
  const worker = getRouteWorker();

  const res = await new Promise<WorkerResponseSuccess>((resolve, reject) => {
    pendingRequests.set(requestId, { resolve, reject });
    worker.postMessage({
      requestId,
      stops: workerStops,
      profile,
    });
  });

  const legacyPath = res.worldPath.map(([x, y]) =>
    gtadbWorldToLegacyMapPoint({ x, y })
  );

  return {
    profile,
    originLabel: stops[0].label,
    destinationLabel: stops[stops.length - 1].label,
    stopLabels: stops.map((s) => s.label),
    distanceMeters: res.distanceMeters,
    durationMillis: res.durationMillis,
    inGameDurationMillis: res.inGameDurationMillis,
    staticDurationMillis: res.durationMillis,
    elevationGainMeters: res.elevationGainMeters,
    trafficDensity:
      profile === 'scenic'
        ? 'Light'
        : res.distanceMeters > 9000
          ? 'Moderate'
          : 'Light',
    summaryLabel: res.summaryLabel,
    steps: res.steps,
    leonidaPath: legacyPath,
    worldPath: res.worldPath,
  };
}
