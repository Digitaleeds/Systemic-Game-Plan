import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Anchor,
  ArrowLeftRight,
  BookOpen,
  Columns2,
  Crosshair,
  GripVertical,
  Layers,
  ListChecks,
  Map as MapIcon,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import { ConfirmDialog } from './components/ConfirmDialog';
import { CornerRadialWheel } from './components/CornerRadialWheel';
import { EdgeDrawer } from './components/EdgeDrawer';
import { Gtadb3DMapCanvas } from './components/Gtadb3DMapCanvas';
import {
  GtadbMinimap,
  type MinimapTelemetryChannel,
  type MinimapTelemetryListener,
} from './components/GtadbMinimap';
import { LeonidaCodexView } from './components/LeonidaCodexView';
import { LocationInspector } from './components/LocationInspector';
import { MapComicLegend } from './components/MapComicLegend';
import { MapPerspectivePanel } from './components/MapPerspectivePanel';
import { OfflineIndicator } from './components/OfflineIndicator';
import {
  type RightDrawerTab,
  RightGuidePanel,
} from './components/RightGuidePanel';
import { SavedPlaceModal } from './components/SavedPlaceModal';
import { SidebarPanel } from './components/SidebarPanel';
import { SpotlightTutorialPopup } from './components/SpotlightTutorialPopup';
import { StrategyGuideView } from './components/StrategyGuideView';
import { SystemDiagnosticsModal } from './components/SystemDiagnosticsModal';
import { TacticalChatDrawer } from './components/TacticalChatDrawer';
import { type AppWorkspaceMode, TopBar } from './components/TopBar';
import { LEONIDA_CODEX_ENTRIES } from './data/leonidaCodexCatalog';
import {
  createDefaultSubCategoryVisibility,
  createSubCategoryPreset,
  POI_SUBCATEGORIES_BY_GROUP,
  sanitizeSubCategoryVisibility,
} from './data/poiCatalogSpec';
import { useGoogleProfile } from './hooks/useGoogleProfile';
import { useLeonidaPlaces } from './hooks/useLeonidaPlaces';
import {
  fetchGtadbElevation,
  fetchGtadbRoads,
  fetchGtadbWireframes,
} from './services/gtadbApi';
import type { RawGtadbRoadGraph } from './utils/roadNetworkGeometry';
import {
  GTA6_STORY_MISSIONS,
  type MissionProgressMap,
  type StoryMissionSpec,
  loadMissionProgressFromStorage,
  saveMissionProgressToStorage,
  toggleMissionComplete,
  toggleMissionObjective,
} from './utils/missionTrackerLogic';
import type {
  CodexAppliedPatchMap,
  CodexDatabaseId,
  CodexEntry,
  CodexUpdateCandidate,
} from './types/codex';
import {
  applyCandidatePatch,
  buildMergedCheckedSet,
  loadCodexAppliedPatches,
  loadCodexChecklistIds,
  mergeCodexWithPatches,
  revertEntryPatch,
  saveCodexAppliedPatches,
  saveCodexChecklistIds,
  toggleCodexChecklistId,
} from './utils/leonidaCodexStore';
import type { ShipwreckSiteSpec } from './utils/waterBathymetry';
import {
  buildWikigtaviLocationUrl,
  buildWikigtaviMissionUrl,
} from './utils/wikigtaviSource';
import {
  applyTvCouchModeClass,
  loadTvCouchMode,
  saveTvCouchMode,
} from './utils/tvLauncher';
import { computeGtadbMultiStopRoute } from './services/gtadbRouter';
import {
  deleteSavedPlace,
  listSavedPlaces,
  savePlaceSnapshot,
  updateSavedPlaceMeta,
} from './services/savedPlacesStorage';
import type {
  CameraState,
  ChapterFilterScope,
  ChapterFilterValue,
  ChecklistProgress,
  ConfirmActionRequest,
  DistanceUnit,
  DurationMode,
  GtadbSection,
  GtadbTileStyle,
  GtadbWireframeDataset,
  GtadbWorldPoint,
  LayerId,
  LegendLayerId,
  LegendOverridesMap,
  LeonidaRegionId,
  LocalWorkspacePreset,
  MapCalibrationConfig,
  MapCoord2D,
  MapPickMode,
  MapViewMode,
  MarkerDisplayMode,
  MinimapCameraTelemetry,
  PoiFilterPreset,
  PoiGroupId,
  PoiVisibilityFilters,
  PopoutDockMode,
  ProfileBackupDocument,
  RadialWheelActionId,
  ResolvedLocation,
  RouteProfile,
  RouteStop,
  RouteSummary,
  SavedPlaceSnapshot,
  SavedRoutePreset,
  SidebarTab,
  TerrainFilters,
  ThemeMode,
  TutorialProgressState,
  UserMapPreferences,
  WheelCorner,
  ZoomTierId,
} from './types/map';
import {
  ElevationGrid,
  formatGtadbMeters,
  GTADB_DEFAULT_WORLD_CENTER,
  GTADB_REGION_JUMPS,
  gtadbWorldToLegacyMapPoint,
  legacyMapPointToGtadbWorld,
} from './utils/gtadbGeo';
import {
  clampCameraForMode,
  computeChecklistStats,
  computeFitPoisCamera,
  computeVisibilitySummary,
  countLocationsByLayer,
  countLocationsBySubCategory,
  createLayerVisibilityMap,
  filterLocations,
  isPoiAllowedInChapter,
  mergeChecklistProgress,
  zoomToRangeMeters,
} from './utils/mapLogic';
import { computeNextBuildingModelState } from './utils/viewportControlLogic';
import {
  clearNonEssentialCaches,
  type ClearCacheResult,
} from './utils/cacheManager';
import { recordDiagnosticEvent } from './utils/diagnosticsStore';
import type { GpuTelemetrySnapshot } from './utils/gpuResourcePool';
import {
  buildBuildingSpatialIndex,
  buildRoadSpatialIndex,
  createDefaultMapCalibrationConfig,
  createDefaultStyleCalibrationProfile,
  inverseTransformWorldPoint,
  MAP_CALIBRATION_STORAGE_KEY,
  resolveLayerTransform,
  sanitizeMapCalibrationConfig,
  transformWorldPoint,
} from './utils/mapRecalibration';
import { reconcileAllPlannerEntities } from './utils/recurringSync';
import {
  captureCurrentMapView,
  createThumbnailDataUrl,
} from './utils/mapScreenshot';
import {
  copyImageDataUrlToClipboard,
  saveImageDataUrlToDisk,
} from './utils/missionKeepHelpers';
import { createDefaultMapPreferences } from './utils/profileStorage';
import {
  buildLocalWorkspacePreset,
  clearLocalWorkspacePreset,
  loadLocalWorkspacePreset,
  saveLocalWorkspacePreset,
} from './utils/localPresetStorage';
import {
  cycleLegendLayerOverride,
  resolveEffectiveLegendVisibility,
  ZOOM_PRESET_TIERS,
} from './utils/zoomLegendLogic';
import {
  loadTutorialProgress,
  markTutorialStepsCompleted,
  resetTutorialProgress,
  saveTutorialProgress,
  selectRemainingTutorialSteps,
  selectStartupTutorialBatch,
  TUTORIAL_BATCH_SIZE,
  TUTORIAL_FEATURE_STEPS,
  type TutorialFeatureStep,
  type TutorialFeatureTargetId,
} from './utils/tutorialSpotlightLogic';
import {
  createSavedRoutePreset,
  loadSavedRoutes,
  mergeImportedSavedRoutes,
  saveSavedRoutes,
} from './utils/savedRoutesStorage';
import type { ScopeRedirectSuggestion } from './utils/gta6ScopeGuard';
import { resolveLinkedMissionForPoi } from './utils/poiPosterResolver';
import {
  clampSplitRatio,
  computeSplitBasisPercentages,
  DEFAULT_SPLIT_RATIO,
  MAX_SPLIT_RATIO,
  MIN_SPLIT_RATIO,
  resolveWorkspaceVisibility,
  SPLIT_RATIO_PRESETS,
  type SplitPaneOrder,
  stepSplitRatioByKey,
} from './utils/splitWorkspaceLogic';

const CHECKLIST_STORAGE_KEY = 'ifruit-maps-checklist-v1';
const POPOUT_DOCK_MODE_STORAGE_KEY = 'ifruit-maps-popout-dock-mode-v1';
const WHEEL_CORNER_STORAGE_KEY = 'ifruit-maps-wheel-corner-v1';
const TERRAIN_FILTERS_STORAGE_KEY = 'ifruit-maps-terrain-filters-v3';
const LEGACY_TERRAIN_FILTERS_STORAGE_KEY = 'ifruit-maps-terrain-filters-v2';
const TILE_STYLE_STORAGE_KEY = 'ifruit-maps-gtadb-tile-style-v2';
const MARKER_MODE_STORAGE_KEY = 'ifruit-maps-marker-mode-v1';
const CHAPTER_FILTER_STORAGE_KEY = 'ifruit-maps-chapter-filter-v1';
const CHAPTER_SCOPE_STORAGE_KEY = 'ifruit-maps-chapter-scope-v1';
const HIDE_FOUND_STORAGE_KEY = 'ifruit-maps-hide-found-v1';
const HIDDEN_POIS_STORAGE_KEY = 'ifruit-maps-hidden-pois-v1';
const FOCUS_CLARITY_STORAGE_KEY = 'ifruit-maps-focus-clarity-v1';
const CUSTOM_YOUTUBE_LINKS_STORAGE_KEY = 'ifruit-maps-poi-youtube-v1';
const STARTUP_TUTORIAL_STORAGE_KEY = 'ifruit-maps-startup-tutorial-v1';
const SHOW_MINIMAP_STORAGE_KEY = 'ifruit-maps-show-minimap-v1';
const SUBCATEGORIES_STORAGE_KEY = 'ifruit-maps-subcategories-v1';
const SPLIT_RATIO_STORAGE_KEY = 'gta-vi-planner-split-ratio-v1';
const SPLIT_ORDER_STORAGE_KEY = 'gta-vi-planner-split-order-v1';

const NATIVE_VIEW_MODE: MapViewMode = 'leonidaAtlas';
const INITIAL_LAYERS: Record<LayerId, boolean> = createLayerVisibilityMap(true);

const INITIAL_CAMERA: CameraState = {
  mapCenter: gtadbWorldToLegacyMapPoint(GTADB_DEFAULT_WORLD_CENTER),
  worldCenter: GTADB_DEFAULT_WORLD_CENTER,
  tileStyle: 'illustrated',
  zoom: 13.2,
  tilt: 42,
  heading: 344,
  range: zoomToRangeMeters(13.2),
};

function loadInitialPopoutDockMode(): PopoutDockMode {
  try {
    const raw = window.localStorage.getItem(POPOUT_DOCK_MODE_STORAGE_KEY);
    if (
      raw === 'bottom-drawer' ||
      raw === 'top-drawer' ||
      raw === 'corner-radial'
    ) {
      return raw;
    }
  } catch {
    // ignore storage errors
  }
  return 'bottom-drawer';
}

function loadInitialWheelCorner(): WheelCorner {
  try {
    const raw = window.localStorage.getItem(WHEEL_CORNER_STORAGE_KEY);
    if (raw === 'bottom-left' || raw === 'bottom-right') {
      return raw;
    }
  } catch {
    // ignore storage errors
  }
  return 'bottom-right';
}

function loadInitialTileStyle(): GtadbTileStyle {
  try {
    const raw = window.localStorage.getItem(TILE_STYLE_STORAGE_KEY);
    if (
      raw === 'illustrated' ||
      raw === 'day' ||
      raw === 'yanis,18' ||
      raw === 'dupzor,51'
    ) {
      return raw;
    }
  } catch {
    // ignore storage errors
  }
  return 'illustrated';
}

function loadInitialMarkerMode(): MarkerDisplayMode {
  try {
    const raw = window.localStorage.getItem(MARKER_MODE_STORAGE_KEY);
    if (raw === 'clusters' || raw === 'spotlight' || raw === 'sleep') {
      return raw;
    }
  } catch {
    // ignore storage errors
  }
  return 'clusters';
}

function loadInitialChapterFilter(): ChapterFilterValue {
  try {
    const raw = window.localStorage.getItem(CHAPTER_FILTER_STORAGE_KEY);
    if (raw === 'all') return 'all';
    const num = Number(raw);
    if (num === 1 || num === 2 || num === 3 || num === 4 || num === 5) {
      return num;
    }
  } catch {
    // ignore storage errors
  }
  return 'all';
}

function loadInitialChapterScope(): ChapterFilterScope {
  try {
    const raw = window.localStorage.getItem(CHAPTER_SCOPE_STORAGE_KEY);
    if (raw === 'only' || raw === 'upto') return raw;
  } catch {
    // ignore storage errors
  }
  return 'upto';
}

function loadInitialBooleanFlag(key: string, defaultValue = false): boolean {
  try {
    const raw = window.localStorage.getItem(key);
    if (raw === 'true') return true;
    if (raw === 'false') return false;
    return defaultValue;
  } catch {
    return defaultValue;
  }
}

function loadInitialSubCategories(): Record<string, boolean> {
  try {
    const raw = window.localStorage.getItem(SUBCATEGORIES_STORAGE_KEY);
    if (raw) {
      return sanitizeSubCategoryVisibility(JSON.parse(raw));
    }
  } catch {
    // ignore storage errors
  }
  return {
    ...createDefaultSubCategoryVisibility(),
    shipwreck: true,
  };
}

function loadInitialHiddenPoiIds(): string[] {
  try {
    const raw = window.localStorage.getItem(HIDDEN_POIS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        return parsed.filter((id): id is string => typeof id === 'string');
      }
    }
  } catch {
    // ignore storage errors
  }
  return [];
}

function loadInitialCustomYoutubeLinks(): Record<string, string> {
  try {
    const raw = window.localStorage.getItem(CUSTOM_YOUTUBE_LINKS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Record<string, unknown>;
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        const clean: Record<string, string> = {};
        for (const [key, val] of Object.entries(parsed)) {
          if (typeof val === 'string' && val.trim()) {
            clean[key] = val.trim();
          }
        }
        return clean;
      }
    }
  } catch {
    // ignore storage errors
  }
  return {};
}

function loadInitialTerrainFilters(): TerrainFilters {
  try {
    const rawV3 = window.localStorage.getItem(TERRAIN_FILTERS_STORAGE_KEY);
    if (rawV3) {
      const parsed = JSON.parse(rawV3) as Partial<TerrainFilters>;
      return {
        ultraRealisticLand: parsed.ultraRealisticLand ?? true,
        ultraRealisticWater: parsed.ultraRealisticWater ?? true,
        show3DWireframes: parsed.show3DWireframes ?? true,
        showElevationRelief: parsed.showElevationRelief ?? true,
        comicBookStyle: parsed.comicBookStyle ?? false,
      };
    }
    const rawV2 = window.localStorage.getItem(LEGACY_TERRAIN_FILTERS_STORAGE_KEY);
    if (rawV2) {
      const parsed = JSON.parse(rawV2) as Partial<TerrainFilters>;
      return {
        ultraRealisticLand: parsed.ultraRealisticLand ?? true,
        ultraRealisticWater: parsed.ultraRealisticWater ?? true,
        show3DWireframes: parsed.show3DWireframes ?? true,
        showElevationRelief: parsed.showElevationRelief ?? true,
        comicBookStyle: false,
      };
    }
  } catch {
    // ignore storage errors
  }
  return {
    ultraRealisticLand: true,
    ultraRealisticWater: true,
    show3DWireframes: true,
    showElevationRelief: true,
    comicBookStyle: false,
  };
}

function loadInitialMapCalibration(): MapCalibrationConfig {
  try {
    const raw = window.localStorage.getItem(MAP_CALIBRATION_STORAGE_KEY);
    if (raw) {
      return sanitizeMapCalibrationConfig(JSON.parse(raw));
    }
  } catch {
    // ignore storage errors
  }
  return createDefaultMapCalibrationConfig();
}

function loadInitialChecklist(): ChecklistProgress {
  try {
    const raw = window.localStorage.getItem(CHECKLIST_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<ChecklistProgress>;
      if (Array.isArray(parsed.discoveredIds)) {
        return {
          discoveredIds: parsed.discoveredIds,
          answeredTrivia: parsed.answeredTrivia ?? {},
          updatedAt: parsed.updatedAt ?? new Date().toISOString(),
        };
      }
    }
  } catch {
    // ignore storage errors
  }
  return {
    discoveredIds: [],
    answeredTrivia: {},
    updatedAt: new Date().toISOString(),
  };
}

function toRouteStop(loc: ResolvedLocation): RouteStop {
  const worldPoint =
    loc.worldPoint ?? legacyMapPointToGtadbWorld(loc.mapPoint);
  return {
    id: loc.seed.id,
    label: loc.seed.gameLabel,
    subtitle: `${loc.seed.gameDistrict} · ${loc.seed.regionName}`,
    mapPoint: loc.mapPoint,
    worldPoint,
  };
}

function IFruitMapsWorkspace({
  theme,
  onToggleTheme,
  onSetTheme,
}: {
  theme: ThemeMode;
  onToggleTheme: () => void;
  onSetTheme: (next: ThemeMode) => void;
}) {
  const {
    locations: rawLocations,
    sections,
    dataSourceLabel,
    wikigtaviStatus,
    syncedAt: catalogSyncedAt,
    isLoading: isLoadingPlaces,
    error: placesError,
    addCustomWaypoint,
    mergeImportedLocations,
    refreshCatalog,
    retryLoad,
  } = useLeonidaPlaces();

  // Progressive 3D GTADB datasets (elevation heightmap + 3D buildings + road network)
  const [elevationGrid, setElevationGrid] = useState<ElevationGrid | null>(null);
  const [wireframeData, setWireframeData] =
    useState<GtadbWireframeDataset | null>(null);
  const [roadData, setRoadData] = useState<RawGtadbRoadGraph | null>(null);
  const [syncCycleCount, setSyncCycleCount] = useState(1);
  const [lastDatasetSyncedAt, setLastDatasetSyncedAt] = useState<string>(
    () => new Date().toISOString()
  );
  const [isResyncing, setIsResyncing] = useState(false);
  const isResyncingRef = useRef(false);
  const lastResyncTsRef = useRef<number>(Date.now());

  const runFullResync = useCallback(
    async (forceRefresh = false) => {
      if (isResyncingRef.current) return;
      isResyncingRef.current = true;
      setIsResyncing(true);
      try {
        const [, elevRes, wfRes, roadsRes] = await Promise.allSettled([
          refreshCatalog(forceRefresh),
          fetchGtadbElevation({ forceRefresh }),
          fetchGtadbWireframes({ forceRefresh }),
          fetchGtadbRoads({ forceRefresh }),
        ]);

        if (elevRes.status === 'fulfilled' && elevRes.value) {
          setElevationGrid(elevRes.value);
        }
        if (wfRes.status === 'fulfilled' && wfRes.value) {
          setWireframeData(wfRes.value);
        }
        if (roadsRes.status === 'fulfilled' && roadsRes.value) {
          setRoadData(roadsRes.value);
        }
        lastResyncTsRef.current = Date.now();
        setLastDatasetSyncedAt(new Date().toISOString());
        setSyncCycleCount((c) => c + 1);
      } finally {
        isResyncingRef.current = false;
        setIsResyncing(false);
      }
    },
    [refreshCatalog]
  );

  // Initial progressive 3D GTADB dataset hydration + recurring 3-minute & resume sync
  useEffect(() => {
    let active = true;
    Promise.allSettled([
      fetchGtadbElevation(),
      fetchGtadbWireframes(),
      fetchGtadbRoads(),
    ]).then(([elevRes, wfRes, roadsRes]) => {
      if (!active) return;
      if (elevRes.status === 'fulfilled' && elevRes.value) {
        setElevationGrid(elevRes.value);
      }
      if (wfRes.status === 'fulfilled' && wfRes.value) {
        setWireframeData(wfRes.value);
      }
      if (roadsRes.status === 'fulfilled' && roadsRes.value) {
        setRoadData(roadsRes.value);
      }
      lastResyncTsRef.current = Date.now();
      setLastDatasetSyncedAt(new Date().toISOString());
    });

    const intervalId = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        void runFullResync(false);
      }
    }, 180_000);

    const handleResumeSync = () => {
      if (
        document.visibilityState === 'visible' &&
        Date.now() - lastResyncTsRef.current >= 60_000
      ) {
        void runFullResync(false);
      }
    };

    document.addEventListener('visibilitychange', handleResumeSync);
    window.addEventListener('online', handleResumeSync);

    return () => {
      active = false;
      window.clearInterval(intervalId);
      document.removeEventListener('visibilitychange', handleResumeSync);
      window.removeEventListener('online', handleResumeSync);
    };
  }, [runFullResync]);

  const initialLocalPresetRef = useRef<LocalWorkspacePreset | null | undefined>(
    undefined
  );
  if (initialLocalPresetRef.current === undefined) {
    initialLocalPresetRef.current = loadLocalWorkspacePreset(INITIAL_CAMERA);
  }
  const initialLocalPreset = initialLocalPresetRef.current;

  const [activeTab, setActiveTab] = useState<SidebarTab>('explore');
  const [tileStyle, setTileStyle] = useState<GtadbTileStyle>(() => {
    try {
      if (window.localStorage.getItem(TILE_STYLE_STORAGE_KEY)) {
        return loadInitialTileStyle();
      }
    } catch {
      // ignore storage errors
    }
    return 'illustrated';
  });
  const [camera, setCamera] = useState<CameraState>(
    () => initialLocalPreset?.camera ?? INITIAL_CAMERA
  );
  const [activeLayers, setActiveLayers] = useState<Record<LayerId, boolean>>(
    () =>
      initialLocalPreset?.preferences.activeLayers
        ? { ...initialLocalPreset.preferences.activeLayers }
        : INITIAL_LAYERS
  );
  const [activeSubCategories, setActiveSubCategories] = useState<
    Record<string, boolean>
  >(
    () =>
      initialLocalPreset?.preferences.activeSubCategories ??
      loadInitialSubCategories()
  );
  const [showMinimap, setShowMinimap] = useState<boolean>(
    () =>
      initialLocalPreset?.preferences.showMinimap ??
      loadInitialBooleanFlag(SHOW_MINIMAP_STORAGE_KEY, true)
  );
  const [terrainFilters, setTerrainFilters] = useState<TerrainFilters>(
    () =>
      initialLocalPreset?.preferences.terrainFilters ??
      loadInitialTerrainFilters()
  );
  const [markerMode, setMarkerMode] = useState<MarkerDisplayMode>(
    () =>
      initialLocalPreset?.preferences.markerMode ?? loadInitialMarkerMode()
  );
  const [activeChapter, setActiveChapter] = useState<ChapterFilterValue>(
    () =>
      initialLocalPreset?.preferences.activeChapter ?? loadInitialChapterFilter()
  );
  const [chapterScope, setChapterScope] = useState<ChapterFilterScope>(
    () =>
      initialLocalPreset?.preferences.chapterScope ?? loadInitialChapterScope()
  );
  const [hideDiscovered, setHideDiscovered] = useState<boolean>(
    () =>
      initialLocalPreset?.preferences.hideDiscovered ??
      loadInitialBooleanFlag(HIDE_FOUND_STORAGE_KEY)
  );
  const [hiddenPoiIds, setHiddenPoiIds] = useState<string[]>(
    () =>
      initialLocalPreset?.preferences.hiddenPoiIds ?? loadInitialHiddenPoiIds()
  );
  const [focusClarityMode, setFocusClarityMode] = useState<boolean>(
    () =>
      initialLocalPreset?.preferences.focusClarityMode ??
      loadInitialBooleanFlag(FOCUS_CLARITY_STORAGE_KEY)
  );
  const [customYoutubeLinks, setCustomYoutubeLinks] = useState<
    Record<string, string>
  >(
    () =>
      initialLocalPreset?.preferences.customYoutubeLinks ??
      loadInitialCustomYoutubeLinks()
  );
  const [searchText, setSearchText] = useState('');
  const [selectedLocationId, setSelectedLocationId] = useState<string | null>(
    null
  );
  const [highlightedLocationId, setHighlightedLocationId] = useState<
    string | null
  >(null);
  const [showDistrictZones, setShowDistrictZones] = useState<boolean>(
    () => initialLocalPreset?.preferences.showDistrictZones ?? true
  );
  const [showTrafficLayer, setShowTrafficLayer] = useState<boolean>(
    () => initialLocalPreset?.preferences.showTrafficLayer ?? false
  );
  const [legendOverrides, setLegendOverrides] = useState<LegendOverridesMap>(
    {}
  );
  const [focusedEnrichmentQuery, setFocusedEnrichmentQuery] = useState<{
    query: string;
    regionId?: LeonidaRegionId;
    nonce: number;
  } | null>(null);

  // Internal Map & POI Recalibration Engine state
  const [mapCalibration, setMapCalibration] = useState<MapCalibrationConfig>(
    () =>
      initialLocalPreset?.preferences.mapCalibration ??
      loadInitialMapCalibration()
  );
  const [recalibrationNonce, setRecalibrationNonce] = useState(0);

  const roadSpatialIndex = useMemo(
    () => buildRoadSpatialIndex(roadData),
    [roadData]
  );
  const buildingSpatialIndex = useMemo(
    () => buildBuildingSpatialIndex(wireframeData),
    [wireframeData]
  );

  const roadsLayerTransform = useMemo(
    () => resolveLayerTransform(mapCalibration, tileStyle, 'roads'),
    [mapCalibration, tileStyle]
  );
  const districtsLayerTransform = useMemo(
    () => resolveLayerTransform(mapCalibration, tileStyle, 'districts'),
    [mapCalibration, tileStyle]
  );

  // Distinct Workspace Switch (3D Map | Split Screen | Strategy Guide)
  const [workspaceMode, setWorkspaceMode] = useState<AppWorkspaceMode>('map');
  const [splitGuideRatio, setSplitGuideRatio] = useState<number>(() => {
    try {
      const raw = window.localStorage.getItem(SPLIT_RATIO_STORAGE_KEY);
      if (raw) {
        const parsed = Number(raw);
        if (Number.isFinite(parsed)) return clampSplitRatio(parsed);
      }
    } catch {
      // ignore storage errors
    }
    return DEFAULT_SPLIT_RATIO;
  });
  const [splitPaneOrder, setSplitPaneOrder] = useState<SplitPaneOrder>(() => {
    try {
      const raw = window.localStorage.getItem(SPLIT_ORDER_STORAGE_KEY);
      if (raw === 'map-left' || raw === 'guide-left') return raw;
    } catch {
      // ignore storage errors
    }
    return 'guide-left';
  });
  const [isResizingSplit, setIsResizingSplit] = useState(false);
  const splitContainerRef = useRef<HTMLDivElement | null>(null);
  const [chatOpen, setChatOpen] = useState(false);

  useEffect(() => {
    try {
      window.localStorage.setItem(
        SPLIT_RATIO_STORAGE_KEY,
        String(splitGuideRatio)
      );
    } catch {
      // ignore storage errors
    }
  }, [splitGuideRatio]);

  useEffect(() => {
    try {
      window.localStorage.setItem(SPLIT_ORDER_STORAGE_KEY, splitPaneOrder);
    } catch {
      // ignore storage errors
    }
  }, [splitPaneOrder]);

  // Corner radial wheel drawers, Hide-All UI toggle, and wheel corner dock
  const [leftDrawerOpen, setLeftDrawerOpen] = useState(false);
  const [rightDrawerOpen, setRightDrawerOpen] = useState(false);
  const [rightDrawerTab, setRightDrawerTab] =
    useState<RightDrawerTab>('missions');
  const [missionProgress, setMissionProgress] = useState<MissionProgressMap>(
    () =>
      initialLocalPreset?.missionProgress &&
      Object.keys(initialLocalPreset.missionProgress).length > 0
        ? initialLocalPreset.missionProgress
        : loadMissionProgressFromStorage()
  );
  const [selectedGuideMissionId, setSelectedGuideMissionId] = useState<string>(
    GTA6_STORY_MISSIONS[2]?.id ?? GTA6_STORY_MISSIONS[0].id
  );
  const [guideMissionJumpNonce, setGuideMissionJumpNonce] = useState(0);

  // Offline-ready 12-Database Leonida Codex state (checklist + WikiGTAVI patches)
  const [codexChecklistIds, setCodexChecklistIds] = useState<string[]>(() =>
    loadCodexChecklistIds()
  );
  const [codexPatches, setCodexPatches] = useState<CodexAppliedPatchMap>(() =>
    loadCodexAppliedPatches()
  );
  const [activeCodexCategory, setActiveCodexCategory] = useState<
    CodexDatabaseId | 'all'
  >('all');
  const [selectedCodexEntryId, setSelectedCodexEntryId] = useState<
    string | null
  >(null);

  useEffect(() => {
    saveCodexChecklistIds(codexChecklistIds);
  }, [codexChecklistIds]);

  useEffect(() => {
    saveCodexAppliedPatches(codexPatches);
  }, [codexPatches]);

  useEffect(() => {
    saveMissionProgressToStorage(missionProgress);
  }, [missionProgress]);

  const [allUiHidden, setAllUiHidden] = useState(false);
  const [popoutDockMode, setPopoutDockMode] = useState<PopoutDockMode>(
    () =>
      initialLocalPreset?.preferences.popoutDockMode ??
      loadInitialPopoutDockMode()
  );
  const [popoutDrawerOpen, setPopoutDrawerOpen] = useState(false);
  const [wheelCorner, setWheelCorner] = useState<WheelCorner>(
    () => initialLocalPreset?.preferences.wheelCorner ?? loadInitialWheelCorner()
  );
  const cameraRef = useRef<CameraState>(camera);
  cameraRef.current = camera;
  const getCameraSnapshot = useCallback(() => cameraRef.current, []);

  const [tutorialProgress, setTutorialProgress] =
    useState<TutorialProgressState>(loadTutorialProgress);
  const [tutorialActiveSteps, setTutorialActiveSteps] = useState<
    TutorialFeatureStep[]
  >(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      if (params.get('autostart') === '1') return [];
      const legacyDone =
        window.localStorage.getItem(STARTUP_TUTORIAL_STORAGE_KEY) === 'done';
      if (legacyDone && loadTutorialProgress().completedStepIds.length === 0) {
        return [];
      }
      return selectStartupTutorialBatch(
        loadTutorialProgress(),
        TUTORIAL_BATCH_SIZE
      );
    } catch {
      return selectStartupTutorialBatch(
        loadTutorialProgress(),
        TUTORIAL_BATCH_SIZE
      );
    }
  });
  const [tutorialStepIndex, setTutorialStepIndex] = useState(0);
  const [tutorialOpen, setTutorialOpen] = useState<boolean>(
    () => tutorialActiveSteps.length > 0
  );

  // Interactive POI Checklist & Trivia Progress
  const [checklistProgress, setChecklistProgress] = useState<ChecklistProgress>(
    () => initialLocalPreset?.checklistProgress ?? loadInitialChecklist()
  );

  // Map click pick mode for custom waypoints & multi-stop route stops
  const [mapPickMode, setMapPickMode] = useState<MapPickMode>('none');
  const [pickingStopIndex, setPickingStopIndex] = useState<number | null>(null);
  const [pendingWaypointMapPoint, setPendingWaypointMapPoint] =
    useState<MapCoord2D | null>(null);
  const [pendingWaypointWorldPoint, setPendingWaypointWorldPoint] =
    useState<GtadbWorldPoint | null>(null);

  // Multi-Stop GTADB Road Routing state (hydrated from single local preset when present)
  const [routeStops, setRouteStops] = useState<Array<RouteStop | null>>(
    () => initialLocalPreset?.activeRoute.stops ?? [null, null]
  );
  const [routeProfile, setRouteProfile] = useState<RouteProfile>(
    () => initialLocalPreset?.activeRoute.routeProfile ?? 'fastest'
  );
  const [durationMode, setDurationMode] = useState<DurationMode>(
    () => initialLocalPreset?.activeRoute.durationMode ?? 'real-life'
  );
  const [distanceUnit, setDistanceUnit] = useState<DistanceUnit>(
    () => initialLocalPreset?.activeRoute.distanceUnit ?? 'miles'
  );
  const [routeSummary, setRouteSummary] = useState<RouteSummary | null>(null);
  const [isRouting, setIsRouting] = useState(false);
  const [routeError, setRouteError] = useState<string | null>(null);
  const [savedRoutes, setSavedRoutes] = useState<SavedRoutePreset[]>(
    () =>
      initialLocalPreset?.preferences.savedRoutes &&
      initialLocalPreset.preferences.savedRoutes.length > 0
        ? initialLocalPreset.preferences.savedRoutes
        : loadSavedRoutes()
  );
  const [localPresetUpdatedAt, setLocalPresetUpdatedAt] = useState<
    string | null
  >(() => initialLocalPreset?.updatedAt ?? null);

  useEffect(() => {
    saveSavedRoutes(savedRoutes);
  }, [savedRoutes]);

  // Accessible Confirmation Dialog state (Profile import & preference reset)
  const [confirmRequest, setConfirmRequest] =
    useState<ConfirmActionRequest | null>(null);
  const [isConfirmBusy, setIsConfirmBusy] = useState(false);

  // High-Resolution Map Screenshot & Saved Places (Local Browser Storage)
  const mapStageRef = useRef<HTMLDivElement | null>(null);
  const captureFlushRef = useRef<(() => void) | null>(null);
  const clearGpuCacheRef = useRef<(() => { tiles: number; meshes: number }) | null>(
    null
  );
  const gpuTelemetryRef = useRef<(() => GpuTelemetrySnapshot) | null>(null);
  const [diagnosticsOpen, setDiagnosticsOpen] = useState(false);
  const [powerSaverMode, setPowerSaverMode] = useState(false);
  const [savedPlaces, setSavedPlaces] = useState<SavedPlaceSnapshot[]>([]);
  const [isCapturingSnapshot, setIsCapturingSnapshot] = useState(false);
  const [captureStatus, setCaptureStatus] = useState<string | null>(null);
  const [inspectingSavedPlace, setInspectingSavedPlace] =
    useState<SavedPlaceSnapshot | null>(null);

  useEffect(() => {
    let active = true;
    void listSavedPlaces().then((items) => {
      if (active) setSavedPlaces(items);
    });
    return () => {
      active = false;
    };
  }, []);

  const poiLayerTransform = useMemo(
    () => resolveLayerTransform(mapCalibration, tileStyle, 'pois'),
    [mapCalibration, tileStyle]
  );

  // Unified recurring reconciliation across POIs, route stops, saved routes, saved places & missions
  const reconciledEntities = useMemo(() => {
    void recalibrationNonce;
    return reconcileAllPlannerEntities({
      rawLocations,
      sections,
      elevationGrid,
      roadIndex: roadSpatialIndex,
      buildingIndex: buildingSpatialIndex,
      calibration: mapCalibration,
      tileStyle,
      routeStops,
      savedRoutes,
      savedPlaces,
      cycleCount: syncCycleCount,
      dataSourceLabel,
      lastSyncedAt:
        catalogSyncedAt > lastDatasetSyncedAt
          ? catalogSyncedAt
          : lastDatasetSyncedAt,
    });
  }, [
    rawLocations,
    sections,
    elevationGrid,
    roadSpatialIndex,
    buildingSpatialIndex,
    mapCalibration,
    tileStyle,
    routeStops,
    savedRoutes,
    savedPlaces,
    syncCycleCount,
    dataSourceLabel,
    catalogSyncedAt,
    lastDatasetSyncedAt,
    recalibrationNonce,
  ]);

  const locations = reconciledEntities.locations;
  const autoSnapResult = reconciledEntities.autoSnapResult;
  const reconciledMissions = reconciledEntities.missions;
  const recurringSyncSummary = reconciledEntities.summary;

  useEffect(() => {
    if (reconciledEntities.routesChanged) {
      setRouteStops(reconciledEntities.routeStops);
    }
    if (reconciledEntities.savedRoutesChanged) {
      setSavedRoutes(reconciledEntities.savedRoutes);
    }
    if (reconciledEntities.savedPlacesChanged) {
      setSavedPlaces(reconciledEntities.savedPlaces);
    }
  }, [reconciledEntities]);

  // Compute live multi-stop route over the real GTADB 38,104-node road graph in Web Worker
  useEffect(() => {
    const activeStops = routeStops.filter((s): s is RouteStop => Boolean(s));
    if (activeStops.length < 2) {
      setIsRouting(false);
      setRouteError(null);
      setRouteSummary(null);
      return;
    }

    let cancelled = false;
    setIsRouting(true);
    setRouteError(null);

    const routingStops = activeStops.map((stop) => {
      const baseWorld =
        stop.worldPoint ?? legacyMapPointToGtadbWorld(stop.mapPoint);
      const rawWorld = inverseTransformWorldPoint(
        baseWorld,
        roadsLayerTransform
      );
      return {
        ...stop,
        worldPoint: rawWorld,
      };
    });

    computeGtadbMultiStopRoute(routingStops, routeProfile)
      .then((computed) => {
        if (cancelled) return;
        setRouteSummary(computed);
        setIsRouting(false);

        // Smoothly frame the computed multi-stop route in calibrated view space
        if (computed.worldPath && computed.worldPath.length >= 2) {
          let minX = Infinity;
          let maxX = -Infinity;
          let minY = Infinity;
          let maxY = -Infinity;
          for (const [wx, wy] of computed.worldPath) {
            if (wx < minX) minX = wx;
            if (wx > maxX) maxX = wx;
            if (wy < minY) minY = wy;
            if (wy > maxY) maxY = wy;
          }
          const rawMidWorld: GtadbWorldPoint = {
            x: (minX + maxX) / 2,
            y: (minY + maxY) / 2,
          };
          const midWorld = transformWorldPoint(rawMidWorld, roadsLayerTransform);
          const spanMeters = Math.max(
            800,
            Math.hypot(maxX - minX, maxY - minY) * roadsLayerTransform.scale
          );
          const targetZoom = Math.max(
            12.2,
            Math.min(16.2, 16.8 - Math.log2(spanMeters / 600))
          );

          setCamera((prev) =>
            clampCameraForMode(
              {
                ...prev,
                worldCenter: midWorld,
                mapCenter: gtadbWorldToLegacyMapPoint(midWorld),
                zoom: targetZoom,
                range: zoomToRangeMeters(targetZoom),
              },
              NATIVE_VIEW_MODE
            )
          );
        }
      })
      .catch((err) => {
        if (cancelled) return;
        const msg =
          err instanceof Error
            ? err.message
            : 'Unable to compute route on Leonida road network.';
        setIsRouting(false);
        setRouteSummary(null);
        setRouteError(msg);
        recordDiagnosticEvent({
          source: 'api',
          severity: 'warn',
          message: `Route computation failed: ${msg}`,
        });
      });

    return () => {
      cancelled = true;
    };
  }, [routeStops, routeProfile, roadsLayerTransform]);

  // Persist checklist locally
  useEffect(() => {
    try {
      window.localStorage.setItem(
        CHECKLIST_STORAGE_KEY,
        JSON.stringify(checklistProgress)
      );
    } catch {
      // ignore storage quota issues
    }
  }, [checklistProgress]);

  useEffect(() => {
    try {
      window.localStorage.setItem(POPOUT_DOCK_MODE_STORAGE_KEY, popoutDockMode);
    } catch {
      // ignore storage errors
    }
  }, [popoutDockMode]);

  useEffect(() => {
    try {
      window.localStorage.setItem(WHEEL_CORNER_STORAGE_KEY, wheelCorner);
    } catch {
      // ignore storage errors
    }
  }, [wheelCorner]);

  useEffect(() => {
    try {
      window.localStorage.setItem(TILE_STYLE_STORAGE_KEY, tileStyle);
    } catch {
      // ignore storage errors
    }
  }, [tileStyle]);

  useEffect(() => {
    try {
      window.localStorage.setItem(
        TERRAIN_FILTERS_STORAGE_KEY,
        JSON.stringify(terrainFilters)
      );
    } catch {
      // ignore storage errors
    }
  }, [terrainFilters]);

  useEffect(() => {
    try {
      window.localStorage.setItem(MARKER_MODE_STORAGE_KEY, markerMode);
    } catch {
      // ignore storage errors
    }
  }, [markerMode]);

  useEffect(() => {
    try {
      window.localStorage.setItem(
        CHAPTER_FILTER_STORAGE_KEY,
        String(activeChapter)
      );
    } catch {
      // ignore storage errors
    }
  }, [activeChapter]);

  useEffect(() => {
    try {
      window.localStorage.setItem(CHAPTER_SCOPE_STORAGE_KEY, chapterScope);
    } catch {
      // ignore storage errors
    }
  }, [chapterScope]);

  useEffect(() => {
    try {
      window.localStorage.setItem(
        HIDE_FOUND_STORAGE_KEY,
        String(hideDiscovered)
      );
    } catch {
      // ignore storage errors
    }
  }, [hideDiscovered]);

  useEffect(() => {
    try {
      window.localStorage.setItem(
        HIDDEN_POIS_STORAGE_KEY,
        JSON.stringify(hiddenPoiIds)
      );
    } catch {
      // ignore storage errors
    }
  }, [hiddenPoiIds]);

  useEffect(() => {
    try {
      window.localStorage.setItem(
        FOCUS_CLARITY_STORAGE_KEY,
        String(focusClarityMode)
      );
    } catch {
      // ignore storage errors
    }
  }, [focusClarityMode]);

  useEffect(() => {
    try {
      window.localStorage.setItem(
        CUSTOM_YOUTUBE_LINKS_STORAGE_KEY,
        JSON.stringify(customYoutubeLinks)
      );
    } catch {
      // ignore storage errors
    }
  }, [customYoutubeLinks]);

  useEffect(() => {
    try {
      window.localStorage.setItem(SHOW_MINIMAP_STORAGE_KEY, String(showMinimap));
    } catch {
      // ignore storage errors
    }
  }, [showMinimap]);

  useEffect(() => {
    try {
      window.localStorage.setItem(
        SUBCATEGORIES_STORAGE_KEY,
        JSON.stringify(activeSubCategories)
      );
    } catch {
      // ignore storage errors
    }
  }, [activeSubCategories]);

  useEffect(() => {
    try {
      window.localStorage.setItem(
        MAP_CALIBRATION_STORAGE_KEY,
        JSON.stringify(mapCalibration)
      );
    } catch {
      // ignore storage errors
    }
  }, [mapCalibration]);

  // Auto-clear sidebar/search highlight when drawer hides or switches away from Explore/Routes
  useEffect(() => {
    if (
      !leftDrawerOpen ||
      allUiHidden ||
      (activeTab !== 'explore' && activeTab !== 'routes')
    ) {
      setHighlightedLocationId(null);
    }
  }, [activeTab, allUiHidden, leftDrawerOpen]);

  // Global keyboard shortcuts: Alt+Shift+D toggles Diagnostics; H toggles Hide All UI; Escape closes modals / cancels pick mode
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.altKey && e.shiftKey && (e.key === 'd' || e.key === 'D')) {
        e.preventDefault();
        setDiagnosticsOpen((prev) => !prev);
        return;
      }

      const target = e.target as HTMLElement | null;
      const isTyping =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable);

      if (e.key === 'Escape') {
        if (diagnosticsOpen) {
          setDiagnosticsOpen(false);
          return;
        }
        if (inspectingSavedPlace) {
          setInspectingSavedPlace(null);
          return;
        }
        if (mapPickMode !== 'none') {
          setMapPickMode('none');
          setPickingStopIndex(null);
          return;
        }
        return;
      }

      if (isTyping || e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === 'h' || e.key === 'H') {
        e.preventDefault();
        setAllUiHidden((prev) => !prev);
      } else if (e.key === 'm' || e.key === 'M') {
        e.preventDefault();
        setShowMinimap((prev) => !prev);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [diagnosticsOpen, inspectingSavedPlace, mapPickMode]);

  const discoveredIdsSet = useMemo(
    () => new Set(checklistProgress.discoveredIds),
    [checklistProgress.discoveredIds]
  );

  const hiddenIdsSet = useMemo(() => new Set(hiddenPoiIds), [hiddenPoiIds]);

  const routeStopIdsSet = useMemo(() => {
    const ids = new Set<string>();
    for (const stop of routeStops) {
      if (stop) ids.add(stop.id);
    }
    return ids;
  }, [routeStops]);

  const visibilityFilters = useMemo<PoiVisibilityFilters>(
    () => ({
      chapter: activeChapter,
      chapterScope,
      hideDiscovered,
      hiddenIds: hiddenIdsSet,
      focusClarityMode,
      activeSubCategories,
      selectedLocationId,
      highlightedLocationId,
      routeStopIds: routeStopIdsSet,
    }),
    [
      activeChapter,
      activeSubCategories,
      chapterScope,
      focusClarityMode,
      hiddenIdsSet,
      hideDiscovered,
      highlightedLocationId,
      routeStopIdsSet,
      selectedLocationId,
    ]
  );

  const chapterAvailableLocations = useMemo(
    () =>
      locations.filter(
        (loc) =>
          isPoiAllowedInChapter(loc, activeChapter, chapterScope) &&
          !hiddenIdsSet.has(loc.seed.id) &&
          (!hideDiscovered || !discoveredIdsSet.has(loc.seed.id))
      ),
    [
      activeChapter,
      chapterScope,
      discoveredIdsSet,
      hiddenIdsSet,
      hideDiscovered,
      locations,
    ]
  );

  const checklistStats = useMemo(
    () => computeChecklistStats(locations, checklistProgress),
    [locations, checklistProgress]
  );

  const layerCounts = useMemo(
    () => countLocationsByLayer(chapterAvailableLocations),
    [chapterAvailableLocations]
  );

  const subCategoryCounts = useMemo(
    () => countLocationsBySubCategory(chapterAvailableLocations),
    [chapterAvailableLocations]
  );

  const filteredLocations = useMemo(
    () =>
      filterLocations(
        locations,
        activeLayers,
        searchText,
        visibilityFilters,
        discoveredIdsSet
      ),
    [locations, activeLayers, searchText, visibilityFilters, discoveredIdsSet]
  );

  const visibilitySummary = useMemo(
    () =>
      computeVisibilitySummary(
        locations,
        activeLayers,
        discoveredIdsSet,
        visibilityFilters
      ),
    [locations, activeLayers, discoveredIdsSet, visibilityFilters]
  );

  const hiddenLocations = useMemo(
    () => locations.filter((loc) => hiddenIdsSet.has(loc.seed.id)),
    [locations, hiddenIdsSet]
  );

  const selectedLocation = useMemo(
    () => locations.find((l) => l.seed.id === selectedLocationId) ?? null,
    [locations, selectedLocationId]
  );

  // Clear selected/highlighted POI if it becomes locked by a chapter change or hidden
  useEffect(() => {
    if (selectedLocationId) {
      const sel = locations.find((l) => l.seed.id === selectedLocationId);
      if (
        sel &&
        (!isPoiAllowedInChapter(sel, activeChapter, chapterScope) ||
          hiddenIdsSet.has(sel.seed.id) ||
          (hideDiscovered && discoveredIdsSet.has(sel.seed.id)))
      ) {
        setSelectedLocationId(null);
      }
    }
    if (highlightedLocationId) {
      const hl = locations.find((l) => l.seed.id === highlightedLocationId);
      if (
        hl &&
        (!isPoiAllowedInChapter(hl, activeChapter, chapterScope) ||
          hiddenIdsSet.has(hl.seed.id) ||
          (hideDiscovered && discoveredIdsSet.has(hl.seed.id)))
      ) {
        setHighlightedLocationId(null);
      }
    }
  }, [
    activeChapter,
    chapterScope,
    discoveredIdsSet,
    hiddenIdsSet,
    hideDiscovered,
    highlightedLocationId,
    locations,
    selectedLocationId,
  ]);

  const handleHideLocation = useCallback((seedId: string) => {
    setHiddenPoiIds((prev) => (prev.includes(seedId) ? prev : [...prev, seedId]));
    setSelectedLocationId((cur) => (cur === seedId ? null : cur));
    setHighlightedLocationId((cur) => (cur === seedId ? null : cur));
  }, []);

  const handleRestoreLocation = useCallback((seedId: string) => {
    setHiddenPoiIds((prev) => prev.filter((id) => id !== seedId));
  }, []);

  const handleRestoreAllHidden = useCallback(() => {
    setHiddenPoiIds([]);
  }, []);

  const handleToggleFocusClarityMode = useCallback(() => {
    setFocusClarityMode((v) => !v);
  }, []);

  const handleToggleHideDiscovered = useCallback(() => {
    setHideDiscovered((v) => !v);
  }, []);

  const handleSaveCustomYoutubeUrl = useCallback(
    (seedId: string, url: string | null) => {
      setCustomYoutubeLinks((prev) => {
        const next = { ...prev };
        if (url && url.trim()) {
          next[seedId] = url.trim();
        } else {
          delete next[seedId];
        }
        return next;
      });
    },
    []
  );

  const handleToggleLayer = useCallback(
    (layerId: LayerId) => {
      setActiveLayers((prev) => {
        const nextVal = !prev[layerId];
        if (
          !nextVal &&
          selectedLocation &&
          selectedLocation.seed.layerId === layerId
        ) {
          setSelectedLocationId(null);
        }
        return { ...prev, [layerId]: nextVal };
      });
    },
    [selectedLocation]
  );

  const handleSetAllLayers = useCallback((enabled: boolean) => {
    setActiveLayers(createLayerVisibilityMap(enabled));
    if (!enabled) {
      setSelectedLocationId(null);
    }
  }, []);

  const handleToggleSubCategory = useCallback(
    (subCategoryId: string) => {
      setActiveSubCategories((prev) => {
        const nextVal = !prev[subCategoryId];
        if (
          !nextVal &&
          selectedLocation &&
          selectedLocation.seed.subCategoryId === subCategoryId
        ) {
          setSelectedLocationId(null);
        }
        return { ...prev, [subCategoryId]: nextVal };
      });
      setActiveLayers(createLayerVisibilityMap(true));
    },
    [selectedLocation]
  );

  const handleToggleCategoryGroup = useCallback(
    (groupId: PoiGroupId, enabled: boolean) => {
      const subs = POI_SUBCATEGORIES_BY_GROUP[groupId] ?? [];
      setActiveSubCategories((prev) => {
        const next = { ...prev };
        for (const sub of subs) {
          next[sub.id] = enabled;
        }
        return next;
      });
      if (enabled) {
        setActiveLayers(createLayerVisibilityMap(true));
      } else if (
        selectedLocation &&
        selectedLocation.seed.poiGroupId === groupId
      ) {
        setSelectedLocationId(null);
      }
    },
    [selectedLocation]
  );

  const handleApplySubCategoryPreset = useCallback((preset: PoiFilterPreset) => {
    setActiveSubCategories(createSubCategoryPreset(preset));
    setActiveLayers(createLayerVisibilityMap(true));
    if (preset === 'none') {
      setSelectedLocationId(null);
    }
  }, []);

  // Zero-rerender telemetry channel feeding 60 FPS camera viewport quads directly to GtadbMinimap
  const minimapListenersRef = useRef<Set<MinimapTelemetryListener>>(new Set());
  const latestMinimapTelemetryRef = useRef<MinimapCameraTelemetry | null>(null);
  const minimapTelemetryChannel = useMemo<MinimapTelemetryChannel>(
    () => ({
      subscribe: (fn) => {
        minimapListenersRef.current.add(fn);
        return () => {
          minimapListenersRef.current.delete(fn);
        };
      },
      getLatest: () => latestMinimapTelemetryRef.current,
    }),
    []
  );

  const handleMinimapTelemetry = useCallback((t: MinimapCameraTelemetry) => {
    latestMinimapTelemetryRef.current = t;
    for (const listener of minimapListenersRef.current) {
      listener(t);
    }
  }, []);

  const handleMinimapNavigate = useCallback((world: GtadbWorldPoint) => {
    setCamera((prev) =>
      clampCameraForMode(
        {
          ...prev,
          worldCenter: world,
          mapCenter: gtadbWorldToLegacyMapPoint(world),
        },
        NATIVE_VIEW_MODE
      )
    );
  }, []);

  const handleToggleMinimap = useCallback(() => {
    setShowMinimap((prev) => !prev);
  }, []);

  const handleToggle3DWireframes = useCallback(() => {
    setTerrainFilters((prev) => ({
      ...prev,
      show3DWireframes: !prev.show3DWireframes,
    }));
  }, []);

  const handleToggleElevationRelief = useCallback(() => {
    setTerrainFilters((prev) => ({
      ...prev,
      showElevationRelief: !prev.showElevationRelief,
    }));
  }, []);

  const handleToggleUltraLand = useCallback(() => {
    setTerrainFilters((prev) => ({
      ...prev,
      ultraRealisticLand: !prev.ultraRealisticLand,
    }));
  }, []);

  const handleToggleUltraWater = useCallback(() => {
    setTerrainFilters((prev) => ({
      ...prev,
      ultraRealisticWater: !prev.ultraRealisticWater,
    }));
  }, []);

  const handleToggleComicBookStyle = useCallback(() => {
    setTerrainFilters((prev) => ({
      ...prev,
      comicBookStyle: !(prev.comicBookStyle === true),
    }));
  }, []);

  const handleToggleDiscovered = useCallback((seedId: string) => {
    setChecklistProgress((prev) => {
      const exists = prev.discoveredIds.includes(seedId);
      const nextIds = exists
        ? prev.discoveredIds.filter((id) => id !== seedId)
        : [...prev.discoveredIds, seedId];
      return {
        ...prev,
        discoveredIds: nextIds,
        updatedAt: new Date().toISOString(),
      };
    });
  }, []);

  const handleAnswerTrivia = useCallback(
    (seedId: string, selectedIndex: number, isCorrect: boolean) => {
      setChecklistProgress((prev) => ({
        ...prev,
        answeredTrivia: {
          ...prev.answeredTrivia,
          [seedId]: { selectedIndex, isCorrect },
        },
        updatedAt: new Date().toISOString(),
      }));
    },
    []
  );

  const profilePreferences = useMemo<UserMapPreferences>(
    () => ({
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
      startupTutorialSeen: tutorialProgress.dismissedAll,
      mapCalibration,
      savedRoutes,
    }),
    [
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
      tutorialProgress.dismissedAll,
      mapCalibration,
      savedRoutes,
    ]
  );

  const applyUserMapPreferences = useCallback(
    (prefs: UserMapPreferences) => {
      onSetTheme(prefs.theme);
      setPopoutDockMode(prefs.popoutDockMode);
      setWheelCorner(prefs.wheelCorner);
      setTileStyle(prefs.tileStyle);
      setMarkerMode(prefs.markerMode);
      setShowMinimap(prefs.showMinimap);
      setActiveChapter(prefs.activeChapter);
      setChapterScope(prefs.chapterScope);
      setHideDiscovered(prefs.hideDiscovered);
      setHiddenPoiIds(prefs.hiddenPoiIds);
      setFocusClarityMode(prefs.focusClarityMode);
      setActiveLayers(prefs.activeLayers);
      setActiveSubCategories(prefs.activeSubCategories);
      setTerrainFilters(prefs.terrainFilters);
      setShowDistrictZones(prefs.showDistrictZones);
      setShowTrafficLayer(prefs.showTrafficLayer);
      setCustomYoutubeLinks(prefs.customYoutubeLinks);
      if (prefs.mapCalibration) {
        setMapCalibration(sanitizeMapCalibrationConfig(prefs.mapCalibration));
      }
      if (Array.isArray(prefs.savedRoutes) && prefs.savedRoutes.length > 0) {
        setSavedRoutes((prev) => mergeImportedSavedRoutes(prev, prefs.savedRoutes!));
      }
      if (prefs.startupTutorialSeen) {
        setTutorialOpen(false);
        try {
          window.localStorage.setItem(STARTUP_TUTORIAL_STORAGE_KEY, 'done');
        } catch {
          // ignore storage errors
        }
      }
    },
    [onSetTheme]
  );

  // Auto-save unified Single Local Preset without requiring sign-in
  useEffect(() => {
    const timer = window.setTimeout(() => {
      const saved = saveLocalWorkspacePreset(
        buildLocalWorkspacePreset({
          preferences: profilePreferences,
          activeRoute: {
            stops: routeStops,
            routeProfile,
            durationMode,
            distanceUnit,
          },
          camera,
          checklistProgress,
          missionProgress,
        })
      );
      setLocalPresetUpdatedAt(saved.updatedAt);
    }, 250);
    return () => window.clearTimeout(timer);
  }, [
    camera,
    checklistProgress,
    distanceUnit,
    durationMode,
    missionProgress,
    profilePreferences,
    routeProfile,
    routeStops,
  ]);

  const handleSaveLocalPresetNow = useCallback(() => {
    const saved = saveLocalWorkspacePreset(
      buildLocalWorkspacePreset({
        preferences: profilePreferences,
        activeRoute: {
          stops: routeStops,
          routeProfile,
          durationMode,
          distanceUnit,
        },
        camera,
        checklistProgress,
        missionProgress,
      })
    );
    setLocalPresetUpdatedAt(saved.updatedAt);
  }, [
    camera,
    checklistProgress,
    distanceUnit,
    durationMode,
    missionProgress,
    profilePreferences,
    routeProfile,
    routeStops,
  ]);

  const handleRestoreLocalPreset = useCallback((): boolean => {
    const preset = loadLocalWorkspacePreset(INITIAL_CAMERA);
    if (!preset) return false;
    applyUserMapPreferences(preset.preferences);
    setRouteStops(preset.activeRoute.stops);
    setRouteProfile(preset.activeRoute.routeProfile);
    setDurationMode(preset.activeRoute.durationMode);
    setDistanceUnit(preset.activeRoute.distanceUnit);
    setCamera(clampCameraForMode(preset.camera, NATIVE_VIEW_MODE));
    setChecklistProgress(preset.checklistProgress);
    setMissionProgress(preset.missionProgress);
    setLocalPresetUpdatedAt(preset.updatedAt);
    return true;
  }, [applyUserMapPreferences]);

  const handleResetLocalPreset = useCallback(() => {
    clearLocalWorkspacePreset();
    const defaults = createDefaultMapPreferences();
    defaults.startupTutorialSeen = true;
    applyUserMapPreferences(defaults);
    setRouteStops([null, null]);
    setRouteProfile('fastest');
    setDurationMode('real-life');
    setDistanceUnit('miles');
    setCamera(INITIAL_CAMERA);
    setChecklistProgress({
      discoveredIds: [],
      answeredTrivia: {},
      updatedAt: new Date().toISOString(),
    });
    setMissionProgress({});
    setSavedRoutes([]);
    setLocalPresetUpdatedAt(null);
  }, [applyUserMapPreferences]);

  // Live Spotlight Tutorial Choreography & Handlers
  const prepareTutorialStep = useCallback(
    (stepId: TutorialFeatureTargetId) => {
      setAllUiHidden(false);
      setWorkspaceMode('map');
      if (stepId === 'workspace-switcher' || stepId === 'menu-dock-trigger' || stepId === 'spotlight-controls') {
        setLeftDrawerOpen(false);
        setRightDrawerOpen(false);
        return;
      }
      if (stepId === 'routes-panel-target') {
        setRightDrawerOpen(false);
        setActiveTab('routes');
        setLeftDrawerOpen(true);
        return;
      }
      if (stepId === 'mission-tracker-target') {
        setLeftDrawerOpen(false);
        setRightDrawerTab('missions');
        setRightDrawerOpen(true);
        return;
      }
      if (stepId === 'local-preset-card') {
        setRightDrawerOpen(false);
        setActiveTab('profile');
        setLeftDrawerOpen(true);
      }
    },
    []
  );

  useEffect(() => {
    if (!tutorialOpen) return;
    const step = tutorialActiveSteps[tutorialStepIndex];
    if (step) {
      prepareTutorialStep(step.id);
    }
  }, [prepareTutorialStep, tutorialActiveSteps, tutorialOpen, tutorialStepIndex]);

  const handleOpenTutorial = useCallback(() => {
    let batch = selectStartupTutorialBatch(tutorialProgress, TUTORIAL_BATCH_SIZE);
    let nextProgress = tutorialProgress;
    if (batch.length === 0) {
      nextProgress = resetTutorialProgress();
      setTutorialProgress(nextProgress);
      batch = selectStartupTutorialBatch(nextProgress, TUTORIAL_BATCH_SIZE);
    }
    setTutorialActiveSteps(batch);
    setTutorialStepIndex(0);
    setTutorialOpen(true);
  }, [tutorialProgress]);

  const handleAdvanceTutorialStep = useCallback(() => {
    const current = tutorialActiveSteps[tutorialStepIndex];
    if (current) {
      const next = saveTutorialProgress(
        markTutorialStepsCompleted(tutorialProgress, [current.id])
      );
      setTutorialProgress(next);
    }
    setTutorialStepIndex((idx) =>
      Math.min(tutorialActiveSteps.length - 1, idx + 1)
    );
  }, [tutorialActiveSteps, tutorialProgress, tutorialStepIndex]);

  const handleDoneForNowTutorial = useCallback(() => {
    const viewedIds = tutorialActiveSteps
      .slice(0, tutorialStepIndex + 1)
      .map((s) => s.id);
    const next = saveTutorialProgress(
      markTutorialStepsCompleted(tutorialProgress, viewedIds)
    );
    setTutorialProgress(next);
    setTutorialOpen(false);
    if (next.dismissedAll) {
      try {
        window.localStorage.setItem(STARTUP_TUTORIAL_STORAGE_KEY, 'done');
      } catch {
        // ignore storage errors
      }
    }
  }, [tutorialActiveSteps, tutorialProgress, tutorialStepIndex]);

  const handleKeepLearningTutorial = useCallback(() => {
    const viewedIds = tutorialActiveSteps.map((s) => s.id);
    const nextProgress = saveTutorialProgress(
      markTutorialStepsCompleted(tutorialProgress, viewedIds)
    );
    setTutorialProgress(nextProgress);
    const nextBatch = selectStartupTutorialBatch(
      nextProgress,
      TUTORIAL_BATCH_SIZE
    );
    if (nextBatch.length > 0) {
      setTutorialActiveSteps(nextBatch);
      setTutorialStepIndex(0);
    } else {
      setTutorialOpen(false);
    }
  }, [tutorialActiveSteps, tutorialProgress]);

  const handleSkipTutorial = useCallback(() => {
    const viewedIds = tutorialActiveSteps
      .slice(0, tutorialStepIndex)
      .map((s) => s.id);
    if (viewedIds.length > 0) {
      setTutorialProgress(
        saveTutorialProgress(
          markTutorialStepsCompleted(tutorialProgress, viewedIds)
        )
      );
    }
    setTutorialOpen(false);
  }, [tutorialActiveSteps, tutorialProgress, tutorialStepIndex]);

  const customWaypoints = useMemo(
    () => locations.filter((loc) => loc.isCustomWaypoint),
    [locations]
  );

  const handleRestoreProfileState = useCallback(
    (
      progress: ChecklistProgress,
      prefs: UserMapPreferences,
      restoredMissions?: MissionProgressMap,
      restoredCustomWaypoints?: ResolvedLocation[]
    ) => {
      setChecklistProgress((prev) => mergeChecklistProgress(prev, progress));
      applyUserMapPreferences(prefs);
      if (restoredMissions) {
        setMissionProgress((prev) => {
          const merged: MissionProgressMap = { ...prev };
          for (const [mId, objs] of Object.entries(restoredMissions)) {
            merged[mId] = Array.from(
              new Set([...(merged[mId] ?? []), ...objs])
            );
          }
          return merged;
        });
      }
      if (restoredCustomWaypoints && restoredCustomWaypoints.length > 0) {
        mergeImportedLocations(restoredCustomWaypoints);
      }
    },
    [applyUserMapPreferences, mergeImportedLocations]
  );

  const handleOpenProfileDrawer = useCallback(() => {
    setActiveTab('profile');
    setAllUiHidden(false);
    setLeftDrawerOpen(true);
  }, []);

  const googleProfile = useGoogleProfile({
    checklistProgress,
    missionProgress,
    preferences: profilePreferences,
    customWaypoints,
    onRestoreProfileState: handleRestoreProfileState,
  });

  const focusLocation = useCallback(
    (loc: ResolvedLocation, forceCloseUp = false) => {
      setSelectedLocationId(loc.seed.id);
      const wp = loc.worldPoint ?? legacyMapPointToGtadbWorld(loc.mapPoint);

      setCamera((prev) =>
        clampCameraForMode(
          {
            ...prev,
            mapCenter: loc.mapPoint,
            worldCenter: wp,
            zoom: forceCloseUp ? 17.0 : Math.max(prev.zoom, 15.8),
            tilt: forceCloseUp ? 58 : Math.max(prev.tilt, 44),
            range: loc.seed.focusRange,
          },
          NATIVE_VIEW_MODE
        )
      );
    },
    []
  );

  const handleSelectPoiFromMap = useCallback(
    (loc: ResolvedLocation) => {
      focusLocation(loc, false);
      if (workspaceMode === 'split') {
        const linked = resolveLinkedMissionForPoi(loc, reconciledMissions);
        if (linked) {
          setSelectedGuideMissionId(linked.id);
        }
      }
    },
    [focusLocation, workspaceMode, reconciledMissions]
  );

  const fitPoiTargets = useMemo(() => {
    if (!selectedLocation) return filteredLocations;
    const alreadyIncluded = filteredLocations.some(
      (loc) => loc.seed.id === selectedLocation.seed.id
    );
    return alreadyIncluded
      ? filteredLocations
      : [...filteredLocations, selectedLocation];
  }, [filteredLocations, selectedLocation]);

  const effectiveLegendVisibility = useMemo(
    () =>
      resolveEffectiveLegendVisibility(camera.zoom, legendOverrides, {
        show3DWireframes: terrainFilters.show3DWireframes,
        showDistrictZones,
        showShipwrecks: activeSubCategories.shipwreck !== false,
      }),
    [
      activeSubCategories.shipwreck,
      camera.zoom,
      legendOverrides,
      showDistrictZones,
      terrainFilters.show3DWireframes,
    ]
  );

  const handleToggle3DBuildingModels = useCallback(() => {
    const currentlyVisible = effectiveLegendVisibility.buildings;
    const { nextShow3DWireframes, nextBuildingsOverride } =
      computeNextBuildingModelState(currentlyVisible, camera.zoom);
    setTerrainFilters((prev) => ({
      ...prev,
      show3DWireframes: nextShow3DWireframes,
    }));
    setLegendOverrides((prev) => {
      if (nextBuildingsOverride === undefined) {
        if (!prev.buildings) return prev;
        const next = { ...prev };
        delete next.buildings;
        return next;
      }
      return {
        ...prev,
        buildings: nextBuildingsOverride,
      };
    });
  }, [camera.zoom, effectiveLegendVisibility.buildings]);

  const handleToggleLegendLayer = useCallback(
    (layerId: LegendLayerId) => {
      setLegendOverrides((prev) => {
        const autoVisible =
          effectiveLegendVisibility.layerStates[layerId].autoVisible;
        const nextMode = cycleLegendLayerOverride(prev[layerId], autoVisible);
        if (nextMode === 'auto') {
          const next = { ...prev };
          delete next[layerId];
          return next;
        }
        return { ...prev, [layerId]: nextMode };
      });
    },
    [effectiveLegendVisibility]
  );

  const handleResetLegendOverrides = useCallback(() => {
    setLegendOverrides({});
  }, []);

  const handleJumpZoomPreset = useCallback((tierId: ZoomTierId) => {
    const tier =
      ZOOM_PRESET_TIERS.find((t) => t.id === tierId) ?? ZOOM_PRESET_TIERS[2];
    setCamera((prev) =>
      clampCameraForMode(
        {
          ...prev,
          zoom: tier.targetZoom,
          range: zoomToRangeMeters(tier.targetZoom),
        },
        NATIVE_VIEW_MODE
      )
    );
  }, []);

  const handleInspectLeonidaSector = useCallback((loc: ResolvedLocation) => {
    setAllUiHidden(false);
    setActiveTab('explore');
    setLeftDrawerOpen(true);
    setFocusedEnrichmentQuery((prev) => ({
      query: loc.seed.gameLabel,
      regionId: loc.seed.regionId,
      nonce: (prev?.nonce ?? 0) + 1,
    }));
  }, []);

  const handleZoomToFit = useCallback(() => {
    if (fitPoiTargets.length === 0) return;
    const vw = typeof window !== 'undefined' ? window.innerWidth : 1280;
    const vh = typeof window !== 'undefined' ? window.innerHeight : 760;

    setCamera((prev) => {
      const fitted = computeFitPoisCamera(fitPoiTargets, prev, vw, vh, {
        viewMode: NATIVE_VIEW_MODE,
        leftInsetPx: leftDrawerOpen ? 360 : 56,
        rightInsetPx: rightDrawerOpen ? 360 : 56,
        topInsetPx: popoutDockMode === 'top-drawer' ? 112 : 84,
        bottomInsetPx: 96,
      });
      return fitted ?? prev;
    });
  }, [fitPoiTargets, leftDrawerOpen, popoutDockMode, rightDrawerOpen]);

  const handleQuickJumpRegion = useCallback((regionId: LeonidaRegionId) => {
    const target =
      GTADB_REGION_JUMPS.find((r) => r.id === regionId) ??
      GTADB_REGION_JUMPS[0];
    setCamera((prev) =>
      clampCameraForMode(
        {
          ...prev,
          worldCenter: target.worldCenter,
          mapCenter: gtadbWorldToLegacyMapPoint(target.worldCenter),
          zoom: target.zoom,
          tilt: target.tilt,
          heading: target.heading,
          range: zoomToRangeMeters(target.zoom),
        },
        NATIVE_VIEW_MODE
      )
    );
  }, []);

  const handleSelectSection = useCallback(
    (sec: GtadbSection) => {
      const calibratedCenter = transformWorldPoint(
        sec.center,
        districtsLayerTransform
      );
      setCamera((prev) =>
        clampCameraForMode(
          {
            ...prev,
            worldCenter: calibratedCenter,
            mapCenter: gtadbWorldToLegacyMapPoint(calibratedCenter),
            zoom: 15.8,
            tilt: 46,
            range: zoomToRangeMeters(15.8),
          },
          NATIVE_VIEW_MODE
        )
      );
    },
    [districtsLayerTransform]
  );

  const handleCreateCustomWaypoint = useCallback(
    (input: {
      label: string;
      district: string;
      layerId: LayerId;
      note: string;
      mapPoint?: MapCoord2D;
      worldPoint?: GtadbWorldPoint;
    }) => {
      const calibratedWorld =
        input.worldPoint ??
        (input.mapPoint ? legacyMapPointToGtadbWorld(input.mapPoint) : undefined);
      const rawWorld = calibratedWorld
        ? inverseTransformWorldPoint(calibratedWorld, poiLayerTransform)
        : undefined;
      const created = addCustomWaypoint({
        ...input,
        worldPoint: rawWorld,
        mapPoint: rawWorld ? gtadbWorldToLegacyMapPoint(rawWorld) : input.mapPoint,
      });
      setActiveLayers((prev) => ({ ...prev, [input.layerId]: true }));
      focusLocation(
        calibratedWorld
          ? {
              ...created,
              worldPoint: calibratedWorld,
              mapPoint: gtadbWorldToLegacyMapPoint(calibratedWorld),
            }
          : created,
        true
      );
    },
    [addCustomWaypoint, focusLocation, poiLayerTransform]
  );

  const handleMapPickPosition = useCallback(
    (
      pickedMapPoint: MapCoord2D,
      pickedWorldPoint: GtadbWorldPoint
    ) => {
      if (mapPickMode === 'waypoint') {
        setPendingWaypointMapPoint(pickedMapPoint);
        setPendingWaypointWorldPoint(pickedWorldPoint);
        setMapPickMode('none');
        setActiveTab('explore');
        setAllUiHidden(false);
        setLeftDrawerOpen(true);
        return;
      }

      if (mapPickMode === 'routeStop' && pickingStopIndex !== null) {
        const stopIdx = pickingStopIndex;
        const letter = String.fromCharCode(65 + Math.min(25, stopIdx));
        setRouteStops((prev) => {
          const next = [...prev];
          next[stopIdx] = {
            id: `map-stop-${stopIdx}-${Math.round(pickedWorldPoint.x)}-${Math.round(pickedWorldPoint.y)}`,
            label: `Map Pin ${letter}`,
            subtitle: formatGtadbMeters(pickedWorldPoint.x, pickedWorldPoint.y),
            mapPoint: pickedMapPoint,
            worldPoint: pickedWorldPoint,
          };
          return next;
        });
        setMapPickMode('none');
        setPickingStopIndex(null);
        setActiveTab('routes');
        setAllUiHidden(false);
        setLeftDrawerOpen(true);
      }
    },
    [mapPickMode, pickingStopIndex]
  );

  const handleCameraPatch = useCallback((patch: Partial<CameraState>) => {
    setCamera((prev) => {
      const merged = {
        ...prev,
        ...patch,
      };
      if (patch.zoom !== undefined && patch.range === undefined) {
        merged.range = zoomToRangeMeters(patch.zoom);
      }
      return clampCameraForMode(merged, NATIVE_VIEW_MODE);
    });
  }, []);

  const handleFocus3DSkyline = useCallback(() => {
    // Downtown Vice City dense 3D skyscraper wireframe cluster
    const skylineCenter: GtadbWorldPoint = { x: -460, y: 110 };
    setTerrainFilters((prev) => ({ ...prev, show3DWireframes: true }));
    setLegendOverrides((prev) => {
      if (prev.buildings !== 'off') return prev;
      const next = { ...prev };
      delete next.buildings;
      return next;
    });
    setCamera(
      clampCameraForMode(
        {
          mapCenter: gtadbWorldToLegacyMapPoint(skylineCenter),
          worldCenter: skylineCenter,
          tileStyle,
          zoom: 16.5,
          tilt: 58,
          heading: 335,
          range: 580,
        },
        NATIVE_VIEW_MODE
      )
    );
  }, [tileStyle]);

  // Multi-stop Route Handlers
  const handleUpdateStop = useCallback(
    (index: number, stop: RouteStop | null) => {
      setRouteStops((prev) => {
        const next = [...prev];
        next[index] = stop;
        return next;
      });
    },
    []
  );

  const handleAddStop = useCallback(() => {
    setRouteStops((prev) => (prev.length < 8 ? [...prev, null] : prev));
  }, []);

  const handleRemoveStop = useCallback((index: number) => {
    setRouteStops((prev) =>
      prev.length > 2 ? prev.filter((_, i) => i !== index) : prev
    );
    setPickingStopIndex((cur) => (cur === index ? null : cur));
  }, []);

  const handleReverseStops = useCallback(() => {
    setRouteStops((prev) => [...prev].reverse());
  }, []);

  const handleMoveStop = useCallback(
    (index: number, direction: -1 | 1) => {
      const targetIndex = index + direction;
      setRouteStops((prev) => {
        if (targetIndex < 0 || targetIndex >= prev.length) return prev;
        const next = [...prev];
        const temp = next[index];
        next[index] = next[targetIndex];
        next[targetIndex] = temp;
        return next;
      });
      setPickingStopIndex((cur) => {
        if (cur === index) return targetIndex;
        if (cur === targetIndex) return index;
        return cur;
      });
    },
    []
  );

  const handleSaveCurrentRoute = useCallback(
    (name?: string): SavedRoutePreset | null => {
      const preset = createSavedRoutePreset({
        name,
        stops: routeStops,
        routeProfile,
        durationMode,
        distanceUnit,
      });
      if (!preset) return null;
      setSavedRoutes((prev) => mergeImportedSavedRoutes(prev, [preset]));
      return preset;
    },
    [distanceUnit, durationMode, routeProfile, routeStops]
  );

  const handleLoadSavedRoute = useCallback(
    (preset: SavedRoutePreset) => {
      const clonedStops = preset.stops.map((stop) =>
        stop
          ? {
              ...stop,
              mapPoint: { ...stop.mapPoint },
              worldPoint: stop.worldPoint ? { ...stop.worldPoint } : undefined,
            }
          : null
      );
      setRouteStops(clonedStops);
      setRouteProfile(preset.routeProfile);
      setDurationMode(preset.durationMode);
      setDistanceUnit(preset.distanceUnit);
      setPickingStopIndex(null);
      if (mapPickMode === 'routeStop') {
        setMapPickMode('none');
      }
    },
    [mapPickMode]
  );

  const handleDeleteSavedRoute = useCallback((id: string) => {
    setSavedRoutes((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const handleImportSavedRoutes = useCallback((imported: SavedRoutePreset[]) => {
    setSavedRoutes((prev) => mergeImportedSavedRoutes(prev, imported));
  }, []);

  const handleTogglePickStopOnMap = useCallback(
    (index: number) => {
      if (mapPickMode === 'routeStop' && pickingStopIndex === index) {
        setMapPickMode('none');
        setPickingStopIndex(null);
      } else {
        setPickingStopIndex(index);
        setMapPickMode('routeStop');
      }
    },
    [mapPickMode, pickingStopIndex]
  );

  const resolveShipwreckLocation = useCallback(
    (spec: ShipwreckSiteSpec): ResolvedLocation => {
      const existing = locations.find((loc) => loc.seed.id === spec.id);
      if (existing) return existing;
      const shipwreckWikiUrl = buildWikigtaviLocationUrl({
        label: spec.title,
        regionId: 'vice-city',
        district: spec.district,
        categoryLabel: 'Shipwreck',
      });

      return {
        seed: {
          id: spec.id,
          layerId: 'collectibles',
          subCategoryId: 'shipwreck',
          subCategoryLabel: 'Shipwreck',
          poiGroupId: 'kenton',
          regionId: 'vice-city',
          regionName: 'Leonida Waters',
          gameDistrict: spec.district,
          gameLabel: spec.title,
          gameNote: spec.note,
          categoryHint: spec.depthHint,
          sourceTag: 'WikiGTAVI',
          activities: spec.activities,
          mapPoint: gtadbWorldToLegacyMapPoint(spec.worldPoint),
          worldPoint: spec.worldPoint,
          focusTilt: 58,
          focusHeading: 335,
          focusZoom: 17.0,
          focusRange: 560,
        },
        placeId: spec.id,
        mapPoint: gtadbWorldToLegacyMapPoint(spec.worldPoint),
        worldPoint: spec.worldPoint,
        prominence: 4,
        rating: null,
        userRatingCount: null,
        photoUrl: null,
        inGamePhotoUrl: null,
        websiteUri: shipwreckWikiUrl,
        wikiSourceUrl: shipwreckWikiUrl,
        gtadbCategories: ['shipwreck', 'kenton'],
      };
    },
    [locations]
  );

  const ensureShipwrecksVisible = useCallback(() => {
    setActiveLayers((prev) =>
      prev.collectibles ? prev : { ...prev, collectibles: true }
    );
    setActiveSubCategories((prev) =>
      prev.shipwreck ? prev : { ...prev, shipwreck: true }
    );
  }, []);

  const handleRouteHere = useCallback((destination: ResolvedLocation) => {
    setActiveTab('routes');
    setAllUiHidden(false);
    setLeftDrawerOpen(true);

    const destStop = toRouteStop(destination);
    setRouteStops((prev) => {
      const next = [...prev];
      if (!next[0] || next[0].id === destStop.id) {
        const pgh = GTADB_REGION_JUMPS.find((r) => r.id === 'port-gellhorn')!;
        next[0] = {
          id: 'default-origin-pgh',
          label: pgh.label,
          subtitle: pgh.county,
          mapPoint: gtadbWorldToLegacyMapPoint(pgh.worldCenter),
          worldPoint: pgh.worldCenter,
        };
      }
      next[next.length - 1] = destStop;
      return next;
    });
  }, []);

  const handleFlyToShipwreck = useCallback(
    (spec: ShipwreckSiteSpec) => {
      ensureShipwrecksVisible();
      const targetLoc = resolveShipwreckLocation(spec);
      focusLocation(targetLoc, true);
    },
    [ensureShipwrecksVisible, focusLocation, resolveShipwreckLocation]
  );

  const handleRouteToShipwreck = useCallback(
    (spec: ShipwreckSiteSpec) => {
      ensureShipwrecksVisible();
      const targetLoc = resolveShipwreckLocation(spec);
      handleRouteHere(targetLoc);
    },
    [ensureShipwrecksVisible, handleRouteHere, resolveShipwreckLocation]
  );

  const handleToggleMissionComplete = useCallback(
    (mission: StoryMissionSpec) => {
      setMissionProgress((prev) => toggleMissionComplete(prev, mission));
    },
    []
  );

  const handleToggleMissionObjective = useCallback(
    (mission: StoryMissionSpec, objectiveId: string) => {
      setMissionProgress((prev) =>
        toggleMissionObjective(prev, mission, objectiveId)
      );
    },
    []
  );

  const codexEntries = useMemo(
    () => mergeCodexWithPatches(LEONIDA_CODEX_ENTRIES, codexPatches),
    [codexPatches]
  );

  const codexCheckedSet = useMemo(
    () =>
      buildMergedCheckedSet(
        codexChecklistIds,
        reconciledMissions,
        missionProgress
      ),
    [codexChecklistIds, reconciledMissions, missionProgress]
  );

  const handleToggleCodexEntry = useCallback(
    (entry: CodexEntry) => {
      if (entry.linkedStoryMissionId) {
        const linkedMission = reconciledMissions.find(
          (m) => m.id === entry.linkedStoryMissionId
        );
        if (linkedMission) {
          setMissionProgress((prev) => toggleMissionComplete(prev, linkedMission));
          return;
        }
      }
      setCodexChecklistIds((prev) => toggleCodexChecklistId(prev, entry.id));
    },
    [reconciledMissions]
  );

  const handleApplyCodexPatch = useCallback(
    (candidate: CodexUpdateCandidate) => {
      setCodexPatches((prev) => applyCandidatePatch(prev, candidate));
    },
    []
  );

  const handleApplyAllCodexPatches = useCallback(
    (candidates: CodexUpdateCandidate[]) => {
      setCodexPatches((prev) => {
        let next = prev;
        for (const cand of candidates) {
          next = applyCandidatePatch(next, cand);
        }
        return next;
      });
    },
    []
  );

  const handleRevertCodexPatch = useCallback((entryId: string) => {
    setCodexPatches((prev) => revertEntryPatch(prev, entryId));
  }, []);

  const handleOpenMissionInGuide = useCallback((missionId: string) => {
    setSelectedGuideMissionId(missionId);
    setGuideMissionJumpNonce((n) => n + 1);
    setWorkspaceMode((cur) => (cur === 'split' ? 'split' : 'guide'));
  }, []);

  const handleOpenCodexFromGuide = useCallback((entry: CodexEntry) => {
    setActiveCodexCategory(entry.category);
    setSelectedCodexEntryId(entry.id);
    setWorkspaceMode('codex');
  }, []);

  const resolveMissionLocation = useCallback(
    (mission: StoryMissionSpec): ResolvedLocation => {
      const missionWikiUrl = buildWikigtaviMissionUrl(mission);
      return {
        seed: {
          id: `mission-${mission.id}`,
          layerId: 'landmarks',
          subCategoryId: 'story-mission',
          subCategoryLabel: 'Story Mission',
          poiGroupId: 'missions',
          regionId: mission.regionId,
          regionName: mission.regionLabel,
          gameDistrict: mission.district,
          gameLabel: `${mission.code}: ${mission.title}`,
          gameNote: mission.summary,
          categoryHint: mission.recommendedGear,
          sourceTag: 'WikiGTAVI',
          chapter: mission.chapter,
          activities: mission.objectives.map((o) => o.label),
          mapPoint: gtadbWorldToLegacyMapPoint(mission.worldPoint),
          worldPoint: mission.worldPoint,
          focusTilt: 48,
          focusHeading: 338,
          focusZoom: 15.6,
          focusRange: 920,
        },
        placeId: `mission-${mission.id}`,
        mapPoint: gtadbWorldToLegacyMapPoint(mission.worldPoint),
        worldPoint: mission.worldPoint,
        prominence: 5,
        rating: null,
        userRatingCount: null,
        photoUrl: null,
        inGamePhotoUrl: null,
        websiteUri: missionWikiUrl,
        wikiSourceUrl: missionWikiUrl,
        gtadbCategories: ['story-mission', 'missions'],
      };
    },
    []
  );

  const handleLocateMissionOnMap = useCallback(
    (mission: StoryMissionSpec) => {
      setWorkspaceMode((cur) => (cur === 'split' ? 'split' : 'map'));
      setAllUiHidden(false);
      const targetLoc = resolveMissionLocation(mission);
      focusLocation(targetLoc, true);
    },
    [focusLocation, resolveMissionLocation]
  );

  const handleRouteToMissionOnMap = useCallback(
    (mission: StoryMissionSpec) => {
      setWorkspaceMode((cur) => (cur === 'split' ? 'split' : 'map'));
      const targetLoc = resolveMissionLocation(mission);
      handleRouteHere(targetLoc);
    },
    [handleRouteHere, resolveMissionLocation]
  );

  const handlePinCodexEntryOnMap = useCallback(
    (entry: CodexEntry) => {
      setWorkspaceMode('map');
      setAllUiHidden(false);
      const nameLower = entry.name.toLowerCase();
      const labelMatch = locations.find(
        (loc) =>
          loc.seed.gameLabel.toLowerCase() === nameLower ||
          loc.seed.gameLabel.toLowerCase().includes(nameLower)
      );
      if (labelMatch) {
        focusLocation(labelMatch, true);
        return;
      }
      if (entry.worldPoint) {
        let nearestLoc: ResolvedLocation | null = null;
        let nearestDist = Infinity;
        for (const loc of locations) {
          const wp = loc.worldPoint;
          if (!wp) continue;
          const d = Math.hypot(
            wp.x - entry.worldPoint.x,
            wp.y - entry.worldPoint.y
          );
          if (d < nearestDist) {
            nearestDist = d;
            nearestLoc = loc;
          }
        }
        if (nearestLoc && nearestDist <= 420) {
          focusLocation(nearestLoc, true);
          return;
        }
        setSelectedLocationId(null);
        setCamera((prev) =>
          clampCameraForMode(
            {
              ...prev,
              worldCenter: entry.worldPoint!,
              mapCenter: gtadbWorldToLegacyMapPoint(entry.worldPoint!),
              zoom: 16.0,
              tilt: 48,
              range: 760,
            },
            NATIVE_VIEW_MODE
          )
        );
        return;
      }
      const regionalMatch = locations.find(
        (loc) => loc.seed.regionId === entry.regionId
      );
      if (regionalMatch) {
        focusLocation(regionalMatch, false);
      } else {
        handleQuickJumpRegion(entry.regionId);
      }
    },
    [focusLocation, handleQuickJumpRegion, locations]
  );

  const handleSelectScopeSuggestion = useCallback(
    (suggestion: ScopeRedirectSuggestion) => {
      if (suggestion.workspaceMode) {
        setWorkspaceMode(suggestion.workspaceMode);
      }
      if (suggestion.sidebarTab) {
        setActiveTab(suggestion.sidebarTab);
        setAllUiHidden(false);
        setLeftDrawerOpen(true);
        if (!suggestion.workspaceMode) {
          setWorkspaceMode((cur) => (cur === 'guide' ? 'split' : cur));
        }
      }
      if (suggestion.searchQuery !== undefined) {
        setSearchText(suggestion.searchQuery);
      }
    },
    []
  );

  // Split divider pointer dragging (clamped 28%..72%)
  useEffect(() => {
    if (!isResizingSplit) return;

    const handlePointerMove = (e: PointerEvent) => {
      const container = splitContainerRef.current;
      if (!container) return;
      const rect = container.getBoundingClientRect();
      if (rect.width <= 0) return;
      const relX = (e.clientX - rect.left) / rect.width;
      const nextGuideRatio =
        splitPaneOrder === 'guide-left' ? relX : 1 - relX;
      setSplitGuideRatio(clampSplitRatio(nextGuideRatio));
    };

    const handlePointerUp = () => {
      setIsResizingSplit(false);
    };

    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerUp);
    window.addEventListener('pointercancel', handlePointerUp);
    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
      window.removeEventListener('pointercancel', handlePointerUp);
    };
  }, [isResizingSplit, splitPaneOrder]);

  const handleSetOriginFromLocation = useCallback((loc: ResolvedLocation) => {
    const startStop = toRouteStop(loc);
    setRouteStops((prev) => {
      const next = [...prev];
      next[0] = startStop;
      return next;
    });
    setActiveTab('routes');
    setAllUiHidden(false);
    setLeftDrawerOpen(true);
  }, []);

  const handleAddRouteStopFromLocation = useCallback(
    (loc: ResolvedLocation) => {
      const stop = toRouteStop(loc);
      setRouteStops((prev) => {
        const emptyIdx = prev.findIndex((s) => s === null);
        if (emptyIdx !== -1) {
          const next = [...prev];
          next[emptyIdx] = stop;
          return next;
        }
        return prev.length < 8 ? [...prev, stop] : prev;
      });
      setActiveTab('routes');
      setAllUiHidden(false);
      setLeftDrawerOpen(true);
    },
    []
  );

  const handleClearRoute = useCallback(() => {
    setRouteStops([null, null]);
    setRouteSummary(null);
    setRouteError(null);
    setIsRouting(false);
    setPickingStopIndex(null);
    if (mapPickMode === 'routeStop') {
      setMapPickMode('none');
    }
  }, [mapPickMode]);

  const handleApplyProfileImport = useCallback(
    (backup: ProfileBackupDocument) => {
      applyUserMapPreferences(backup.preferences);
      setChecklistProgress((prev) =>
        mergeChecklistProgress(prev, backup.checklistProgress)
      );
      if (backup.customWaypoints.length > 0) {
        mergeImportedLocations(backup.customWaypoints);
      }
    },
    [applyUserMapPreferences, mergeImportedLocations]
  );

  const handleResetPreferences = useCallback(() => {
    const defaults = createDefaultMapPreferences();
    defaults.startupTutorialSeen = true;
    applyUserMapPreferences(defaults);
  }, [applyUserMapPreferences]);

  const handleCaptureSnapshot = useCallback(
    async (customTitle?: string, customNote?: string) => {
      if (isCapturingSnapshot) return;
      setIsCapturingSnapshot(true);
      setCaptureStatus(null);
      try {
        const captured = await captureCurrentMapView({
          mapStageElement: mapStageRef.current,
          onBeforeCapture: () => captureFlushRef.current?.(),
          viewMode: NATIVE_VIEW_MODE,
          tileStyle,
          theme,
          camera,
          terrainFilters,
          locations: filteredLocations,
          discoveredIds: discoveredIdsSet,
          showDistrictZones,
          showTrafficLayer,
          routeStops,
          routeProfile,
          routeSummary,
        });

        const defaultTitle =
          selectedLocation?.seed.gameLabel ??
          (routeSummary
            ? `${routeSummary.originLabel} to ${routeSummary.destinationLabel}`
            : 'Leonida GTADB 3D View');

        const snapshot: SavedPlaceSnapshot = {
          id: `saved-place-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          title: (customTitle ?? '').trim() || defaultTitle,
          note: (customNote ?? '').trim(),
          createdAt: new Date().toISOString(),
          viewMode: NATIVE_VIEW_MODE,
          captureSource: captured.captureSource,
          camera: {
            ...camera,
            tileStyle,
            mapCenter: { ...camera.mapCenter },
            worldCenter: camera.worldCenter
              ? { ...camera.worldCenter }
              : undefined,
          },
          selectedLocationId,
          selectedLocationLabel: selectedLocation?.seed.gameLabel ?? null,
          width: captured.width,
          height: captured.height,
          imageDataUrl: captured.imageDataUrl,
          thumbnailDataUrl: captured.thumbnailDataUrl,
        };

        const updated = await savePlaceSnapshot(snapshot);
        setSavedPlaces(updated);
        setCaptureStatus(
          `Saved ${captured.width}×${captured.height} px snapshot to Saved Places.`
        );
        setActiveTab('saved');
        setAllUiHidden(false);
        setLeftDrawerOpen(true);
      } catch (err) {
        const message =
          err instanceof Error
            ? err.message
            : 'Unable to capture map screenshot.';
        setCaptureStatus(message);
      } finally {
        setIsCapturingSnapshot(false);
      }
    },
    [
      camera,
      discoveredIdsSet,
      filteredLocations,
      isCapturingSnapshot,
      routeProfile,
      routeStops,
      routeSummary,
      selectedLocation,
      selectedLocationId,
      showDistrictZones,
      showTrafficLayer,
      terrainFilters,
      theme,
      tileStyle,
    ]
  );

  const captureAndStoreLocationSnapshot = useCallback(
    async (
      loc: ResolvedLocation
    ): Promise<{ snapshot: SavedPlaceSnapshot; filename: string } | null> => {
      if (isCapturingSnapshot) return null;
      setIsCapturingSnapshot(true);
      try {
        const captured = await captureCurrentMapView({
          mapStageElement: mapStageRef.current,
          onBeforeCapture: () => captureFlushRef.current?.(),
          viewMode: NATIVE_VIEW_MODE,
          tileStyle,
          theme,
          camera,
          terrainFilters,
          locations: filteredLocations,
          discoveredIds: discoveredIdsSet,
          showDistrictZones,
          showTrafficLayer,
          routeStops,
          routeProfile,
          routeSummary,
        });

        const snapshot: SavedPlaceSnapshot = {
          id: `saved-place-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          title: loc.seed.gameLabel,
          note: `${loc.seed.gameDistrict} · ${loc.seed.regionName}`,
          createdAt: new Date().toISOString(),
          viewMode: NATIVE_VIEW_MODE,
          captureSource: captured.captureSource,
          camera: {
            ...camera,
            tileStyle,
            mapCenter: { ...camera.mapCenter },
            worldCenter: camera.worldCenter
              ? { ...camera.worldCenter }
              : undefined,
          },
          selectedLocationId: loc.seed.id,
          selectedLocationLabel: loc.seed.gameLabel,
          width: captured.width,
          height: captured.height,
          imageDataUrl: captured.imageDataUrl,
          thumbnailDataUrl: captured.thumbnailDataUrl,
        };

        const updated = await savePlaceSnapshot(snapshot);
        setSavedPlaces(updated);

        const slug =
          loc.seed.gameLabel.toLowerCase().replace(/[^a-z0-9]+/g, '-') ||
          'leonida-poi';
        return { snapshot, filename: `${slug}.png` };
      } catch {
        return null;
      } finally {
        setIsCapturingSnapshot(false);
      }
    },
    [
      camera,
      discoveredIdsSet,
      filteredLocations,
      isCapturingSnapshot,
      routeProfile,
      routeStops,
      routeSummary,
      showDistrictZones,
      showTrafficLayer,
      terrainFilters,
      theme,
      tileStyle,
    ]
  );

  const handleCaptureAndCopyLocationScreenshot = useCallback(
    async (
      loc: ResolvedLocation
    ): Promise<'copied' | 'downloaded' | 'failed'> => {
      const captured = await captureAndStoreLocationSnapshot(loc);
      if (!captured) return 'failed';
      return await copyImageDataUrlToClipboard(
        captured.snapshot.imageDataUrl,
        captured.filename
      );
    },
    [captureAndStoreLocationSnapshot]
  );

  const handleSaveLocationScreenshot = useCallback(
    async (loc: ResolvedLocation): Promise<boolean> => {
      const captured = await captureAndStoreLocationSnapshot(loc);
      if (!captured) return false;
      return await saveImageDataUrlToDisk(
        captured.snapshot.imageDataUrl,
        captured.filename
      );
    },
    [captureAndStoreLocationSnapshot]
  );

  const handleCaptureLocationShotForShare = useCallback(
    async (
      loc: ResolvedLocation
    ): Promise<{ imageDataUrl: string; filename: string } | null> => {
      const captured = await captureAndStoreLocationSnapshot(loc);
      if (!captured) return null;
      return {
        imageDataUrl: captured.snapshot.imageDataUrl,
        filename: captured.filename,
      };
    },
    [captureAndStoreLocationSnapshot]
  );

  const handleImportSnapshotFile = useCallback(
    async (file: File, customTitle?: string, customNote?: string) => {
      setIsCapturingSnapshot(true);
      setCaptureStatus(null);
      try {
        const dataUrl = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () =>
            typeof reader.result === 'string'
              ? resolve(reader.result)
              : reject(new Error('Could not read selected image file.'));
          reader.onerror = () =>
            reject(new Error('Could not read selected image file.'));
          reader.readAsDataURL(file);
        });

        const dims = await new Promise<{ width: number; height: number }>(
          (resolve, reject) => {
            const img = new Image();
            img.onload = () =>
              resolve({ width: img.naturalWidth, height: img.naturalHeight });
            img.onerror = () =>
              reject(new Error('Selected file is not a valid image.'));
            img.src = dataUrl;
          }
        );

        const thumbnailDataUrl = await createThumbnailDataUrl(dataUrl, 480);
        const cleanFileName = file.name.replace(/\.[^/.]+$/, '');
        const snapshot: SavedPlaceSnapshot = {
          id: `saved-place-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          title:
            (customTitle ?? '').trim() || cleanFileName || 'Imported Map View',
          note: (customNote ?? '').trim(),
          createdAt: new Date().toISOString(),
          viewMode: NATIVE_VIEW_MODE,
          captureSource: 'uploaded',
          camera: {
            ...camera,
            tileStyle,
            mapCenter: { ...camera.mapCenter },
            worldCenter: camera.worldCenter
              ? { ...camera.worldCenter }
              : undefined,
          },
          selectedLocationId,
          selectedLocationLabel: selectedLocation?.seed.gameLabel ?? null,
          width: dims.width,
          height: dims.height,
          imageDataUrl: dataUrl,
          thumbnailDataUrl,
        };

        const updated = await savePlaceSnapshot(snapshot);
        setSavedPlaces(updated);
        setCaptureStatus(
          `Imported ${dims.width}×${dims.height} px image to Saved Places.`
        );
      } catch (err) {
        setCaptureStatus(
          err instanceof Error ? err.message : 'Unable to import image.'
        );
      } finally {
        setIsCapturingSnapshot(false);
      }
    },
    [camera, selectedLocation, selectedLocationId, tileStyle]
  );

  const handleRestoreSavedPlaceView = useCallback(
    (snapshot: SavedPlaceSnapshot) => {
      if (snapshot.camera.tileStyle) {
        setTileStyle(snapshot.camera.tileStyle);
      }
      setCamera(clampCameraForMode(snapshot.camera, NATIVE_VIEW_MODE));
      setSelectedLocationId(snapshot.selectedLocationId);
    },
    []
  );

  const handleUpdateSavedPlaceMeta = useCallback(
    (id: string, patch: { title: string; note: string }) => {
      void updateSavedPlaceMeta(id, patch).then((updated) => {
        setSavedPlaces(updated);
        setInspectingSavedPlace((prev) =>
          prev && prev.id === id
            ? updated.find((item) => item.id === id) ?? prev
            : prev
        );
      });
    },
    []
  );

  const handleDeleteSavedPlace = useCallback((id: string) => {
    void deleteSavedPlace(id).then((remaining) => {
      setSavedPlaces(remaining);
      setInspectingSavedPlace((prev) => (prev && prev.id === id ? null : prev));
    });
  }, []);

  const handleConfirmAction = async () => {
    if (!confirmRequest) return;
    setIsConfirmBusy(true);
    try {
      await confirmRequest.onConfirm();
    } finally {
      setIsConfirmBusy(false);
      setConfirmRequest(null);
    }
  };

  const handleRadialWheelAction = useCallback(
    (action: RadialWheelActionId) => {
      switch (action) {
        case 'layers':
          setAllUiHidden(false);
          setLeftDrawerOpen((prev) => !prev);
          break;
        case 'camera':
          setAllUiHidden(false);
          setRightDrawerOpen((prev) => !prev);
          break;
        case 'snapshot':
          void handleCaptureSnapshot();
          break;
        case 'hide-ui':
          setAllUiHidden((prev) => !prev);
          break;
        case 'focus':
          setFocusClarityMode((prev) => !prev);
          break;
        case 'reset-north':
          setCamera((prev) =>
            clampCameraForMode({ ...prev, heading: 0 }, NATIVE_VIEW_MODE)
          );
          break;
      }
    },
    [handleCaptureSnapshot]
  );

  const handleRegisterCaptureFlush = useCallback((fn: (() => void) | null) => {
    captureFlushRef.current = fn;
  }, []);

  const handleRegisterClearGpuCache = useCallback(
    (fn: (() => { tiles: number; meshes: number }) | null) => {
      clearGpuCacheRef.current = fn;
    },
    []
  );

  const handleRegisterGpuTelemetry = useCallback(
    (fn: (() => GpuTelemetrySnapshot) | null) => {
      gpuTelemetryRef.current = fn;
    },
    []
  );

  const getGpuTelemetrySnapshot = useCallback(
    () => gpuTelemetryRef.current?.() ?? null,
    []
  );

  const handleTogglePowerSaverMode = useCallback(() => {
    setPowerSaverMode((prev) => !prev);
  }, []);

  const handleRerunAutoSnap = useCallback(() => {
    setRecalibrationNonce((n) => n + 1);
  }, []);

  const handleResetCurrentStyleCalibration = useCallback(() => {
    setMapCalibration((prev) => ({
      ...prev,
      byTileStyle: {
        ...prev.byTileStyle,
        [tileStyle]: createDefaultStyleCalibrationProfile(),
      },
    }));
  }, [tileStyle]);

  const handleFreeUpCache = useCallback(async (): Promise<ClearCacheResult> => {
    return clearNonEssentialCaches({
      onClearGpuCaches: () =>
        clearGpuCacheRef.current?.() ?? { tiles: 0, meshes: 0 },
    });
  }, []);

  const pickBannerLabel =
    mapPickMode === 'waypoint'
      ? 'Click anywhere on the Leonida map to drop your custom waypoint pin'
      : pickingStopIndex !== null
        ? `Click anywhere on the map to set route stop ${String.fromCharCode(65 + Math.min(25, pickingStopIndex))}`
        : 'Click anywhere on the map to pick a location';

  const { showGuidePane, showMapPane, showCodexPane, isSplit } =
    resolveWorkspaceVisibility(workspaceMode);
  const splitBasis = computeSplitBasisPercentages(
    splitGuideRatio,
    splitPaneOrder
  );
  const activeGuideMissionTitle = useMemo(
    () =>
      reconciledMissions.find((m) => m.id === selectedGuideMissionId)?.title ??
      null,
    [reconciledMissions, selectedGuideMissionId]
  );

  return (
    <div className="relative h-screen w-screen overflow-hidden bg-[#FAF0F8] dark:bg-[#160922] text-[#3B0F4C] dark:text-[#FDF4FF]">
      <TopBar
        workspaceMode={workspaceMode}
        onChangeWorkspaceMode={setWorkspaceMode}
        theme={theme}
        onToggleTheme={onToggleTheme}
        showMinimap={showMinimap}
        onToggleMinimap={handleToggleMinimap}
        onQuickJumpRegion={handleQuickJumpRegion}
        googleProfile={googleProfile}
        onOpenProfileDrawer={handleOpenProfileDrawer}
        chatOpen={chatOpen}
        onToggleChat={() => setChatOpen((v) => !v)}
      />

      <main className="w-full h-full relative overflow-hidden flex flex-col bg-[#FAF0F8] dark:bg-[#160921]">
        {/* Slim Split-Screen Control Bar (Ratio Presets, Swap Panes, Expand Map / Guide) */}
        {isSplit && (
          <div
            data-testid="split-workspace-toolbar"
            className="shrink-0 pt-[102px] md:pt-14 px-3.5 md:px-5 pb-2 border-b border-[#A21CAF]/18 dark:border-[#F472B6]/22 bg-[#FAF0F8] dark:bg-[#160921] flex flex-wrap items-center justify-between gap-2 z-20"
          >
            <div className="flex items-center gap-2 min-w-0">
              <Columns2
                className="w-4 h-4 text-[#BE185D] dark:text-[#F472B6] shrink-0"
                aria-hidden="true"
              />
              <span className="font-display text-sm font-bold tracking-wide text-[#3B0F4C] dark:text-[#FDF4FF] truncate">
                Split Workspace · Strategy Guide + 3D Leonida Map
              </span>
              <span className="hidden sm:inline text-[11px] font-mono-tabular text-[#6D2869] dark:text-[#E9D5FF]/80">
                ({Math.round(splitBasis.guidePercent)}% /{' '}
                {Math.round(splitBasis.mapPercent)}%)
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-1.5 shrink-0">
              <div
                role="group"
                aria-label="Split width presets"
                className="hidden md:inline-flex items-center gap-0.5 p-0.5 vice-segmented-track rounded-lg"
              >
                {SPLIT_RATIO_PRESETS.map((preset) => {
                  const active = Math.abs(splitGuideRatio - preset.ratio) < 0.025;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      data-testid={`split-preset-${preset.id}`}
                      onClick={() => setSplitGuideRatio(preset.ratio)}
                      aria-pressed={active}
                      className={`min-h-7 px-2 py-0.5 text-[11px] font-semibold font-mono-tabular rounded-md cursor-pointer transition-colors ${
                        active
                          ? 'vice-cta-primary'
                          : 'text-[#5B216E] dark:text-[#E9D5FF] hover:text-[#3B0F4C] dark:hover:text-white'
                      }`}
                    >
                      {preset.label}
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                data-testid="split-swap-panes-btn"
                onClick={() =>
                  setSplitPaneOrder((prev) =>
                    prev === 'guide-left' ? 'map-left' : 'guide-left'
                  )
                }
                title="Swap Guide and Map sides"
                className="vice-dock-pill inline-flex items-center gap-1.5 min-h-8 px-2.5 py-1 rounded-lg text-[11px] font-semibold cursor-pointer whitespace-nowrap"
              >
                <ArrowLeftRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Swap Panes</span>
              </button>

              <button
                type="button"
                data-testid="split-expand-guide-btn"
                onClick={() => setWorkspaceMode('guide')}
                className="vice-dock-pill inline-flex items-center gap-1 min-h-8 px-2.5 py-1 rounded-lg text-[11px] font-semibold cursor-pointer whitespace-nowrap"
              >
                <BookOpen className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span className="hidden sm:inline">Expand Guide</span>
              </button>

              <button
                type="button"
                data-testid="split-expand-map-btn"
                onClick={() => setWorkspaceMode('map')}
                className="vice-cta-primary inline-flex items-center gap-1 min-h-8 px-2.5 py-1 rounded-lg text-[11px] font-semibold cursor-pointer whitespace-nowrap"
              >
                <MapIcon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span className="hidden sm:inline">Expand Map</span>
              </button>
            </div>
          </div>
        )}

        {/* Unified Single / Split Container (Map stage remains mounted continuously to preserve WebGL context) */}
        <div
          ref={splitContainerRef}
          style={
            isSplit
              ? ({
                  '--split-guide': `${splitBasis.guidePercent}%`,
                  '--split-map': `${splitBasis.mapPercent}%`,
                } as React.CSSProperties)
              : undefined
          }
          className={
            isSplit
              ? `flex-1 min-h-0 w-full flex flex-col md:flex-row overflow-hidden ${
                  isResizingSplit ? 'select-none' : ''
                }`
              : 'flex-1 min-h-0 w-full h-full relative overflow-hidden'
          }
        >
          {/* Strategy Guide Pane */}
          {showGuidePane && (
            <div
              data-testid="split-guide-pane"
              className={
                isSplit
                  ? `min-w-0 min-h-0 h-[46%] md:h-full md:basis-[var(--split-guide)] md:grow-0 md:shrink-0 overflow-hidden ${
                      splitPaneOrder === 'guide-left'
                        ? 'md:order-1'
                        : 'md:order-3'
                    }`
                  : 'w-full h-full overflow-hidden'
              }
            >
              <StrategyGuideView
                activeChapter={activeChapter}
                onChangeActiveChapter={setActiveChapter}
                chapterScope={chapterScope}
                onChangeChapterScope={setChapterScope}
                missions={reconciledMissions}
                missionProgress={missionProgress}
                selectedMissionId={selectedGuideMissionId}
                onSelectMissionId={setSelectedGuideMissionId}
                onToggleMissionComplete={handleToggleMissionComplete}
                onToggleMissionObjective={handleToggleMissionObjective}
                onSwitchToMap={() => setWorkspaceMode('map')}
                onSwitchToSplit={() => setWorkspaceMode('split')}
                isSplitPane={isSplit}
                onLocateMissionOnMap={handleLocateMissionOnMap}
                onRouteToMissionOnMap={handleRouteToMissionOnMap}
                onSelectScopeSuggestion={handleSelectScopeSuggestion}
                wikigtaviStatus={wikigtaviStatus}
                onRefreshWikigtavi={() => void refreshCatalog(true)}
                codexEntries={codexEntries}
                codexCheckedSet={codexCheckedSet}
                onToggleCodexEntry={handleToggleCodexEntry}
                onPinCodexEntryOnMap={handlePinCodexEntryOnMap}
                onOpenCodexEntry={handleOpenCodexFromGuide}
                onOpenFullCodex={() => setWorkspaceMode('codex')}
                missionJumpNonce={guideMissionJumpNonce}
              />
            </div>
          )}

          {/* Leonida Codex 12-Database Encyclopedia Workspace */}
          {showCodexPane && (
            <div className="w-full h-full overflow-hidden">
              <LeonidaCodexView
                entries={codexEntries}
                checkedSet={codexCheckedSet}
                appliedPatches={codexPatches}
                activeCategory={activeCodexCategory}
                onChangeActiveCategory={setActiveCodexCategory}
                selectedEntryId={selectedCodexEntryId}
                onSelectEntryId={setSelectedCodexEntryId}
                onToggleChecked={handleToggleCodexEntry}
                onApplyPatchCandidate={handleApplyCodexPatch}
                onApplyAllPatchCandidates={handleApplyAllCodexPatches}
                onRevertEntryPatch={handleRevertCodexPatch}
                onPinEntryOnMap={handlePinCodexEntryOnMap}
                onOpenMissionInGuide={handleOpenMissionInGuide}
                onSwitchToMap={() => setWorkspaceMode('map')}
              />
            </div>
          )}

          {/* Draggable & Keyboard-Accessible Split Divider */}
          {isSplit && (
            <div
              role="separator"
              tabIndex={0}
              aria-orientation="vertical"
              aria-label="Resize Strategy Guide and 3D Map panes"
              aria-valuemin={Math.round(MIN_SPLIT_RATIO * 100)}
              aria-valuemax={Math.round(MAX_SPLIT_RATIO * 100)}
              aria-valuenow={Math.round(splitGuideRatio * 100)}
              data-testid="split-workspace-divider"
              onPointerDown={(e) => {
                e.preventDefault();
                setIsResizingSplit(true);
              }}
              onKeyDown={(e) => {
                const stepped = stepSplitRatioByKey(
                  splitGuideRatio,
                  e.key,
                  splitPaneOrder
                );
                if (stepped !== null) {
                  e.preventDefault();
                  setSplitGuideRatio(stepped);
                }
              }}
              className={`hidden md:flex md:order-2 w-2.5 h-full shrink-0 cursor-col-resize items-center justify-center border-x border-[#A21CAF]/20 dark:border-[#F472B6]/24 transition-colors focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-[#BE185D] dark:focus-visible:outline-[#F472B6] ${
                isResizingSplit
                  ? 'bg-[#BE185D]/25 dark:bg-[#F472B6]/28'
                  : 'bg-[#F6E3F4]/90 dark:bg-[#220B36]/90 hover:bg-[#BE185D]/15 dark:hover:bg-[#F472B6]/20'
              }`}
            >
              <GripVertical
                className="w-3.5 h-3.5 text-[#86198F] dark:text-[#F472B6]"
                aria-hidden="true"
              />
            </div>
          )}

          {/* 100% Full-Bleed Real GTADB 3D State of Leonida Map Stage (kept mounted to preserve WebGL state) */}
          <div
            ref={mapStageRef}
            data-testid="split-map-pane"
            className={
              showMapPane
                ? isSplit
                  ? `min-w-0 min-h-0 flex-1 h-[54%] md:h-full md:basis-[var(--split-map)] md:grow-0 md:shrink-0 relative overflow-hidden bg-[#14081E] ${
                      splitPaneOrder === 'guide-left'
                        ? 'md:order-3'
                        : 'md:order-1'
                    }`
                  : 'w-full h-full relative bg-[#14081E]'
                : 'hidden'
            }
          >
            {mapPickMode !== 'none' && (
              <div
                role="status"
                className={`absolute ${
                  isSplit ? 'top-3' : 'top-[106px] md:top-[62px]'
                } left-1/2 -translate-x-1/2 z-30 flex items-center gap-2.5 px-3.5 py-2 rounded-full vice-floating-pill vice-popover-pop-down text-white text-xs font-medium max-w-[calc(100%-2rem)]`}
              >
                <Crosshair
                  className="w-4 h-4 text-[#F472B6] shrink-0"
                  aria-hidden="true"
                />
                <span className="truncate">{pickBannerLabel}</span>
                <button
                  type="button"
                  onClick={() => {
                    setMapPickMode('none');
                    setPickingStopIndex(null);
                  }}
                  aria-label="Cancel map selection"
                  className="min-w-7 min-h-7 flex items-center justify-center rounded-full hover:bg-white/15 cursor-pointer shrink-0"
                >
                  <X className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </div>
            )}

            <Gtadb3DMapCanvas
              theme={theme}
              tileStyle={tileStyle}
              camera={camera}
              onCameraChange={setCamera}
              terrainFilters={terrainFilters}
              markerMode={markerMode}
              onChangeMarkerMode={setMarkerMode}
              focusClarityMode={focusClarityMode}
              elevationGrid={elevationGrid}
              wireframeData={wireframeData}
              sections={sections}
              locations={filteredLocations}
              searchText={searchText}
              selectedLocationId={selectedLocationId}
              highlightedLocationId={highlightedLocationId}
              discoveredIds={discoveredIdsSet}
              onSelectLocation={handleSelectPoiFromMap}
              showDistrictZones={showDistrictZones}
              mapPickMode={mapPickMode}
              onMapPickPosition={handleMapPickPosition}
              pendingWaypointWorldPoint={pendingWaypointWorldPoint}
              routeStops={routeStops}
              routeProfile={routeProfile}
              routeSummary={routeSummary}
              mapCalibration={mapCalibration}
              legendOverrides={legendOverrides}
              showShipwrecks={activeSubCategories.shipwreck !== false}
              registerCaptureFlush={handleRegisterCaptureFlush}
              registerClearGpuCache={handleRegisterClearGpuCache}
              registerGpuTelemetry={handleRegisterGpuTelemetry}
              powerSaverMode={powerSaverMode}
              isMapVisible={showMapPane}
              onMinimapTelemetry={handleMinimapTelemetry}
            />

          {/* Toggleable Simplified Leonida Map Legend */}
          <MapComicLegend
            theme={theme}
            zoom={camera.zoom}
            effectiveVisibility={effectiveLegendVisibility}
            legendOverrides={legendOverrides}
            onToggleLegendLayer={handleToggleLegendLayer}
            onResetLegendOverrides={handleResetLegendOverrides}
            onJumpZoomPreset={handleJumpZoomPreset}
            comicBookStyle={terrainFilters.comicBookStyle === true}
            onToggleComicBookStyle={handleToggleComicBookStyle}
            onZoomToFit={handleZoomToFit}
            fitPoiCount={fitPoiTargets.length}
            allUiHidden={allUiHidden}
            leftDrawerOpen={leftDrawerOpen}
            popoutDockMode={popoutDockMode}
            compactTopOffset={isSplit}
            minimapOpen={showMinimap}
          />

          {/* Interactive 2D/3D Map View, 3D Building Models, Tilt & Rotation Panel */}
          <MapPerspectivePanel
            camera={camera}
            tileStyle={tileStyle}
            onChangeTileStyle={setTileStyle}
            onChangeCamera={handleCameraPatch}
            onFocus3DSkyline={handleFocus3DSkyline}
            terrainFilters={terrainFilters}
            effectiveBuildingsVisible={effectiveLegendVisibility.buildings}
            legendBuildingsOverride={legendOverrides.buildings}
            onToggle3DBuildingModels={handleToggle3DBuildingModels}
            onToggleElevationRelief={handleToggleElevationRelief}
            wireframeObjectCount={wireframeData?.objectCount ?? 0}
            allUiHidden={allUiHidden}
            rightDrawerOpen={rightDrawerOpen}
            hasSelectedLocation={Boolean(selectedLocation)}
            popoutDockMode={popoutDockMode}
            compactTopOffset={isSplit}
          />

          {/* Interactive Toggleable Bottom-Left Minimap */}
          <GtadbMinimap
            isOpen={showMinimap}
            onToggleOpen={handleToggleMinimap}
            allUiHidden={allUiHidden}
            leftDrawerOpen={leftDrawerOpen}
            popoutDockMode={popoutDockMode}
            popoutDrawerOpen={popoutDrawerOpen}
            wheelCorner={wheelCorner}
            theme={theme}
            tileStyle={tileStyle}
            camera={camera}
            telemetryChannel={minimapTelemetryChannel}
            sections={sections}
            selectedLocation={selectedLocation}
            routeProfile={routeProfile}
            routeSummary={routeSummary}
            mapCalibration={mapCalibration}
            onNavigateWorld={handleMinimapNavigate}
            compactSplitLayout={isSplit}
          />

          {/* Selected Location POI Popup & Inspector */}
          {selectedLocation && !allUiHidden && (
            <LocationInspector
              location={selectedLocation}
              elevationGrid={elevationGrid}
              theme={theme}
              isOrigin={routeStops[0]?.id === selectedLocation.seed.id}
              isDiscovered={discoveredIdsSet.has(selectedLocation.seed.id)}
              triviaAnswer={
                checklistProgress.answeredTrivia[selectedLocation.seed.id]
              }
              onToggleDiscovered={handleToggleDiscovered}
              onAnswerTrivia={handleAnswerTrivia}
              onClose={() => setSelectedLocationId(null)}
              onRouteHere={handleRouteHere}
              onSetOrigin={handleSetOriginFromLocation}
              onAddRouteStop={handleAddRouteStopFromLocation}
              onFocus3D={(loc) => focusLocation(loc, true)}
              onHideLocation={handleHideLocation}
              customYoutubeUrl={customYoutubeLinks[selectedLocation.seed.id]}
              onSaveCustomYoutubeUrl={handleSaveCustomYoutubeUrl}
              onCaptureAndCopyScreenshot={handleCaptureAndCopyLocationScreenshot}
              onSaveLocationScreenshot={handleSaveLocationScreenshot}
              onCaptureLocationShotForShare={handleCaptureLocationShotForShare}
              isCapturingSnapshot={isCapturingSnapshot}
              rightDrawerOpen={rightDrawerOpen}
              compactTopOffset={isSplit}
              missions={reconciledMissions}
              onOpenMissionInGuide={handleOpenMissionInGuide}
              onInspectLeonidaSector={handleInspectLeonidaSector}
            />
          )}

          {/* Left Slide Drawer: Layers, Routes, Saved & Profile (Opened via Corner Wheel) */}
          <EdgeDrawer
            side="left"
            isOpen={leftDrawerOpen}
            hiddenAll={allUiHidden}
            compactTopOffset={isSplit}
            tutorialTargetId={
              leftDrawerOpen && activeTab === 'routes'
                ? 'routes-panel-target'
                : undefined
            }
            title="Layers, Routes & Profile"
            handleIcon={<Layers className="w-4 h-4" aria-hidden="true" />}
            onOpenChange={setLeftDrawerOpen}
          >
            <SidebarPanel
              activeTab={activeTab}
              onChangeTab={setActiveTab}
              theme={theme}
              viewMode={NATIVE_VIEW_MODE}
              getCameraSnapshot={getCameraSnapshot}
              showDistrictZones={showDistrictZones}
              showTrafficLayer={showTrafficLayer}
              terrainFilters={terrainFilters}
              onToggle3DWireframes={handleToggle3DWireframes}
              onToggleElevationRelief={handleToggleElevationRelief}
              onToggleUltraLand={handleToggleUltraLand}
              onToggleUltraWater={handleToggleUltraWater}
              searchText={searchText}
              onSearchTextChange={setSearchText}
              activeLayers={activeLayers}
              onToggleLayer={handleToggleLayer}
              onSetAllLayers={handleSetAllLayers}
              layerCounts={layerCounts}
              activeSubCategories={activeSubCategories}
              subCategoryCounts={subCategoryCounts}
              onToggleSubCategory={handleToggleSubCategory}
              onToggleCategoryGroup={handleToggleCategoryGroup}
              onApplySubCategoryPreset={handleApplySubCategoryPreset}
              allLocations={locations}
              chapterAvailableLocations={chapterAvailableLocations}
              filteredLocations={filteredLocations}
              activeChapter={activeChapter}
              onChangeActiveChapter={setActiveChapter}
              chapterScope={chapterScope}
              onChangeChapterScope={setChapterScope}
              hideDiscovered={hideDiscovered}
              onToggleHideDiscovered={handleToggleHideDiscovered}
              focusClarityMode={focusClarityMode}
              onToggleFocusClarityMode={handleToggleFocusClarityMode}
              hiddenLocations={hiddenLocations}
              onHideLocation={handleHideLocation}
              onRestoreLocation={handleRestoreLocation}
              onRestoreAllHidden={handleRestoreAllHidden}
              visibilitySummary={visibilitySummary}
              sections={sections}
              onSelectSection={handleSelectSection}
              selectedLocationId={selectedLocationId}
              highlightedLocationId={highlightedLocationId}
              onHighlightLocation={setHighlightedLocationId}
              discoveredIds={discoveredIdsSet}
              checklistProgress={checklistProgress}
              checklistStats={checklistStats}
              onSelectLocation={(loc) => focusLocation(loc, false)}
              onZoomToFit={handleZoomToFit}
              isLoadingPlaces={isLoadingPlaces}
              placesError={placesError}
              dataSourceLabel={dataSourceLabel}
              onRetryLoad={retryLoad}
              mapPickMode={mapPickMode}
              onChangeMapPickMode={setMapPickMode}
              pendingWaypointMapPoint={pendingWaypointMapPoint}
              pendingWaypointWorldPoint={pendingWaypointWorldPoint}
              onClearPendingWaypoint={() => {
                setPendingWaypointMapPoint(null);
                setPendingWaypointWorldPoint(null);
              }}
              onCreateCustomWaypoint={handleCreateCustomWaypoint}
              routeStops={routeStops}
              onUpdateStop={handleUpdateStop}
              onAddStop={handleAddStop}
              onRemoveStop={handleRemoveStop}
              onReverseStops={handleReverseStops}
              onMoveStop={handleMoveStop}
              onSetSampleRoute={setRouteStops}
              pickingStopIndex={pickingStopIndex}
              onTogglePickStopOnMap={handleTogglePickStopOnMap}
              routeProfile={routeProfile}
              onChangeRouteProfile={setRouteProfile}
              durationMode={durationMode}
              onChangeDurationMode={setDurationMode}
              distanceUnit={distanceUnit}
              onChangeDistanceUnit={setDistanceUnit}
              routeSummary={routeSummary}
              isRouting={isRouting}
              routeError={routeError}
              onClearRoute={handleClearRoute}
              savedRoutes={savedRoutes}
              onSaveRoute={handleSaveCurrentRoute}
              onLoadSavedRoute={handleLoadSavedRoute}
              onDeleteSavedRoute={handleDeleteSavedRoute}
              onImportSavedRoutes={handleImportSavedRoutes}
              googleProfile={googleProfile}
              profilePreferences={profilePreferences}
              localPresetUpdatedAt={localPresetUpdatedAt}
              onSaveLocalPreset={handleSaveLocalPresetNow}
              onRestoreLocalPreset={handleRestoreLocalPreset}
              onResetLocalPreset={handleResetLocalPreset}
              tutorialLearnedCount={tutorialProgress.completedStepIds.length}
              tutorialTotalCount={TUTORIAL_FEATURE_STEPS.length}
              onApplyProfileImport={handleApplyProfileImport}
              onResetPreferences={handleResetPreferences}
              onOpenTutorial={handleOpenTutorial}
              onRequestConfirm={setConfirmRequest}
              savedPlaces={savedPlaces}
              selectedLocationLabel={selectedLocation?.seed.gameLabel ?? null}
              isCapturingSnapshot={isCapturingSnapshot}
              captureStatus={captureStatus}
              onCaptureSnapshot={handleCaptureSnapshot}
              onImportSnapshotFile={handleImportSnapshotFile}
              onInspectSavedPlace={setInspectingSavedPlace}
              onRestoreSavedPlaceView={handleRestoreSavedPlaceView}
              onDeleteSavedPlace={handleDeleteSavedPlace}
              onSelectScopeSuggestion={handleSelectScopeSuggestion}
              elevationGrid={elevationGrid}
              focusedEnrichmentQuery={focusedEnrichmentQuery}
              onQuickJumpRegion={handleQuickJumpRegion}
              onAddRouteStopFromLocation={handleAddRouteStopFromLocation}
              onFocusLocation3D={(loc) => focusLocation(loc, true)}
            />
          </EdgeDrawer>

          {/* Right Slide Drawer: Mission Tracker, Camera & Shipwreck Gallery */}
          <EdgeDrawer
            side="right"
            isOpen={rightDrawerOpen}
            hiddenAll={allUiHidden}
            compactTopOffset={isSplit}
            tutorialTargetId={
              rightDrawerOpen && rightDrawerTab === 'missions'
                ? 'mission-tracker-target'
                : undefined
            }
            title={
              rightDrawerTab === 'missions'
                ? 'Mission Tracker'
                : rightDrawerTab === 'shipwrecks'
                  ? 'Shipwreck Gallery'
                  : 'Camera & Guide'
            }
            handleIcon={
              rightDrawerTab === 'missions' ? (
                <ListChecks className="w-4 h-4" aria-hidden="true" />
              ) : rightDrawerTab === 'shipwrecks' ? (
                <Anchor className="w-4 h-4" aria-hidden="true" />
              ) : (
                <SlidersHorizontal className="w-4 h-4" aria-hidden="true" />
              )
            }
            onOpenChange={setRightDrawerOpen}
          >
            <RightGuidePanel
              activeTab={rightDrawerTab}
              onChangeTab={setRightDrawerTab}
              theme={theme}
              selectedLocationId={selectedLocationId}
              discoveredIds={discoveredIdsSet}
              onFlyToShipwreck={handleFlyToShipwreck}
              onRouteToShipwreck={handleRouteToShipwreck}
              chapterScope={chapterScope}
              onChangeChapterScope={setChapterScope}
              missions={reconciledMissions}
              missionProgress={missionProgress}
              onToggleMissionComplete={handleToggleMissionComplete}
              onToggleMissionObjective={handleToggleMissionObjective}
              onOpenMissionInGuide={handleOpenMissionInGuide}
              onLocateMissionOnMap={handleLocateMissionOnMap}
              camera={camera}
              tileStyle={tileStyle}
              onChangeTileStyle={setTileStyle}
              onChangeCamera={handleCameraPatch}
              terrainFilters={terrainFilters}
              markerMode={markerMode}
              onChangeMarkerMode={setMarkerMode}
              focusClarityMode={focusClarityMode}
              onToggleFocusClarityMode={handleToggleFocusClarityMode}
              activeChapter={activeChapter}
              onChangeActiveChapter={setActiveChapter}
              onToggleUltraLand={handleToggleUltraLand}
              onToggleUltraWater={handleToggleUltraWater}
              onToggle3DWireframes={handleToggle3DWireframes}
              onToggleElevationRelief={handleToggleElevationRelief}
              onToggleComicBookStyle={handleToggleComicBookStyle}
              wireframeObjectCount={wireframeData?.objectCount ?? 0}
              showDistrictZones={showDistrictZones}
              onToggleDistrictZones={() => setShowDistrictZones((v) => !v)}
              onFocus3DSkyline={handleFocus3DSkyline}
              popoutDockMode={popoutDockMode}
              onChangePopoutDockMode={setPopoutDockMode}
              wheelCorner={wheelCorner}
              onChangeWheelCorner={setWheelCorner}
              mapCalibration={mapCalibration}
              recalibrationReport={autoSnapResult.report}
              syncSummary={recurringSyncSummary}
              isSyncing={isResyncing}
              onChangeMapCalibration={setMapCalibration}
              onRerunAutoSnap={handleRerunAutoSnap}
              onResyncAll={() => void runFullResync(true)}
              onResetCurrentStyleCalibration={handleResetCurrentStyleCalibration}
              onFreeUpCache={handleFreeUpCache}
              onOpenTutorial={handleOpenTutorial}
              onOpenDiagnostics={() => setDiagnosticsOpen(true)}
            />
          </EdgeDrawer>

          {/* Dockable Pop-Out Menu (Bottom/Top Sideways Pinkish-Purple Pill Drawer or Classic Corner Radial) */}
          <CornerRadialWheel
            dockMode={popoutDockMode}
            onChangeDockMode={setPopoutDockMode}
            corner={wheelCorner}
            leftDrawerOpen={leftDrawerOpen}
            rightDrawerOpen={rightDrawerOpen}
            allUiHidden={allUiHidden}
            focusClarityMode={focusClarityMode}
            isCapturing={isCapturingSnapshot}
            headingDeg={camera.heading}
            onAction={handleRadialWheelAction}
            onOpenChange={setPopoutDrawerOpen}
            compactTopOffset={isSplit}
          />
          </div>
        </div>
      </main>

      <TacticalChatDrawer
        isOpen={chatOpen}
        onClose={() => setChatOpen(false)}
        user={googleProfile.user}
        getIdToken={googleProfile.getIdToken}
        workspaceMode={workspaceMode}
        activeChapter={activeChapter}
        selectedLocationLabel={selectedLocation?.seed.gameLabel ?? null}
        selectedDistrict={selectedLocation?.seed.gameDistrict ?? null}
        activeMissionTitle={activeGuideMissionTitle}
        onSelectSuggestion={(sug) => {
          handleSelectScopeSuggestion(sug);
          setChatOpen(false);
        }}
      />

      <SpotlightTutorialPopup
        isOpen={tutorialOpen}
        steps={tutorialActiveSteps}
        stepIndex={tutorialStepIndex}
        completedStepIds={tutorialProgress.completedStepIds}
        remainingStepsCount={
          selectRemainingTutorialSteps(tutorialProgress, tutorialActiveSteps)
            .length
        }
        onAdvanceStep={handleAdvanceTutorialStep}
        onDoneForNow={handleDoneForNowTutorial}
        onKeepLearning={handleKeepLearningTutorial}
        onSkip={handleSkipTutorial}
      />

      <SavedPlaceModal
        snapshot={inspectingSavedPlace}
        onClose={() => setInspectingSavedPlace(null)}
        onUpdateMeta={handleUpdateSavedPlaceMeta}
        onRestoreView={handleRestoreSavedPlaceView}
        onDelete={handleDeleteSavedPlace}
      />

      <ConfirmDialog
        request={confirmRequest}
        isBusy={isConfirmBusy}
        onCancel={() => setConfirmRequest(null)}
        onConfirm={() => void handleConfirmAction()}
      />

      <SystemDiagnosticsModal
        isOpen={diagnosticsOpen}
        onClose={() => setDiagnosticsOpen(false)}
        theme={theme}
        workspaceMode={workspaceMode}
        tileStyle={tileStyle}
        powerSaverMode={powerSaverMode}
        onTogglePowerSaverMode={handleTogglePowerSaverMode}
        getGpuTelemetry={getGpuTelemetrySnapshot}
        onFreeUpCache={handleFreeUpCache}
      />

      <OfflineIndicator />
    </div>
  );
}

export default function App() {
  const [theme, setTheme] = useState<ThemeMode>(
    () => loadLocalWorkspacePreset(INITIAL_CAMERA)?.preferences.theme ?? 'dark'
  );

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    const themeMeta = document.querySelector<HTMLMetaElement>(
      'meta[name="theme-color"]'
    );
    if (themeMeta) {
      themeMeta.content = theme === 'dark' ? '#160921' : '#FAF0F8';
    }
  }, [theme]);

  useEffect(() => {
    const tvActive = loadTvCouchMode();
    applyTvCouchModeClass(tvActive);
    if (tvActive) {
      saveTvCouchMode(true);
    }
  }, []);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => (prev === 'light' ? 'dark' : 'light'));
  }, []);

  return (
    <IFruitMapsWorkspace
      theme={theme}
      onToggleTheme={toggleTheme}
      onSetTheme={setTheme}
    />
  );
}
