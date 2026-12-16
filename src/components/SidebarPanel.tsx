import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  Bookmark,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Compass,
  Crosshair,
  ExternalLink,
  EyeOff,
  Focus,
  LogOut,
  MapPin,
  Maximize2,
  Plus,
  RefreshCw,
  RotateCcw,
  Route,
  Search,
  SlidersHorizontal,
  User,
  X,
} from 'lucide-react';
import { LEONIDA_LAYERS } from '../data/leonidaLayers';
import {
  POI_CATEGORY_GROUPS,
  POI_SUBCATEGORIES,
  POI_SUBCATEGORIES_BY_GROUP,
} from '../data/poiCatalogSpec';
import type { GoogleProfileState } from '../hooks/useGoogleProfile';
import type {
  CameraState,
  ChapterFilterScope,
  ChapterFilterValue,
  ChecklistProgress,
  ConfirmActionRequest,
  DistanceUnit,
  DurationMode,
  GtadbSection,
  GtadbWorldPoint,
  LayerId,
  LeonidaRegionId,
  MapCoord2D,
  MapPickMode,
  MapViewMode,
  PoiFilterPreset,
  PoiGroupId,
  ProfileBackupDocument,
  ResolvedLocation,
  RouteProfile,
  RouteStop,
  RouteSummary,
  SavedPlaceSnapshot,
  SavedRoutePreset,
  SidebarTab,
  TerrainFilters,
  ThemeMode,
  UserMapPreferences,
} from '../types/map';
import {
  type ElevationGrid,
  formatGtadbMeters,
  GTADB_DEFAULT_WORLD_CENTER,
} from '../utils/gtadbGeo';
import {
  type ChecklistStats,
  resolvePoiChapter,
  STORY_CHAPTERS,
  type VisibilityFilterSummary,
} from '../utils/mapLogic';
import {
  evaluateGta6Scope,
  type ScopeRedirectSuggestion,
} from '../utils/gta6ScopeGuard';
import { GoogleMark } from './GoogleSignInButton';
import { LeonidaLookupPanel } from './LeonidaLookupPanel';
import { ProfilePanel } from './ProfilePanel';
import { RoutesPanel } from './RoutesPanel';
import { SavedPlacesPanel } from './SavedPlacesPanel';
import { ScopeRedirectBanner } from './ScopeRedirectBanner';
import { WIKIGTAVI_LOCATIONS_URL } from '../utils/wikigtaviSource';

interface SidebarPanelProps {
  activeTab: SidebarTab;
  onChangeTab: (tab: SidebarTab) => void;
  theme: ThemeMode;
  viewMode: MapViewMode;
  getCameraSnapshot: () => CameraState;
  showDistrictZones: boolean;
  showTrafficLayer: boolean;
  terrainFilters: TerrainFilters;
  onToggle3DWireframes: () => void;
  onToggleElevationRelief: () => void;
  onToggleUltraLand: () => void;
  onToggleUltraWater: () => void;
  searchText: string;
  onSearchTextChange: (value: string) => void;
  activeLayers: Record<LayerId, boolean>;
  onToggleLayer: (layerId: LayerId) => void;
  onSetAllLayers: (enabled: boolean) => void;
  layerCounts: Record<LayerId, number>;
  activeSubCategories: Record<string, boolean>;
  subCategoryCounts: Record<string, number>;
  onToggleSubCategory: (subCategoryId: string) => void;
  onToggleCategoryGroup: (groupId: PoiGroupId, enabled: boolean) => void;
  onApplySubCategoryPreset: (preset: PoiFilterPreset) => void;
  allLocations: ResolvedLocation[];
  chapterAvailableLocations: ResolvedLocation[];
  filteredLocations: ResolvedLocation[];
  activeChapter: ChapterFilterValue;
  onChangeActiveChapter: (chapter: ChapterFilterValue) => void;
  chapterScope: ChapterFilterScope;
  onChangeChapterScope: (scope: ChapterFilterScope) => void;
  hideDiscovered: boolean;
  onToggleHideDiscovered: () => void;
  focusClarityMode: boolean;
  onToggleFocusClarityMode: () => void;
  hiddenLocations: ResolvedLocation[];
  onHideLocation: (seedId: string) => void;
  onRestoreLocation: (seedId: string) => void;
  onRestoreAllHidden: () => void;
  visibilitySummary: VisibilityFilterSummary;
  sections: GtadbSection[];
  onSelectSection: (section: GtadbSection) => void;
  selectedLocationId: string | null;
  highlightedLocationId: string | null;
  onHighlightLocation: (locationId: string | null) => void;
  discoveredIds: Set<string>;
  checklistProgress: ChecklistProgress;
  checklistStats: ChecklistStats;
  onSelectLocation: (location: ResolvedLocation) => void;
  onZoomToFit?: () => void;
  isLoadingPlaces: boolean;
  placesError: string | null;
  dataSourceLabel: string;
  onRetryLoad: () => void;
  mapPickMode: MapPickMode;
  onChangeMapPickMode: (mode: MapPickMode) => void;
  pendingWaypointMapPoint: MapCoord2D | null;
  pendingWaypointWorldPoint: GtadbWorldPoint | null;
  onClearPendingWaypoint: () => void;
  onCreateCustomWaypoint: (input: {
    label: string;
    district: string;
    layerId: LayerId;
    note: string;
    mapPoint?: MapCoord2D;
    worldPoint?: GtadbWorldPoint;
  }) => void;
  // Multi-stop Routes props
  routeStops: Array<RouteStop | null>;
  onUpdateStop: (index: number, stop: RouteStop | null) => void;
  onAddStop: () => void;
  onRemoveStop: (index: number) => void;
  onReverseStops: () => void;
  onMoveStop: (index: number, direction: -1 | 1) => void;
  onSetSampleRoute: (stops: RouteStop[]) => void;
  pickingStopIndex: number | null;
  onTogglePickStopOnMap: (index: number) => void;
  routeProfile: RouteProfile;
  onChangeRouteProfile: (profile: RouteProfile) => void;
  durationMode: DurationMode;
  onChangeDurationMode: (mode: DurationMode) => void;
  distanceUnit: DistanceUnit;
  onChangeDistanceUnit: (unit: DistanceUnit) => void;
  routeSummary: RouteSummary | null;
  isRouting: boolean;
  routeError: string | null;
  onClearRoute: () => void;
  savedRoutes: SavedRoutePreset[];
  onSaveRoute: (name?: string) => SavedRoutePreset | null;
  onLoadSavedRoute: (preset: SavedRoutePreset) => void;
  onDeleteSavedRoute: (id: string) => void;
  onImportSavedRoutes: (routes: SavedRoutePreset[]) => void;
  // Google Profile & Backup props
  googleProfile: GoogleProfileState;
  profilePreferences: UserMapPreferences;
  localPresetUpdatedAt: string | null;
  onSaveLocalPreset: () => void;
  onRestoreLocalPreset: () => boolean;
  onResetLocalPreset: () => void;
  tutorialLearnedCount: number;
  tutorialTotalCount: number;
  onApplyProfileImport: (backup: ProfileBackupDocument) => void;
  onResetPreferences: () => void;
  onOpenTutorial: () => void;
  onRequestConfirm: (req: ConfirmActionRequest) => void;
  // Saved Places props
  savedPlaces: SavedPlaceSnapshot[];
  selectedLocationLabel: string | null;
  isCapturingSnapshot: boolean;
  captureStatus: string | null;
  onCaptureSnapshot: (customTitle?: string, customNote?: string) => Promise<void>;
  onImportSnapshotFile: (
    file: File,
    customTitle?: string,
    customNote?: string
  ) => Promise<void>;
  onInspectSavedPlace: (snapshot: SavedPlaceSnapshot) => void;
  onRestoreSavedPlaceView: (snapshot: SavedPlaceSnapshot) => void;
  onDeleteSavedPlace: (id: string) => void;
  onSelectScopeSuggestion?: (suggestion: ScopeRedirectSuggestion) => void;
  // Leonida POI Lookup & Sector Enrichment props
  elevationGrid?: ElevationGrid | null;
  focusedEnrichmentQuery?: {
    query: string;
    regionId?: LeonidaRegionId;
    nonce: number;
  } | null;
  onQuickJumpRegion?: (regionId: LeonidaRegionId) => void;
  onAddRouteStopFromLocation?: (loc: ResolvedLocation) => void;
  onFocusLocation3D?: (loc: ResolvedLocation) => void;
}

const PAGE_SIZE = 60;

export const SidebarPanel = React.memo(function SidebarPanel({
  activeTab,
  onChangeTab,
  theme,
  viewMode,
  getCameraSnapshot,
  showDistrictZones,
  showTrafficLayer,
  terrainFilters,
  onToggle3DWireframes,
  onToggleElevationRelief,
  onToggleUltraLand,
  onToggleUltraWater,
  searchText,
  onSearchTextChange,
  activeLayers,
  onToggleLayer: _onToggleLayer,
  onSetAllLayers,
  layerCounts: _layerCounts,
  activeSubCategories,
  subCategoryCounts,
  onToggleSubCategory,
  onToggleCategoryGroup,
  onApplySubCategoryPreset,
  allLocations,
  chapterAvailableLocations,
  filteredLocations,
  activeChapter,
  onChangeActiveChapter,
  chapterScope,
  onChangeChapterScope,
  hideDiscovered,
  onToggleHideDiscovered,
  focusClarityMode,
  onToggleFocusClarityMode,
  hiddenLocations,
  onHideLocation,
  onRestoreLocation,
  onRestoreAllHidden,
  visibilitySummary,
  sections,
  onSelectSection,
  selectedLocationId,
  highlightedLocationId,
  onHighlightLocation,
  discoveredIds,
  checklistProgress,
  checklistStats,
  onSelectLocation,
  onZoomToFit,
  isLoadingPlaces,
  placesError,
  dataSourceLabel,
  onRetryLoad,
  mapPickMode,
  onChangeMapPickMode,
  pendingWaypointMapPoint,
  pendingWaypointWorldPoint,
  onClearPendingWaypoint,
  onCreateCustomWaypoint,
  routeStops,
  onUpdateStop,
  onAddStop,
  onRemoveStop,
  onReverseStops,
  onMoveStop,
  onSetSampleRoute,
  pickingStopIndex,
  onTogglePickStopOnMap,
  routeProfile,
  onChangeRouteProfile,
  durationMode,
  onChangeDurationMode,
  distanceUnit,
  onChangeDistanceUnit,
  routeSummary,
  isRouting,
  routeError,
  onClearRoute,
  savedRoutes,
  onSaveRoute,
  onLoadSavedRoute,
  onDeleteSavedRoute,
  onImportSavedRoutes,
  googleProfile,
  profilePreferences,
  localPresetUpdatedAt,
  onSaveLocalPreset,
  onRestoreLocalPreset,
  onResetLocalPreset,
  tutorialLearnedCount,
  tutorialTotalCount,
  onApplyProfileImport,
  onResetPreferences,
  onOpenTutorial,
  onRequestConfirm,
  savedPlaces,
  selectedLocationLabel,
  isCapturingSnapshot,
  captureStatus,
  onCaptureSnapshot,
  onImportSnapshotFile,
  onInspectSavedPlace,
  onRestoreSavedPlaceView,
  onDeleteSavedPlace,
  onSelectScopeSuggestion,
  elevationGrid = null,
  focusedEnrichmentQuery = null,
  onQuickJumpRegion,
  onAddRouteStopFromLocation,
  onFocusLocation3D,
}: SidebarPanelProps) {
  const [filtersExpanded, setFiltersExpanded] = useState(false);
  const [expandedGroups, setExpandedGroups] = useState<Record<string, boolean>>({
    missions: true,
  });
  const [hiddenTrayExpanded, setHiddenTrayExpanded] = useState(false);
  const [visibleLimit, setVisibleLimit] = useState(PAGE_SIZE);

  // Custom waypoint creator form state
  const [waypointFormOpen, setWaypointFormOpen] = useState(false);
  const [wpLabel, setWpLabel] = useState('');
  const [wpDistrict, setWpDistrict] = useState('Vice City');
  const [wpLayer, setWpLayer] = useState<LayerId>('safehouses');
  const [wpNote, setWpNote] = useState('');
  const [wpFormError, setWpFormError] = useState<string | null>(null);

  const matchingSections = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    if (!q) return [];
    return sections
      .filter(
        (s) =>
          s.name.toLowerCase().includes(q) ||
          s.municipality.toLowerCase().includes(q) ||
          s.county.toLowerCase().includes(q)
      )
      .slice(0, 6);
  }, [searchText, sections]);

  const exploreScopeEval = useMemo(
    () =>
      evaluateGta6Scope(searchText, {
        surface: 'map-search',
        hasLocalDatasetMatch:
          filteredLocations.length > 0 || matchingSections.length > 0,
      }),
    [filteredLocations.length, matchingSections.length, searchText]
  );

  const handleSubmitWaypoint = (e: React.FormEvent) => {
    e.preventDefault();
    if (!wpLabel.trim()) {
      setWpFormError('Please enter a waypoint title.');
      return;
    }
    const camSnap = getCameraSnapshot();
    const targetMapPoint = pendingWaypointMapPoint ?? camSnap.mapCenter;
    const targetWorldPoint =
      pendingWaypointWorldPoint ??
      camSnap.worldCenter ??
      GTADB_DEFAULT_WORLD_CENTER;
    onCreateCustomWaypoint({
      label: wpLabel.trim(),
      district: wpDistrict.trim() || 'Vice City',
      layerId: wpLayer,
      note: wpNote.trim(),
      mapPoint: targetMapPoint,
      worldPoint: targetWorldPoint,
    });
    setWpLabel('');
    setWpNote('');
    setWpFormError(null);
    setWaypointFormOpen(false);
    onClearPendingWaypoint();
    onChangeMapPickMode('none');
  };

  const enabledSubCategoryCount = useMemo(
    () =>
      POI_SUBCATEGORIES.reduce(
        (sum, sub) => sum + (activeSubCategories[sub.id] ? 1 : 0),
        0
      ),
    [activeSubCategories]
  );
  const toggleGroupExpanded = (groupId: PoiGroupId) => {
    setExpandedGroups((prev) => ({ ...prev, [groupId]: !prev[groupId] }));
  };
  const effectiveWaypointFormOpen =
    waypointFormOpen || Boolean(pendingWaypointWorldPoint);
  const discoveryPct =
    checklistStats.totalLocations > 0
      ? Math.min(
          100,
          Math.round(
            (checklistStats.discoveredCount / checklistStats.totalLocations) *
              100
          )
        )
      : 0;

  const displayedLocations = filteredLocations.slice(0, visibleLimit);
  const activeWpWorld = effectiveWaypointFormOpen
    ? pendingWaypointWorldPoint ??
      getCameraSnapshot().worldCenter ??
      GTADB_DEFAULT_WORLD_CENTER
    : GTADB_DEFAULT_WORLD_CENTER;

  return (
    <aside
      aria-label="GTA-VI Planner navigation and layers"
      className="w-full h-full flex flex-col overflow-hidden bg-transparent"
    >
      {/* Inline Segmented Tab Bar: Explore | Routes | Saved | Profile */}
      <div className="px-3.5 pt-3 pb-3 border-b border-[#A21CAF]/14 dark:border-[#F472B6]/16">
        <div
          role="tablist"
          aria-label="Sidebar views"
          className="grid grid-cols-4 gap-1 p-1 vice-segmented-track rounded-lg"
        >
          {(
            [
              { id: 'explore', label: 'Explore', icon: Compass },
              { id: 'routes', label: 'Routes', icon: Route },
              { id: 'saved', label: 'Saved', icon: Bookmark },
              { id: 'profile', label: 'Profile', icon: User },
            ] as const
          ).map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                role="tab"
                type="button"
                aria-selected={active}
                onClick={() => onChangeTab(tab.id)}
                className={`min-h-9 px-1.5 py-1.5 text-[11px] font-semibold rounded-md inline-flex items-center justify-center gap-1 transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'vice-cta-primary'
                    : 'text-slate-700 dark:text-slate-200 hover:text-slate-950 dark:hover:text-white'
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Active Tab Content */}
      {activeTab === 'routes' ? (
        <RoutesPanel
          locations={chapterAvailableLocations}
          sections={sections}
          routeStops={routeStops}
          onUpdateStop={onUpdateStop}
          onAddStop={onAddStop}
          onRemoveStop={onRemoveStop}
          onReverseStops={onReverseStops}
          onMoveStop={onMoveStop}
          onSetSampleRoute={onSetSampleRoute}
          pickingStopIndex={pickingStopIndex}
          onTogglePickStopOnMap={onTogglePickStopOnMap}
          routeProfile={routeProfile}
          onChangeRouteProfile={onChangeRouteProfile}
          durationMode={durationMode}
          onChangeDurationMode={onChangeDurationMode}
          distanceUnit={distanceUnit}
          onChangeDistanceUnit={onChangeDistanceUnit}
          routeSummary={routeSummary}
          isRouting={isRouting}
          routeError={routeError}
          onClearRoute={onClearRoute}
          savedRoutes={savedRoutes}
          onSaveRoute={onSaveRoute}
          onLoadSavedRoute={onLoadSavedRoute}
          onDeleteSavedRoute={onDeleteSavedRoute}
          onImportSavedRoutes={onImportSavedRoutes}
          onHighlightLocation={onHighlightLocation}
          onSelectScopeSuggestion={onSelectScopeSuggestion}
        />
      ) : activeTab === 'saved' ? (
        <SavedPlacesPanel
          savedPlaces={savedPlaces}
          viewMode={viewMode}
          selectedLocationLabel={selectedLocationLabel}
          isCapturing={isCapturingSnapshot}
          captureStatus={captureStatus}
          onCaptureSnapshot={onCaptureSnapshot}
          onImportImageFile={onImportSnapshotFile}
          onInspectPlace={onInspectSavedPlace}
          onRestorePlaceView={onRestoreSavedPlaceView}
          onDeletePlace={onDeleteSavedPlace}
        />
      ) : activeTab === 'profile' ? (
        <ProfilePanel
          googleProfile={googleProfile}
          locations={allLocations}
          checklistProgress={checklistProgress}
          checklistStats={checklistStats}
          preferences={profilePreferences}
          localPresetUpdatedAt={localPresetUpdatedAt}
          onSaveLocalPreset={onSaveLocalPreset}
          onRestoreLocalPreset={onRestoreLocalPreset}
          onResetLocalPreset={onResetLocalPreset}
          tutorialLearnedCount={tutorialLearnedCount}
          tutorialTotalCount={tutorialTotalCount}
          onApplyProfileImport={onApplyProfileImport}
          onResetPreferences={onResetPreferences}
          onOpenTutorial={onOpenTutorial}
          onRequestConfirm={onRequestConfirm}
        />
      ) : (
        <>
          {/* Live GTADB Search Box */}
          <div className="px-4 pt-3.5 pb-3 border-b border-[#A21CAF]/14 dark:border-[#F472B6]/16 space-y-2.5">
            <label htmlFor="ifruit-place-search" className="sr-only">
              Search GTADB landmarks and neighborhood sections
            </label>
            <div className="relative flex items-center">
              <Search
                className="w-4 h-4 text-[#5B216E] dark:text-[#E9D5FF]/80 absolute left-3 pointer-events-none"
                aria-hidden="true"
              />
              <input
                id="ifruit-place-search"
                type="text"
                value={searchText}
                onChange={(e) => {
                  onSearchTextChange(e.target.value);
                  setVisibleLimit(PAGE_SIZE);
                }}
                placeholder="Search landmarks or neighborhoods..."
                className="w-full min-h-10 pl-9 pr-9 py-2 text-sm rounded-xl vice-input"
              />
              {searchText && (
                <button
                  type="button"
                  onClick={() => {
                    onSearchTextChange('');
                    setVisibleLimit(PAGE_SIZE);
                  }}
                  aria-label="Clear search"
                  className="absolute right-1.5 min-w-8 min-h-8 flex items-center justify-center rounded-lg text-[#5B216E] dark:text-slate-300 hover:text-slate-950 dark:hover:text-white cursor-pointer"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              )}
            </div>

            {/* Quiet Discovery Progress Line */}
            <div
              data-testid="checklist-progress-strip"
              className="space-y-1.5"
            >
              <div className="flex items-center justify-between text-[11px] font-mono-tabular text-[#5B216E] dark:text-[#E9D5FF]/85">
                <span>
                  Found {checklistStats.discoveredCount}/
                  {checklistStats.totalLocations}
                </span>
                <span>{sections.length} districts</span>
              </div>
              <div className="h-1 w-full rounded-full bg-slate-900/10 dark:bg-white/10 overflow-hidden">
                <div
                  className="h-full vice-progress-fill transition-all duration-200"
                  style={{ width: `${discoveryPct}%` }}
                />
              </div>

              <div
                data-testid="sidebar-wikigtavi-source-bar"
                className="flex items-center justify-between gap-2 pt-0.5 text-[10.5px]"
              >
                <a
                  href={WIKIGTAVI_LOCATIONS_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 font-semibold text-[#9D174D] dark:text-[#FBCFE8] hover:underline truncate"
                >
                  <span>Source: www.wikigtavi.com</span>
                  <ExternalLink className="w-2.5 h-2.5 shrink-0" aria-hidden="true" />
                </a>
                <button
                  type="button"
                  onClick={onRetryLoad}
                  title="Refresh WikiGTAVI & Leonida datasets"
                  className="inline-flex items-center gap-1 font-medium text-[#5B216E] dark:text-[#E9D5FF]/85 hover:text-[#BE185D] dark:hover:text-white whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <RefreshCw className="w-2.5 h-2.5 shrink-0" aria-hidden="true" />
                  <span>{dataSourceLabel}</span>
                </button>
              </div>
            </div>

            {!exploreScopeEval.allowed && (
              <ScopeRedirectBanner
                compact
                evaluation={exploreScopeEval}
                testId="explore-scope-redirect-banner"
                onClearQuery={() => {
                  onSearchTextChange('');
                  setVisibleLimit(PAGE_SIZE);
                }}
                onSelectSuggestion={(sug) => {
                  if (sug.searchQuery !== undefined) {
                    onSearchTextChange(sug.searchQuery);
                    setVisibleLimit(PAGE_SIZE);
                  } else {
                    onSearchTextChange('');
                  }
                  onSelectScopeSuggestion?.(sug);
                }}
              />
            )}
          </div>

          {/* Unified Smooth Scroll Container */}
          <div
            data-testid="explore-scroll-container"
            className="flex-1 overflow-y-auto atlas-scroll-smooth"
          >
            {/* Minimalist Collapsible Filters Bar (Story Chapter, Focus, Hide Found & POI Layers) */}
            <div
              data-testid="chapter-focus-controls"
              className="border-b border-[#A21CAF]/14 dark:border-[#F472B6]/16"
            >
              <div className="px-4 py-2.5 flex items-center justify-between gap-2">
                <button
                  type="button"
                  data-testid="explore-filters-toggle"
                  onClick={() => setFiltersExpanded((v) => !v)}
                  aria-expanded={filtersExpanded}
                  className="flex-1 min-w-0 flex items-center justify-between gap-2 text-left cursor-pointer focus-visible:outline-2 focus-visible:outline-[#BE185D] dark:focus-visible:outline-[#F472B6]"
                >
                  <span className="inline-flex items-center gap-2 min-w-0">
                    <SlidersHorizontal
                      className="w-3.5 h-3.5 text-[#BE185D] dark:text-[#F472B6] shrink-0"
                      aria-hidden="true"
                    />
                    <span className="text-xs font-semibold text-[#3B0F4C] dark:text-[#FDF4FF]">
                      Filters
                    </span>
                    <span
                      data-testid="chapter-status-readout"
                      className="text-[11px] text-[#5B216E] dark:text-[#E9D5FF]/85 truncate"
                    >
                      {activeChapter === 'all' ? 'All chapters' : `Ch ${activeChapter}`}
                      {' · '}
                      {enabledSubCategoryCount}/{POI_SUBCATEGORIES.length} active
                      {focusClarityMode ? ' · Focus' : ''}
                    </span>
                  </span>
                  {filtersExpanded ? (
                    <ChevronUp
                      className="w-4 h-4 text-slate-400 shrink-0"
                      aria-hidden="true"
                    />
                  ) : (
                    <ChevronDown
                      className="w-4 h-4 text-slate-400 shrink-0"
                      aria-hidden="true"
                    />
                  )}
                </button>
                {onZoomToFit && (
                  <button
                    type="button"
                    data-testid="sidebar-zoom-to-fit-btn"
                    onClick={onZoomToFit}
                    disabled={filteredLocations.length === 0 && !selectedLocationId}
                    aria-label={`Zoom to fit ${filteredLocations.length} visible ${filteredLocations.length === 1 ? 'place' : 'places'}`}
                    title="Frame visible and selected places inside the map viewport"
                    className={`min-h-7 px-2.5 py-1 rounded-lg inline-flex items-center gap-1.5 text-[11px] font-semibold whitespace-nowrap shrink-0 border transition-colors ${
                      filteredLocations.length > 0 || selectedLocationId
                        ? 'border-[#BE185D]/30 dark:border-[#F472B6]/35 bg-[#FDF2F8]/80 dark:bg-[#3B124F]/65 text-[#9D174D] dark:text-[#FBCFE8] hover:bg-[#FCE7F3] dark:hover:bg-[#52186E] cursor-pointer'
                        : 'border-slate-300/40 dark:border-slate-700/50 text-slate-400 dark:text-slate-500 opacity-50 cursor-not-allowed'
                    }`}
                  >
                    <Maximize2 className="w-3 h-3 shrink-0" aria-hidden="true" />
                    <span>Zoom to Fit</span>
                  </button>
                )}
              </div>

              {filtersExpanded && (
                <div className="px-4 pb-3.5 pt-1 space-y-3.5">
                  {/* Story Chapter */}
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="font-semibold text-slate-600 dark:text-slate-300">
                        Story chapter
                      </span>
                      <span className="font-mono-tabular text-[#5B216E] dark:text-[#E9D5FF]/85">
                        {activeChapter === 'all'
                          ? 'All unlocked'
                          : `${visibilitySummary.chapterHiddenCount.toLocaleString()} hidden`}
                      </span>
                    </div>

                    <div
                      role="group"
                      aria-label="Filter POIs by story chapter"
                      className="grid grid-cols-6 gap-1 p-1 vice-segmented-track rounded-xl"
                    >
                      {([1, 2, 3, 4, 5, 'all'] as const).map((val) => {
                        const active = activeChapter === val;
                        return (
                          <button
                            key={String(val)}
                            type="button"
                            data-testid={`chapter-btn-${val}`}
                            aria-pressed={active}
                            onClick={() => {
                              onChangeActiveChapter(val);
                              setVisibleLimit(PAGE_SIZE);
                            }}
                            className={`min-h-7 px-1 py-1 text-[11px] font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                              active
                                ? 'vice-cta-primary'
                                : 'text-slate-700 dark:text-slate-200 hover:text-slate-950 dark:hover:text-white'
                            }`}
                          >
                            {val === 'all' ? 'All' : val}
                          </button>
                        );
                      })}
                    </div>

                    {activeChapter !== 'all' && (
                      <div className="flex items-center justify-between gap-2 text-[11px] text-slate-600 dark:text-slate-300">
                        <span className="truncate font-medium">
                          {
                            STORY_CHAPTERS.find((c) => c.chapter === activeChapter)
                              ?.title
                          }
                        </span>
                        <label className="inline-flex items-center gap-1.5 shrink-0 cursor-pointer select-none">
                          <input
                            type="checkbox"
                            data-testid="chapter-scope-only-checkbox"
                            checked={chapterScope === 'only'}
                            onChange={(e) => {
                              onChangeChapterScope(e.target.checked ? 'only' : 'upto');
                              setVisibleLimit(PAGE_SIZE);
                            }}
                            className="w-3.5 h-3.5 rounded border-[#A21CAF]/40 dark:border-[#F472B6]/40 accent-[#BE185D] dark:accent-[#EC4899] cursor-pointer"
                          />
                          <span className="whitespace-nowrap">Current only</span>
                        </label>
                      </div>
                    )}
                  </div>

                  {/* Quick Focus & Found Filters */}
                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      data-testid="sidebar-focus-clarity-btn"
                      aria-pressed={focusClarityMode}
                      onClick={onToggleFocusClarityMode}
                      className={`min-h-8 px-2.5 py-1 text-[11px] font-semibold rounded-xl border transition-colors inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer ${
                        focusClarityMode
                          ? 'vice-cta-primary border-transparent'
                          : 'border-slate-900/12 dark:border-white/14 text-slate-700 dark:text-slate-200 hover:bg-slate-900/5 dark:hover:bg-white/8'
                      }`}
                    >
                      <Focus className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span>Clean Focus</span>
                    </button>

                    <button
                      type="button"
                      data-testid="sidebar-hide-found-btn"
                      aria-pressed={hideDiscovered}
                      onClick={() => {
                        onToggleHideDiscovered();
                        setVisibleLimit(PAGE_SIZE);
                      }}
                      className={`min-h-8 px-2.5 py-1 text-[11px] font-semibold rounded-xl border transition-colors inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer ${
                        hideDiscovered
                          ? 'border-[#BE185D] dark:border-[#F472B6]/75 text-[#9D174D] dark:text-[#FBCFE8] bg-[#BE185D]/12 dark:bg-[#EC4899]/20'
                          : 'border-[#A21CAF]/18 dark:border-[#F472B6]/20 text-[#4A1259] dark:text-[#F5D0FE] hover:bg-[#BE185D]/8 dark:hover:bg-[#F472B6]/12'
                      }`}
                    >
                      <EyeOff className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span>Hide found</span>
                    </button>
                  </div>

                  {/* Hidden Markers Tray */}
                  {hiddenLocations.length > 0 && (
                    <div
                      data-testid="hidden-markers-tray"
                      className="pt-2 border-t border-slate-900/8 dark:border-white/10 space-y-1.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <button
                          type="button"
                          data-testid="hidden-markers-toggle-btn"
                          onClick={() => setHiddenTrayExpanded((v) => !v)}
                          aria-expanded={hiddenTrayExpanded}
                          className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-slate-700 dark:text-slate-200 hover:text-slate-950 dark:hover:text-white cursor-pointer"
                        >
                          <EyeOff className="w-3 h-3 shrink-0" aria-hidden="true" />
                          <span>Hidden ({hiddenLocations.length})</span>
                          {hiddenTrayExpanded ? (
                            <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
                          ) : (
                            <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
                          )}
                        </button>
                        <button
                          type="button"
                          data-testid="restore-all-hidden-btn"
                          onClick={onRestoreAllHidden}
                          className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#BE185D] dark:text-[#F472B6] hover:underline whitespace-nowrap cursor-pointer"
                        >
                          <RotateCcw className="w-3 h-3 shrink-0" aria-hidden="true" />
                          <span>Restore all</span>
                        </button>
                      </div>

                      {hiddenTrayExpanded && (
                        <ul className="max-h-32 overflow-y-auto atlas-scroll-smooth divide-y divide-slate-900/8 dark:divide-white/8 rounded-xl vice-subsurface">
                          {hiddenLocations.map((loc) => (
                            <li
                              key={loc.seed.id}
                              className="px-2.5 py-1.5 flex items-center justify-between gap-2"
                            >
                              <span className="text-[11px] text-slate-900 dark:text-white truncate">
                                {loc.seed.gameLabel}
                              </span>
                              <button
                                type="button"
                                data-testid={`restore-hidden-poi-${loc.seed.id}`}
                                onClick={() => onRestoreLocation(loc.seed.id)}
                                className="text-[11px] font-semibold text-[#BE185D] dark:text-[#F472B6] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
                              >
                                Restore
                              </button>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  )}

                  {/* Two-Level Minimalist POI Category Tree (Core Gameplay + Reference Categories) */}
                  <div
                    data-testid="poi-category-tree"
                    className="pt-2 border-t border-slate-900/8 dark:border-white/10 space-y-2"
                  >
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="font-semibold text-slate-600 dark:text-slate-300">
                        Categories
                      </span>
                      <div className="flex items-center gap-1.5">
                        {(
                          [
                            { id: 'core', label: 'Core' },
                            { id: 'locations', label: 'Locations' },
                            { id: 'collections', label: 'Collections' },
                            { id: 'all', label: 'All' },
                            { id: 'none', label: 'None' },
                          ] as const
                        ).map((preset) => (
                          <button
                            key={preset.id}
                            type="button"
                            data-testid={`preset-btn-${preset.id}`}
                            onClick={() => {
                              onApplySubCategoryPreset(preset.id);
                              setVisibleLimit(PAGE_SIZE);
                            }}
                            className="text-[11px] font-semibold text-[#BE185D] dark:text-[#F472B6] hover:underline whitespace-nowrap cursor-pointer"
                          >
                            {preset.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="space-y-1 max-h-72 overflow-y-auto atlas-scroll-smooth pr-0.5">
                      {POI_CATEGORY_GROUPS.map((group) => {
                        const subs = POI_SUBCATEGORIES_BY_GROUP[group.id];
                        const enabledCount = subs.filter(
                          (s) => activeSubCategories[s.id]
                        ).length;
                        const allChecked = enabledCount === subs.length;
                        const someChecked = enabledCount > 0 && !allChecked;
                        const groupTotalPois = subs.reduce(
                          (sum, s) => sum + (subCategoryCounts[s.id] ?? s.count),
                          0
                        );
                        const isExpanded = Boolean(expandedGroups[group.id]);
                        const accent =
                          theme === 'dark'
                            ? group.darkAccentHex
                            : group.lightAccentHex;

                        return (
                          <div
                            key={group.id}
                            data-testid={`category-group-${group.id}`}
                            className="rounded-lg border border-[#A21CAF]/14 dark:border-[#F472B6]/16 bg-white/55 dark:bg-[#2B1242]/65 overflow-hidden"
                          >
                            <div className="flex items-center justify-between gap-1.5 px-2 py-1.5 hover:bg-[#BE185D]/6 dark:hover:bg-[#F472B6]/10 transition-colors">
                              <div className="flex items-center gap-2 min-w-0 flex-1">
                                <input
                                  type="checkbox"
                                  data-testid={`group-checkbox-${group.id}`}
                                  aria-label={`Toggle all ${group.label}`}
                                  checked={allChecked}
                                  ref={(el) => {
                                    if (el) el.indeterminate = someChecked;
                                  }}
                                  onChange={() => {
                                    onToggleCategoryGroup(group.id, !allChecked);
                                    setVisibleLimit(PAGE_SIZE);
                                  }}
                                  className="w-3.5 h-3.5 rounded border-[#A21CAF]/40 dark:border-[#F472B6]/40 accent-[#BE185D] dark:accent-[#EC4899] cursor-pointer shrink-0"
                                />
                                <button
                                  type="button"
                                  data-testid={`group-expand-${group.id}`}
                                  aria-expanded={isExpanded}
                                  onClick={() => toggleGroupExpanded(group.id)}
                                  className="flex items-center justify-between gap-2 min-w-0 flex-1 text-left cursor-pointer"
                                >
                                  <span className="flex items-center gap-1.5 min-w-0">
                                    <span
                                      className="w-2 h-2 rounded-full shrink-0"
                                      style={{ backgroundColor: accent }}
                                      aria-hidden="true"
                                    />
                                    <span className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                                      {group.label}
                                    </span>
                                  </span>
                                  <span className="inline-flex items-center gap-1.5 shrink-0">
                                    <span className="text-[10px] font-mono-tabular text-[#5B216E] dark:text-[#E9D5FF]/85">
                                      {enabledCount}/{subs.length} · {groupTotalPois}
                                    </span>
                                    {isExpanded ? (
                                      <ChevronUp
                                        className="w-3.5 h-3.5 text-slate-400"
                                        aria-hidden="true"
                                      />
                                    ) : (
                                      <ChevronDown
                                        className="w-3.5 h-3.5 text-slate-400"
                                        aria-hidden="true"
                                      />
                                    )}
                                  </span>
                                </button>
                              </div>
                            </div>

                            {isExpanded && (
                              <div className="px-2 pb-1.5 pt-0.5 border-t border-slate-900/6 dark:border-white/6 space-y-0.5">
                                {subs.map((sub) => {
                                  const checked = Boolean(
                                    activeSubCategories[sub.id]
                                  );
                                  const count =
                                    subCategoryCounts[sub.id] ?? sub.count;
                                  return (
                                    <label
                                      key={sub.id}
                                      className="flex items-center justify-between gap-2 pl-4 pr-1.5 py-1 rounded-md hover:bg-slate-900/5 dark:hover:bg-white/8 cursor-pointer transition-colors"
                                    >
                                      <span className="flex items-center gap-2 min-w-0">
                                        <input
                                          type="checkbox"
                                          data-testid={`subcat-checkbox-${sub.id}`}
                                          checked={checked}
                                          onChange={() => {
                                            onToggleSubCategory(sub.id);
                                            setVisibleLimit(PAGE_SIZE);
                                          }}
                                          className="w-3.5 h-3.5 rounded border-[#A21CAF]/40 dark:border-[#F472B6]/40 accent-[#BE185D] dark:accent-[#EC4899] cursor-pointer shrink-0"
                                        />
                                        <span className="text-[11px] font-medium text-slate-700 dark:text-slate-200 truncate">
                                          {sub.label}
                                        </span>
                                      </span>
                                      <span className="text-[11px] font-mono-tabular text-[#5B216E] dark:text-[#E9D5FF]/85 shrink-0">
                                        {count}
                                      </span>
                                    </label>
                                  );
                                })}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Leonida-Scoped POI Lookup & Sector Enrichment */}
            <LeonidaLookupPanel
              locations={allLocations}
              sections={sections}
              elevationGrid={elevationGrid}
              focusedQueryRequest={focusedEnrichmentQuery}
              onSelectLocation={(loc, focus3D) => {
                if (focus3D && onFocusLocation3D) {
                  onFocusLocation3D(loc);
                } else {
                  onSelectLocation(loc);
                }
              }}
              onQuickJumpRegion={(regionId) => onQuickJumpRegion?.(regionId)}
              onAddRouteStop={(loc) => {
                if (onAddRouteStopFromLocation) {
                  onAddRouteStopFromLocation(loc);
                } else {
                  onSelectLocation(loc);
                }
              }}
              onSaveAsCustomWaypoint={(loc) => {
                onCreateCustomWaypoint({
                  label: `${loc.seed.gameLabel} Pin`,
                  district: loc.seed.gameDistrict,
                  layerId: loc.seed.layerId,
                  note: loc.seed.gameNote,
                  mapPoint: loc.mapPoint,
                  worldPoint: loc.worldPoint,
                });
              }}
              onSelectScopeSuggestion={onSelectScopeSuggestion}
            />

            {/* Neighborhoods, Landmarks & Custom Waypoint Creator */}
            <div>
              <div className="px-4 py-2.5 border-b border-[#A21CAF]/14 dark:border-[#F472B6]/16 flex items-center justify-between bg-[#FAF0F8] dark:bg-[#220E32] sticky top-0 z-10">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-semibold text-[#3B0F4C] dark:text-[#FDF4FF]">
                    Landmarks
                  </span>
                  <span className="text-xs font-mono-tabular text-[#86198F] dark:text-[#F0ABFC]">
                    {filteredLocations.length.toLocaleString()}
                  </span>
                </div>
              <button
                type="button"
                onClick={() => {
                  setWaypointFormOpen((v) => !v);
                  setWpFormError(null);
                }}
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#BE185D] dark:text-[#F472B6] hover:underline cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Add waypoint</span>
              </button>
            </div>

            {effectiveWaypointFormOpen && (
              <form
                onSubmit={handleSubmitWaypoint}
                className="p-4 border-b border-[#A21CAF]/16 dark:border-[#F472B6]/18 bg-[#F6E3F4]/60 dark:bg-[#190926]/70 space-y-2.5"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-[#3B0F4C] dark:text-white">
                    New custom waypoint
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      onChangeMapPickMode(
                        mapPickMode === 'waypoint' ? 'none' : 'waypoint'
                      )
                    }
                    className={`inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold rounded border cursor-pointer ${
                      mapPickMode === 'waypoint'
                        ? 'border-[#BE185D] dark:border-[#F472B6] bg-[#BE185D]/14 dark:bg-[#EC4899]/22 text-[#9D174D] dark:text-[#FBCFE8]'
                        : 'border-[#A21CAF]/22 dark:border-[#F472B6]/24 text-[#4A1259] dark:text-[#F5D0FE] hover:bg-[#BE185D]/8 dark:hover:bg-[#F472B6]/14'
                    }`}
                  >
                    <Crosshair className="w-3 h-3" aria-hidden="true" />
                    <span>
                      {mapPickMode === 'waypoint'
                        ? 'Click map now...'
                        : 'Pick on map'}
                    </span>
                  </button>
                </div>

                <div>
                  <label htmlFor="wp-title-input" className="sr-only">
                    Waypoint title
                  </label>
                  <input
                    id="wp-title-input"
                    type="text"
                    value={wpLabel}
                    onChange={(e) => setWpLabel(e.target.value)}
                    placeholder="Waypoint title (e.g. Safehouse Garage)"
                    className="w-full min-h-9 px-2.5 py-1.5 text-xs rounded-lg vice-input"
                  />
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    aria-label="District name"
                    value={wpDistrict}
                    onChange={(e) => setWpDistrict(e.target.value)}
                    placeholder="Neighborhood"
                    className="min-h-9 px-2.5 py-1.5 text-xs rounded-lg vice-input"
                  />
                  <select
                    aria-label="Waypoint layer"
                    value={wpLayer}
                    onChange={(e) => setWpLayer(e.target.value as LayerId)}
                    className="min-h-9 px-2 py-1.5 text-xs rounded-lg vice-input"
                  >
                    {LEONIDA_LAYERS.map((l) => (
                      <option
                        key={l.id}
                        value={l.id}
                        className="bg-white dark:bg-[#0D1622] text-slate-900 dark:text-white"
                      >
                        {l.label}
                      </option>
                    ))}
                  </select>
                </div>

                <input
                  type="text"
                  aria-label="Waypoint note"
                  value={wpNote}
                  onChange={(e) => setWpNote(e.target.value)}
                  placeholder="Optional note..."
                  className="w-full min-h-9 px-2.5 py-1.5 text-xs rounded-lg vice-input"
                />

                <div className="text-[11px] font-mono-tabular text-slate-600 dark:text-slate-300">
                  GTADB Coords: {formatGtadbMeters(activeWpWorld.x, activeWpWorld.y)}
                </div>

                {wpFormError && (
                  <p className="text-xs text-rose-700 dark:text-rose-300">
                    {wpFormError}
                  </p>
                )}

                <div className="flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setWaypointFormOpen(false);
                      setWpFormError(null);
                      onClearPendingWaypoint();
                      onChangeMapPickMode('none');
                    }}
                    className="min-h-8 px-3 py-1 text-xs font-medium rounded-md border border-slate-900/20 dark:border-white/20 text-slate-700 dark:text-slate-200 hover:bg-slate-900/8 dark:hover:bg-white/10 cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="min-h-8 px-3 py-1 text-xs font-semibold rounded-md vice-cta-primary cursor-pointer"
                  >
                    Save waypoint
                  </button>
                </div>
              </form>
            )}

            {/* Matching GTADB Neighborhood Sections when searching */}
            {matchingSections.length > 0 && (
              <div className="border-b border-[#A21CAF]/14 dark:border-[#F472B6]/16 bg-[#F6E3F4]/40 dark:bg-[#190926]/55">
                <div className="px-4 py-1.5 text-[11px] font-semibold text-[#BE185D] dark:text-[#F472B6]">
                  Neighborhood sections
                </div>
                <ul className="divide-y divide-[#A21CAF]/10 dark:divide-[#F472B6]/12">
                  {matchingSections.map((sec) => (
                    <li key={sec.id}>
                      <button
                        type="button"
                        onClick={() => onSelectSection(sec)}
                        className="w-full text-left px-4 py-2 hover:bg-[#BE185D]/8 dark:hover:bg-[#F472B6]/12 flex items-center justify-between gap-2 cursor-pointer"
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-semibold text-[#3B0F4C] dark:text-white truncate flex items-center gap-1.5">
                            <MapPin
                              className="w-3 h-3 text-[#BE185D] dark:text-[#F472B6] shrink-0"
                              aria-hidden="true"
                            />
                            <span className="truncate">{sec.name}</span>
                          </div>
                          <div className="text-[11px] text-slate-600 dark:text-slate-300 truncate">
                            {[sec.municipality, sec.county]
                              .filter(Boolean)
                              .join(' · ') || 'State of Leonida'}
                          </div>
                        </div>
                        <span className="text-[10px] font-mono-tabular text-[#BE185D] dark:text-[#F472B6] shrink-0">
                          Jump
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {placesError && filteredLocations.length === 0 ? (
              <div className="p-4 text-center space-y-3">
                <AlertCircle
                  className="w-6 h-6 text-rose-600 dark:text-rose-400 mx-auto"
                  aria-hidden="true"
                />
                <p className="text-xs text-slate-700 dark:text-slate-200 leading-relaxed">
                  {placesError}
                </p>
                <button
                  type="button"
                  onClick={onRetryLoad}
                  className="inline-flex items-center gap-1.5 min-h-9 px-3 py-1.5 text-xs font-semibold rounded-lg vice-cta-primary cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Retry loading</span>
                </button>
              </div>
            ) : isLoadingPlaces && filteredLocations.length === 0 ? (
              <div
                className="p-4 space-y-3"
                aria-busy="true"
                aria-label="Loading locations"
              >
                {[1, 2, 3, 4, 5].map((item) => (
                  <div
                    key={item}
                    className="h-12 rounded-lg bg-slate-900/8 dark:bg-white/10 animate-pulse"
                  />
                ))}
              </div>
            ) : filteredLocations.length === 0 ? (
              <div className="p-6 text-center space-y-3">
                <p className="text-xs text-slate-600 dark:text-slate-300">
                  No landmarks match your active chapter, focus mode, or search
                  filters.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    onSetAllLayers(true);
                    onApplySubCategoryPreset('core');
                    onSearchTextChange('');
                    onChangeActiveChapter('all');
                    if (hideDiscovered) onToggleHideDiscovered();
                    if (focusClarityMode) onToggleFocusClarityMode();
                  }}
                  className="min-h-9 px-3.5 py-1.5 text-xs font-semibold rounded-lg vice-subsurface text-slate-900 dark:text-white hover:bg-slate-900/10 dark:hover:bg-white/15 cursor-pointer"
                >
                  Reset filters
                </button>
              </div>
            ) : (
              <>
                <ul
                  className="divide-y divide-[#A21CAF]/10 dark:divide-[#F472B6]/12"
                  data-testid="locations-list"
                  onPointerLeave={() => onHighlightLocation(null)}
                >
                  {displayedLocations.map((loc) => {
                    const isSelected = loc.seed.id === selectedLocationId;
                    const isHighlighted = loc.seed.id === highlightedLocationId;
                    const isDiscovered = discoveredIds.has(loc.seed.id);
                    const layer = LEONIDA_LAYERS.find(
                      (l) => l.id === loc.seed.layerId
                    );
                    const accent =
                      theme === 'dark'
                        ? layer?.darkAccentHex ?? '#F472B6'
                        : layer?.lightAccentHex ?? '#BE185D';

                    return (
                      <li
                        key={loc.seed.id}
                        className={`atlas-list-row group flex items-stretch transition-colors ${
                          isSelected
                            ? 'bg-[#BE185D]/14 dark:bg-[#EC4899]/22'
                            : isHighlighted
                              ? 'bg-[#BE185D]/8 dark:bg-[#EC4899]/14'
                              : 'hover:bg-[#BE185D]/6 dark:hover:bg-[#F472B6]/10'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => onSelectLocation(loc)}
                          onPointerEnter={() => onHighlightLocation(loc.seed.id)}
                          onPointerLeave={() => onHighlightLocation(null)}
                          onFocus={() => onHighlightLocation(loc.seed.id)}
                          onBlur={() => onHighlightLocation(null)}
                          className="flex-1 min-w-0 text-left pl-4 pr-2 py-2.5 cursor-pointer focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-[#BE185D] dark:focus-visible:outline-[#F472B6]"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <div className="flex items-center gap-2">
                                <span
                                  className="w-2 h-2 rounded-full shrink-0"
                                  style={{
                                    backgroundColor: accent,
                                  }}
                                  aria-hidden="true"
                                />
                                <span className="text-sm font-semibold text-[#3B0F4C] dark:text-[#FDF4FF] truncate">
                                  {loc.seed.gameLabel}
                                </span>
                              </div>
                              <div className="text-xs text-slate-600 dark:text-slate-300 mt-0.5 truncate">
                                {loc.seed.subCategoryLabel
                                  ? `${loc.seed.subCategoryLabel} · ${loc.seed.gameDistrict}`
                                  : `${loc.seed.gameDistrict} · Ch ${resolvePoiChapter(loc)}`}
                              </div>
                            </div>
                            {isDiscovered && (
                              <CheckCircle2
                                className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5"
                                aria-label="Discovered"
                              />
                            )}
                          </div>
                        </button>
                        <button
                          type="button"
                          data-testid={`hide-poi-row-${loc.seed.id}`}
                          onClick={() => onHideLocation(loc.seed.id)}
                          aria-label={`Hide ${loc.seed.gameLabel}`}
                          title="Hide marker"
                          className="shrink-0 px-2.5 flex items-center justify-center text-[#5B216E] dark:text-[#E9D5FF]/85 opacity-75 sm:opacity-0 sm:group-hover:opacity-100 focus-visible:opacity-100 hover:text-[#BE185D] dark:hover:text-[#F472B6] transition-opacity cursor-pointer focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-[#BE185D] dark:focus-visible:outline-[#F472B6]"
                        >
                          <EyeOff className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                      </li>
                    );
                  })}
                </ul>

                {filteredLocations.length > visibleLimit && (
                  <div className="p-3 text-center border-t border-slate-900/10 dark:border-white/10">
                    <button
                      type="button"
                      onClick={() => setVisibleLimit((v) => v + PAGE_SIZE)}
                      className="min-h-8 px-4 py-1.5 text-xs font-semibold rounded-lg vice-subsurface text-slate-800 dark:text-slate-100 hover:bg-slate-900/8 dark:hover:bg-white/14 cursor-pointer"
                    >
                      Show more ({(filteredLocations.length - visibleLimit).toLocaleString()} remaining)
                    </button>
                  </div>
                )}
              </>
            )}
          </div>
          </div>
        </>
      )}

      {/* Persistent Sidebar Google Profile Footer */}
      {activeTab !== 'profile' && (
        <div className="shrink-0 px-4 py-3 border-t border-[#A21CAF]/16 dark:border-[#F472B6]/18 bg-[#F6E3F4]/55 dark:bg-[#190926]/70">
          {googleProfile.user ? (
            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => onChangeTab('profile')}
                className="flex items-center gap-2 min-w-0 text-left group cursor-pointer"
              >
                {googleProfile.user.avatarUrl ? (
                  <img
                    src={googleProfile.user.avatarUrl}
                    alt={googleProfile.user.name}
                    referrerPolicy="no-referrer"
                    className="w-8 h-8 rounded-full object-cover shrink-0 border border-[#A21CAF]/30 dark:border-[#F472B6]/35"
                  />
                ) : (
                  <div className="w-8 h-8 rounded-full bg-gradient-to-br from-[#BE185D] to-[#7E22CE] text-white text-xs font-bold flex items-center justify-center shrink-0">
                    {googleProfile.user.name.slice(0, 1).toUpperCase()}
                  </div>
                )}
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-slate-900 dark:text-white truncate group-hover:underline">
                    {googleProfile.user.name}
                  </div>
                  <div className="text-[11px] font-mono-tabular text-slate-600 dark:text-slate-300 truncate">
                    {checklistStats.discoveredCount} found · Google profile
                  </div>
                </div>
              </button>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => onChangeTab('profile')}
                  className="min-h-8 px-2.5 py-1 text-[11px] font-semibold rounded-md border border-slate-300/80 dark:border-slate-600/75 text-slate-800 dark:text-slate-100 hover:bg-slate-900/5 dark:hover:bg-white/10 cursor-pointer whitespace-nowrap"
                >
                  Profile
                </button>
                <button
                  type="button"
                  onClick={googleProfile.signOut}
                  aria-label="Sign out of Google"
                  title="Sign out of Google"
                  className="min-w-8 min-h-8 flex items-center justify-center rounded-md border border-slate-300/80 dark:border-slate-600/75 text-slate-700 dark:text-slate-200 hover:bg-slate-900/5 dark:hover:bg-white/10 cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-1.5">
              <button
                type="button"
                onClick={() => {
                  if (googleProfile.configured) {
                    void googleProfile.signInWithGoogle();
                  } else {
                    onChangeTab('profile');
                  }
                }}
                disabled={googleProfile.signingIn}
                data-testid="sidebar-google-signin-btn"
                className="w-full min-h-10 px-3.5 py-2 text-xs font-semibold rounded-lg bg-white text-[#1F1F1F] hover:bg-slate-50 border border-slate-300/80 dark:border-slate-500/75 inline-flex items-center justify-center gap-2 disabled:opacity-60 cursor-pointer transition-colors whitespace-nowrap shadow-xs"
              >
                <GoogleMark className="w-4 h-4" />
                <span>
                  {googleProfile.signingIn
                    ? 'Waiting for Google sign-in...'
                    : 'Sign in with Google'}
                </span>
              </button>
              <p className="text-[11px] text-center text-slate-600 dark:text-slate-300">
                Save checklist progress & map preferences with Google
              </p>
            </div>
          )}
        </div>
      )}
    </aside>
  );
});
