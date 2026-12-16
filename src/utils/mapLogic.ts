import type {
  CameraState,
  ChapterFilterScope,
  ChapterFilterValue,
  ChecklistProgress,
  ContrastCheckResult,
  LayerId,
  MapViewMode,
  PoiVisibilityFilters,
  ResolvedLocation,
  StoryChapterMeta,
  StoryChapterNumber,
  TrafficDensity,
} from '../types/map';
import {
  gtadbWorldToLegacyMapPoint,
  legacyMapPointToGtadbWorld,
} from './gtadbGeo';

export const ALL_LAYER_IDS: LayerId[] = [
  'landmarks',
  'beach',
  'districts',
  'transit',
  'wilderness',
  'businesses',
  'safehouses',
  'collectibles',
];

export function createLayerVisibilityMap(
  enabled: boolean
): Record<LayerId, boolean> {
  return {
    landmarks: enabled,
    beach: enabled,
    districts: enabled,
    transit: enabled,
    wilderness: enabled,
    businesses: enabled,
    safehouses: enabled,
    collectibles: enabled,
  };
}

/**
 * Clamps and normalizes camera parameters according to the active map mode.
 */
export function clampCameraForMode(
  camera: CameraState,
  _viewMode: MapViewMode
): CameraState {
  const maxTilt = 65;

  const clampedTilt = Math.max(0, Math.min(maxTilt, camera.tilt));
  const normalizedHeading = ((camera.heading % 360) + 360) % 360;
  const clampedZoom = Math.max(9, Math.min(20, camera.zoom));
  const clampedRange = Math.max(150, Math.min(25000, camera.range));
  const clampedMapX = Math.max(
    5,
    Math.min(95, camera.mapCenter?.x ?? 68)
  );
  const clampedMapY = Math.max(
    5,
    Math.min(95, camera.mapCenter?.y ?? 52)
  );

  const clampedWorldX = Math.max(
    -15500,
    Math.min(15500, camera.worldCenter?.x ?? 180)
  );
  const clampedWorldY = Math.max(
    -15500,
    Math.min(15500, camera.worldCenter?.y ?? 420)
  );

  return {
    ...camera,
    mapCenter: {
      x: Number(clampedMapX.toFixed(2)),
      y: Number(clampedMapY.toFixed(2)),
    },
    worldCenter: {
      x: Number(clampedWorldX.toFixed(1)),
      y: Number(clampedWorldY.toFixed(1)),
    },
    tilt: Number(clampedTilt.toFixed(1)),
    heading: Math.round(normalizedHeading),
    zoom: Number(clampedZoom.toFixed(2)),
    range: Math.round(clampedRange),
  };
}

/**
 * Maps Vector 2D/3D zoom level (9..20) to an approximate 3D camera range in meters.
 */
export function zoomToRangeMeters(zoom: number): number {
  const clamped = Math.max(9, Math.min(20, zoom));
  const meters = 40000000 / Math.pow(2, clamped + 4);
  return Math.round(Math.max(200, Math.min(25000, meters)));
}

export interface FitPoisCameraOptions {
  viewMode?: MapViewMode;
  leftInsetPx?: number;
  rightInsetPx?: number;
  topInsetPx?: number;
  bottomInsetPx?: number;
  minZoom?: number;
  maxZoom?: number;
  singlePoiZoom?: number;
}

/**
 * Calculates the world-space bounding box of all supplied POIs and returns an adjusted
 * CameraState that frames them comfortably inside the map viewport canvas.
 */
export function computeFitPoisCamera(
  locations: ReadonlyArray<ResolvedLocation>,
  currentCamera: CameraState,
  viewportWidth: number,
  viewportHeight: number,
  options: FitPoisCameraOptions = {}
): CameraState | null {
  if (!locations.length) return null;

  const {
    viewMode = 'leonidaSatellite',
    leftInsetPx = 56,
    rightInsetPx = 56,
    topInsetPx = 88,
    bottomInsetPx = 96,
    minZoom = 11.0,
    maxZoom = 17.6,
    singlePoiZoom = 16.4,
  } = options;

  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  let validCount = 0;

  for (const loc of locations) {
    const wp = loc.worldPoint ?? legacyMapPointToGtadbWorld(loc.mapPoint);
    if (!Number.isFinite(wp.x) || !Number.isFinite(wp.y)) continue;
    if (wp.x < minX) minX = wp.x;
    if (wp.x > maxX) maxX = wp.x;
    if (wp.y < minY) minY = wp.y;
    if (wp.y > maxY) maxY = wp.y;
    validCount++;
  }

  if (validCount === 0) return null;

  const centerWorld = {
    x: (minX + maxX) * 0.5,
    y: (minY + maxY) * 0.5,
  };
  const spanX = maxX - minX;
  const spanY = maxY - minY;

  let targetZoom: number;
  let targetTilt: number;

  if (validCount === 1 || (spanX < 15 && spanY < 15)) {
    targetZoom = Math.max(minZoom, Math.min(maxZoom, singlePoiZoom));
    targetTilt = Math.max(36, Math.min(52, currentCamera.tilt));
  } else {
    const safeW = Math.max(220, viewportWidth - leftInsetPx - rightInsetPx);
    const safeH = Math.max(180, viewportHeight - topInsetPx - bottomInsetPx);
    // Keep a gentle 3D tilt (<= 30 deg) so north/south bounding edges stay squarely in frame
    targetTilt = Math.min(currentCamera.tilt, 30);

    const effectiveSpanX = Math.max(40, spanX);
    const effectiveSpanY = Math.max(40, spanY);
    // Apply 0.84 framing factor for crisp visual breathing room and 3D perspective safety
    const pxPerMeter =
      Math.min(safeW / effectiveSpanX, safeH / effectiveSpanY) * 0.84;

    // Exact inverse of uiZoomToPixelsPerMeter(z) = 0.08 * 2^(z - 13.0)
    const rawZoom = 13.0 + Math.log2(Math.max(0.002, pxPerMeter) / 0.08);
    targetZoom = Math.max(minZoom, Math.min(maxZoom, rawZoom));
  }

  return clampCameraForMode(
    {
      ...currentCamera,
      worldCenter: centerWorld,
      mapCenter: gtadbWorldToLegacyMapPoint(centerWorld),
      zoom: targetZoom,
      tilt: targetTilt,
      heading: 0,
      range: zoomToRangeMeters(targetZoom),
    },
    viewMode
  );
}

export const STORY_CHAPTERS: StoryChapterMeta[] = [
  {
    chapter: 1,
    shortLabel: 'Ch 1',
    title: 'Opening Strip & Keys',
    subtitle: 'Leonida Keys & starter coastal hideouts',
    regions: ['leonida-keys'],
  },
  {
    chapter: 2,
    shortLabel: 'Ch 2',
    title: 'Port Gellhorn',
    subtitle: 'Gulf harbor, pawn fronts & Kelly County',
    regions: ['port-gellhorn'],
  },
  {
    chapter: 3,
    shortLabel: 'Ch 3',
    title: 'Vice City & Beach',
    subtitle: 'Downtown skyline, Ocean Beach & metro hubs',
    regions: ['vice-city', 'vice-beach'],
  },
  {
    chapter: 4,
    shortLabel: 'Ch 4',
    title: 'Ambrosia & Grassrivers',
    subtitle: 'Lake Leonida refinery & sawgrass frontier',
    regions: ['ambrosia', 'grassrivers'],
  },
  {
    chapter: 5,
    shortLabel: 'Ch 5',
    title: 'Mount Kalaga & Endgame',
    subtitle: 'Northern highlands, estates & final stashes',
    regions: ['mount-kalaga'],
  },
];

const CHAPTER_1_STARTER_IDS = new Set<string>([
  'sh-art-deco-motel',
  'ocean-drive-strip',
  'biz-vice-pawn-midtown',
]);

const CHAPTER_5_ENDGAME_IDS = new Set<string>([
  'sh-starfish-villa',
  'col-pirate-radio-beacon',
]);

/**
 * Deterministically assigns every canonical and live GTADB POI to Story Chapters 1–5
 * so players can explore spoiler-free without leaking future-chapter markers.
 */
export function resolvePoiChapter(loc: ResolvedLocation): StoryChapterNumber {
  if (loc.seed.chapter) {
    return loc.seed.chapter;
  }
  if (CHAPTER_1_STARTER_IDS.has(loc.seed.id)) {
    return 1;
  }
  if (CHAPTER_5_ENDGAME_IDS.has(loc.seed.id)) {
    return 5;
  }

  switch (loc.seed.regionId) {
    case 'leonida-keys':
      return 1;
    case 'port-gellhorn':
      return 2;
    case 'vice-city':
    case 'vice-beach':
      if (loc.seed.layerId === 'collectibles' && (loc.prominence ?? 0) < 4.5) {
        return 5;
      }
      return 3;
    case 'ambrosia':
    case 'grassrivers':
      return 4;
    case 'mount-kalaga':
    default:
      return 5;
  }
}

export function isPoiAllowedInChapter(
  loc: ResolvedLocation,
  chapter: ChapterFilterValue,
  scope: ChapterFilterScope
): boolean {
  if (chapter === 'all' || loc.isCustomWaypoint) {
    return true;
  }
  const poiChapter = resolvePoiChapter(loc);
  return scope === 'only' ? poiChapter === chapter : poiChapter <= chapter;
}

/**
 * Returns whether a POI qualifies as a high-clarity anchor in Clean Focus mode
 * (key landmarks, safehouses, custom waypoints, active route stops, or active selection/highlight).
 */
export function isKeyFocusPoi(
  loc: ResolvedLocation,
  options?: {
    selectedLocationId?: string | null;
    highlightedLocationId?: string | null;
    routeStopIds?: Set<string>;
  }
): boolean {
  if (loc.isCustomWaypoint) return true;
  if (options?.selectedLocationId && loc.seed.id === options.selectedLocationId) {
    return true;
  }
  if (
    options?.highlightedLocationId &&
    loc.seed.id === options.highlightedLocationId
  ) {
    return true;
  }
  if (options?.routeStopIds && options.routeStopIds.has(loc.seed.id)) {
    return true;
  }
  if (loc.seed.poiGroupId === 'missions') return true;
  if (loc.seed.layerId === 'safehouses') return true;
  if (loc.seed.sourceTag !== 'GTADB Live' && !loc.seed.subCategoryId) return true;
  return (loc.prominence ?? 0) >= 4.7;
}

function isSubCategoryEnabled(
  loc: ResolvedLocation,
  activeSubCategories?: Record<string, boolean>
): boolean {
  if (!activeSubCategories || loc.isCustomWaypoint || !loc.seed.subCategoryId) {
    return true;
  }
  return activeSubCategories[loc.seed.subCategoryId] !== false;
}

export interface VisibilityFilterSummary {
  totalCount: number;
  visibleCount: number;
  chapterHiddenCount: number;
  manuallyHiddenCount: number;
  foundHiddenCount: number;
  focusHiddenCount: number;
}

/**
 * Computes transparent, exact breakdown counts of markers hidden by chapter lock,
 * manual dismissal, hide-found toggle, and Clean Focus mode.
 */
export function computeVisibilitySummary(
  locations: ResolvedLocation[],
  activeLayers: Record<LayerId, boolean>,
  discoveredIds: Set<string>,
  visibility?: PoiVisibilityFilters
): VisibilityFilterSummary {
  let chapterHiddenCount = 0;
  let manuallyHiddenCount = 0;
  let foundHiddenCount = 0;
  let focusHiddenCount = 0;
  let visibleCount = 0;

  for (const loc of locations) {
    if (!activeLayers[loc.seed.layerId]) {
      continue;
    }
    if (!isSubCategoryEnabled(loc, visibility?.activeSubCategories)) {
      continue;
    }
    if (visibility) {
      if (
        !isPoiAllowedInChapter(loc, visibility.chapter, visibility.chapterScope)
      ) {
        chapterHiddenCount++;
        continue;
      }
      if (visibility.hiddenIds.has(loc.seed.id)) {
        manuallyHiddenCount++;
        continue;
      }
      if (visibility.hideDiscovered && discoveredIds.has(loc.seed.id)) {
        foundHiddenCount++;
        continue;
      }
      if (
        visibility.focusClarityMode &&
        !isKeyFocusPoi(loc, {
          selectedLocationId: visibility.selectedLocationId,
          highlightedLocationId: visibility.highlightedLocationId,
          routeStopIds: visibility.routeStopIds,
        })
      ) {
        focusHiddenCount++;
        continue;
      }
    }
    visibleCount++;
  }

  return {
    totalCount: locations.length,
    visibleCount,
    chapterHiddenCount,
    manuallyHiddenCount,
    foundHiddenCount,
    focusHiddenCount,
  };
}

/**
 * Filters resolved locations by active layers, sub-categories, Story Chapter bounds,
 * manual hide list, hide-found toggle, Clean Focus clarity filter, and search text.
 */
export function filterLocations(
  locations: ResolvedLocation[],
  activeLayers: Record<LayerId, boolean>,
  searchText: string,
  visibility?: PoiVisibilityFilters,
  discoveredIds?: Set<string>
): ResolvedLocation[] {
  const q = searchText.trim().toLowerCase();

  return locations.filter((loc) => {
    if (!activeLayers[loc.seed.layerId]) {
      return false;
    }

    if (!isSubCategoryEnabled(loc, visibility?.activeSubCategories)) {
      return false;
    }

    if (visibility) {
      if (
        !isPoiAllowedInChapter(loc, visibility.chapter, visibility.chapterScope)
      ) {
        return false;
      }
      if (visibility.hiddenIds.has(loc.seed.id)) {
        return false;
      }
      if (
        visibility.hideDiscovered &&
        discoveredIds &&
        discoveredIds.has(loc.seed.id)
      ) {
        return false;
      }
      // Keep search responsive by allowing explicit search queries to find non-focus items inside allowed chapters
      if (
        visibility.focusClarityMode &&
        !q &&
        !isKeyFocusPoi(loc, {
          selectedLocationId: visibility.selectedLocationId,
          highlightedLocationId: visibility.highlightedLocationId,
          routeStopIds: visibility.routeStopIds,
        })
      ) {
        return false;
      }
    }

    if (!q) {
      return true;
    }
    return (
      loc.seed.gameLabel.toLowerCase().includes(q) ||
      loc.seed.gameDistrict.toLowerCase().includes(q) ||
      loc.seed.regionName.toLowerCase().includes(q) ||
      (loc.seed.subCategoryLabel?.toLowerCase().includes(q) ?? false) ||
      (loc.seed.categoryHint?.toLowerCase().includes(q) ?? false)
    );
  });
}

/**
 * Counts how many resolved locations exist per layer.
 */
export function countLocationsByLayer(
  locations: ResolvedLocation[]
): Record<LayerId, number> {
  const counts: Record<LayerId, number> = {
    landmarks: 0,
    beach: 0,
    districts: 0,
    transit: 0,
    wilderness: 0,
    businesses: 0,
    safehouses: 0,
    collectibles: 0,
  };

  for (const loc of locations) {
    counts[loc.seed.layerId] = (counts[loc.seed.layerId] ?? 0) + 1;
  }

  return counts;
}

/**
 * Counts how many resolved locations exist per sub-category ID.
 */
export function countLocationsBySubCategory(
  locations: ResolvedLocation[]
): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const loc of locations) {
    const key = loc.seed.subCategoryId;
    if (!key) continue;
    counts[key] = (counts[key] ?? 0) + 1;
  }
  return counts;
}

export interface ChecklistStats {
  totalLocations: number;
  discoveredCount: number;
  totalCollectibles: number;
  collectedCount: number;
  triviaAnsweredCount: number;
  triviaCorrectCount: number;
}

/**
 * Computes POI discovery, hidden collectible, and lore trivia completion metrics.
 */
export function computeChecklistStats(
  locations: ResolvedLocation[],
  progress: ChecklistProgress
): ChecklistStats {
  const discoveredSet = new Set(progress.discoveredIds);
  let discoveredCount = 0;
  let totalCollectibles = 0;
  let collectedCount = 0;

  for (const loc of locations) {
    const isDiscovered = discoveredSet.has(loc.seed.id);
    if (isDiscovered) discoveredCount++;
    if (loc.seed.layerId === 'collectibles') {
      totalCollectibles++;
      if (isDiscovered) collectedCount++;
    }
  }

  const triviaRecords = Object.values(progress.answeredTrivia);
  const triviaAnsweredCount = triviaRecords.length;
  const triviaCorrectCount = triviaRecords.filter((r) => r.isCorrect).length;

  return {
    totalLocations: locations.length,
    discoveredCount,
    totalCollectibles,
    collectedCount,
    triviaAnsweredCount,
    triviaCorrectCount,
  };
}

/**
 * Classifies traffic density by comparing live route duration against static free-flow duration.
 */
export function classifyTrafficDensity(
  durationMillis: number,
  staticDurationMillis: number | null
): TrafficDensity {
  if (!staticDurationMillis || staticDurationMillis <= 0) {
    return 'Light';
  }
  const ratio = durationMillis / staticDurationMillis;
  if (ratio >= 1.35) return 'Heavy';
  if (ratio >= 1.15) return 'Moderate';
  return 'Light';
}

/**
 * Merges local and imported profile checklist states without losing progress.
 */
export function mergeChecklistProgress(
  local: ChecklistProgress,
  remote: ChecklistProgress
): ChecklistProgress {
  const discoveredSet = new Set<string>([
    ...local.discoveredIds,
    ...remote.discoveredIds,
  ]);
  const mergedTrivia = {
    ...remote.answeredTrivia,
    ...local.answeredTrivia,
  };
  return {
    discoveredIds: Array.from(discoveredSet),
    answeredTrivia: mergedTrivia,
    updatedAt: new Date().toISOString(),
  };
}

export function formatDistance(
  meters: number,
  unit: 'miles' | 'meters' = 'miles'
): string {
  if (!Number.isFinite(meters) || meters < 0) {
    return '0 m';
  }
  if (unit === 'meters') {
    if (meters >= 1000) {
      return `${(meters / 1000).toFixed(2)} km`;
    }
    return `${Math.round(meters)} m`;
  }
  const miles = meters / 1609.344;
  if (miles >= 0.2) {
    return `${miles.toFixed(1)} mi`;
  }
  return `${Math.round(meters)} m`;
}

export function formatDuration(millis: number): string {
  if (!Number.isFinite(millis) || millis <= 0) {
    return '0 min';
  }
  const totalSeconds = Math.round(millis / 1000);
  if (totalSeconds < 55) {
    return `${Math.max(1, totalSeconds)} sec`;
  }
  const totalMinutes = Math.round(millis / 60000);
  if (totalMinutes < 60) {
    return `${Math.max(1, totalMinutes)} min`;
  }
  const hours = Math.floor(totalMinutes / 60);
  const mins = totalMinutes % 60;
  return mins > 0 ? `${hours}h ${mins}m` : `${hours}h`;
}

// --- WCAG 2.1 Color & Brightness Inspection Protocol ---

export function hexToRgb(hex: string): { r: number; g: number; b: number } {
  const cleaned = hex.replace('#', '').trim();
  if (cleaned.length !== 6) {
    throw new Error(`Invalid hex color: ${hex}`);
  }
  const num = parseInt(cleaned, 16);
  return {
    r: (num >> 16) & 255,
    g: (num >> 8) & 255,
    b: num & 255,
  };
}

export function relativeLuminance(hex: string): number {
  const { r, g, b } = hexToRgb(hex);
  const linearize = (channel: number) => {
    const s = channel / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * linearize(r) + 0.7152 * linearize(g) + 0.0722 * linearize(b);
}

export function contrastRatio(foregroundHex: string, backgroundHex: string): number {
  const l1 = relativeLuminance(foregroundHex);
  const l2 = relativeLuminance(backgroundHex);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return Number(((lighter + 0.05) / (darker + 0.05)).toFixed(2));
}

export const UI_PALETTE_TOKENS = {
  light: {
    canvas: '#FAF0F8',
    surface: '#FCF6FC',
    surfaceSubtle: '#F6E6F7',
    textPrimary: '#3B0F4C',
    textSecondary: '#5B216E',
    placeholder: '#7E4282',
    accentPrimary: '#BE185D',
    accentViolet: '#7E22CE',
    accentTextOnPrimary: '#FFFFFF',
    floatingPillBg: '#2C153A',
    floatingPillText: '#FFFFFF',
    googleProfilePrimary: '#FFFFFF',
    googleProfileTextOnPrimary: '#1F1F1F',
    statusNominal: '#15803D',
    statusWarn: '#B45309',
    statusError: '#B91C1C',
    border: '#CBD5E1',
  },
  dark: {
    canvas: '#160921',
    surface: '#200E2E',
    surfaceSubtle: '#2C1038',
    textPrimary: '#FDF4FF',
    textSecondary: '#E9D5FF',
    placeholder: '#D8B4DE',
    accentPrimary: '#DB2777',
    accentViolet: '#9333EA',
    accentTextOnPrimary: '#FFFFFF',
    floatingPillBg: '#2C153A',
    floatingPillText: '#FFFFFF',
    googleProfilePrimary: '#FFFFFF',
    googleProfileTextOnPrimary: '#1F1F1F',
    statusNominal: '#4ADE80',
    statusWarn: '#FBBF24',
    statusError: '#FCA5A5',
    border: '#334155',
  },
} as const;

export function inspectUiPaletteContrast(): ContrastCheckResult[] {
  const pairs: Array<[string, string, string]> = [
    ['Light Primary Text on Surface', UI_PALETTE_TOKENS.light.textPrimary, UI_PALETTE_TOKENS.light.surface],
    ['Light Primary Text on Canvas', UI_PALETTE_TOKENS.light.textPrimary, UI_PALETTE_TOKENS.light.canvas],
    ['Light Secondary Text on Surface', UI_PALETTE_TOKENS.light.textSecondary, UI_PALETTE_TOKENS.light.surface],
    ['Light Secondary Text on Subtle', UI_PALETTE_TOKENS.light.textSecondary, UI_PALETTE_TOKENS.light.surfaceSubtle],
    ['Light Input Placeholder on Surface', UI_PALETTE_TOKENS.light.placeholder, UI_PALETTE_TOKENS.light.surface],
    ['Light CTA Text on Orchid Accent', UI_PALETTE_TOKENS.light.accentTextOnPrimary, UI_PALETTE_TOKENS.light.accentPrimary],
    ['Light CTA Text on Violet Accent', UI_PALETTE_TOKENS.light.accentTextOnPrimary, UI_PALETTE_TOKENS.light.accentViolet],
    ['Light Floating Pill Text', UI_PALETTE_TOKENS.light.floatingPillText, UI_PALETTE_TOKENS.light.floatingPillBg],
    ['Light Status Nominal Text', UI_PALETTE_TOKENS.light.statusNominal, UI_PALETTE_TOKENS.light.surface],
    ['Light Status Warning Text', UI_PALETTE_TOKENS.light.statusWarn, UI_PALETTE_TOKENS.light.surface],
    ['Light Status Error Text', UI_PALETTE_TOKENS.light.statusError, UI_PALETTE_TOKENS.light.surface],
    ['Light Google Profile CTA Text', UI_PALETTE_TOKENS.light.googleProfileTextOnPrimary, UI_PALETTE_TOKENS.light.googleProfilePrimary],
    ['Dark Primary Text on Surface', UI_PALETTE_TOKENS.dark.textPrimary, UI_PALETTE_TOKENS.dark.surface],
    ['Dark Primary Text on Canvas', UI_PALETTE_TOKENS.dark.textPrimary, UI_PALETTE_TOKENS.dark.canvas],
    ['Dark Secondary Text on Surface', UI_PALETTE_TOKENS.dark.textSecondary, UI_PALETTE_TOKENS.dark.surface],
    ['Dark Secondary Text on Subtle', UI_PALETTE_TOKENS.dark.textSecondary, UI_PALETTE_TOKENS.dark.surfaceSubtle],
    ['Dark Input Placeholder on Canvas', UI_PALETTE_TOKENS.dark.placeholder, UI_PALETTE_TOKENS.dark.canvas],
    ['Dark CTA Text on Orchid Accent', UI_PALETTE_TOKENS.dark.accentTextOnPrimary, UI_PALETTE_TOKENS.dark.accentPrimary],
    ['Dark CTA Text on Violet Accent', UI_PALETTE_TOKENS.dark.accentTextOnPrimary, UI_PALETTE_TOKENS.dark.accentViolet],
    ['Dark Status Nominal Text', UI_PALETTE_TOKENS.dark.statusNominal, UI_PALETTE_TOKENS.dark.surface],
    ['Dark Status Warning Text', UI_PALETTE_TOKENS.dark.statusWarn, UI_PALETTE_TOKENS.dark.surface],
    ['Dark Status Error Text', UI_PALETTE_TOKENS.dark.statusError, UI_PALETTE_TOKENS.dark.surface],
    ['Dark Google Profile CTA Text', UI_PALETTE_TOKENS.dark.googleProfileTextOnPrimary, UI_PALETTE_TOKENS.dark.googleProfilePrimary],
  ];

  return pairs.map(([pairName, fg, bg]) => {
    const ratio = contrastRatio(fg, bg);
    return {
      pairName,
      foreground: fg,
      background: bg,
      ratio,
      passesAA: ratio >= 4.5,
      passesAALarge: ratio >= 3.0,
    };
  });
}
