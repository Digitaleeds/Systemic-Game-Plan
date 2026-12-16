export type MapViewMode =
  | 'mapgenie'
  | 'leonidaSatellite'
  | 'leonidaAtlas';

export type ThemeMode = 'light' | 'dark';

export type SidebarTab = 'explore' | 'routes' | 'saved' | 'profile';

export type RouteProfile = 'fastest' | 'scenic';

export type TrafficDensity = 'Light' | 'Moderate' | 'Heavy';

export type MapPickMode =
  | 'none'
  | 'waypoint'
  | 'routeOrigin'
  | 'routeDestination'
  | 'routeStop';

export type HideButtonDock = 'top' | 'bottom' | 'left' | 'right';

export type WheelCorner = 'bottom-right' | 'bottom-left';

export type PopoutDockMode = 'bottom-drawer' | 'top-drawer' | 'corner-radial';

export type RadialWheelActionId =
  | 'layers'
  | 'camera'
  | 'snapshot'
  | 'hide-ui'
  | 'focus'
  | 'reset-north';

export type GtadbTileStyle = 'illustrated' | 'day' | 'yanis,18' | 'dupzor,51';

export type DistanceUnit = 'miles' | 'meters';

export type DurationMode = 'real-life' | 'in-game';

export type MarkerDisplayMode = 'clusters' | 'spotlight' | 'sleep';

export type StoryChapterNumber = 1 | 2 | 3 | 4 | 5;

export type ChapterFilterValue = 'all' | StoryChapterNumber;

export type ChapterFilterScope = 'upto' | 'only';

export interface StoryChapterMeta {
  chapter: StoryChapterNumber;
  shortLabel: string;
  title: string;
  subtitle: string;
  regions: LeonidaRegionId[];
}

export interface PoiVisibilityFilters {
  chapter: ChapterFilterValue;
  chapterScope: ChapterFilterScope;
  hideDiscovered: boolean;
  hiddenIds: Set<string>;
  focusClarityMode: boolean;
  activeSubCategories?: Record<string, boolean>;
  selectedLocationId?: string | null;
  highlightedLocationId?: string | null;
  routeStopIds?: Set<string>;
}

export interface TerrainFilters {
  ultraRealisticLand: boolean;
  ultraRealisticWater: boolean;
  show3DWireframes: boolean;
  showElevationRelief: boolean;
  comicBookStyle?: boolean;
}

export type LeonidaRegionId =
  | 'vice-city'
  | 'vice-beach'
  | 'leonida-keys'
  | 'grassrivers'
  | 'port-gellhorn'
  | 'ambrosia'
  | 'mount-kalaga';

export type MappingSourceTag =
  | 'WikiGTAVI'
  | 'GTADB Live'
  | 'Trailer 1'
  | 'Trailer 2'
  | 'Official Reveal'
  | 'Community Mapping';

export type LayerId =
  | 'landmarks'
  | 'beach'
  | 'districts'
  | 'transit'
  | 'wilderness'
  | 'businesses'
  | 'safehouses'
  | 'collectibles';

export type PoiGroupId =
  | 'missions'
  | 'poi'
  | 'robberies'
  | 'vehicles'
  | 'style'
  | 'activities'
  | 'exploration'
  | 'kenton'
  | 'cards'
  | 'waink'
  | 'ahol';

export type PoiFilterPreset = 'core' | 'locations' | 'collections' | 'all' | 'none';

export interface MinimapCameraTelemetry {
  centerWorld: GtadbWorldPoint;
  headingDeg: number;
  zoom: number;
  tilt: number;
  viewportQuad: GtadbWorldPoint[];
}

export interface LayerDefinition {
  id: LayerId;
  label: string;
  subtitle: string;
  lightAccentHex: string;
  darkAccentHex: string;
  glyph: string;
}

export interface PoiTrivia {
  question: string;
  options: [string, string, string];
  correctIndex: 0 | 1 | 2;
  explanation: string;
}

export interface MapCoord2D {
  /** Normalized horizontal coordinate on the State of Leonida map (0..100) */
  x: number;
  /** Normalized vertical coordinate on the State of Leonida map (0..100) */
  y: number;
}

/** Real GTADB State of Leonida world coordinate in meters (-16384..+16384, +X East, +Y North) */
export interface GtadbWorldPoint {
  x: number;
  y: number;
}

export interface GtadbSection {
  id: string;
  name: string;
  county: string;
  municipality: string;
  /** [minX, minY, maxX, maxY] in GTADB meters */
  bounds: [number, number, number, number];
  /** Polygon ring coordinates in GTADB meters */
  points: Array<[number, number]>;
  center: GtadbWorldPoint;
}

export interface GtadbWireframeGroup {
  colorHex: string;
  /** Packed 3D segment pairs [x1, y1, z1, x2, y2, z2, ...] in GTADB meters */
  vertices: Float32Array;
  segmentCount: number;
}

export interface GtadbWireframeMeshV2 {
  id: string;
  label: string;
  /** Packed XYZ vertices in GTADB meters [x, y, z, ...] */
  positions: Float32Array;
  /** Triangle vertex indices [i0, i1, i2, ...] */
  indices: Uint32Array;
}

export interface GtadbWireframeDataset {
  objectCount: number;
  segmentCount: number;
  groups: GtadbWireframeGroup[];
  meshes?: GtadbWireframeMeshV2[];
}

export interface GtadbHoverTelemetry {
  world: GtadbWorldPoint;
  elevationMeters: number | null;
  section: GtadbSection | null;
}

export interface LeonidaSeedQuery {
  id: string;
  layerId: LayerId;
  poiGroupId?: PoiGroupId;
  subCategoryId?: string;
  subCategoryLabel?: string;
  regionId: LeonidaRegionId;
  regionName: string;
  gameDistrict: string;
  gameLabel: string;
  gameNote: string;
  categoryHint?: string;
  sourceTag: MappingSourceTag;
  chapter?: StoryChapterNumber;
  linkedMissionId?: string;
  mapPoint: MapCoord2D;
  worldPoint?: GtadbWorldPoint;
  activities?: string[];
  trivia?: PoiTrivia;
  focusTilt: number;
  focusHeading: number;
  focusZoom: number;
  focusRange: number;
}

export type CalibrationLayerId =
  | 'pois'
  | 'wireframes'
  | 'roads'
  | 'districts'
  | 'elevation'
  | 'minimap';

export type CalibrationTargetId = 'all' | CalibrationLayerId;

export interface LayerOffset2D {
  dx: number;
  dy: number;
}

export interface StyleCalibrationProfile {
  global: {
    dx: number;
    dy: number;
    scale: number;
    elevationOffset: number;
    elevationScale: number;
  };
  layers: Record<CalibrationLayerId, LayerOffset2D>;
}

export interface PoiSnapRules {
  terrainMask: boolean;
  roadSnapping: boolean;
  buildingSnapping: boolean;
  clusterSeparation: boolean;
  elevationGrounding: boolean;
}

export interface MapCalibrationConfig {
  enabled: boolean;
  linkAllLayers: boolean;
  showAlignmentOverlay: boolean;
  snapRules: PoiSnapRules;
  byTileStyle: Record<GtadbTileStyle, StyleCalibrationProfile>;
}

export type PoiSnapSource =
  | 'road'
  | 'building'
  | 'shoreline'
  | 'water'
  | 'terrain'
  | 'verified'
  | 'custom'
  | 'raw';

export interface RecalibrationReport {
  totalPois: number;
  roadSnapped: number;
  buildingSnapped: number;
  terrainCorrected: number;
  shorelineSnapped: number;
  deoverlapped: number;
  verifiedPreserved: number;
  averageShiftMeters: number;
  maxShiftMeters: number;
  datasetsReady: {
    elevation: boolean;
    roads: boolean;
    wireframes: boolean;
  };
  calibratedAt: string;
}

export interface ResolvedLocation {
  seed: LeonidaSeedQuery;
  placeId: string;
  mapPoint: MapCoord2D;
  worldPoint?: GtadbWorldPoint;
  /** Preserved original uncalibrated anchor for lossless recalibration & reset */
  rawWorldPoint?: GtadbWorldPoint;
  /** Sampled true ground elevation in meters at the recalibrated coordinate */
  groundElevation?: number;
  /** Classification of how internal recalibration grounded this POI */
  snapSource?: PoiSnapSource;
  /** Distance in meters shifted from rawWorldPoint by internal auto-snap */
  recalibrationShiftMeters?: number;
  gtadbId?: string;
  gtadbCategories?: string[];
  county?: string;
  municipality?: string;
  inGamePhotoUrl?: string | null;
  /** Higher values appear first at lower zoom levels */
  prominence?: number;
  rating: number | null;
  userRatingCount: number | null;
  photoUrl: string | null;
  websiteUri: string | null;
  wikiSourceUrl?: string | null;
  placesResolved?: boolean;
  isCustomSearch?: boolean;
  isCustomWaypoint?: boolean;
}

export interface CameraState {
  /** Normalized focus point on the State of Leonida game map (0..100) */
  mapCenter: MapCoord2D;
  /** Real GTADB meter coordinate focus point (-16384..+16384) */
  worldCenter?: GtadbWorldPoint;
  /** Active GTADB tile style */
  tileStyle?: GtadbTileStyle;
  zoom: number;
  tilt: number;
  heading: number;
  range: number;
}

export interface RouteStop {
  id: string;
  label: string;
  subtitle: string;
  mapPoint: MapCoord2D;
  worldPoint?: GtadbWorldPoint;
}

export interface RouteStepSummary {
  instruction: string;
  distanceMeters: number;
  durationMillis: number;
  roadType?: string;
}

export interface RouteSummary {
  profile: RouteProfile;
  originLabel: string;
  destinationLabel: string;
  stopLabels?: string[];
  distanceMeters: number;
  durationMillis: number;
  inGameDurationMillis?: number;
  staticDurationMillis: number | null;
  elevationGainMeters?: number;
  trafficDensity: TrafficDensity;
  summaryLabel: string;
  steps: RouteStepSummary[];
  /** Computed polyline coordinates on the legacy 0..100 map */
  leonidaPath?: MapCoord2D[];
  /** Computed polyline coordinates in real GTADB world meters */
  worldPath?: Array<[number, number]>;
}

export interface ContrastCheckResult {
  pairName: string;
  foreground: string;
  background: string;
  ratio: number;
  passesAA: boolean;
  passesAALarge: boolean;
}

export interface TriviaAnswerRecord {
  selectedIndex: number;
  isCorrect: boolean;
}

export interface ChecklistProgress {
  discoveredIds: string[];
  answeredTrivia: Record<string, TriviaAnswerRecord>;
  updatedAt: string;
}

export interface GoogleProfileUser {
  id: string;
  name: string;
  givenName: string | null;
  email: string;
  avatarUrl: string | null;
  signedInAt: string;
}

export interface SavedRoutePreset {
  id: string;
  name: string;
  stops: Array<RouteStop | null>;
  routeProfile: RouteProfile;
  durationMode: DurationMode;
  distanceUnit: DistanceUnit;
  createdAt: string;
  updatedAt: string;
}

export interface SavedRoutesExportDocument {
  version: 1;
  app: 'GTA-VI Planner';
  exportedAt: string;
  routes: SavedRoutePreset[];
}

export interface UserMapPreferences {
  theme: ThemeMode;
  popoutDockMode: PopoutDockMode;
  wheelCorner: WheelCorner;
  tileStyle: GtadbTileStyle;
  markerMode: MarkerDisplayMode;
  showMinimap: boolean;
  activeChapter: ChapterFilterValue;
  chapterScope: ChapterFilterScope;
  hideDiscovered: boolean;
  hiddenPoiIds: string[];
  focusClarityMode: boolean;
  activeLayers: Record<LayerId, boolean>;
  activeSubCategories: Record<string, boolean>;
  terrainFilters: TerrainFilters;
  showDistrictZones: boolean;
  showTrafficLayer: boolean;
  customYoutubeLinks: Record<string, string>;
  startupTutorialSeen: boolean;
  mapCalibration?: MapCalibrationConfig;
  savedRoutes?: SavedRoutePreset[];
}

export interface StoredProfileRecord {
  profileId: string;
  user: GoogleProfileUser | null;
  checklistProgress: ChecklistProgress;
  preferences: UserMapPreferences;
  updatedAt: string;
}

export interface ProfileBackupDocument {
  version: 2;
  exportedAt: string;
  profile: {
    name: string;
    email: string | null;
  } | null;
  checklistProgress: ChecklistProgress;
  preferences: UserMapPreferences;
  customWaypoints: ResolvedLocation[];
}

export interface ConfirmActionRequest {
  title: string;
  description: string;
  confirmLabel: string;
  destructive?: boolean;
  onConfirm: () => Promise<void> | void;
}

export interface SavedPlaceSnapshot {
  id: string;
  title: string;
  note: string;
  createdAt: string;
  viewMode: MapViewMode;
  captureSource: 'canvas-hires' | 'display-capture' | 'leonida-reference' | 'uploaded';
  camera: CameraState;
  selectedLocationId: string | null;
  selectedLocationLabel: string | null;
  width: number;
  height: number;
  imageDataUrl: string;
  thumbnailDataUrl: string;
}

export interface LocalWorkspacePreset {
  version: 1;
  updatedAt: string;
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
}

export interface TutorialProgressState {
  completedStepIds: string[];
  dismissedAll: boolean;
  lastUpdatedAt: string;
}

export interface RecurringSyncSummary {
  cycleCount: number;
  lastSyncedAt: string;
  dataSourceLabel: string;
  syncedPoisCount: number;
  verifiedLandmarksCount: number;
  reconciledRoutesCount: number;
  reconciledStopsCount: number;
  reconciledSavedPlacesCount: number;
  syncedMissionsCount: number;
  datasetsReady: {
    sections: boolean;
    elevation: boolean;
    roads: boolean;
    wireframes: boolean;
  };
}

export type ZoomTierId = 'state' | 'region' | 'district' | 'street';

export type LegendLayerId =
  | 'buildings'
  | 'districts'
  | 'shipwreck'
  | 'minorPois';

export type LegendOverrideMode = 'auto' | 'on' | 'off';

export type LegendOverridesMap = Partial<
  Record<LegendLayerId, LegendOverrideMode>
>;

export interface EffectiveCanvasVisibility {
  zoomTier: ZoomTierId;
  zoomTierLabel: string;
  zoomTierSummary: string;
  buildings: boolean;
  districts: boolean;
  showSubDistrictLabels: boolean;
  shipwrecks: boolean;
  minorPois: boolean;
  layerStates: Record<
    LegendLayerId,
    {
      visible: boolean;
      autoVisible: boolean;
      override: LegendOverrideMode;
    }
  >;
  activeOverrideCount: number;
}

