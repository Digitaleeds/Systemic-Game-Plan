import type {
  CameraState,
  ChecklistProgress,
  DistanceUnit,
  DurationMode,
  LocalWorkspacePreset,
  RouteProfile,
  RouteStop,
  UserMapPreferences,
} from '../types/map';
import {
  createDefaultMapPreferences,
  sanitizeChecklistProgress,
  sanitizeMapPreferences,
} from './profileStorage';
import { sanitizeSavedRouteStops } from './savedRoutesStorage';

export const LOCAL_PRESET_STORAGE_KEY = 'gta-vi-planner-local-preset-v1';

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

function sanitizeFiniteNumber(
  val: unknown,
  fallback: number,
  min: number,
  max: number
): number {
  if (typeof val !== 'number' || !Number.isFinite(val)) return fallback;
  return Math.min(max, Math.max(min, val));
}

export function sanitizeCameraState(
  raw: unknown,
  fallback: CameraState
): CameraState {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return {
      ...fallback,
      mapCenter: { ...fallback.mapCenter },
      worldCenter: fallback.worldCenter ? { ...fallback.worldCenter } : undefined,
    };
  }
  const obj = raw as Record<string, unknown>;
  const rawMapCenter = obj.mapCenter as Record<string, unknown> | undefined;
  const rawWorldCenter = obj.worldCenter as Record<string, unknown> | undefined;

  const mapCenter =
    rawMapCenter &&
    typeof rawMapCenter === 'object' &&
    typeof rawMapCenter.x === 'number' &&
    typeof rawMapCenter.y === 'number'
      ? {
          x: sanitizeFiniteNumber(rawMapCenter.x, fallback.mapCenter.x, -50, 150),
          y: sanitizeFiniteNumber(rawMapCenter.y, fallback.mapCenter.y, -50, 150),
        }
      : { ...fallback.mapCenter };

  const worldCenter =
    rawWorldCenter &&
    typeof rawWorldCenter === 'object' &&
    typeof rawWorldCenter.x === 'number' &&
    typeof rawWorldCenter.y === 'number'
      ? {
          x: sanitizeFiniteNumber(
            rawWorldCenter.x,
            fallback.worldCenter?.x ?? 0,
            -25000,
            25000
          ),
          y: sanitizeFiniteNumber(
            rawWorldCenter.y,
            fallback.worldCenter?.y ?? 0,
            -25000,
            25000
          ),
        }
      : fallback.worldCenter
        ? { ...fallback.worldCenter }
        : undefined;

  const tileStyle =
    obj.tileStyle === 'illustrated' ||
    obj.tileStyle === 'day' ||
    obj.tileStyle === 'yanis,18' ||
    obj.tileStyle === 'dupzor,51'
      ? obj.tileStyle
      : fallback.tileStyle;

  return {
    mapCenter,
    worldCenter,
    tileStyle,
    zoom: sanitizeFiniteNumber(obj.zoom, fallback.zoom, 11, 19.5),
    tilt: sanitizeFiniteNumber(obj.tilt, fallback.tilt, 0, 75),
    heading: sanitizeFiniteNumber(obj.heading, fallback.heading, 0, 360),
    range: sanitizeFiniteNumber(obj.range, fallback.range, 80, 60000),
  };
}

export function sanitizeMissionProgressMap(
  raw: unknown
): Record<string, string[]> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const result: Record<string, string[]> = {};
  let count = 0;
  for (const [missionId, val] of Object.entries(raw as Record<string, unknown>)) {
    if (count >= 200) break;
    if (!missionId || missionId.length > 120 || !Array.isArray(val)) continue;
    const clean = Array.from(
      new Set(
        val.filter(
          (item): item is string =>
            typeof item === 'string' && item.trim().length > 0 && item.length <= 160
        )
      )
    ).slice(0, 40);
    if (clean.length > 0) {
      result[missionId] = clean;
      count++;
    }
  }
  return result;
}

export function buildLocalWorkspacePreset(params: {
  preferences: UserMapPreferences;
  activeRoute: {
    stops: Array<RouteStop | null>;
    routeProfile: RouteProfile;
    durationMode: DurationMode;
    distanceUnit: DistanceUnit;
  };
  camera: CameraState;
  checklistProgress: ChecklistProgress;
  missionProgress: Record<string, string[]>;
  updatedAt?: string;
}): LocalWorkspacePreset {
  return {
    version: 1,
    updatedAt: params.updatedAt || new Date().toISOString(),
    preferences: sanitizeMapPreferences(params.preferences),
    activeRoute: {
      stops: sanitizeSavedRouteStops(params.activeRoute.stops),
      routeProfile:
        params.activeRoute.routeProfile === 'scenic' ? 'scenic' : 'fastest',
      durationMode:
        params.activeRoute.durationMode === 'in-game' ? 'in-game' : 'real-life',
      distanceUnit:
        params.activeRoute.distanceUnit === 'meters' ? 'meters' : 'miles',
    },
    camera: sanitizeCameraState(params.camera, params.camera),
    checklistProgress: sanitizeChecklistProgress(params.checklistProgress),
    missionProgress: sanitizeMissionProgressMap(params.missionProgress),
  };
}

export function sanitizeLocalWorkspacePreset(
  raw: unknown,
  fallbackCamera: CameraState
): LocalWorkspacePreset | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const obj = raw as Record<string, unknown>;
  if (!('preferences' in obj) && !('activeRoute' in obj) && !('checklistProgress' in obj)) {
    return null;
  }

  const defaultPrefs = createDefaultMapPreferences();
  const rawRoute =
    obj.activeRoute && typeof obj.activeRoute === 'object' && !Array.isArray(obj.activeRoute)
      ? (obj.activeRoute as Record<string, unknown>)
      : {};

  return {
    version: 1,
    updatedAt:
      typeof obj.updatedAt === 'string' && obj.updatedAt.trim()
        ? obj.updatedAt.trim()
        : new Date().toISOString(),
    preferences: sanitizeMapPreferences(obj.preferences, defaultPrefs),
    activeRoute: {
      stops: sanitizeSavedRouteStops(rawRoute.stops),
      routeProfile: rawRoute.routeProfile === 'scenic' ? 'scenic' : 'fastest',
      durationMode:
        rawRoute.durationMode === 'in-game' ? 'in-game' : 'real-life',
      distanceUnit: rawRoute.distanceUnit === 'meters' ? 'meters' : 'miles',
    },
    camera: sanitizeCameraState(obj.camera, fallbackCamera),
    checklistProgress: sanitizeChecklistProgress(obj.checklistProgress),
    missionProgress: sanitizeMissionProgressMap(obj.missionProgress),
  };
}

export function loadLocalWorkspacePreset(
  fallbackCamera: CameraState,
  storage?: StorageLike
): LocalWorkspacePreset | null {
  const store = getBrowserStorage(storage);
  if (!store) return null;
  try {
    const raw = store.getItem(LOCAL_PRESET_STORAGE_KEY);
    if (!raw) return null;
    return sanitizeLocalWorkspacePreset(JSON.parse(raw), fallbackCamera);
  } catch {
    return null;
  }
}

export function saveLocalWorkspacePreset(
  preset: LocalWorkspacePreset,
  storage?: StorageLike
): LocalWorkspacePreset {
  const clean = buildLocalWorkspacePreset(preset);
  const store = getBrowserStorage(storage);
  if (store) {
    try {
      store.setItem(LOCAL_PRESET_STORAGE_KEY, JSON.stringify(clean));
    } catch {
      // Ignore storage quota errors
    }
  }
  return clean;
}

export function clearLocalWorkspacePreset(storage?: StorageLike): void {
  const store = getBrowserStorage(storage);
  if (!store) return;
  try {
    store.removeItem(LOCAL_PRESET_STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
}
