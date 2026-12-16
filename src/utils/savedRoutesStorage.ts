import type {
  DistanceUnit,
  DurationMode,
  GtadbWorldPoint,
  MapCoord2D,
  RouteProfile,
  RouteStop,
  SavedRoutePreset,
  SavedRoutesExportDocument,
} from '../types/map';
import { gtadbWorldToLegacyMapPoint, legacyMapPointToGtadbWorld } from './gtadbGeo';

export const SAVED_ROUTES_STORAGE_KEY = 'ifruit-maps-saved-routes-v1';
export const MAX_SAVED_ROUTES = 50;
export const MIN_ROUTE_STOPS = 2;
export const MAX_ROUTE_STOPS = 8;

export interface StorageLike {
  getItem: (key: string) => string | null;
  setItem: (key: string, value: string) => void;
  removeItem: (key: string) => void;
}

function getBrowserStorage(storage?: StorageLike): StorageLike | null {
  if (storage) return storage;
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

function isFiniteCoordPair(
  raw: unknown,
  minBound: number,
  maxBound: number
): raw is { x: number; y: number } {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return false;
  const obj = raw as Record<string, unknown>;
  return (
    typeof obj.x === 'number' &&
    Number.isFinite(obj.x) &&
    obj.x >= minBound &&
    obj.x <= maxBound &&
    typeof obj.y === 'number' &&
    Number.isFinite(obj.y) &&
    obj.y >= minBound &&
    obj.y <= maxBound
  );
}

export function sanitizeRouteStop(raw: unknown): RouteStop | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const obj = raw as Record<string, unknown>;

  const label = typeof obj.label === 'string' ? obj.label.trim().slice(0, 120) : '';
  if (!label) return null;

  const hasMapPoint = isFiniteCoordPair(obj.mapPoint, -200, 300);
  const hasWorldPoint = isFiniteCoordPair(obj.worldPoint, -50000, 50000);
  if (!hasMapPoint && !hasWorldPoint) return null;

  const worldPoint: GtadbWorldPoint = hasWorldPoint
    ? {
        x: (obj.worldPoint as { x: number }).x,
        y: (obj.worldPoint as { y: number }).y,
      }
    : legacyMapPointToGtadbWorld({
        x: (obj.mapPoint as { x: number }).x,
        y: (obj.mapPoint as { y: number }).y,
      });

  const mapPoint: MapCoord2D = hasMapPoint
    ? {
        x: (obj.mapPoint as { x: number }).x,
        y: (obj.mapPoint as { y: number }).y,
      }
    : gtadbWorldToLegacyMapPoint(worldPoint);

  const id =
    typeof obj.id === 'string' && obj.id.trim()
      ? obj.id.trim().slice(0, 160)
      : `stop-${Math.round(worldPoint.x)}-${Math.round(worldPoint.y)}`;

  const subtitle =
    typeof obj.subtitle === 'string'
      ? obj.subtitle.trim().slice(0, 160)
      : 'Leonida';

  return {
    id,
    label,
    subtitle,
    mapPoint,
    worldPoint,
  };
}

export function sanitizeSavedRouteStops(
  rawStops: unknown
): Array<RouteStop | null> {
  if (!Array.isArray(rawStops)) return [null, null];

  const bounded = rawStops.slice(0, MAX_ROUTE_STOPS).map((item) =>
    item === null || item === undefined ? null : sanitizeRouteStop(item)
  );

  while (bounded.length < MIN_ROUTE_STOPS) {
    bounded.push(null);
  }
  return bounded;
}

export function countActiveStops(stops: Array<RouteStop | null>): number {
  let count = 0;
  for (const s of stops) {
    if (s) count++;
  }
  return count;
}

export function deriveRouteDefaultName(stops: Array<RouteStop | null>): string {
  const active = stops.filter((s): s is RouteStop => Boolean(s));
  if (active.length === 0) return 'Untitled Leonida Route';
  if (active.length === 1) return active[0].label;
  if (active.length <= 3) {
    return active.map((s) => s.label).join(' → ');
  }
  return `${active[0].label} → ${active[active.length - 1].label} (${active.length} stops)`;
}

function sanitizeRouteProfile(raw: unknown): RouteProfile {
  return raw === 'scenic' ? 'scenic' : 'fastest';
}

function sanitizeDurationMode(raw: unknown): DurationMode {
  return raw === 'in-game' ? 'in-game' : 'real-life';
}

function sanitizeDistanceUnit(raw: unknown): DistanceUnit {
  return raw === 'meters' ? 'meters' : 'miles';
}

function generateRoutePresetId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `route-${crypto.randomUUID()}`;
  }
  return `route-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export function createSavedRoutePreset(params: {
  id?: string;
  name?: string;
  stops: Array<RouteStop | null>;
  routeProfile: RouteProfile;
  durationMode: DurationMode;
  distanceUnit: DistanceUnit;
  now?: string;
}): SavedRoutePreset | null {
  const stops = sanitizeSavedRouteStops(params.stops);
  if (countActiveStops(stops) < MIN_ROUTE_STOPS) {
    return null;
  }

  const timestamp = params.now || new Date().toISOString();
  const trimmedName = typeof params.name === 'string' ? params.name.trim().slice(0, 120) : '';
  const name = trimmedName || deriveRouteDefaultName(stops);

  return {
    id:
      typeof params.id === 'string' && params.id.trim()
        ? params.id.trim().slice(0, 120)
        : generateRoutePresetId(),
    name,
    stops,
    routeProfile: sanitizeRouteProfile(params.routeProfile),
    durationMode: sanitizeDurationMode(params.durationMode),
    distanceUnit: sanitizeDistanceUnit(params.distanceUnit),
    createdAt: timestamp,
    updatedAt: timestamp,
  };
}

export function sanitizeSavedRoutePreset(raw: unknown): SavedRoutePreset | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const obj = raw as Record<string, unknown>;
  const stops = sanitizeSavedRouteStops(obj.stops);
  if (countActiveStops(stops) < MIN_ROUTE_STOPS) {
    return null;
  }

  const now = new Date().toISOString();
  const createdAt =
    typeof obj.createdAt === 'string' && obj.createdAt.trim()
      ? obj.createdAt.trim()
      : now;
  const updatedAt =
    typeof obj.updatedAt === 'string' && obj.updatedAt.trim()
      ? obj.updatedAt.trim()
      : createdAt;

  const rawName = typeof obj.name === 'string' ? obj.name.trim().slice(0, 120) : '';
  const name = rawName || deriveRouteDefaultName(stops);
  const id =
    typeof obj.id === 'string' && obj.id.trim()
      ? obj.id.trim().slice(0, 120)
      : generateRoutePresetId();

  return {
    id,
    name,
    stops,
    routeProfile: sanitizeRouteProfile(obj.routeProfile),
    durationMode: sanitizeDurationMode(obj.durationMode),
    distanceUnit: sanitizeDistanceUnit(obj.distanceUnit),
    createdAt,
    updatedAt,
  };
}

export function sanitizeSavedRoutesList(raw: unknown): SavedRoutePreset[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const result: SavedRoutePreset[] = [];
  for (const item of raw) {
    if (result.length >= MAX_SAVED_ROUTES) break;
    const clean = sanitizeSavedRoutePreset(item);
    if (!clean) continue;
    if (seen.has(clean.id)) continue;
    seen.add(clean.id);
    result.push(clean);
  }
  return result;
}

export function buildSavedRoutesExportDocument(
  routes: SavedRoutePreset[],
  now?: string
): SavedRoutesExportDocument {
  return {
    version: 1,
    app: 'GTA-VI Planner',
    exportedAt: now || new Date().toISOString(),
    routes: sanitizeSavedRoutesList(routes),
  };
}

export function buildSingleRouteExportFilename(routeName: string): string {
  const slug = routeName
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  return `${slug || 'leonida-route'}.gtadb-route.json`;
}

export function parseSavedRoutesDocument(rawJson: string): SavedRoutePreset[] {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch {
    throw new Error('The selected file is not valid JSON.');
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error('Route JSON must be an object containing a routes list or stops array.');
  }

  const obj = parsed as Record<string, unknown>;

  // Support standard export bundle: { version, app, routes: [...] }
  if ('routes' in obj) {
    if (!Array.isArray(obj.routes)) {
      throw new Error('Route bundle JSON must include a valid "routes" array.');
    }
    const routes = sanitizeSavedRoutesList(obj.routes);
    if (routes.length === 0) {
      throw new Error(
        'No valid multi-stop routes (minimum 2 stops with coordinates) were found in this JSON file.'
      );
    }
    return routes;
  }

  // Support direct single-route JSON object: { stops: [...], routeProfile, durationMode, distanceUnit }
  if ('stops' in obj) {
    const single = sanitizeSavedRoutePreset(obj);
    if (!single) {
      throw new Error(
        'Route JSON must include at least 2 valid stops with labels and coordinates.'
      );
    }
    return [single];
  }

  throw new Error(
    'This JSON file does not match the GTA-VI Planner multi-stop route format.'
  );
}

export function mergeImportedSavedRoutes(
  existing: SavedRoutePreset[],
  imported: SavedRoutePreset[]
): SavedRoutePreset[] {
  const importedById = new Map<string, SavedRoutePreset>();
  for (const r of imported) {
    importedById.set(r.id, r);
  }

  // Place newly imported routes first in their exact imported order,
  // followed by remaining existing routes not overwritten by ID.
  const merged: SavedRoutePreset[] = [...imported];
  for (const item of existing) {
    if (!importedById.has(item.id)) {
      merged.push(item);
    }
  }
  return merged.slice(0, MAX_SAVED_ROUTES);
}

export function loadSavedRoutes(storage?: StorageLike): SavedRoutePreset[] {
  const store = getBrowserStorage(storage);
  if (!store) return [];
  try {
    const raw = store.getItem(SAVED_ROUTES_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return sanitizeSavedRoutesList(parsed);
  } catch {
    return [];
  }
}

export function saveSavedRoutes(
  routes: SavedRoutePreset[],
  storage?: StorageLike
): SavedRoutePreset[] {
  const clean = sanitizeSavedRoutesList(routes);
  const store = getBrowserStorage(storage);
  if (store) {
    try {
      store.setItem(SAVED_ROUTES_STORAGE_KEY, JSON.stringify(clean));
    } catch {
      // ignore storage quota errors
    }
  }
  return clean;
}
