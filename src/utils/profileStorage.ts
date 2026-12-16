import type {
  ChecklistProgress,
  GoogleProfileUser,
  LayerId,
  ProfileBackupDocument,
  ResolvedLocation,
  StoredProfileRecord,
  TriviaAnswerRecord,
  UserMapPreferences,
} from '../types/map';
import {
  createDefaultSubCategoryVisibility,
  sanitizeSubCategoryVisibility,
} from '../data/poiCatalogSpec';
import {
  ALL_LAYER_IDS,
  createLayerVisibilityMap,
  mergeChecklistProgress,
} from './mapLogic';
import {
  createDefaultMapCalibrationConfig,
  sanitizeMapCalibrationConfig,
} from './mapRecalibration';
import { sanitizeSavedRoutesList } from './savedRoutesStorage';

export const ACTIVE_GOOGLE_PROFILE_KEY = 'ifruit-maps-google-profile-v1';
export const PROFILE_RECORDS_STORE_KEY = 'ifruit-maps-profile-records-v1';
export const GUEST_PROFILE_ID = 'guest';

export interface StorageLike {
  getItem: (key: string) => string | null;
  setItem: (key: string, value: string) => void;
  removeItem: (key: string) => void;
}

export function createDefaultMapPreferences(): UserMapPreferences {
  return {
    theme: 'dark',
    popoutDockMode: 'bottom-drawer',
    wheelCorner: 'bottom-right',
    tileStyle: 'illustrated',
    markerMode: 'clusters',
    showMinimap: true,
    activeChapter: 'all',
    chapterScope: 'upto',
    hideDiscovered: false,
    hiddenPoiIds: [],
    focusClarityMode: false,
    activeLayers: createLayerVisibilityMap(true),
    activeSubCategories: createDefaultSubCategoryVisibility(),
    terrainFilters: {
      ultraRealisticLand: true,
      ultraRealisticWater: true,
      show3DWireframes: true,
      showElevationRelief: true,
      comicBookStyle: false,
    },
    showDistrictZones: false,
    showTrafficLayer: false,
    customYoutubeLinks: {},
    startupTutorialSeen: false,
    mapCalibration: createDefaultMapCalibrationConfig(),
    savedRoutes: [],
  };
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

export function sanitizeGoogleProfileUser(raw: unknown): GoogleProfileUser | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const obj = raw as Record<string, unknown>;
  const id = typeof obj.id === 'string' ? obj.id.trim() : '';
  const email = typeof obj.email === 'string' ? obj.email.trim() : '';
  const name = typeof obj.name === 'string' ? obj.name.trim() : '';
  if (!id || !email || !name) return null;

  const givenName =
    typeof obj.givenName === 'string' && obj.givenName.trim()
      ? obj.givenName.trim()
      : null;
  const avatarUrl =
    typeof obj.avatarUrl === 'string' && obj.avatarUrl.startsWith('https://')
      ? obj.avatarUrl
      : null;
  const signedInAt =
    typeof obj.signedInAt === 'string' && obj.signedInAt
      ? obj.signedInAt
      : new Date().toISOString();

  return { id, name, givenName, email, avatarUrl, signedInAt };
}

export function sanitizeChecklistProgress(raw: unknown): ChecklistProgress {
  const empty: ChecklistProgress = {
    discoveredIds: [],
    answeredTrivia: {},
    updatedAt: new Date().toISOString(),
  };
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return empty;
  }

  const obj = raw as Record<string, unknown>;
  const discoveredIds = Array.isArray(obj.discoveredIds)
    ? Array.from(
        new Set(
          obj.discoveredIds.filter(
            (id): id is string =>
              typeof id === 'string' && id.trim().length > 0 && id.length <= 160
          )
        )
      ).slice(0, 6000)
    : [];

  const answeredTrivia: Record<string, TriviaAnswerRecord> = {};
  if (
    obj.answeredTrivia &&
    typeof obj.answeredTrivia === 'object' &&
    !Array.isArray(obj.answeredTrivia)
  ) {
    let count = 0;
    for (const [key, val] of Object.entries(
      obj.answeredTrivia as Record<string, unknown>
    )) {
      if (count >= 1000) break;
      if (!key || key.length > 160 || !val || typeof val !== 'object') continue;
      const rec = val as Record<string, unknown>;
      if (
        typeof rec.selectedIndex === 'number' &&
        Number.isInteger(rec.selectedIndex) &&
        rec.selectedIndex >= 0 &&
        rec.selectedIndex <= 2 &&
        typeof rec.isCorrect === 'boolean'
      ) {
        answeredTrivia[key] = {
          selectedIndex: rec.selectedIndex,
          isCorrect: rec.isCorrect,
        };
        count++;
      }
    }
  }

  return {
    discoveredIds,
    answeredTrivia,
    updatedAt:
      typeof obj.updatedAt === 'string' && obj.updatedAt
        ? obj.updatedAt
        : empty.updatedAt,
  };
}

export function sanitizeMapPreferences(
  raw: unknown,
  fallback: UserMapPreferences = createDefaultMapPreferences()
): UserMapPreferences {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return {
      ...fallback,
      activeLayers: { ...fallback.activeLayers },
      activeSubCategories: { ...fallback.activeSubCategories },
      terrainFilters: { ...fallback.terrainFilters },
      hiddenPoiIds: [...fallback.hiddenPoiIds],
      customYoutubeLinks: { ...fallback.customYoutubeLinks },
      mapCalibration: sanitizeMapCalibrationConfig(
        fallback.mapCalibration,
        createDefaultMapCalibrationConfig()
      ),
      savedRoutes: sanitizeSavedRoutesList(fallback.savedRoutes ?? []),
    };
  }

  const obj = raw as Record<string, unknown>;

  const theme =
    obj.theme === 'light' || obj.theme === 'dark' ? obj.theme : fallback.theme;
  const popoutDockMode =
    obj.popoutDockMode === 'bottom-drawer' ||
    obj.popoutDockMode === 'top-drawer' ||
    obj.popoutDockMode === 'corner-radial'
      ? obj.popoutDockMode
      : fallback.popoutDockMode;
  const wheelCorner =
    obj.wheelCorner === 'bottom-left' || obj.wheelCorner === 'bottom-right'
      ? obj.wheelCorner
      : fallback.wheelCorner;
  const tileStyle =
    obj.tileStyle === 'illustrated' ||
    obj.tileStyle === 'day' ||
    obj.tileStyle === 'yanis,18' ||
    obj.tileStyle === 'dupzor,51'
      ? obj.tileStyle
      : fallback.tileStyle;
  const markerMode =
    obj.markerMode === 'clusters' ||
    obj.markerMode === 'spotlight' ||
    obj.markerMode === 'sleep'
      ? obj.markerMode
      : fallback.markerMode;

  const showMinimap =
    typeof obj.showMinimap === 'boolean'
      ? obj.showMinimap
      : fallback.showMinimap;

  let activeChapter = fallback.activeChapter;
  if (obj.activeChapter === 'all') {
    activeChapter = 'all';
  } else if (
    obj.activeChapter === 1 ||
    obj.activeChapter === 2 ||
    obj.activeChapter === 3 ||
    obj.activeChapter === 4 ||
    obj.activeChapter === 5
  ) {
    activeChapter = obj.activeChapter;
  }

  const chapterScope =
    obj.chapterScope === 'only' || obj.chapterScope === 'upto'
      ? obj.chapterScope
      : fallback.chapterScope;

  const hideDiscovered =
    typeof obj.hideDiscovered === 'boolean'
      ? obj.hideDiscovered
      : fallback.hideDiscovered;

  const focusClarityMode =
    typeof obj.focusClarityMode === 'boolean'
      ? obj.focusClarityMode
      : fallback.focusClarityMode;

  const showDistrictZones =
    typeof obj.showDistrictZones === 'boolean'
      ? obj.showDistrictZones
      : fallback.showDistrictZones;

  const showTrafficLayer =
    typeof obj.showTrafficLayer === 'boolean'
      ? obj.showTrafficLayer
      : fallback.showTrafficLayer;

  const startupTutorialSeen =
    typeof obj.startupTutorialSeen === 'boolean'
      ? obj.startupTutorialSeen
      : fallback.startupTutorialSeen;

  const hiddenPoiIds = Array.isArray(obj.hiddenPoiIds)
    ? Array.from(
        new Set(
          obj.hiddenPoiIds.filter(
            (id): id is string =>
              typeof id === 'string' && id.trim().length > 0 && id.length <= 160
          )
        )
      ).slice(0, 4000)
    : [...fallback.hiddenPoiIds];

  const activeLayers: Record<LayerId, boolean> = { ...fallback.activeLayers };
  if (
    obj.activeLayers &&
    typeof obj.activeLayers === 'object' &&
    !Array.isArray(obj.activeLayers)
  ) {
    const rawLayers = obj.activeLayers as Record<string, unknown>;
    for (const layerId of ALL_LAYER_IDS) {
      if (typeof rawLayers[layerId] === 'boolean') {
        activeLayers[layerId] = rawLayers[layerId] as boolean;
      }
    }
  }

  const activeSubCategories = sanitizeSubCategoryVisibility(
    obj.activeSubCategories,
    fallback.activeSubCategories
  );

  const terrainFilters = { ...fallback.terrainFilters };
  if (
    obj.terrainFilters &&
    typeof obj.terrainFilters === 'object' &&
    !Array.isArray(obj.terrainFilters)
  ) {
    const rawTerrain = obj.terrainFilters as Record<string, unknown>;
    if (typeof rawTerrain.ultraRealisticLand === 'boolean') {
      terrainFilters.ultraRealisticLand = rawTerrain.ultraRealisticLand;
    }
    if (typeof rawTerrain.ultraRealisticWater === 'boolean') {
      terrainFilters.ultraRealisticWater = rawTerrain.ultraRealisticWater;
    }
    if (typeof rawTerrain.show3DWireframes === 'boolean') {
      terrainFilters.show3DWireframes = rawTerrain.show3DWireframes;
    }
    if (typeof rawTerrain.showElevationRelief === 'boolean') {
      terrainFilters.showElevationRelief = rawTerrain.showElevationRelief;
    }
    if (typeof rawTerrain.comicBookStyle === 'boolean') {
      terrainFilters.comicBookStyle = rawTerrain.comicBookStyle;
    }
  }

  const customYoutubeLinks: Record<string, string> = {};
  if (
    obj.customYoutubeLinks &&
    typeof obj.customYoutubeLinks === 'object' &&
    !Array.isArray(obj.customYoutubeLinks)
  ) {
    let count = 0;
    for (const [key, val] of Object.entries(
      obj.customYoutubeLinks as Record<string, unknown>
    )) {
      if (count >= 500) break;
      if (
        key.length > 0 &&
        key.length <= 160 &&
        typeof val === 'string' &&
        /^https:\/\/(www\.|m\.)?(youtube\.com|youtu\.be)\//i.test(val.trim())
      ) {
        customYoutubeLinks[key] = val.trim();
        count++;
      }
    }
  } else {
    Object.assign(customYoutubeLinks, fallback.customYoutubeLinks);
  }

  const mapCalibration = sanitizeMapCalibrationConfig(
    obj.mapCalibration,
    fallback.mapCalibration ?? createDefaultMapCalibrationConfig()
  );

  const savedRoutes = Array.isArray(obj.savedRoutes)
    ? sanitizeSavedRoutesList(obj.savedRoutes)
    : sanitizeSavedRoutesList(fallback.savedRoutes ?? []);

  return {
    theme,
    popoutDockMode,
    wheelCorner,
    tileStyle,
    markerMode,
    showMinimap,
    activeChapter,
    chapterScope,
    hideDiscovered,
    hiddenPoiIds,
    focusClarityMode,
    activeLayers,
    activeSubCategories,
    terrainFilters,
    showDistrictZones,
    showTrafficLayer,
    customYoutubeLinks,
    startupTutorialSeen,
    mapCalibration,
    savedRoutes,
  };
}

export function loadActiveGoogleUser(
  storage?: StorageLike
): GoogleProfileUser | null {
  const store = getBrowserStorage(storage);
  if (!store) return null;
  try {
    const raw = store.getItem(ACTIVE_GOOGLE_PROFILE_KEY);
    if (!raw) return null;
    return sanitizeGoogleProfileUser(JSON.parse(raw));
  } catch {
    return null;
  }
}

export function saveActiveGoogleUser(
  user: GoogleProfileUser | null,
  storage?: StorageLike
): void {
  const store = getBrowserStorage(storage);
  if (!store) return;
  try {
    if (!user) {
      store.removeItem(ACTIVE_GOOGLE_PROFILE_KEY);
    } else {
      store.setItem(ACTIVE_GOOGLE_PROFILE_KEY, JSON.stringify(user));
    }
  } catch {
    // Ignore storage quota errors
  }
}

function readProfileRecordsMap(
  storage?: StorageLike
): Record<string, StoredProfileRecord> {
  const store = getBrowserStorage(storage);
  if (!store) return {};
  try {
    const raw = store.getItem(PROFILE_RECORDS_STORE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return {};
    }
    const result: Record<string, StoredProfileRecord> = {};
    for (const [profileId, val] of Object.entries(parsed)) {
      if (!val || typeof val !== 'object' || Array.isArray(val)) continue;
      const rec = val as Record<string, unknown>;
      result[profileId] = {
        profileId,
        user: sanitizeGoogleProfileUser(rec.user),
        checklistProgress: sanitizeChecklistProgress(rec.checklistProgress),
        preferences: sanitizeMapPreferences(rec.preferences),
        updatedAt:
          typeof rec.updatedAt === 'string' && rec.updatedAt
            ? rec.updatedAt
            : new Date().toISOString(),
      };
    }
    return result;
  } catch {
    return {};
  }
}

function writeProfileRecordsMap(
  records: Record<string, StoredProfileRecord>,
  storage?: StorageLike
): void {
  const store = getBrowserStorage(storage);
  if (!store) return;
  try {
    store.setItem(PROFILE_RECORDS_STORE_KEY, JSON.stringify(records));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadStoredProfileRecord(
  profileId: string,
  storage?: StorageLike
): StoredProfileRecord | null {
  const records = readProfileRecordsMap(storage);
  return records[profileId] ?? null;
}

export function saveStoredProfileRecord(
  record: StoredProfileRecord,
  storage?: StorageLike
): StoredProfileRecord {
  const records = readProfileRecordsMap(storage);
  const clean: StoredProfileRecord = {
    profileId: record.profileId,
    user: record.user,
    checklistProgress: sanitizeChecklistProgress(record.checklistProgress),
    preferences: sanitizeMapPreferences(record.preferences),
    updatedAt: record.updatedAt || new Date().toISOString(),
  };
  records[clean.profileId] = clean;
  writeProfileRecordsMap(records, storage);
  return clean;
}

/**
 * Merges an incoming Google account's stored record with the active guest/current
 * progress so signing in restores saved preferences without losing discoveries.
 */
export function resolveProfileSignInState(params: {
  user: GoogleProfileUser;
  currentProgress: ChecklistProgress;
  currentPreferences: UserMapPreferences;
  storage?: StorageLike;
}): {
  mergedProgress: ChecklistProgress;
  resolvedPreferences: UserMapPreferences;
  restoredExistingProfile: boolean;
} {
  const existing = loadStoredProfileRecord(params.user.id, params.storage);
  const mergedProgress = existing
    ? mergeChecklistProgress(params.currentProgress, existing.checklistProgress)
    : sanitizeChecklistProgress(params.currentProgress);

  const resolvedPreferences = existing
    ? sanitizeMapPreferences(existing.preferences, params.currentPreferences)
    : sanitizeMapPreferences(params.currentPreferences);

  saveStoredProfileRecord(
    {
      profileId: params.user.id,
      user: params.user,
      checklistProgress: mergedProgress,
      preferences: resolvedPreferences,
      updatedAt: new Date().toISOString(),
    },
    params.storage
  );

  return {
    mergedProgress,
    resolvedPreferences,
    restoredExistingProfile: Boolean(existing),
  };
}

export function buildProfileBackupDocument(params: {
  user: GoogleProfileUser | null;
  checklistProgress: ChecklistProgress;
  preferences: UserMapPreferences;
  locations: ResolvedLocation[];
}): ProfileBackupDocument {
  const customWaypoints = params.locations.filter(
    (loc) => loc.isCustomWaypoint
  );
  return {
    version: 2,
    exportedAt: new Date().toISOString(),
    profile: params.user
      ? {
          name: params.user.name,
          email: params.user.email,
        }
      : null,
    checklistProgress: sanitizeChecklistProgress(params.checklistProgress),
    preferences: sanitizeMapPreferences(params.preferences),
    customWaypoints,
  };
}

function isValidCustomWaypoint(raw: unknown): raw is ResolvedLocation {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return false;
  const obj = raw as Record<string, unknown>;
  const seed = obj.seed as Record<string, unknown> | undefined;
  const mp = obj.mapPoint as Record<string, unknown> | undefined;
  if (!seed || !mp) return false;
  const wp = obj.worldPoint as Record<string, unknown> | undefined;
  const validWp =
    wp === undefined ||
    (typeof wp === 'object' &&
      wp !== null &&
      typeof wp.x === 'number' &&
      Number.isFinite(wp.x) &&
      typeof wp.y === 'number' &&
      Number.isFinite(wp.y));
  return (
    validWp &&
    typeof seed.id === 'string' &&
    typeof seed.gameLabel === 'string' &&
    typeof seed.layerId === 'string' &&
    ALL_LAYER_IDS.includes(seed.layerId as LayerId) &&
    typeof mp.x === 'number' &&
    Number.isFinite(mp.x) &&
    typeof mp.y === 'number' &&
    Number.isFinite(mp.y)
  );
}

export function parseProfileBackupDocument(
  rawJson: string,
  fallbackPreferences: UserMapPreferences = createDefaultMapPreferences()
): ProfileBackupDocument {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch {
    throw new Error('The selected file is not valid JSON.');
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error('Profile backup JSON must be an object.');
  }

  const obj = parsed as Record<string, unknown>;
  const hasKnownSection =
    'checklistProgress' in obj ||
    'preferences' in obj ||
    'customWaypoints' in obj ||
    'activeLayers' in obj;

  if (!hasKnownSection) {
    throw new Error(
      'This JSON file does not look like an iFruit Maps profile backup.'
    );
  }

  // Support both version 2 backups and legacy version 1 map preset JSON files
  const preferencesSource =
    obj.preferences && typeof obj.preferences === 'object'
      ? obj.preferences
      : {
          theme: obj.theme,
          activeLayers: obj.activeLayers,
          showDistrictZones: obj.showDistrictZones,
          showTrafficLayer: obj.showTrafficLayer,
        };

  const customWaypoints = Array.isArray(obj.customWaypoints)
    ? obj.customWaypoints
        .filter(isValidCustomWaypoint)
        .slice(0, 500)
        .map((wp) => ({ ...wp, isCustomWaypoint: true }))
    : [];

  let profile: { name: string; email: string | null } | null = null;
  if (obj.profile && typeof obj.profile === 'object' && !Array.isArray(obj.profile)) {
    const p = obj.profile as Record<string, unknown>;
    if (typeof p.name === 'string' && p.name.trim()) {
      profile = {
        name: p.name.trim(),
        email: typeof p.email === 'string' && p.email.trim() ? p.email.trim() : null,
      };
    }
  }

  return {
    version: 2,
    exportedAt:
      typeof obj.exportedAt === 'string'
        ? obj.exportedAt
        : typeof obj.savedAt === 'string'
          ? obj.savedAt
          : new Date().toISOString(),
    profile,
    checklistProgress: sanitizeChecklistProgress(obj.checklistProgress),
    preferences: sanitizeMapPreferences(preferencesSource, fallbackPreferences),
    customWaypoints,
  };
}
