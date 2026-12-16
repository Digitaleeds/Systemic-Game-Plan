import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { GripHorizontal, X } from 'lucide-react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { LEONIDA_LAYERS } from '../data/leonidaLayers';
import type {
  CameraState,
  GtadbSection,
  GtadbTileStyle,
  GtadbWireframeDataset,
  GtadbWorldPoint,
  LegendOverridesMap,
  MapCalibrationConfig,
  MapCoord2D,
  MapPickMode,
  MarkerDisplayMode,
  MinimapCameraTelemetry,
  ResolvedLocation,
  RouteProfile,
  RouteStop,
  RouteSummary,
  TerrainFilters,
  ThemeMode,
} from '../types/map';
import { buildSolidBuildingsFromWireframes } from '../utils/buildingExtrusion';
import {
  CameraVelocity,
  computeCursorAnchoredZoomCenter,
  LiveCameraPose,
  stepCameraPhysics,
} from '../utils/cameraPhysics';
import {
  buildGtadbCameraMatrices,
  computeVisibleWorldBounds,
  GtadbCameraMatrices,
  projectWorldToScreen,
  unprojectScreenToWorld,
} from '../utils/gtadbCamera';
import {
  computeIllustratedTileUvRect,
  ElevationGrid,
  getGtadbTileUrl,
  getTileGridWorldBounds,
  GTADB_DEFAULT_WORLD_CENTER,
  GTADB_REGION_JUMPS,
  GTADB_TILE_STYLE_OPTIONS,
  gtadbWorldToLegacyMapPoint,
  ILLUSTRATED_MAP_URL,
  legacyMapPointToGtadbWorld,
  pixelsPerMeterToTileZoom,
  sampleElevationMeters,
  tileInRange,
  tileWorldBounds,
} from '../utils/gtadbGeo';
import {
  buildElevationDataTexture,
  createBuildingPbrMaterial,
  createFallbackWhiteTexture,
  createOceanSkirtMesh,
  createSkyDomeMesh,
  createTerrainTileMaterial,
  detectSoftwareWebGL,
  type LeonidaSharedShaderUniforms,
} from '../utils/leonidaThreeShaders';
import { clampCameraForMode, zoomToRangeMeters } from '../utils/mapLogic';
import {
  inverseTransformWorldPoint,
  type ResolvedLayerTransform,
  resolveLayerTransform,
  transformWorldPoint,
} from '../utils/mapRecalibration';
import { clampViewportCornerWorld } from '../utils/minimapMath';
import {
  buildPoiSpatialIndex,
  clusterProjectedPois,
  computeHexHoneycombLayout,
  filterToIsolatedCluster,
  IndexedPoi,
  PoiCluster,
  ProjectedPoiItem,
  queryVisiblePois,
  shouldReleaseClusterIsolation,
} from '../utils/poiClustering';
import {
  VICE_ROUTE_RIBBON_COLORS,
} from '../utils/roadNetworkGeometry';
import {
  CanvasTapSample,
  clampSpotlightAnchorWorld,
  clampSpotlightMagnification,
  clampSpotlightScreenPosition,
  computeSpotlightDockDragPosition,
  computeTwoFingerMapGesture,
  getRegularHexagonSvgPoints,
  getRegularHexagonVertices,
  getTapMoveThresholdPx,
  isPointInsideHexagon,
  isSpotlightDoubleTap,
  Point2D,
  projectPointInMagnifiedHexagon,
  SPOTLIGHT_DEFAULT_MAGNIFICATION,
  SPOTLIGHT_HEX_RADIUS_PX,
  TwoFingerGestureIntent,
} from '../utils/spotlightGestures';
import {
  buildShipwreckIllustrationMeshes,
  LEONIDA_SHIPWRECK_SITES,
  pickShipwreckAtWorldPoint,
} from '../utils/waterBathymetry';
import {
  isPoiVisibleAtZoom,
  resolveEffectiveLegendVisibility,
} from '../utils/zoomLegendLogic';
import {
  HexClusterHoneycomb,
  type HexClusterTileItem,
} from './HexClusterHoneycomb';
import { Minimal3DPoiPin } from './Minimal3DPoiPin';
import { PoiClusterMarker } from './PoiClusterMarker';
import { recordDiagnosticEvent } from '../utils/diagnosticsStore';
import {
  computeAdaptiveRenderProfile,
  estimateGpuVramMb,
  type GpuTelemetrySnapshot,
  selectEvictableCacheKeys,
} from '../utils/gpuResourcePool';

const MAX_TEX_UPLOADS_PER_FRAME = 12;
const MAX_MESH_BUILDS_PER_FRAME = 128;
const REACT_CAMERA_SYNC_MS = 85;
const DOM_MARKER_SYNC_MS = 32;
const HEX_W = SPOTLIGHT_HEX_RADIUS_PX * 2;
const HEX_H = Math.round(SPOTLIGHT_HEX_RADIUS_PX * Math.sqrt(3));
const HEX_CLIP_POLYGON =
  'polygon(100% 50%, 75% 100%, 25% 100%, 0% 50%, 25% 0%, 75% 0%)';
const MAG_PRESETS = [1.5, 2.0, 2.5] as const;
const EMPTY_LEGEND_OVERRIDES: LegendOverridesMap = {};

interface IsolatedClusterState {
  id: string;
  areaLabel: string;
  anchorWorld: GtadbWorldPoint;
  anchorElev: number;
  memberIds: Set<string>;
  members: ResolvedLocation[];
  totalCount: number;
  zoomAtOpen: number;
  zoomOutThreshold: number;
  zoomBeforeGlide: number;
  armedForZoomOut: boolean;
  mode: 'fan' | 'focused';
}

interface Gtadb3DMapCanvasProps {
  theme: ThemeMode;
  tileStyle: GtadbTileStyle;
  camera: CameraState;
  onCameraChange: React.Dispatch<React.SetStateAction<CameraState>>;
  terrainFilters: TerrainFilters;
  markerMode: MarkerDisplayMode;
  onChangeMarkerMode?: (mode: MarkerDisplayMode) => void;
  focusClarityMode?: boolean;
  elevationGrid: ElevationGrid | null;
  wireframeData: GtadbWireframeDataset | null;
  sections: GtadbSection[];
  locations: ResolvedLocation[];
  searchText: string;
  selectedLocationId: string | null;
  highlightedLocationId?: string | null;
  discoveredIds: Set<string>;
  onSelectLocation: (loc: ResolvedLocation) => void;
  showDistrictZones: boolean;
  mapPickMode: MapPickMode;
  onMapPickPosition: (
    mapPoint: MapCoord2D,
    worldPoint: GtadbWorldPoint
  ) => void;
  pendingWaypointWorldPoint: GtadbWorldPoint | null;
  routeStops: Array<RouteStop | null>;
  routeProfile: RouteProfile;
  routeSummary: RouteSummary | null;
  mapCalibration?: MapCalibrationConfig;
  legendOverrides?: LegendOverridesMap;
  showShipwrecks?: boolean;
  registerCaptureFlush?: (fn: (() => void) | null) => void;
  registerClearGpuCache?: (
    fn: (() => { tiles: number; meshes: number }) | null
  ) => void;
  registerGpuTelemetry?: (fn: (() => GpuTelemetrySnapshot) | null) => void;
  powerSaverMode?: boolean;
  isMapVisible?: boolean;
  onMinimapTelemetry?: (telemetry: MinimapCameraTelemetry) => void;
}

interface TileCacheEntry {
  key: string;
  tileSet: GtadbTileStyle;
  z: number;
  x: number;
  y: number;
  status: 'loading' | 'ready' | 'empty' | 'error';
  img: HTMLImageElement | null;
  texture: THREE.Texture | null;
  lastUsed: number;
}

interface TerrainTileMeshEntry {
  segs: number;
  mesh: THREE.Mesh;
  geo: THREE.BufferGeometry;
  mat: THREE.MeshStandardMaterial;
  tileUniforms: {
    uTileUvRect: { value: THREE.Vector4 };
    uHasTileTex: { value: number };
  };
  lastUsed: number;
}

interface SolidBuildingThreeState {
  wireframeRef: GtadbWireframeDataset;
  elevScale: number;
  solidMesh: THREE.Mesh | null;
  solidGeo: THREE.BufferGeometry | null;
  edgeLines: THREE.LineSegments | null;
  edgeGeo: THREE.BufferGeometry | null;
  edgeMat: THREE.LineBasicMaterial | null;
  shadowMesh: THREE.Mesh | null;
  shadowGeo: THREE.BufferGeometry | null;
  shadowMat: THREE.MeshBasicMaterial | null;
}

interface ShipwreckThreeState {
  elevRef: ElevationGrid | null;
  showRelief: boolean;
  elevScale: number;
  isDark: boolean;
  isComicStyle: boolean;
  mesh: THREE.Mesh | null;
  geo: THREE.BufferGeometry | null;
  mat: THREE.MeshBasicMaterial | null;
}

interface SectionThreeState {
  sections: GtadbSection[];
  elevGrid: ElevationGrid | null;
  showRelief: boolean;
  elevScale: number;
  lines: THREE.LineSegments | null;
  geo: THREE.BufferGeometry | null;
  mat: THREE.LineBasicMaterial | null;
}

interface RouteThreeState {
  routeRef: RouteSummary;
  showRelief: boolean;
  elevScale: number;
  widthTier: number;
  outerMesh: THREE.Mesh;
  outerGeo: THREE.BufferGeometry;
  outerMat: THREE.MeshBasicMaterial;
  innerMesh: THREE.Mesh;
  innerGeo: THREE.BufferGeometry;
  innerMat: THREE.MeshBasicMaterial;
}

interface ThreeSceneRuntime {
  renderer: THREE.WebGLRenderer;
  scene: THREE.Scene;
  threeCam: THREE.PerspectiveCamera;
  envRT: THREE.WebGLRenderTarget;
  fallbackWhiteTex: THREE.DataTexture;
  elevDataTex: THREE.DataTexture;
  elevGridRef: ElevationGrid | null;
  sharedUniforms: LeonidaSharedShaderUniforms;
  skyDome: ReturnType<typeof createSkyDomeMesh>;
  oceanSkirt: ReturnType<typeof createOceanSkirtMesh>;
  fog: THREE.FogExp2;
  hemiLight: THREE.HemisphereLight;
  sunLight: THREE.DirectionalLight;
  rimLight: THREE.DirectionalLight;
  terrainGroup: THREE.Group;
  wreckGroup: THREE.Group;
  sectionsGroup: THREE.Group;
  buildingsGroup: THREE.Group;
  buildingPbrMat: THREE.MeshStandardMaterial;
  routeGroup: THREE.Group;
  maxAniso: number;
  lastTargetW: number;
  lastTargetH: number;
  lastDpr: number;
  compiledInitial: boolean;
}

function cameraToLivePose(cam: CameraState): LiveCameraPose {
  const wc = cam.worldCenter ?? GTADB_DEFAULT_WORLD_CENTER;
  return {
    worldX: wc.x,
    worldY: wc.y,
    zoom: cam.zoom,
    tilt: cam.tilt,
    heading: cam.heading,
  };
}

function livePoseToCamera(pose: LiveCameraPose, prev: CameraState): CameraState {
  return {
    ...prev,
    worldCenter: {
      x: Number(pose.worldX.toFixed(1)),
      y: Number(pose.worldY.toFixed(1)),
    },
    zoom: Number(pose.zoom.toFixed(3)),
    tilt: Number(pose.tilt.toFixed(2)),
    heading: Number((((pose.heading % 360) + 360) % 360).toFixed(2)),
    range: Math.round(zoomToRangeMeters(pose.zoom)),
  };
}

function posesDiffer(a: LiveCameraPose, b: LiveCameraPose): boolean {
  return (
    Math.abs(a.worldX - b.worldX) > 1.2 ||
    Math.abs(a.worldY - b.worldY) > 1.2 ||
    Math.abs(a.zoom - b.zoom) > 0.02 ||
    Math.abs(a.tilt - b.tilt) > 0.15 ||
    Math.abs(a.heading - b.heading) > 0.15
  );
}

function applyLayerTransformToGroup(
  group: THREE.Group,
  t: ResolvedLayerTransform
): void {
  group.position.set(t.dx, t.elevationOffset, -t.dy);
  group.scale.set(t.scale, t.elevationScale, t.scale);
}

function getTileGridSegmentCount(z: number, isSoftwareGl: boolean): number {
  return isSoftwareGl
    ? z <= 1
      ? 10
      : 8
    : z <= 1
      ? 24
      : z <= 3
        ? 18
        : 14;
}

function buildDisplacedTileGeometry(
  z: number,
  x: number,
  y: number,
  elevationGrid: ElevationGrid | null,
  showRelief: boolean,
  elevScale: number,
  isSoftwareGl: boolean,
  elevTransform: ResolvedLayerTransform,
  targetGeo?: THREE.BufferGeometry
): THREE.BufferGeometry {
  const bounds = tileWorldBounds(z, x, y);
  const segs = getTileGridSegmentCount(z, isSoftwareGl);
  const cols = segs + 1;
  const vCount = cols * cols;

  const existingPos = targetGeo?.getAttribute('position') as
    | THREE.BufferAttribute
    | undefined;
  const existingNorm = targetGeo?.getAttribute('normal') as
    | THREE.BufferAttribute
    | undefined;
  const existingUv = targetGeo?.getAttribute('uv') as
    | THREE.BufferAttribute
    | undefined;
  const existingRaw = targetGeo?.getAttribute('aRawElev') as
    | THREE.BufferAttribute
    | undefined;
  const existingAo = targetGeo?.getAttribute('aAo') as
    | THREE.BufferAttribute
    | undefined;
  const canReuseBuffers =
    Boolean(targetGeo) &&
    existingPos?.count === vCount &&
    existingNorm?.count === vCount &&
    existingUv?.count === vCount &&
    existingRaw?.count === vCount &&
    existingAo?.count === vCount;

  const positions = canReuseBuffers
    ? (existingPos!.array as Float32Array)
    : new Float32Array(vCount * 3);
  const normals = canReuseBuffers
    ? (existingNorm!.array as Float32Array)
    : new Float32Array(vCount * 3);
  const uvs = canReuseBuffers
    ? (existingUv!.array as Float32Array)
    : new Float32Array(vCount * 2);
  const rawElevs = canReuseBuffers
    ? (existingRaw!.array as Float32Array)
    : new Float32Array(vCount);
  const aos = canReuseBuffers
    ? (existingAo!.array as Float32Array)
    : new Float32Array(vCount);

  const sampleDelta = Math.max(12, bounds.tileMeters / segs);
  const hasCalOffset =
    Math.abs(elevTransform.dx) > 1e-4 ||
    Math.abs(elevTransform.dy) > 1e-4 ||
    Math.abs(elevTransform.scale - 1) > 1e-5;

  const sampleCalElev = (wx: number, wy: number): number | null => {
    if (!elevationGrid) return null;
    if (hasCalOffset) {
      const inv = inverseTransformWorldPoint({ x: wx, y: wy }, elevTransform);
      return sampleElevationMeters(elevationGrid, inv.x, inv.y);
    }
    return sampleElevationMeters(elevationGrid, wx, wy);
  };

  let pPtr = 0;
  let uvPtr = 0;
  let vIdx = 0;

  for (let row = 0; row <= segs; row++) {
    const v = row / segs;
    const wy = bounds.north - v * bounds.tileMeters;
    for (let col = 0; col <= segs; col++) {
      const u = col / segs;
      const wx = bounds.west + u * bounds.tileMeters;

      let elev = 0;
      let rawC = 0;
      let nx = 0;
      let ny = 1;
      let nz = 0;
      let ao = 1.0;

      if (elevationGrid) {
        const sampled = sampleCalElev(wx, wy);
        rawC = sampled ?? -65;

        if (showRelief) {
          const clamped = Math.max(-1.8, rawC);
          elev = clamped * elevScale;

          const eEast = Math.max(-1.8, sampleCalElev(wx + sampleDelta, wy) ?? clamped);
          const eWest = Math.max(-1.8, sampleCalElev(wx - sampleDelta, wy) ?? clamped);
          const eNorth = Math.max(-1.8, sampleCalElev(wx, wy + sampleDelta) ?? clamped);
          const eSouth = Math.max(-1.8, sampleCalElev(wx, wy - sampleDelta) ?? clamped);

          const dzdx = ((eEast - eWest) * elevScale) / (2 * sampleDelta);
          const dzdy = ((eNorth - eSouth) * elevScale) / (2 * sampleDelta);
          const invLen = 1 / Math.hypot(dzdx, 1, dzdy);
          nx = -dzdx * invLen;
          ny = invLen;
          nz = dzdy * invLen;

          const avgNeighbors = (eEast + eWest + eNorth + eSouth) * 0.25;
          const concavity =
            (clamped - avgNeighbors) / Math.max(8, sampleDelta * 0.16);
          ao = Math.max(0.74, Math.min(1.06, 1.0 + concavity * 0.18));
        }
      }

      positions[pPtr] = wx;
      positions[pPtr + 1] = elev;
      positions[pPtr + 2] = -wy;

      normals[pPtr] = nx;
      normals[pPtr + 1] = ny;
      normals[pPtr + 2] = nz;
      pPtr += 3;

      uvs[uvPtr] = u;
      uvs[uvPtr + 1] = v;
      uvPtr += 2;

      rawElevs[vIdx] = rawC;
      aos[vIdx] = ao;
      vIdx++;
    }
  }

  if (canReuseBuffers && targetGeo) {
    existingPos!.needsUpdate = true;
    existingNorm!.needsUpdate = true;
    existingUv!.needsUpdate = true;
    existingRaw!.needsUpdate = true;
    existingAo!.needsUpdate = true;
    targetGeo.computeBoundingSphere();
    return targetGeo;
  }

  const indices = new Uint16Array(segs * segs * 6);
  let idx = 0;
  for (let row = 0; row < segs; row++) {
    for (let col = 0; col < segs; col++) {
      const i0 = row * cols + col;
      const i1 = i0 + 1;
      const i2 = i0 + cols;
      const i3 = i2 + 1;
      indices[idx++] = i0;
      indices[idx++] = i2;
      indices[idx++] = i1;
      indices[idx++] = i1;
      indices[idx++] = i2;
      indices[idx++] = i3;
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setAttribute('aRawElev', new THREE.BufferAttribute(rawElevs, 1));
  geo.setAttribute('aAo', new THREE.BufferAttribute(aos, 1));
  geo.setIndex(new THREE.BufferAttribute(indices, 1));
  geo.computeBoundingSphere();
  return geo;
}

function buildRouteRibbonGeometry(
  worldPath: Array<[number, number]>,
  elevationGrid: ElevationGrid | null,
  showRelief: boolean,
  elevScale: number,
  halfWidthMeters: number,
  liftMeters: number
): THREE.BufferGeometry {
  const geo = new THREE.BufferGeometry();
  if (worldPath.length < 2) {
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(0), 3));
    return geo;
  }

  const vCount = worldPath.length * 2;
  const positions = new Float32Array(vCount * 3);
  const segCount = worldPath.length - 1;
  const indices = new Uint32Array(segCount * 6);
  let ptr = 0;

  for (let i = 0; i < worldPath.length; i++) {
    const [wx, wy] = worldPath[i];
    const prev = worldPath[Math.max(0, i - 1)];
    const next = worldPath[Math.min(worldPath.length - 1, i + 1)];
    let dx = next[0] - prev[0];
    let dy = next[1] - prev[1];
    const len = Math.hypot(dx, dy) || 1;
    dx /= len;
    dy /= len;
    const px = -dy * halfWidthMeters;
    const py = dx * halfWidthMeters;

    const rawElev =
      showRelief && elevationGrid
        ? Math.max(0, sampleElevationMeters(elevationGrid, wx, wy) ?? 0)
        : 0;
    const z = rawElev * elevScale + liftMeters;

    positions[ptr++] = wx + px;
    positions[ptr++] = z;
    positions[ptr++] = -(wy + py);

    positions[ptr++] = wx - px;
    positions[ptr++] = z;
    positions[ptr++] = -(wy - py);
  }

  let idxPtr = 0;
  for (let i = 0; i < segCount; i++) {
    const a = i * 2;
    const b = a + 1;
    const c = a + 2;
    const d = a + 3;
    indices[idxPtr++] = a;
    indices[idxPtr++] = b;
    indices[idxPtr++] = c;
    indices[idxPtr++] = b;
    indices[idxPtr++] = d;
    indices[idxPtr++] = c;
  }

  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setIndex(new THREE.BufferAttribute(indices, 1));
  geo.computeVertexNormals();
  geo.computeBoundingSphere();
  return geo;
}

export const Gtadb3DMapCanvas: React.FC<Gtadb3DMapCanvasProps> = React.memo(
  ({
    theme,
    tileStyle,
    camera,
    onCameraChange,
    terrainFilters,
    markerMode,
    onChangeMarkerMode,
    focusClarityMode = false,
    elevationGrid,
    wireframeData,
    sections,
    locations,
    searchText,
    selectedLocationId,
    highlightedLocationId = null,
    discoveredIds,
    onSelectLocation,
    showDistrictZones,
    mapPickMode,
    onMapPickPosition,
    pendingWaypointWorldPoint,
    routeStops,
    routeProfile,
    routeSummary,
    mapCalibration,
    legendOverrides = EMPTY_LEGEND_OVERRIDES,
    showShipwrecks = true,
    registerCaptureFlush,
    registerClearGpuCache,
    registerGpuTelemetry,
    powerSaverMode = false,
    isMapVisible = true,
    onMinimapTelemetry,
  }) => {
    const containerRef = useRef<HTMLDivElement | null>(null);
    const canvasRef = useRef<HTMLCanvasElement | null>(null);
    const magnifierCanvasRef = useRef<HTMLCanvasElement | null>(null);

    const [viewport, setViewport] = useState({ width: 1280, height: 760 });
    const [displayPose, setDisplayPose] = useState<LiveCameraPose>(() =>
      cameraToLivePose(camera)
    );
    const [hoveredId, setHoveredId] = useState<string | null>(null);
    const [hoveredClusterId, setHoveredClusterId] = useState<string | null>(
      null
    );
    const [expandedCluster, setExpandedCluster] =
      useState<IsolatedClusterState | null>(null);
    const lastDomMarkerSyncTsRef = useRef<number>(0);
    const [spotlightPos, setSpotlightPos] = useState<{
      x: number;
      y: number;
    } | null>(null);
    const [spotlightAnchorWorld, setSpotlightAnchorWorld] =
      useState<GtadbWorldPoint | null>(null);
    const [spotlightMag, setSpotlightMag] = useState<number>(
      SPOTLIGHT_DEFAULT_MAGNIFICATION
    );
    const [isDraggingSpotlightDock, setIsDraggingSpotlightDock] =
      useState(false);
    const [spotlightPulseKey, setSpotlightPulseKey] = useState(0);
    const [webglUnavailable, setWebglUnavailable] = useState(false);
    const [renderNonce, setRenderNonce] = useState(0);

    // 60-120+ FPS Decoupled Physics State Refs
    const livePoseRef = useRef<LiveCameraPose>(cameraToLivePose(camera));
    const targetPoseRef = useRef<LiveCameraPose>(cameraToLivePose(camera));
    const velocityRef = useRef<CameraVelocity>({
      vx: 0,
      vy: 0,
      vHeading: 0,
      vTilt: 0,
    });
    const lastCommittedPoseRef = useRef<LiveCameraPose>(
      cameraToLivePose(camera)
    );
    const isExternalGlideRef = useRef(false);
    const isDraggingRef = useRef(false);
    const isDraggingSpotlightDockRef = useRef(false);
    isDraggingSpotlightDockRef.current = isDraggingSpotlightDock;
    const dockDragSessionRef = useRef<{
      pointerId: number;
      startPointerX: number;
      startPointerY: number;
      startLensX: number;
      startLensY: number;
    } | null>(null);
    const spotlightPulseTimerRef = useRef<number | null>(null);
    const lastReactSyncTsRef = useRef(0);
    const lastCanvasTapRef = useRef<CanvasTapSample | null>(null);
    const lastDoubleTapActivateTsRef = useRef<number>(0);
    const spotlightAnchorWorldRef = useRef<GtadbWorldPoint | null>(null);
    spotlightAnchorWorldRef.current = spotlightAnchorWorld;
    const spotlightMagRef = useRef<number>(SPOTLIGHT_DEFAULT_MAGNIFICATION);
    spotlightMagRef.current = spotlightMag;
    const activeSpotlightPosRef = useRef<{ x: number; y: number }>({
      x: 640,
      y: 380,
    });
    const physicsRafRef = useRef<number | null>(null);
    const pacingTimerRef = useRef<number | null>(null);
    const lastFrameTsRef = useRef<number>(0);

    const threeRef = useRef<ThreeSceneRuntime | null>(null);
    const isSoftwareGlRef = useRef<boolean>(false);

    const tileCacheRef = useRef<Map<string, TileCacheEntry>>(new Map());
    const tileMeshCacheRef = useRef<Map<string, TerrainTileMeshEntry>>(
      new Map()
    );
    const recycledTileSlotPoolRef = useRef<TerrainTileMeshEntry[]>([]);
    const idleTrimCountRef = useRef<number>(0);
    const fpsEstimateRef = useRef<number>(60);
    const illustratedTexRef = useRef<THREE.Texture | null>(null);
    const illustratedLoadStateRef = useRef<
      'idle' | 'loading' | 'ready' | 'error'
    >('idle');
    const buildingThreeRef = useRef<SolidBuildingThreeState | null>(null);
    const wreckThreeRef = useRef<ShipwreckThreeState | null>(null);
    const sectionThreeRef = useRef<SectionThreeState | null>(null);
    const routeThreeRef = useRef<RouteThreeState | null>(null);

    const renderFrameRef = useRef<(unbudgeted?: boolean) => boolean>(
      () => false
    );
    const wakeLoopRef = useRef<() => void>(() => {});

    const latestRef = useRef({
      theme,
      tileStyle,
      camera,
      terrainFilters,
      markerMode,
      onChangeMarkerMode,
      focusClarityMode,
      elevationGrid,
      wireframeData,
      sections,
      locations,
      onSelectLocation,
      showDistrictZones,
      routeSummary,
      routeProfile,
      mapCalibration,
      legendOverrides,
      showShipwrecks,
      powerSaverMode,
      isMapVisible,
      viewport,
      onCameraChange,
      onMinimapTelemetry,
    });
    latestRef.current = {
      theme,
      tileStyle,
      camera,
      terrainFilters,
      markerMode,
      onChangeMarkerMode,
      focusClarityMode,
      elevationGrid,
      wireframeData,
      sections,
      locations,
      onSelectLocation,
      showDistrictZones,
      routeSummary,
      routeProfile,
      mapCalibration,
      legendOverrides,
      showShipwrecks,
      powerSaverMode,
      isMapVisible,
      viewport,
      onCameraChange,
      onMinimapTelemetry,
    };

    const elevScale = terrainFilters.showElevationRelief ? 1.55 : 1.0;
    const elevLayerTransform = useMemo(
      () => resolveLayerTransform(mapCalibration, tileStyle, 'elevation'),
      [mapCalibration, tileStyle]
    );
    const districtsLayerTransform = useMemo(
      () => resolveLayerTransform(mapCalibration, tileStyle, 'districts'),
      [mapCalibration, tileStyle]
    );

    const buildMatricesForPose = useCallback(
      (pose: LiveCameraPose): GtadbCameraMatrices => {
        const {
          camera: baseCam,
          elevationGrid: curElev,
          terrainFilters: curFilters,
          viewport: curVp,
        } = latestRef.current;
        const curElevScale = curFilters.showElevationRelief ? 1.55 : 1.0;
        const rawElev =
          curFilters.showElevationRelief && curElev
            ? Math.max(
                0,
                sampleElevationMeters(curElev, pose.worldX, pose.worldY) ?? 0
              ) * curElevScale
            : 0;
        return buildGtadbCameraMatrices(
          livePoseToCamera(pose, baseCam),
          curVp.width,
          curVp.height,
          rawElev * 0.45
        );
      },
      []
    );

    const displayCameraMatrices: GtadbCameraMatrices = useMemo(() => {
      const rawElev =
        terrainFilters.showElevationRelief && elevationGrid
          ? Math.max(
              0,
              sampleElevationMeters(
                elevationGrid,
                displayPose.worldX,
                displayPose.worldY
              ) ?? 0
            ) * elevScale
          : 0;
      return buildGtadbCameraMatrices(
        livePoseToCamera(displayPose, camera),
        viewport.width,
        viewport.height,
        rawElev * 0.45
      );
    }, [
      camera,
      displayPose,
      elevScale,
      elevationGrid,
      terrainFilters.showElevationRelief,
      viewport.height,
      viewport.width,
    ]);

    const cameraMatricesRef = useRef<GtadbCameraMatrices>(
      displayCameraMatrices
    );
    cameraMatricesRef.current = displayCameraMatrices;

    // Observe container dimensions
    useEffect(() => {
      const el = containerRef.current;
      if (!el) return;
      const updateSize = () => {
        const rect = el.getBoundingClientRect();
        if (rect.width > 10 && rect.height > 10) {
          setViewport({
            width: Math.round(rect.width),
            height: Math.round(rect.height),
          });
        }
      };
      updateSize();
      const ro = new ResizeObserver(updateSize);
      ro.observe(el);
      return () => ro.disconnect();
    }, []);

    // Smoothly glide camera on external updates (region jump, POI focus, sliders, reset north)
    useEffect(() => {
      const incoming = cameraToLivePose(camera);
      if (posesDiffer(incoming, lastCommittedPoseRef.current)) {
        isExternalGlideRef.current = true;
        lastCommittedPoseRef.current = { ...incoming };
        targetPoseRef.current = { ...incoming };
        velocityRef.current = { vx: 0, vy: 0, vHeading: 0, vTilt: 0 };
        wakeLoopRef.current();
      }
    }, [
      camera.worldCenter?.x,
      camera.worldCenter?.y,
      camera.zoom,
      camera.tilt,
      camera.heading,
    ]);

    const disposeBuildingThree = useCallback(
      (state: SolidBuildingThreeState | null) => {
        if (!state) return;
        state.solidMesh?.removeFromParent();
        state.edgeLines?.removeFromParent();
        state.shadowMesh?.removeFromParent();
        state.solidGeo?.dispose();
        state.edgeGeo?.dispose();
        state.edgeMat?.dispose();
        state.shadowGeo?.dispose();
        state.shadowMat?.dispose();
      },
      []
    );

    const disposeWreckThree = useCallback((state: ShipwreckThreeState | null) => {
      if (!state) return;
      state.mesh?.removeFromParent();
      state.geo?.dispose();
      state.mat?.dispose();
    }, []);

    const disposeSectionThree = useCallback((state: SectionThreeState | null) => {
      if (!state) return;
      state.lines?.removeFromParent();
      state.geo?.dispose();
      state.mat?.dispose();
    }, []);

    const disposeRouteThree = useCallback((state: RouteThreeState | null) => {
      if (!state) return;
      state.outerMesh.removeFromParent();
      state.innerMesh.removeFromParent();
      state.outerGeo.dispose();
      state.outerMat.dispose();
      state.innerGeo.dispose();
      state.innerMat.dispose();
    }, []);

    // Initialize Three.js PBR WebGLRenderer, RoomEnvironment PMREM, SkyDome, and Lighting Rig
    useEffect(() => {
      const canvas = canvasRef.current;
      if (!canvas) return;

      const isSoftwareGl = detectSoftwareWebGL();
      isSoftwareGlRef.current = isSoftwareGl;

      let renderer: THREE.WebGLRenderer;
      try {
        renderer = new THREE.WebGLRenderer({
          canvas,
          antialias: !isSoftwareGl && !latestRef.current.powerSaverMode,
          alpha: false,
          powerPreference: latestRef.current.powerSaverMode
            ? 'low-power'
            : 'high-performance',
        });
      } catch (err) {
        setWebglUnavailable(true);
        recordDiagnosticEvent({
          source: 'webgl',
          severity: 'error',
          message:
            err instanceof Error
              ? `WebGL initialization failed: ${err.message}`
              : 'WebGL initialization failed.',
        });
        return;
      }

      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.08;
      renderer.setPixelRatio(
        isSoftwareGl || latestRef.current.powerSaverMode
          ? 1
          : Math.min(window.devicePixelRatio || 1, 1.75)
      );
      renderer.shadowMap.enabled = !isSoftwareGl && !latestRef.current.powerSaverMode;
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;

      const maxAniso = isSoftwareGl
        ? 1
        : Math.min(8, renderer.capabilities.getMaxAnisotropy() || 1);

      const scene = new THREE.Scene();
      const threeCam = new THREE.PerspectiveCamera(44, 16 / 9, 40, 90000);

      // Studio PBR Environment reflection map
      const pmremGenerator = new THREE.PMREMGenerator(renderer);
      const envRT = pmremGenerator.fromScene(new RoomEnvironment(), 0.04);
      scene.environment = envRT.texture;
      scene.environmentIntensity = 0.72;
      pmremGenerator.dispose();

      const fallbackWhiteTex = createFallbackWhiteTexture();
      const elevDataTex = buildElevationDataTexture(latestRef.current.elevationGrid);

      const sharedUniforms: LeonidaSharedShaderUniforms = {
        uIsDark: { value: latestRef.current.theme === 'dark' ? 1 : 0 },
        uIllustratedMode: {
          value: latestRef.current.tileStyle === 'illustrated' ? 1 : 0,
        },
        uUltraLand: {
          value: latestRef.current.terrainFilters.ultraRealisticLand ? 1 : 0,
        },
        uUltraWater: {
          value: latestRef.current.terrainFilters.ultraRealisticWater ? 1 : 0,
        },
        uComicStyle: {
          value: latestRef.current.terrainFilters.comicBookStyle === true ? 1 : 0,
        },
        uFocusMode: { value: latestRef.current.focusClarityMode ? 1 : 0 },
        uCyberStyle: { value: 0 },
        uElevDataTex: { value: elevDataTex },
        uElevDataAvailable: { value: latestRef.current.elevationGrid ? 1 : 0 },
        uElevAdjust: { value: new THREE.Vector2(1, 0) },
        uElevInvTransform: { value: new THREE.Vector3(0, 0, 1) },
        uCamTargetWorld: {
          value: new THREE.Vector2(
            livePoseRef.current.worldX,
            -livePoseRef.current.worldY
          ),
        },
        uViewRadius: { value: 3200 },
        uTileGridBounds: {
          value: new THREE.Vector4(-16384, 8192, -16384, 16384),
        },
      };

      const skyDome = createSkyDomeMesh();
      scene.add(skyDome.mesh);

      const oceanSkirt = createOceanSkirtMesh(sharedUniforms);
      scene.add(oceanSkirt.mesh);

      const fog = new THREE.FogExp2(0x7ecae8, 0.00003);
      scene.fog = fog;

      // Balanced 3-point outdoor aerial rig: warm key sun + cool sky/ground hemisphere + rim fill
      const hemiLight = new THREE.HemisphereLight(0xb8e4ff, 0x3f5e52, 0.95);
      scene.add(hemiLight);

      const sunLight = new THREE.DirectionalLight(0xfff1d8, 2.3);
      sunLight.castShadow = !isSoftwareGl && !latestRef.current.powerSaverMode;
      sunLight.shadow.mapSize.set(1024, 1024);
      sunLight.shadow.camera.near = 500;
      sunLight.shadow.camera.far = 36000;
      sunLight.shadow.bias = -0.0004;
      sunLight.shadow.normalBias = 0.025;
      scene.add(sunLight);
      scene.add(sunLight.target);

      const rimLight = new THREE.DirectionalLight(0x7fd4ff, 0.42);
      rimLight.castShadow = false;
      scene.add(rimLight);
      scene.add(rimLight.target);

      const terrainGroup = new THREE.Group();
      const wreckGroup = new THREE.Group();
      const sectionsGroup = new THREE.Group();
      const buildingsGroup = new THREE.Group();
      const routeGroup = new THREE.Group();

      scene.add(terrainGroup);
      scene.add(wreckGroup);
      scene.add(sectionsGroup);
      scene.add(buildingsGroup);
      scene.add(routeGroup);

      const buildingPbrMat = createBuildingPbrMaterial(sharedUniforms);

      threeRef.current = {
        renderer,
        scene,
        threeCam,
        envRT,
        fallbackWhiteTex,
        elevDataTex,
        elevGridRef: latestRef.current.elevationGrid,
        sharedUniforms,
        skyDome,
        oceanSkirt,
        fog,
        hemiLight,
        sunLight,
        rimLight,
        terrainGroup,
        wreckGroup,
        sectionsGroup,
        buildingsGroup,
        buildingPbrMat,
        routeGroup,
        maxAniso,
        lastTargetW: 0,
        lastTargetH: 0,
        lastDpr: 0,
        compiledInitial: false,
      };
      setWebglUnavailable(false);

      const handleContextLost = (ev: Event) => {
        ev.preventDefault();
        threeRef.current = null;
        recordDiagnosticEvent({
          source: 'webgl',
          severity: 'warn',
          message: 'WebGL context was lost; awaiting automatic GPU recovery.',
        });
      };
      const handleContextRestored = () => {
        recordDiagnosticEvent({
          source: 'recovery',
          severity: 'info',
          message: 'WebGL context restored and 3D scene re-initialized.',
        });
        setRenderNonce((n) => n + 1);
      };

      canvas.addEventListener('webglcontextlost', handleContextLost);
      canvas.addEventListener('webglcontextrestored', handleContextRestored);

      return () => {
        canvas.removeEventListener('webglcontextlost', handleContextLost);
        canvas.removeEventListener(
          'webglcontextrestored',
          handleContextRestored
        );

        for (const entry of tileCacheRef.current.values()) {
          entry.texture?.dispose();
          entry.texture = null;
        }
        illustratedTexRef.current?.dispose();
        illustratedTexRef.current = null;
        illustratedLoadStateRef.current = 'idle';
        for (const meshEntry of tileMeshCacheRef.current.values()) {
          meshEntry.mesh.removeFromParent();
          meshEntry.geo.dispose();
          meshEntry.mat.dispose();
        }
        tileMeshCacheRef.current.clear();
        for (const slot of recycledTileSlotPoolRef.current) {
          slot.mesh.removeFromParent();
          slot.geo.dispose();
          slot.mat.dispose();
        }
        recycledTileSlotPoolRef.current = [];

        disposeBuildingThree(buildingThreeRef.current);
        buildingThreeRef.current = null;

        disposeWreckThree(wreckThreeRef.current);
        wreckThreeRef.current = null;

        disposeSectionThree(sectionThreeRef.current);
        sectionThreeRef.current = null;

        disposeRouteThree(routeThreeRef.current);
        routeThreeRef.current = null;

        const rt = threeRef.current;
        if (rt) {
          rt.buildingPbrMat.dispose();
          rt.oceanSkirt.dispose();
          rt.skyDome.dispose();
          rt.fallbackWhiteTex.dispose();
          rt.elevDataTex.dispose();
          rt.envRT.dispose();
          rt.renderer.dispose();
        }
        threeRef.current = null;
      };
    }, [
      disposeBuildingThree,
      disposeRouteThree,
      disposeSectionThree,
      disposeWreckThree,
      renderNonce,
    ]);

    // Sync elevation DataTexture & rebuild displaced terrain chunks when relief settings change
    useEffect(() => {
      const rt = threeRef.current;
      if (rt) {
        if (rt.elevGridRef !== elevationGrid) {
          rt.elevDataTex.dispose();
          rt.elevDataTex = buildElevationDataTexture(elevationGrid);
          rt.elevGridRef = elevationGrid;
          rt.sharedUniforms.uElevDataTex.value = rt.elevDataTex;
          rt.sharedUniforms.uElevDataAvailable.value = elevationGrid ? 1 : 0;
        }
      }
      for (const entry of tileMeshCacheRef.current.values()) {
        entry.mesh.removeFromParent();
        entry.geo.dispose();
        entry.mat.dispose();
      }
      tileMeshCacheRef.current.clear();
      for (const slot of recycledTileSlotPoolRef.current) {
        slot.mesh.removeFromParent();
        slot.geo.dispose();
        slot.mat.dispose();
      }
      recycledTileSlotPoolRef.current = [];
      wakeLoopRef.current();
    }, [
      elevationGrid,
      terrainFilters.showElevationRelief,
      elevLayerTransform.dx,
      elevLayerTransform.dy,
      elevLayerTransform.scale,
    ]);

    // Tile image streaming & LRU cache (async decode, zero main-thread stutter)
    const requestTile = useCallback(
      (
        tileSet: GtadbTileStyle,
        z: number,
        x: number,
        y: number
      ): TileCacheEntry => {
        const key = `${tileSet}:${z}:${x}:${y}`;
        const cache = tileCacheRef.current;
        const existing = cache.get(key);
        if (existing) {
          existing.lastUsed = performance.now();
          return existing;
        }

        const entry: TileCacheEntry = {
          key,
          tileSet,
          z,
          x,
          y,
          status: 'loading',
          img: null,
          texture: null,
          lastUsed: performance.now(),
        };
        cache.set(key, entry);

        const adaptive = computeAdaptiveRenderProfile({
          nativeDpr: typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1,
          isSoftwareGl: isSoftwareGlRef.current,
          isInteracting: isDraggingRef.current || isExternalGlideRef.current,
          tiltDeg: livePoseRef.current.tilt,
          powerSaver: latestRef.current.powerSaverMode,
          isMapVisible: latestRef.current.isMapVisible,
          isTabHidden:
            typeof document !== 'undefined' && document.visibilityState === 'hidden',
        });
        if (cache.size > adaptive.maxTileCache) {
          const evictKeys = selectEvictableCacheKeys(
            Array.from(cache.values()).map((c) => ({
              key: c.key,
              lastUsed: c.lastUsed,
              isCurrentStyle: c.tileSet === tileSet,
            })),
            Math.max(48, adaptive.maxTileCache - 24)
          );
          for (const dropKey of evictKeys) {
            const item = cache.get(dropKey);
            if (!item) continue;
            item.texture?.dispose();
            item.texture = null;
            item.img = null;
            cache.delete(dropKey);
          }
        }

        const img = new Image();
        img.crossOrigin = 'anonymous';
        img.decoding = 'async';
        const finalizeReady = () => {
          if (img.naturalWidth === 0 || img.naturalHeight === 0) {
            entry.status = 'empty';
            return;
          }
          entry.img = img;
          entry.status = 'ready';
          wakeLoopRef.current();
        };
        img.onload = () => {
          if (typeof img.decode === 'function') {
            img.decode().then(finalizeReady).catch(finalizeReady);
          } else {
            finalizeReady();
          }
        };
        img.onerror = () => {
          entry.status = 'error';
        };
        img.src = getGtadbTileUrl(tileSet, z, x, y);
        return entry;
      },
      []
    );

    // Load shared clean illustrated Leonida map texture on demand and free off-style textures immediately
    useEffect(() => {
      if (tileStyle === 'illustrated') {
        for (const [key, entry] of tileCacheRef.current.entries()) {
          entry.texture?.dispose();
          entry.texture = null;
          entry.img = null;
          tileCacheRef.current.delete(key);
        }
      } else {
        if (illustratedTexRef.current) {
          illustratedTexRef.current.dispose();
          illustratedTexRef.current = null;
        }
        illustratedLoadStateRef.current = 'idle';
        for (const [key, entry] of tileCacheRef.current.entries()) {
          if (entry.tileSet !== tileStyle) {
            entry.texture?.dispose();
            entry.texture = null;
            entry.img = null;
            tileCacheRef.current.delete(key);
          }
        }
      }

      if (tileStyle !== 'illustrated') return;
      if (
        illustratedTexRef.current ||
        illustratedLoadStateRef.current === 'loading'
      ) {
        return;
      }
      const rt = threeRef.current;
      if (!rt) return;

      let cancelled = false;
      illustratedLoadStateRef.current = 'loading';
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.decoding = 'async';

      const finalize = () => {
        if (cancelled || !threeRef.current) return;
        if (img.naturalWidth === 0 || img.naturalHeight === 0) {
          illustratedLoadStateRef.current = 'error';
          return;
        }
        const tex = new THREE.Texture(img);
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.flipY = false;
        tex.wrapS = THREE.ClampToEdgeWrapping;
        tex.wrapT = THREE.ClampToEdgeWrapping;
        tex.generateMipmaps = true;
        tex.minFilter = THREE.LinearMipmapLinearFilter;
        tex.magFilter = THREE.LinearFilter;
        tex.anisotropy = Math.min(8, Math.max(1, threeRef.current.maxAniso || 1));
        tex.needsUpdate = true;
        illustratedTexRef.current?.dispose();
        illustratedTexRef.current = tex;
        illustratedLoadStateRef.current = 'ready';
        wakeLoopRef.current();
      };

      img.onload = () => {
        if (typeof img.decode === 'function') {
          img.decode().then(finalize).catch(finalize);
        } else {
          finalize();
        }
      };
      img.onerror = () => {
        if (!cancelled) {
          illustratedLoadStateRef.current = 'error';
        }
      };
      img.src = ILLUSTRATED_MAP_URL;

      return () => {
        cancelled = true;
        if (illustratedLoadStateRef.current === 'loading') {
          illustratedLoadStateRef.current = 'idle';
        }
      };
    }, [tileStyle, renderNonce]);

    // Prime overview z=0 tiles on tileStyle switch
    useEffect(() => {
      if (tileStyle === 'illustrated') return;
      for (let fy = 0; fy <= 3; fy++) {
        for (let fx = 0; fx <= 3; fx++) {
          if (tileInRange(tileStyle, 0, fx, fy)) {
            requestTile(tileStyle, 0, fx, fy);
          }
        }
      }
    }, [requestTile, tileStyle]);

    // Core Three.js PBR Frame Renderer
    const renderFrame = useCallback(
      (unbudgeted = false): boolean => {
        const canvas = canvasRef.current;
        const rt = threeRef.current;
        if (!canvas || !rt) return false;

        const {
          theme: curTheme,
          tileStyle: curStyle,
          terrainFilters: curFilters,
          markerMode: curMarkerMode,
          focusClarityMode: curFocusMode,
          elevationGrid: curElev,
          wireframeData: curWireframes,
          sections: curSections,
          showDistrictZones: curShowZones,
          routeSummary: curRoute,
          routeProfile: curProfile,
          mapCalibration: curCal,
          legendOverrides: curLegendOverrides,
          showShipwrecks: curShowShipwrecks,
          viewport: curVp,
        } = latestRef.current;

        const curEffectiveVis = resolveEffectiveLegendVisibility(
          livePoseRef.current.zoom,
          curLegendOverrides,
          {
            show3DWireframes: curFilters.show3DWireframes,
            showDistrictZones: curShowZones,
            showShipwrecks: curShowShipwrecks,
          }
        );

        const elevTransform = resolveLayerTransform(
          curCal,
          curStyle,
          'elevation'
        );
        const districtsTransform = resolveLayerTransform(
          curCal,
          curStyle,
          'districts'
        );
        const roadsTransform = resolveLayerTransform(curCal, curStyle, 'roads');
        const wireframesTransform = resolveLayerTransform(
          curCal,
          curStyle,
          'wireframes'
        );

        const cam = buildMatricesForPose(livePoseRef.current);
        cameraMatricesRef.current = cam;

        if (latestRef.current.onMinimapTelemetry) {
          const centerWorld: GtadbWorldPoint = {
            x: livePoseRef.current.worldX,
            y: livePoseRef.current.worldY,
          };
          const w = Math.max(1, curVp.width);
          const h = Math.max(1, curVp.height);
          const maxSpan = Math.max(
            4200,
            (w / Math.max(0.015, cam.pixelsPerMeter)) * 1.65
          );
          const tl = clampViewportCornerWorld(
            unprojectScreenToWorld(cam, 0, 0),
            centerWorld,
            maxSpan
          );
          const tr = clampViewportCornerWorld(
            unprojectScreenToWorld(cam, w, 0),
            centerWorld,
            maxSpan
          );
          const br = clampViewportCornerWorld(
            unprojectScreenToWorld(cam, w, h),
            centerWorld,
            maxSpan
          );
          const bl = clampViewportCornerWorld(
            unprojectScreenToWorld(cam, 0, h),
            centerWorld,
            maxSpan
          );
          latestRef.current.onMinimapTelemetry({
            centerWorld,
            headingDeg: livePoseRef.current.heading,
            zoom: livePoseRef.current.zoom,
            tilt: livePoseRef.current.tilt,
            viewportQuad: [tl, tr, br, bl],
          });
        }

        const isSoftwareGl = isSoftwareGlRef.current;
        const adaptive = computeAdaptiveRenderProfile({
          nativeDpr: typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1,
          isSoftwareGl,
          isInteracting: isDraggingRef.current || isExternalGlideRef.current,
          tiltDeg: livePoseRef.current.tilt,
          powerSaver: latestRef.current.powerSaverMode,
          isMapVisible: latestRef.current.isMapVisible,
          isTabHidden:
            typeof document !== 'undefined' && document.visibilityState === 'hidden',
        });

        const dpr = adaptive.targetDpr;
        const vpW = Math.max(1, curVp.width);
        const vpH = Math.max(1, curVp.height);
        if (
          rt.lastTargetW !== vpW ||
          rt.lastTargetH !== vpH ||
          rt.lastDpr !== dpr
        ) {
          rt.renderer.setPixelRatio(dpr);
          rt.renderer.setSize(vpW, vpH, false);
          rt.lastTargetW = vpW;
          rt.lastTargetH = vpH;
          rt.lastDpr = dpr;
        }
        if (rt.renderer.shadowMap.enabled !== adaptive.shadowsEnabled) {
          rt.renderer.shadowMap.enabled = adaptive.shadowsEnabled;
        }
        if (rt.sunLight.castShadow !== adaptive.shadowsEnabled) {
          rt.sunLight.castShadow = adaptive.shadowsEnabled;
        }

        const isDark = curTheme === 'dark';
        const styleMeta =
          GTADB_TILE_STYLE_OPTIONS.find((s) => s.id === curStyle) ??
          GTADB_TILE_STYLE_OPTIONS[0];
        const bgRgb = isDark ? styleMeta.darkOceanRgb : styleMeta.dayOceanRgb;
        const curElevScale = curFilters.showElevationRelief ? 1.55 : 1.0;
        const isComicStyle = curFilters.comicBookStyle === true;

        // Compute visible tile pyramid indices
        const tileZ = pixelsPerMeterToTileZoom(cam.pixelsPerMeter, curStyle);
        const visBounds = computeVisibleWorldBounds(cam);
        const tilesPerSide = 4 * Math.pow(2, tileZ);
        const tileMeters = 32768 / tilesPerSide;

        const minTx = Math.max(
          0,
          Math.floor((visBounds.minX + 16384) / tileMeters)
        );
        const maxTx = Math.min(
          tilesPerSide - 1,
          Math.floor((visBounds.maxX + 16384) / tileMeters)
        );
        const minTy = Math.max(
          0,
          Math.floor((16384 - visBounds.maxY) / tileMeters)
        );
        const maxTy = Math.min(
          tilesPerSide - 1,
          Math.floor((16384 - visBounds.minY) / tileMeters)
        );

        let drawTiles: Array<{ z: number; x: number; y: number }> = [];
        for (let ty = minTy; ty <= maxTy; ty++) {
          for (let tx = minTx; tx <= maxTx; tx++) {
            if (tileInRange(curStyle, tileZ, tx, ty)) {
              drawTiles.push({ z: tileZ, x: tx, y: ty });
            }
          }
        }

        if (drawTiles.length > 120 && tileZ > 0) {
          const activeZ = tileZ - 1;
          const lowerPerSide = 4 * Math.pow(2, activeZ);
          const lowerMeters = 32768 / lowerPerSide;
          const lx0 = Math.max(
            0,
            Math.floor((visBounds.minX + 16384) / lowerMeters)
          );
          const lx1 = Math.min(
            lowerPerSide - 1,
            Math.floor((visBounds.maxX + 16384) / lowerMeters)
          );
          const ly0 = Math.max(
            0,
            Math.floor((16384 - visBounds.maxY) / lowerMeters)
          );
          const ly1 = Math.min(
            lowerPerSide - 1,
            Math.floor((16384 - visBounds.minY) / lowerMeters)
          );
          drawTiles = [];
          for (let ty = ly0; ty <= ly1; ty++) {
            for (let tx = lx0; tx <= lx1; tx++) {
              if (tileInRange(curStyle, activeZ, tx, ty)) {
                drawTiles.push({ z: activeZ, x: tx, y: ty });
              }
            }
          }
        }

        // Update shared 8K satellite drone shader uniforms
        const depthViewRadius = Math.max(
          360,
          (Math.max(cam.width, cam.height) * 0.52) /
            Math.max(0.015, cam.pixelsPerMeter)
        );
        const su = rt.sharedUniforms;
        const isIllustrated = curStyle === 'illustrated';
        su.uIsDark.value = isDark ? 1.0 : 0.0;
        su.uIllustratedMode.value = isIllustrated ? 1.0 : 0.0;
        su.uUltraLand.value = curFilters.ultraRealisticLand ? 1.0 : 0.0;
        su.uUltraWater.value = curFilters.ultraRealisticWater ? 1.0 : 0.0;
        su.uComicStyle.value = isComicStyle ? 1.0 : 0.0;
        su.uFocusMode.value = curFocusMode ? 1.0 : 0.0;
        su.uCyberStyle.value = curStyle === 'dupzor,51' ? 0.25 : 0.0;
        su.uElevAdjust.value.set(
          elevTransform.elevationScale,
          elevTransform.elevationOffset
        );
        su.uElevInvTransform.value.set(
          elevTransform.dx,
          elevTransform.dy,
          elevTransform.scale
        );
        su.uCamTargetWorld.value.set(
          livePoseRef.current.worldX,
          -livePoseRef.current.worldY
        );
        su.uViewRadius.value = depthViewRadius;
        const activeGridZoom = drawTiles[0]?.z ?? tileZ;
        const gridBounds = getTileGridWorldBounds(curStyle, activeGridZoom);
        su.uTileGridBounds.value.set(
          gridBounds.minX,
          gridBounds.maxX,
          gridBounds.minY,
          gridBounds.maxY
        );
        rt.oceanSkirt.mesh.position.y = -18;

        // Update Day & Night Satellite Drone Lighting + Sky + Horizon Fog
        rt.skyDome.uniforms.uIsDark.value = isDark ? 1.0 : 0.0;
        rt.skyDome.uniforms.uHorizonDay.value.setHex(
          isIllustrated ? 0x086e83 : 0x8fd6f2
        );
        rt.skyDome.uniforms.uZenithDay.value.setHex(
          isIllustrated ? 0x074b63 : 0x0b4c8c
        );
        rt.skyDome.uniforms.uHorizonNight.value.setHex(
          isIllustrated ? 0x051c30 : 0x132b4f
        );
        const targetX = livePoseRef.current.worldX;
        const targetZ = -livePoseRef.current.worldY;
        const shadowHalfExtent = Math.max(
          950,
          Math.min(6800, depthViewRadius * 1.35)
        );

        if (isDark) {
          rt.renderer.toneMappingExposure = 1.12;
          rt.scene.environmentIntensity = 0.38;
          rt.fog.color.setHex(
            curFocusMode ? 0x0b1220 : isIllustrated ? 0x051c30 : 0x0d2142
          );
          rt.fog.density = 0.000032;
          rt.renderer.setClearColor(rt.fog.color, 1);

          rt.hemiLight.color.setHex(0x284578);
          rt.hemiLight.groundColor.setHex(0x091120);
          rt.hemiLight.intensity = 0.68;

          rt.sunLight.color.setHex(0xa8cbff);
          rt.sunLight.intensity = 1.08;
          rt.sunLight.position.set(targetX + 8000, 10500, targetZ - 7500);
          rt.sunLight.target.position.set(targetX, 0, targetZ);

          rt.rimLight.color.setHex(0xd44896);
          rt.rimLight.intensity = 0.35;
          rt.rimLight.position.set(targetX - 7000, 4000, targetZ + 7000);
          rt.rimLight.target.position.set(targetX, 0, targetZ);
        } else {
          rt.renderer.toneMappingExposure = 0.96;
          rt.scene.environmentIntensity = 0.45;
          rt.fog.color.setHex(
            curFocusMode ? 0xc8dbe8 : isIllustrated ? 0x086e83 : 0x76c2e4
          );
          rt.fog.density = 0.000024;
          rt.renderer.setClearColor(rt.fog.color, 1);

          rt.hemiLight.color.setHex(0x9ed8f8);
          rt.hemiLight.groundColor.setHex(0x30483e);
          rt.hemiLight.intensity = 0.72;

          rt.sunLight.color.setHex(0xfff0d4);
          rt.sunLight.intensity = 1.95;
          rt.sunLight.position.set(targetX - 9500, 11500, targetZ - 8000);
          rt.sunLight.target.position.set(targetX, 0, targetZ);

          rt.rimLight.color.setHex(0x7fd4ff);
          rt.rimLight.intensity = 0.36;
          rt.rimLight.position.set(targetX + 8000, 5000, targetZ + 7000);
          rt.rimLight.target.position.set(targetX, 0, targetZ);
        }

        if (rt.sunLight.castShadow) {
          rt.sunLight.shadow.camera.left = -shadowHalfExtent;
          rt.sunLight.shadow.camera.right = shadowHalfExtent;
          rt.sunLight.shadow.camera.top = shadowHalfExtent;
          rt.sunLight.shadow.camera.bottom = -shadowHalfExtent;
          rt.sunLight.shadow.camera.updateProjectionMatrix();
        }

        let texUploadsThisFrame = 0;
        let meshBuildsThisFrame = 0;
        let hasPendingGpuWork = false;

        const ensureThreeTexture = (
          entry: TileCacheEntry
        ): THREE.Texture | null => {
          if (entry.texture) return entry.texture;
          if (!entry.img || entry.status !== 'ready') return null;
          if (!unbudgeted && texUploadsThisFrame >= MAX_TEX_UPLOADS_PER_FRAME) {
            hasPendingGpuWork = true;
            return null;
          }
          const tex = new THREE.Texture(entry.img);
          tex.colorSpace = THREE.SRGBColorSpace;
          tex.flipY = false;
          tex.wrapS = THREE.ClampToEdgeWrapping;
          tex.wrapT = THREE.ClampToEdgeWrapping;
          tex.generateMipmaps = true;
          tex.minFilter = THREE.LinearMipmapLinearFilter;
          tex.magFilter = THREE.LinearFilter;
          tex.anisotropy = Math.min(8, Math.max(1, rt.maxAniso || 1));
          tex.needsUpdate = true;
          entry.texture = tex;
          texUploadsThisFrame++;
          return tex;
        };

        // Pass 1: 8K Satellite Terrain & Bathymetric Water Tiles
        const meshCache = tileMeshCacheRef.current;
        for (const cachedTile of meshCache.values()) {
          cachedTile.mesh.visible = false;
        }

        for (const t of drawTiles) {
          let uvX = 0;
          let uvY = 0;
          let uvW = 1;
          let uvH = 1;
          let tex: THREE.Texture | null = null;
          let hasRealTex = false;

          if (isIllustrated) {
            const tb = tileWorldBounds(t.z, t.x, t.y);
            const rect = computeIllustratedTileUvRect(
              tb.west,
              tb.east,
              tb.south,
              tb.north
            );
            uvX = rect.uvX;
            uvY = rect.uvY;
            uvW = rect.uvW;
            uvH = rect.uvH;
            if (rect.overlaps) {
              if (illustratedTexRef.current) {
                tex = illustratedTexRef.current;
                hasRealTex = true;
              } else if (
                illustratedLoadStateRef.current === 'loading' ||
                illustratedLoadStateRef.current === 'idle'
              ) {
                hasPendingGpuWork = true;
              }
            }
          } else {
            const entry = requestTile(curStyle, t.z, t.x, t.y);
            tex = entry.status === 'ready' ? ensureThreeTexture(entry) : null;
            if (!tex) {
              let pz = t.z - 1;
              let px = t.x >> 1;
              let py = t.y >> 1;
              while (pz >= 0) {
                const parentEntry = tileCacheRef.current.get(
                  `${curStyle}:${pz}:${px}:${py}`
                );
                if (parentEntry && parentEntry.status === 'ready') {
                  const parentTex = ensureThreeTexture(parentEntry);
                  if (parentTex) {
                    const scale = Math.pow(2, t.z - pz);
                    uvX = (t.x - px * scale) / scale;
                    uvY = (t.y - py * scale) / scale;
                    uvW = 1 / scale;
                    uvH = 1 / scale;
                    tex = parentTex;
                    break;
                  }
                }
                pz--;
                px >>= 1;
                py >>= 1;
              }
            }
            hasRealTex = Boolean(tex);
            if (!hasRealTex && entry.status === 'loading') {
              hasPendingGpuWork = true;
            }
          }

          const boundTex = tex ?? rt.fallbackWhiteTex;

          const meshKey = `${t.z}:${t.x}:${t.y}`;
          let tileMesh = meshCache.get(meshKey);
          if (!tileMesh) {
            if (!unbudgeted && meshBuildsThisFrame >= MAX_MESH_BUILDS_PER_FRAME) {
              hasPendingGpuWork = true;
              // Keep already-cached lower-LOD ancestor mesh visible so zero black holes appear
              let pz = t.z - 1;
              let px = t.x >> 1;
              let py = t.y >> 1;
              while (pz >= 0) {
                const ancestorMesh = meshCache.get(`${pz}:${px}:${py}`);
                if (ancestorMesh) {
                  ancestorMesh.mesh.visible = true;
                  ancestorMesh.lastUsed = performance.now();
                  break;
                }
                pz--;
                px >>= 1;
                py >>= 1;
              }
              continue;
            }
            const segs = getTileGridSegmentCount(t.z, isSoftwareGl);
            const recycledIdx = recycledTileSlotPoolRef.current.findIndex(
              (slot) => slot.segs === segs
            );
            const recycledSlot =
              recycledIdx >= 0
                ? recycledTileSlotPoolRef.current.splice(recycledIdx, 1)[0]
                : undefined;

            if (recycledSlot) {
              buildDisplacedTileGeometry(
                t.z,
                t.x,
                t.y,
                curElev,
                curFilters.showElevationRelief,
                curElevScale,
                isSoftwareGl,
                elevTransform,
                recycledSlot.geo
              );
              if (recycledSlot.mat.map !== boundTex) {
                recycledSlot.mat.map = boundTex;
                recycledSlot.mat.needsUpdate = true;
              }
              recycledSlot.tileUniforms.uTileUvRect.value.set(uvX, uvY, uvW, uvH);
              recycledSlot.tileUniforms.uHasTileTex.value = hasRealTex ? 1.0 : 0.0;
              recycledSlot.mesh.receiveShadow = adaptive.shadowsEnabled;
              recycledSlot.lastUsed = performance.now();
              tileMesh = recycledSlot;
            } else {
              const geo = buildDisplacedTileGeometry(
                t.z,
                t.x,
                t.y,
                curElev,
                curFilters.showElevationRelief,
                curElevScale,
                isSoftwareGl,
                elevTransform
              );
              const uvRect = new THREE.Vector4(uvX, uvY, uvW, uvH);
              const { material, tileUniforms } = createTerrainTileMaterial(
                su,
                boundTex,
                uvRect,
                hasRealTex
              );
              const mesh = new THREE.Mesh(geo, material);
              mesh.receiveShadow = adaptive.shadowsEnabled;
              mesh.castShadow = false;
              rt.terrainGroup.add(mesh);

              tileMesh = {
                segs,
                mesh,
                geo,
                mat: material,
                tileUniforms,
                lastUsed: performance.now(),
              };
            }

            meshCache.set(meshKey, tileMesh);
            meshBuildsThisFrame++;

            if (meshCache.size > adaptive.maxTileMeshes) {
              const oldest = Array.from(meshCache.entries())
                .sort((a, b) => a[1].lastUsed - b[1].lastUsed)
                .slice(0, meshCache.size - Math.max(48, adaptive.maxTileMeshes - 32));
              for (const [k, m] of oldest) {
                m.mesh.visible = false;
                meshCache.delete(k);
                if (
                  recycledTileSlotPoolRef.current.length < adaptive.maxPooledSlots
                ) {
                  recycledTileSlotPoolRef.current.push(m);
                } else {
                  m.mesh.removeFromParent();
                  m.geo.dispose();
                  m.mat.dispose();
                }
              }
            }
          } else {
            tileMesh.lastUsed = performance.now();
            if (tileMesh.mat.map !== boundTex) {
              tileMesh.mat.map = boundTex;
              tileMesh.mat.needsUpdate = true;
            }
            tileMesh.mesh.receiveShadow = adaptive.shadowsEnabled;
            tileMesh.tileUniforms.uTileUvRect.value.set(uvX, uvY, uvW, uvH);
            tileMesh.tileUniforms.uHasTileTex.value = hasRealTex ? 1.0 : 0.0;
          }

          tileMesh.mesh.visible = true;
        }

        // Pass 1.5: Illustrated Submerged Coastal Shipwrecks
        rt.wreckGroup.visible = curEffectiveVis.shipwrecks;
        const cachedWreck = wreckThreeRef.current;
        const needsWreckBuild =
          rt.wreckGroup.visible &&
          (!cachedWreck ||
            cachedWreck.elevRef !== curElev ||
            cachedWreck.showRelief !== curFilters.showElevationRelief ||
            cachedWreck.elevScale !== curElevScale ||
            cachedWreck.isDark !== isDark ||
            cachedWreck.isComicStyle !== isComicStyle);

        if (needsWreckBuild) {
          disposeWreckThree(cachedWreck);
          wreckThreeRef.current = null;
          const builtWrecks = buildShipwreckIllustrationMeshes(
            LEONIDA_SHIPWRECK_SITES,
            curElev,
            curFilters.showElevationRelief,
            curElevScale,
            isDark,
            isComicStyle
          );
          if (builtWrecks.vertexCount > 0) {
            const geo = new THREE.BufferGeometry();
            const ib = new THREE.InterleavedBuffer(builtWrecks.vertices, 7);
            geo.setAttribute(
              'position',
              new THREE.InterleavedBufferAttribute(ib, 3, 0)
            );
            geo.setAttribute(
              'color',
              new THREE.InterleavedBufferAttribute(ib, 4, 3)
            );
            geo.computeBoundingSphere();

            const mat = new THREE.MeshBasicMaterial({
              vertexColors: true,
              transparent: true,
              depthWrite: false,
              polygonOffset: true,
              polygonOffsetFactor: -1,
              polygonOffsetUnits: -1,
            });
            const mesh = new THREE.Mesh(geo, mat);
            mesh.renderOrder = 2;
            rt.wreckGroup.add(mesh);
            wreckThreeRef.current = {
              elevRef: curElev,
              showRelief: curFilters.showElevationRelief,
              elevScale: curElevScale,
              isDark,
              isComicStyle,
              mesh,
              geo,
              mat,
            };
          }
        }

        // Pass 2: Real GTADB Neighborhood Section Boundaries
        applyLayerTransformToGroup(rt.sectionsGroup, districtsTransform);
        rt.sectionsGroup.visible =
          curEffectiveVis.districts && curSections.length > 0;
        if (rt.sectionsGroup.visible) {
          const curSec = sectionThreeRef.current;
          const needsSectionBuild =
            !curSec ||
            curSec.sections !== curSections ||
            curSec.elevGrid !== curElev ||
            curSec.showRelief !== curFilters.showElevationRelief ||
            curSec.elevScale !== curElevScale;
          if (needsSectionBuild) {
            disposeSectionThree(curSec);
            sectionThreeRef.current = null;
            const segCoords: number[] = [];
            for (const sec of curSections) {
              const pts = sec.points;
              if (pts.length < 2) continue;
              for (let i = 0; i < pts.length; i++) {
                const a = pts[i];
                const b = pts[(i + 1) % pts.length];
                const ezA =
                  curFilters.showElevationRelief && curElev
                    ? Math.max(
                        0,
                        sampleElevationMeters(curElev, a[0], a[1]) ?? 0
                      ) * curElevScale
                    : 0;
                const ezB =
                  curFilters.showElevationRelief && curElev
                    ? Math.max(
                        0,
                        sampleElevationMeters(curElev, b[0], b[1]) ?? 0
                      ) * curElevScale
                    : 0;
                segCoords.push(
                  a[0],
                  ezA + 5.5,
                  -a[1],
                  b[0],
                  ezB + 5.5,
                  -b[1]
                );
              }
            }
            if (segCoords.length > 0) {
              const geo = new THREE.BufferGeometry();
              geo.setAttribute(
                'position',
                new THREE.BufferAttribute(new Float32Array(segCoords), 3)
              );
              geo.computeBoundingSphere();
              const mat = new THREE.LineBasicMaterial({
                color: isDark ? 0xe09ee0 : 0x611f75,
                transparent: true,
                opacity: curFocusMode ? 0.14 : 0.25,
                depthWrite: false,
              });
              const lines = new THREE.LineSegments(geo, mat);
              rt.sectionsGroup.add(lines);
              sectionThreeRef.current = {
                sections: curSections,
                elevGrid: curElev,
                showRelief: curFilters.showElevationRelief,
                elevScale: curElevScale,
                lines,
                geo,
                mat,
              };
            }
          } else if (curSec?.mat) {
            curSec.mat.color.setHex(isDark ? 0xe09ee0 : 0x611f75);
            curSec.mat.opacity = curFocusMode ? 0.14 : 0.25;
          }
        }

        // Pass 3: Solid PBR 3D Cities & Architectural Skyline
        applyLayerTransformToGroup(rt.buildingsGroup, wireframesTransform);
        const showPbrBuildings =
          curEffectiveVis.buildings && Boolean(curWireframes);
        rt.buildingsGroup.visible = showPbrBuildings;
        if (showPbrBuildings && curWireframes) {
          const cachedBldg = buildingThreeRef.current;
          if (
            !cachedBldg ||
            cachedBldg.wireframeRef !== curWireframes ||
            cachedBldg.elevScale !== curElevScale
          ) {
            disposeBuildingThree(cachedBldg);
            buildingThreeRef.current = null;

            const built = buildSolidBuildingsFromWireframes(
              curWireframes,
              curElevScale
            );

            let solidMesh: THREE.Mesh | null = null;
            let solidGeo: THREE.BufferGeometry | null = null;
            if (built.solidVertexCount > 0) {
              solidGeo = new THREE.BufferGeometry();
              const ib = new THREE.InterleavedBuffer(built.solidVertices, 9);
              solidGeo.setAttribute(
                'position',
                new THREE.InterleavedBufferAttribute(ib, 3, 0)
              );
              solidGeo.setAttribute(
                'normal',
                new THREE.InterleavedBufferAttribute(ib, 3, 3)
              );
              solidGeo.setAttribute(
                'color',
                new THREE.InterleavedBufferAttribute(ib, 3, 6)
              );
              solidGeo.computeBoundingSphere();

              solidMesh = new THREE.Mesh(solidGeo, rt.buildingPbrMat);
              solidMesh.castShadow = !isSoftwareGl;
              solidMesh.receiveShadow = !isSoftwareGl;
              rt.buildingsGroup.add(solidMesh);
            }

            let edgeLines: THREE.LineSegments | null = null;
            let edgeGeo: THREE.BufferGeometry | null = null;
            let edgeMat: THREE.LineBasicMaterial | null = null;
            if (built.edgeVertexCount > 0) {
              edgeGeo = new THREE.BufferGeometry();
              edgeGeo.setAttribute(
                'position',
                new THREE.BufferAttribute(built.edgeVertices, 3)
              );
              edgeGeo.computeBoundingSphere();
              edgeMat = new THREE.LineBasicMaterial({
                color: 0x1e293b,
                transparent: true,
                opacity: 0.68,
              });
              edgeLines = new THREE.LineSegments(edgeGeo, edgeMat);
              rt.buildingsGroup.add(edgeLines);
            }

            let shadowMesh: THREE.Mesh | null = null;
            let shadowGeo: THREE.BufferGeometry | null = null;
            let shadowMat: THREE.MeshBasicMaterial | null = null;
            if (built.shadowVertexCount > 0) {
              shadowGeo = new THREE.BufferGeometry();
              shadowGeo.setAttribute(
                'position',
                new THREE.BufferAttribute(built.shadowVertices, 3)
              );
              shadowGeo.computeBoundingSphere();
              shadowMat = new THREE.MeshBasicMaterial({
                color: 0x07101c,
                transparent: true,
                opacity: 0.28,
                depthWrite: false,
                polygonOffset: true,
                polygonOffsetFactor: -1,
                polygonOffsetUnits: -1,
              });
              shadowMesh = new THREE.Mesh(shadowGeo, shadowMat);
              rt.buildingsGroup.add(shadowMesh);
            }

            buildingThreeRef.current = {
              wireframeRef: curWireframes,
              elevScale: curElevScale,
              solidMesh,
              solidGeo,
              edgeLines,
              edgeGeo,
              edgeMat,
              shadowMesh,
              shadowGeo,
              shadowMat,
            };
          }

          const activeBldg = buildingThreeRef.current;
          if (activeBldg) {
            if (activeBldg.shadowMesh && activeBldg.shadowMat) {
              // Keep subtle grounded contact footprint shadow on SwiftShader where shadowMap is disabled
              activeBldg.shadowMesh.visible =
                isSoftwareGl || isComicStyle;
              activeBldg.shadowMat.opacity = curFocusMode
                ? 0.12
                : isDark
                  ? 0.34
                  : 0.22;
            }
            if (activeBldg.edgeMat) {
              if (isComicStyle) {
                activeBldg.edgeMat.color.setRGB(
                  isDark ? 0.88 : 0.14,
                  isDark ? 0.72 : 0.16,
                  isDark ? 0.96 : 0.24
                );
                activeBldg.edgeMat.opacity = curFocusMode ? 0.16 : isDark ? 0.34 : 0.26;
              } else {
                activeBldg.edgeMat.color.setRGB(
                  isDark ? 0.68 : 0.12,
                  isDark ? 0.78 : 0.16,
                  isDark ? 0.92 : 0.24
                );
                activeBldg.edgeMat.opacity = curFocusMode ? 0.14 : 0.22;
              }
            }
          }
        }

        // Pass 4: Active Multi-Stop 3D Route Ribbon
        applyLayerTransformToGroup(rt.routeGroup, roadsTransform);
        if (curRoute?.worldPath && curRoute.worldPath.length >= 2) {
          rt.routeGroup.visible = true;
          const metersPerPx = 1 / Math.max(0.02, cam.pixelsPerMeter);
          const rawOuterHalfW = Math.max(9.5, Math.min(92, metersPerPx * 6.8));
          const widthTier = Math.round(Math.log2(rawOuterHalfW) * 4);
          const quantizedOuterHalfW = Math.pow(2, widthTier / 4);
          const quantizedInnerHalfW = quantizedOuterHalfW * 0.56;

          const cached = routeThreeRef.current;
          const needsRouteBuild =
            !cached ||
            cached.routeRef !== curRoute ||
            cached.showRelief !== curFilters.showElevationRelief ||
            cached.elevScale !== curElevScale ||
            cached.widthTier !== widthTier;

          if (needsRouteBuild) {
            disposeRouteThree(cached);
            const outerGeo = buildRouteRibbonGeometry(
              curRoute.worldPath,
              curElev,
              curFilters.showElevationRelief,
              curElevScale,
              quantizedOuterHalfW,
              10
            );
            const innerGeo = buildRouteRibbonGeometry(
              curRoute.worldPath,
              curElev,
              curFilters.showElevationRelief,
              curElevScale,
              quantizedInnerHalfW,
              13.2
            );
            const outerMat = new THREE.MeshBasicMaterial({
              color: 0x1e082e,
              transparent: true,
              opacity: 0.92,
              depthWrite: false,
            });
            const innerMat = new THREE.MeshBasicMaterial({
              color: 0xf43f9b,
              transparent: true,
              opacity: 0.98,
              depthWrite: false,
            });
            const outerMesh = new THREE.Mesh(outerGeo, outerMat);
            const innerMesh = new THREE.Mesh(innerGeo, innerMat);
            outerMesh.renderOrder = 30;
            innerMesh.renderOrder = 31;
            rt.routeGroup.add(outerMesh);
            rt.routeGroup.add(innerMesh);

            routeThreeRef.current = {
              routeRef: curRoute,
              showRelief: curFilters.showElevationRelief,
              elevScale: curElevScale,
              widthTier,
              outerMesh,
              outerGeo,
              outerMat,
              innerMesh,
              innerGeo,
              innerMat,
            };
          }

          const activeRoute = routeThreeRef.current;
          if (activeRoute) {
            const routeColors = isDark
              ? VICE_ROUTE_RIBBON_COLORS.dark
              : VICE_ROUTE_RIBBON_COLORS.light;
            activeRoute.outerMat.color.setRGB(
              routeColors.casing[0],
              routeColors.casing[1],
              routeColors.casing[2]
            );
            activeRoute.outerMat.opacity = routeColors.casing[3];
            const coreCol =
              curProfile === 'scenic'
                ? routeColors.scenicCore
                : routeColors.fastestCore;
            activeRoute.innerMat.color.setRGB(
              coreCol[0],
              coreCol[1],
              coreCol[2]
            );
            activeRoute.innerMat.opacity = coreCol[3];
          }
        } else if (routeThreeRef.current) {
          disposeRouteThree(routeThreeRef.current);
          routeThreeRef.current = null;
          rt.routeGroup.visible = false;
        }

        // Sync Three.js PerspectiveCamera identically to gtadbCameraMatrices
        const tCam = rt.threeCam;
        tCam.fov = 44;
        tCam.aspect = cam.aspect;
        tCam.near = cam.near;
        tCam.far = cam.far;
        tCam.updateProjectionMatrix();
        tCam.position.set(cam.eye.x, cam.eye.y, cam.eye.z);
        tCam.up.set(cam.up.x, cam.up.y, cam.up.z);
        tCam.lookAt(cam.target.x, cam.target.y, cam.target.z);
        tCam.updateMatrixWorld(true);

        rt.skyDome.mesh.position.copy(tCam.position);

        if (!rt.compiledInitial && !isSoftwareGl) {
          rt.renderer.compile(rt.scene, tCam);
          rt.compiledInitial = true;
        }

        rt.renderer.render(rt.scene, tCam);

        // Synchronously blit zoomed Hexagonal Spotlight lens from Three.js WebGL backbuffer
        const magCanvas = magnifierCanvasRef.current;
        if (curMarkerMode === 'spotlight' && magCanvas) {
          const magDpr = Math.min(2, dpr);
          const mTargetW = Math.max(1, Math.round(HEX_W * magDpr));
          const mTargetH = Math.max(1, Math.round(HEX_H * magDpr));
          if (magCanvas.width !== mTargetW || magCanvas.height !== mTargetH) {
            magCanvas.width = mTargetW;
            magCanvas.height = mTargetH;
          }
          const mCtx = magCanvas.getContext('2d');
          if (mCtx) {
            let center = activeSpotlightPosRef.current;
            const anchor = spotlightAnchorWorldRef.current;
            if (anchor && !isDraggingSpotlightDockRef.current) {
              const aElev =
                curFilters.showElevationRelief && curElev
                  ? Math.max(
                      0,
                      sampleElevationMeters(curElev, anchor.x, anchor.y) ?? 0
                    ) * curElevScale
                  : 0;
              const proj = projectWorldToScreen(
                cam,
                anchor.x,
                anchor.y,
                aElev
              );
              if (proj.visible) {
                center = { x: proj.sx, y: proj.sy };
              }
            }

            const mag = clampSpotlightMagnification(spotlightMagRef.current);
            const srcW = (HEX_W * dpr) / mag;
            const srcH = (HEX_H * dpr) / mag;
            const srcX = center.x * dpr - srcW * 0.5;
            const srcY = center.y * dpr - srcH * 0.5;

            mCtx.clearRect(0, 0, mTargetW, mTargetH);
            mCtx.fillStyle = `rgb(${bgRgb[0]}, ${bgRgb[1]}, ${bgRgb[2]})`;
            mCtx.fillRect(0, 0, mTargetW, mTargetH);
            mCtx.imageSmoothingEnabled = true;
            mCtx.imageSmoothingQuality = 'high';
            mCtx.drawImage(
              canvas,
              srcX,
              srcY,
              srcW,
              srcH,
              0,
              0,
              mTargetW,
              mTargetH
            );
          }
        }

        return hasPendingGpuWork;
      },
      [
        buildMatricesForPose,
        disposeBuildingThree,
        disposeRouteThree,
        disposeSectionThree,
        disposeWreckThree,
        requestTile,
      ]
    );

    renderFrameRef.current = renderFrame;

    // Synchronous pre-capture flush for screenshots
    useEffect(() => {
      if (!registerCaptureFlush) return;
      const flush = () => {
        renderFrameRef.current(true);
      };
      registerCaptureFlush(flush);
      return () => registerCaptureFlush(null);
    }, [registerCaptureFlush]);

    // GPU Cache release handler for Settings -> Free Up Cache & Diagnostics
    const releaseGpuCaches = useCallback(
      (preserveCurrentVisible = false): { tiles: number; meshes: number } => {
        let tiles = 0;
        let meshes = 0;
        for (const [key, entry] of tileCacheRef.current.entries()) {
          if (preserveCurrentVisible && entry.tileSet === latestRef.current.tileStyle) {
            continue;
          }
          entry.texture?.dispose();
          entry.texture = null;
          entry.img = null;
          tileCacheRef.current.delete(key);
          tiles++;
        }
        if (!preserveCurrentVisible) {
          for (const meshEntry of tileMeshCacheRef.current.values()) {
            meshEntry.mesh.removeFromParent();
            meshEntry.geo.dispose();
            meshEntry.mat.dispose();
            meshes++;
          }
          tileMeshCacheRef.current.clear();
          illustratedTexRef.current?.dispose();
          illustratedTexRef.current = null;
          illustratedLoadStateRef.current = 'idle';
        }
        for (const slot of recycledTileSlotPoolRef.current) {
          slot.mesh.removeFromParent();
          slot.geo.dispose();
          slot.mat.dispose();
          meshes++;
        }
        recycledTileSlotPoolRef.current = [];
        disposeWreckThree(wreckThreeRef.current);
        wreckThreeRef.current = null;
        if (!preserveCurrentVisible) {
          wakeLoopRef.current();
        }
        idleTrimCountRef.current += 1;
        return { tiles, meshes };
      },
      [disposeWreckThree]
    );

    useEffect(() => {
      if (!registerClearGpuCache) return;
      const clearGpu = () => releaseGpuCaches(false);
      registerClearGpuCache(clearGpu);
      return () => registerClearGpuCache(null);
    }, [registerClearGpuCache, releaseGpuCaches]);

    // Live GPU Telemetry snapshot provider for System Health & Fast Issue Diagnostics
    useEffect(() => {
      if (!registerGpuTelemetry) return;
      const getSnapshot = (): GpuTelemetrySnapshot => {
        const rt = threeRef.current;
        const vp = latestRef.current.viewport;
        const dpr = rt?.lastDpr || 1;
        const shadowsEnabled = Boolean(rt?.sunLight.castShadow);
        const shadowMapSize = rt?.sunLight.shadow.mapSize.x ?? 1024;
        const activeTileTextures = Array.from(tileCacheRef.current.values()).filter(
          (e) => Boolean(e.texture)
        ).length;
        const activeTileMeshes = tileMeshCacheRef.current.size;
        const illustratedTexResident = Boolean(illustratedTexRef.current);

        return {
          backend: !rt
            ? 'unavailable'
            : isSoftwareGlRef.current
              ? 'software-webgl'
              : 'webgl2',
          dpr: Number(dpr.toFixed(2)),
          shadowsEnabled,
          shadowMapSize,
          activeTileTextures,
          activeTileMeshes,
          pooledMeshSlots: recycledTileSlotPoolRef.current.length,
          illustratedTexResident,
          powerSaverMode: latestRef.current.powerSaverMode,
          idleTrimCount: idleTrimCountRef.current,
          estimatedVramMb: estimateGpuVramMb({
            tileTextures: activeTileTextures,
            tileMeshes: activeTileMeshes + recycledTileSlotPoolRef.current.length,
            illustratedLoaded: illustratedTexResident,
            shadowMapSize,
            shadowsEnabled,
            viewportWidth: vp.width,
            viewportHeight: vp.height,
            dpr,
          }),
          fpsEstimate: Math.round(fpsEstimateRef.current),
          sampledAt: new Date().toISOString(),
        };
      };
      registerGpuTelemetry(getSnapshot);
      return () => registerGpuTelemetry(null);
    }, [registerGpuTelemetry]);

    // Automatic idle & background-tab GPU release when viewing non-map tabs or tab hidden
    useEffect(() => {
      let timerId: number | null = null;
      const scheduleIdleTrim = () => {
        if (timerId !== null) window.clearTimeout(timerId);
        const isHidden =
          typeof document !== 'undefined' && document.visibilityState === 'hidden';
        if (!isMapVisible || isHidden) {
          timerId = window.setTimeout(() => {
            releaseGpuCaches(!isHidden && !latestRef.current.powerSaverMode);
          }, 3500);
        }
      };
      scheduleIdleTrim();
      const onVisibility = () => {
        if (document.visibilityState === 'hidden') {
          scheduleIdleTrim();
        } else if (timerId !== null) {
          window.clearTimeout(timerId);
          timerId = null;
          wakeLoopRef.current();
        }
      };
      document.addEventListener('visibilitychange', onVisibility);
      return () => {
        if (timerId !== null) window.clearTimeout(timerId);
        document.removeEventListener('visibilitychange', onVisibility);
      };
    }, [isMapVisible, releaseGpuCaches]);

    // On-demand frame-paced Render Loop (renders while camera glides, drags, or tiles load; stops when settled)
    const wakeLoop = useCallback(() => {
      if (physicsRafRef.current !== null || pacingTimerRef.current !== null) {
        return;
      }
      lastFrameTsRef.current = performance.now();

      const afterDrawSoftwareGl = (cb: () => void) => {
        const rt = threeRef.current;
        if (!rt) {
          pacingTimerRef.current = window.setTimeout(() => {
            pacingTimerRef.current = null;
            cb();
          }, 80);
          return;
        }
        const gl = rt.renderer.getContext() as WebGL2RenderingContext;
        if (typeof gl.fenceSync === 'function') {
          const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
          gl.flush();
          const poll = () => {
            const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
            if (state === gl.UNSIGNALED) {
              pacingTimerRef.current = window.setTimeout(poll, 5);
            } else {
              if (sync) gl.deleteSync(sync);
              pacingTimerRef.current = window.setTimeout(() => {
                pacingTimerRef.current = null;
                cb();
              }, 80);
            }
          };
          pacingTimerRef.current = window.setTimeout(poll, 5);
        } else {
          pacingTimerRef.current = window.setTimeout(() => {
            pacingTimerRef.current = null;
            cb();
          }, 80);
        }
      };

      const tick = () => {
        physicsRafRef.current = null;
        const now = performance.now();
        const rawDeltaMs = Math.max(4, now - lastFrameTsRef.current);
        const dt = Math.max(
          0.001,
          Math.min(0.05, rawDeltaMs / 1000)
        );
        const instFps = Math.min(120, 1000 / rawDeltaMs);
        fpsEstimateRef.current =
          fpsEstimateRef.current * 0.85 + instFps * 0.15;
        lastFrameTsRef.current = now;

        const prevLive = livePoseRef.current;
        const step = stepCameraPhysics(
          prevLive,
          targetPoseRef.current,
          velocityRef.current,
          dt,
          { isInteracting: isDraggingRef.current }
        );

        livePoseRef.current = step.pose;
        velocityRef.current = step.velocity;

        const poseChanged =
          Math.abs(step.pose.worldX - prevLive.worldX) > 0.02 ||
          Math.abs(step.pose.worldY - prevLive.worldY) > 0.02 ||
          Math.abs(step.pose.zoom - prevLive.zoom) > 0.0004 ||
          Math.abs(step.pose.tilt - prevLive.tilt) > 0.005 ||
          Math.abs(step.pose.heading - prevLive.heading) > 0.005;

        const hasPendingGpuWork = renderFrameRef.current(false);

        if (
          (poseChanged &&
            now - lastDomMarkerSyncTsRef.current >= DOM_MARKER_SYNC_MS) ||
          (step.settled && poseChanged)
        ) {
          lastDomMarkerSyncTsRef.current = now;
          setDisplayPose({ ...step.pose });
        }

        if (step.settled) {
          isExternalGlideRef.current = false;
        }

        const shouldCommitParent =
          (!isExternalGlideRef.current &&
            poseChanged &&
            now - lastReactSyncTsRef.current >= REACT_CAMERA_SYNC_MS) ||
          (step.settled &&
            posesDiffer(step.pose, lastCommittedPoseRef.current));

        if (shouldCommitParent) {
          lastReactSyncTsRef.current = now;
          lastCommittedPoseRef.current = { ...step.pose };
          const committedPose = { ...step.pose };
          latestRef.current.onCameraChange((prev) =>
            clampCameraForMode(
              livePoseToCamera(committedPose, prev),
              'leonidaAtlas'
            )
          );
        }

        const keepRunning =
          !step.settled ||
          isDraggingRef.current ||
          hasPendingGpuWork;

        if (keepRunning) {
          if (isSoftwareGlRef.current) {
            afterDrawSoftwareGl(() => {
              physicsRafRef.current = requestAnimationFrame(tick);
            });
          } else {
            physicsRafRef.current = requestAnimationFrame(tick);
          }
        }
      };

      physicsRafRef.current = requestAnimationFrame(tick);
    }, []);

    wakeLoopRef.current = wakeLoop;

    useEffect(() => {
      return () => {
        if (physicsRafRef.current !== null) {
          cancelAnimationFrame(physicsRafRef.current);
          physicsRafRef.current = null;
        }
        if (pacingTimerRef.current !== null) {
          window.clearTimeout(pacingTimerRef.current);
          pacingTimerRef.current = null;
        }
      };
    }, []);

    useEffect(() => {
      wakeLoop();
    }, [
      wakeLoop,
      theme,
      tileStyle,
      terrainFilters,
      markerMode,
      spotlightMag,
      spotlightPos,
      spotlightAnchorWorld,
      focusClarityMode,
      elevationGrid,
      wireframeData,
      sections,
      showDistrictZones,
      routeSummary,
      routeProfile,
      mapCalibration,
      legendOverrides,
      showShipwrecks,
      viewport.width,
      viewport.height,
      webglUnavailable,
    ]);

    // Non-passive wheel listener for cursor-anchored zoom
    useEffect(() => {
      const el = containerRef.current;
      if (!el) return;

      const onNativeWheel = (e: WheelEvent) => {
        e.preventDefault();
        const rect = el.getBoundingClientRect();
        const lx = e.clientX - rect.left;
        const ly = e.clientY - rect.top;

        const rawDelta =
          e.deltaMode === 1
            ? e.deltaY * 18
            : e.deltaMode === 2
              ? e.deltaY * 240
              : e.deltaY;
        const clampedDelta = Math.max(-180, Math.min(180, rawDelta));
        const zoomStep = -clampedDelta * 0.0028;

        const curTarget = targetPoseRef.current;
        const nextZoom = Math.max(
          11.0,
          Math.min(19.5, curTarget.zoom + zoomStep)
        );
        if (Math.abs(nextZoom - curTarget.zoom) < 1e-4) return;

        const anchorWorld = unprojectScreenToWorld(
          cameraMatricesRef.current,
          lx,
          ly,
          0
        );
        let nextX = curTarget.worldX;
        let nextY = curTarget.worldY;
        if (anchorWorld) {
          const anchored = computeCursorAnchoredZoomCenter(
            { x: curTarget.worldX, y: curTarget.worldY },
            anchorWorld,
            curTarget.zoom,
            nextZoom
          );
          nextX = anchored.x;
          nextY = anchored.y;
        }

        isExternalGlideRef.current = false;
        targetPoseRef.current = {
          ...curTarget,
          worldX: nextX,
          worldY: nextY,
          zoom: nextZoom,
        };
        velocityRef.current.vx = 0;
        velocityRef.current.vy = 0;
        wakeLoopRef.current();
      };

      el.addEventListener('wheel', onNativeWheel, { passive: false });
      return () => el.removeEventListener('wheel', onNativeWheel);
    }, []);

    // Gestures: 1-finger inertial pan, 2-finger pinch/rotate/tilt, Double-tap Hex Spotlight
    const pointersRef = useRef<
      Map<number, { x: number; y: number; pointerType: string }>
    >(new Map());
    const gestureRef = useRef<{
      mode: 'pan' | 'orbit' | 'multi';
      intent: TwoFingerGestureIntent;
      startX: number;
      startY: number;
      startP0: Point2D;
      startP1: Point2D;
      startWorldX: number;
      startWorldY: number;
      startPixelsPerMeter: number;
      startHeading: number;
      startTilt: number;
      startZoom: number;
      pinchAnchorWorld: GtadbWorldPoint | null;
      lastMoveTs: number;
      lastTargetX: number;
      lastTargetY: number;
      smoothVx: number;
      smoothVy: number;
      moved: boolean;
    } | null>(null);

    const triggerSpotlightPulse = useCallback(() => {
      if (spotlightPulseTimerRef.current !== null) {
        window.clearTimeout(spotlightPulseTimerRef.current);
      }
      setSpotlightPulseKey((k) => k + 1);
      spotlightPulseTimerRef.current = window.setTimeout(() => {
        spotlightPulseTimerRef.current = null;
        setSpotlightPulseKey(0);
      }, 360);
    }, []);

    useEffect(() => {
      const clearStuckPointers = () => {
        pointersRef.current.clear();
        gestureRef.current = null;
        dockDragSessionRef.current = null;
        isDraggingRef.current = false;
        setIsDraggingSpotlightDock(false);
      };
      window.addEventListener('blur', clearStuckPointers);
      return () => {
        window.removeEventListener('blur', clearStuckPointers);
        if (spotlightPulseTimerRef.current !== null) {
          window.clearTimeout(spotlightPulseTimerRef.current);
        }
      };
    }, []);

    const beginSinglePointerGesture = useCallback(
      (
        clientX: number,
        clientY: number,
        isOrbit: boolean,
        alreadyMoved = false
      ) => {
        const pose = livePoseRef.current;
        const lockedCam = buildMatricesForPose(pose);
        gestureRef.current = {
          mode: isOrbit ? 'orbit' : 'pan',
          intent: 'pending',
          startX: clientX,
          startY: clientY,
          startP0: { x: clientX, y: clientY },
          startP1: { x: clientX, y: clientY },
          startWorldX: pose.worldX,
          startWorldY: pose.worldY,
          startPixelsPerMeter: Math.max(0.018, lockedCam.pixelsPerMeter),
          startHeading: pose.heading,
          startTilt: pose.tilt,
          startZoom: pose.zoom,
          pinchAnchorWorld: null,
          lastMoveTs: performance.now(),
          lastTargetX: pose.worldX,
          lastTargetY: pose.worldY,
          smoothVx: 0,
          smoothVy: 0,
          moved: alreadyMoved,
        };
      },
      [buildMatricesForPose]
    );

    const updateSpotlightAtLocalPoint = useCallback((lx: number, ly: number) => {
      const clampedScreen = clampSpotlightScreenPosition(
        { x: lx, y: ly },
        latestRef.current.viewport
      );
      setSpotlightPos(clampedScreen);
      activeSpotlightPosRef.current = clampedScreen;
      const wp = unprojectScreenToWorld(
        cameraMatricesRef.current,
        clampedScreen.x,
        clampedScreen.y,
        0
      );
      if (wp) {
        const clamped = clampSpotlightAnchorWorld(wp);
        spotlightAnchorWorldRef.current = clamped;
        setSpotlightAnchorWorld(clamped);
      }
      wakeLoopRef.current();
    }, []);

    const handleSpotlightDockPointerDown = useCallback(
      (e: React.PointerEvent<HTMLDivElement>) => {
        e.stopPropagation();
        const target = e.target as HTMLElement;
        if (target.closest('button')) return;
        if (e.button !== 0 && e.pointerType === 'mouse') return;

        e.currentTarget.setPointerCapture(e.pointerId);
        velocityRef.current = { vx: 0, vy: 0, vHeading: 0, vTilt: 0 };
        targetPoseRef.current = { ...livePoseRef.current };
        lastCanvasTapRef.current = null;

        dockDragSessionRef.current = {
          pointerId: e.pointerId,
          startPointerX: e.clientX,
          startPointerY: e.clientY,
          startLensX: activeSpotlightPosRef.current.x,
          startLensY: activeSpotlightPosRef.current.y,
        };
        setIsDraggingSpotlightDock(true);
      },
      []
    );

    const handleSpotlightDockPointerMove = useCallback(
      (e: React.PointerEvent<HTMLDivElement>) => {
        const session = dockDragSessionRef.current;
        if (!session || session.pointerId !== e.pointerId) return;
        e.stopPropagation();

        const nextPos = computeSpotlightDockDragPosition(
          { x: session.startLensX, y: session.startLensY },
          { x: session.startPointerX, y: session.startPointerY },
          { x: e.clientX, y: e.clientY },
          latestRef.current.viewport
        );
        updateSpotlightAtLocalPoint(nextPos.x, nextPos.y);
      },
      [updateSpotlightAtLocalPoint]
    );

    const handleSpotlightDockPointerUp = useCallback(
      (e: React.PointerEvent<HTMLDivElement>) => {
        const session = dockDragSessionRef.current;
        if (!session || session.pointerId !== e.pointerId) return;
        e.stopPropagation();
        if (e.currentTarget.hasPointerCapture(e.pointerId)) {
          e.currentTarget.releasePointerCapture(e.pointerId);
        }
        dockDragSessionRef.current = null;
        setIsDraggingSpotlightDock(false);
        wakeLoopRef.current();
      },
      []
    );

    const handlePointerDown = useCallback(
      (e: React.PointerEvent<HTMLDivElement>) => {
        const target = e.target as HTMLElement;
        if (
          target.closest('button') ||
          target.closest('[data-spotlight-controls="true"]')
        ) {
          return;
        }

        e.currentTarget.setPointerCapture(e.pointerId);
        pointersRef.current.set(e.pointerId, {
          x: e.clientX,
          y: e.clientY,
          pointerType: e.pointerType,
        });

        velocityRef.current = { vx: 0, vy: 0, vHeading: 0, vTilt: 0 };
        targetPoseRef.current = { ...livePoseRef.current };
        isDraggingRef.current = true;

        if (pointersRef.current.size === 2) {
          lastCanvasTapRef.current = null;
          const pts = Array.from(pointersRef.current.values());
          const p0 = { x: pts[0].x, y: pts[0].y };
          const p1 = { x: pts[1].x, y: pts[1].y };
          const midX = (p0.x + p1.x) / 2;
          const midY = (p0.y + p1.y) / 2;
          const pose = livePoseRef.current;
          const lockedCam = buildMatricesForPose(pose);

          const rect = containerRef.current?.getBoundingClientRect();
          const pinchAnchorWorld = rect
            ? unprojectScreenToWorld(
                lockedCam,
                midX - rect.left,
                midY - rect.top,
                0
              )
            : null;

          gestureRef.current = {
            mode: 'multi',
            intent: 'pending',
            startX: midX,
            startY: midY,
            startP0: p0,
            startP1: p1,
            startWorldX: pose.worldX,
            startWorldY: pose.worldY,
            startPixelsPerMeter: Math.max(0.018, lockedCam.pixelsPerMeter),
            startHeading: pose.heading,
            startTilt: pose.tilt,
            startZoom: pose.zoom,
            pinchAnchorWorld,
            lastMoveTs: performance.now(),
            lastTargetX: pose.worldX,
            lastTargetY: pose.worldY,
            smoothVx: 0,
            smoothVy: 0,
            moved: true,
          };
          wakeLoopRef.current();
          return;
        }

        const isOrbit = e.button === 2 || e.shiftKey;
        beginSinglePointerGesture(e.clientX, e.clientY, isOrbit, false);
        wakeLoopRef.current();
      },
      [beginSinglePointerGesture, buildMatricesForPose]
    );

    const handlePointerMove = useCallback(
      (e: React.PointerEvent<HTMLDivElement>) => {
        if (!pointersRef.current.has(e.pointerId)) return;
        pointersRef.current.set(e.pointerId, {
          x: e.clientX,
          y: e.clientY,
          pointerType: e.pointerType,
        });
        const g = gestureRef.current;
        if (!g) return;

        if (g.mode === 'multi' && pointersRef.current.size >= 2) {
          const pts = Array.from(pointersRef.current.values());
          const res = computeTwoFingerMapGesture({
            startP0: g.startP0,
            startP1: g.startP1,
            currentP0: { x: pts[0].x, y: pts[0].y },
            currentP1: { x: pts[1].x, y: pts[1].y },
            startWorldX: g.startWorldX,
            startWorldY: g.startWorldY,
            startZoom: g.startZoom,
            startHeading: g.startHeading,
            startTilt: g.startTilt,
            startPixelsPerMeter: g.startPixelsPerMeter,
            pinchAnchorWorld: g.pinchAnchorWorld,
            currentIntent: g.intent,
          });
          g.intent = res.intent;

          isExternalGlideRef.current = false;
          targetPoseRef.current = {
            ...targetPoseRef.current,
            worldX: res.worldX,
            worldY: res.worldY,
            zoom: res.zoom,
            heading: res.heading,
            tilt: res.tilt,
          };
          wakeLoopRef.current();
          return;
        }

        const dx = e.clientX - g.startX;
        const dy = e.clientY - g.startY;
        const slopPx = getTapMoveThresholdPx(e.pointerType);
        if (!g.moved && Math.hypot(dx, dy) > slopPx) {
          g.moved = true;
          lastCanvasTapRef.current = null;
          setExpandedCluster(null);
        }
        if (!g.moved) return;

        if (g.mode === 'orbit') {
          isExternalGlideRef.current = false;
          targetPoseRef.current = {
            ...targetPoseRef.current,
            heading: (((g.startHeading + dx * 0.32) % 360) + 360) % 360,
            tilt: Math.max(0, Math.min(65, g.startTilt - dy * 0.24)),
          };
          wakeLoopRef.current();
          return;
        }

        const tiltCos = Math.max(0.4, Math.cos((g.startTilt * Math.PI) / 180));
        const metersPerPxX = 1 / g.startPixelsPerMeter;
        const metersPerPxY = metersPerPxX / tiltCos;

        const hRad = (g.startHeading * Math.PI) / 180;
        const cosH = Math.cos(hRad);
        const sinH = Math.sin(hRad);

        const moveScreenRight = -dx * metersPerPxX;
        const moveScreenUp = dy * metersPerPxY;

        const worldDx = moveScreenRight * cosH + moveScreenUp * sinH;
        const worldDy = -moveScreenRight * sinH + moveScreenUp * cosH;

        const nextX = Math.max(-15500, Math.min(15500, g.startWorldX + worldDx));
        const nextY = Math.max(-15500, Math.min(15500, g.startWorldY + worldDy));

        const now = performance.now();
        const segDt = Math.max(0.008, (now - g.lastMoveTs) / 1000);
        const instVx = (nextX - g.lastTargetX) / segDt;
        const instVy = (nextY - g.lastTargetY) / segDt;
        g.smoothVx = g.smoothVx * 0.6 + instVx * 0.4;
        g.smoothVy = g.smoothVy * 0.6 + instVy * 0.4;
        g.lastMoveTs = now;
        g.lastTargetX = nextX;
        g.lastTargetY = nextY;

        isExternalGlideRef.current = false;
        targetPoseRef.current = {
          ...targetPoseRef.current,
          worldX: nextX,
          worldY: nextY,
        };
        wakeLoopRef.current();
      },
      []
    );

    const handlePointerUp = useCallback(
      (e: React.PointerEvent<HTMLDivElement>) => {
        if (e.currentTarget.hasPointerCapture(e.pointerId)) {
          e.currentTarget.releasePointerCapture(e.pointerId);
        }
        pointersRef.current.delete(e.pointerId);
        const g = gestureRef.current;

        if (pointersRef.current.size === 1) {
          const remaining = Array.from(pointersRef.current.values())[0];
          beginSinglePointerGesture(remaining.x, remaining.y, false, true);
          return;
        }

        if (pointersRef.current.size === 0) {
          isDraggingRef.current = false;
          gestureRef.current = null;

          if (e.type === 'pointercancel') {
            lastCanvasTapRef.current = null;
            return;
          }

          if (g && g.moved && g.mode === 'pan') {
            const releaseAgeMs = performance.now() - g.lastMoveTs;
            if (releaseAgeMs < 95) {
              const maxSpeed = 6200 / Math.max(0.08, g.startPixelsPerMeter * 8);
              velocityRef.current.vx = Math.max(
                -maxSpeed,
                Math.min(maxSpeed, g.smoothVx * 0.42)
              );
              velocityRef.current.vy = Math.max(
                -maxSpeed,
                Math.min(maxSpeed, g.smoothVy * 0.42)
              );
              wakeLoopRef.current();
            }
          }

          if (g && !g.moved) {
            const rect = containerRef.current?.getBoundingClientRect();
            const lx = rect ? e.clientX - rect.left : 0;
            const ly = rect ? e.clientY - rect.top : 0;

            if (mapPickMode !== 'none') {
              if (rect) {
                const wp = unprojectScreenToWorld(
                  cameraMatricesRef.current,
                  lx,
                  ly,
                  0
                );
                if (wp) {
                  const roundedWorld: GtadbWorldPoint = {
                    x: Number(wp.x.toFixed(1)),
                    y: Number(wp.y.toFixed(1)),
                  };
                  onMapPickPosition(
                    gtadbWorldToLegacyMapPoint(roundedWorld),
                    roundedWorld
                  );
                }
              }
            } else {
              setExpandedCluster(null);
              const hitWorld = rect
                ? unprojectScreenToWorld(
                    cameraMatricesRef.current,
                    lx,
                    ly,
                    0
                  )
                : null;
              const hitWreck = hitWorld
                ? pickShipwreckAtWorldPoint(
                    LEONIDA_SHIPWRECK_SITES,
                    hitWorld.x,
                    hitWorld.y,
                    70
                  )
                : null;
              const matchedWreck = hitWreck
                ? latestRef.current.locations.find(
                    (loc) => loc.seed.id === hitWreck.id
                  )
                : undefined;

              if (matchedWreck) {
                lastCanvasTapRef.current = null;
                latestRef.current.onSelectLocation(matchedWreck);
                return;
              }

              const tapSample: CanvasTapSample = {
                x: lx,
                y: ly,
                ts: performance.now(),
                pointerType: e.pointerType,
              };

              if (
                rect &&
                isSpotlightDoubleTap(lastCanvasTapRef.current, tapSample)
              ) {
                lastCanvasTapRef.current = null;
                lastDoubleTapActivateTsRef.current = performance.now();
                velocityRef.current = { vx: 0, vy: 0, vHeading: 0, vTilt: 0 };
                targetPoseRef.current = { ...livePoseRef.current };
                updateSpotlightAtLocalPoint(lx, ly);
                triggerSpotlightPulse();
                if (latestRef.current.markerMode !== 'spotlight') {
                  latestRef.current.onChangeMarkerMode?.('spotlight');
                }
              } else {
                lastCanvasTapRef.current = tapSample;
              }
            }
          }
        }
      },
      [
        beginSinglePointerGesture,
        mapPickMode,
        onMapPickPosition,
        triggerSpotlightPulse,
        updateSpotlightAtLocalPoint,
      ]
    );

    useEffect(() => {
      if (markerMode === 'spotlight') {
        setSpotlightAnchorWorld(
          (prev) =>
            prev ??
            clampSpotlightAnchorWorld({
              x: livePoseRef.current.worldX,
              y: livePoseRef.current.worldY,
            })
        );
      }
      if (markerMode !== 'clusters') {
        setExpandedCluster(null);
        setHoveredClusterId(null);
      }
    }, [markerMode]);

    useEffect(() => {
      if (!expandedCluster) return;

      if (!expandedCluster.armedForZoomOut) {
        if (displayPose.zoom >= expandedCluster.zoomOutThreshold + 0.25) {
          setExpandedCluster((prev) =>
            prev && prev.id === expandedCluster.id
              ? { ...prev, armedForZoomOut: true }
              : prev
          );
          return;
        }
        if (targetPoseRef.current.zoom <= expandedCluster.zoomBeforeGlide - 0.15) {
          setExpandedCluster(null);
        }
        return;
      }

      if (
        shouldReleaseClusterIsolation(
          displayPose.zoom,
          expandedCluster.zoomOutThreshold
        )
      ) {
        setExpandedCluster(null);
      }
    }, [displayPose.zoom, expandedCluster]);

    useEffect(() => {
      if (!expandedCluster) return;
      const onKeyDown = (ev: KeyboardEvent) => {
        if (ev.key === 'Escape') {
          setExpandedCluster(null);
        }
      };
      window.addEventListener('keydown', onKeyDown);
      return () => window.removeEventListener('keydown', onKeyDown);
    }, [expandedCluster]);

    const layerMap = useMemo(
      () => new Map(LEONIDA_LAYERS.map((l) => [l.id, l])),
      []
    );

    const poiSpatialIndex = useMemo(
      () => buildPoiSpatialIndex(locations, elevationGrid),
      [locations, elevationGrid]
    );

    const activeSpotlightPos = useMemo(() => {
      if (isDraggingSpotlightDock && spotlightPos) {
        return spotlightPos;
      }
      if (spotlightAnchorWorld) {
        const rawElev =
          terrainFilters.showElevationRelief && elevationGrid
            ? Math.max(
                0,
                sampleElevationMeters(
                  elevationGrid,
                  spotlightAnchorWorld.x,
                  spotlightAnchorWorld.y
                ) ?? 0
              )
            : 0;
        const proj = projectWorldToScreen(
          displayCameraMatrices,
          spotlightAnchorWorld.x,
          spotlightAnchorWorld.y,
          rawElev * elevScale
        );
        if (proj.visible) {
          return { x: proj.sx, y: proj.sy };
        }
        return { x: -1000, y: -1000 };
      }
      return (
        spotlightPos ?? {
          x: Math.round(viewport.width / 2),
          y: Math.round(viewport.height / 2),
        }
      );
    }, [
      displayCameraMatrices,
      elevScale,
      elevationGrid,
      isDraggingSpotlightDock,
      spotlightAnchorWorld,
      spotlightPos,
      terrainFilters.showElevationRelief,
      viewport.height,
      viewport.width,
    ]);
    activeSpotlightPosRef.current = activeSpotlightPos;

    const hexSurroundClipPath = useMemo(() => {
      if (markerMode !== 'spotlight') return undefined;
      const verts = getRegularHexagonVertices(
        activeSpotlightPos.x,
        activeSpotlightPos.y,
        SPOTLIGHT_HEX_RADIUS_PX - 1
      );
      const hexStr = verts
        .map((v) => `${v.x.toFixed(1)}px ${v.y.toFixed(1)}px`)
        .join(', ');
      const first = `${verts[0].x.toFixed(1)}px ${verts[0].y.toFixed(1)}px`;
      return `polygon(evenodd, 0px 0px, 100% 0px, 100% 100%, 0px 100%, 0px 0px, ${hexStr}, ${first})`;
    }, [activeSpotlightPos.x, activeSpotlightPos.y, markerMode]);

    const hexOuterSvgPoints = useMemo(
      () =>
        getRegularHexagonSvgPoints(
          HEX_W / 2,
          HEX_H / 2,
          SPOTLIGHT_HEX_RADIUS_PX - 1.5
        ),
      []
    );
    const hexInnerSvgPoints = useMemo(
      () =>
        getRegularHexagonSvgPoints(
          HEX_W / 2,
          HEX_H / 2,
          SPOTLIGHT_HEX_RADIUS_PX - 8.5
        ),
      []
    );
    const hexFacetVertices = useMemo(
      () =>
        getRegularHexagonVertices(
          HEX_W / 2,
          HEX_H / 2,
          SPOTLIGHT_HEX_RADIUS_PX - 1.5
        ),
      []
    );

    const isolatedMemberIds = useMemo(() => {
      if (!expandedCluster) return null;
      return expandedCluster.memberIds;
    }, [expandedCluster]);

    const routeStopIds = useMemo(() => {
      const ids = new Set<string>();
      for (const stop of routeStops) {
        if (stop) ids.add(stop.id);
      }
      return ids;
    }, [routeStops]);

    const displayEffectiveVis = useMemo(
      () =>
        resolveEffectiveLegendVisibility(displayPose.zoom, legendOverrides, {
          show3DWireframes: terrainFilters.show3DWireframes,
          showDistrictZones,
          showShipwrecks,
        }),
      [
        displayPose.zoom,
        legendOverrides,
        showDistrictZones,
        showShipwrecks,
        terrainFilters.show3DWireframes,
      ]
    );

    const markerLayout = useMemo(() => {
      const cam = displayCameraMatrices;
      const useRelief = terrainFilters.showElevationRelief;

      const projectIndexed = (
        indexed: IndexedPoi,
        screenPad = 36
      ): ProjectedPoiItem | null => {
        const rawElev = useRelief ? indexed.elevMeters : 0;
        const proj = projectWorldToScreen(
          cam,
          indexed.wx,
          indexed.wy,
          rawElev * elevScale + 4
        );
        if (
          !proj.visible ||
          proj.sx < -screenPad ||
          proj.sx > cam.width + screenPad ||
          proj.sy < -screenPad ||
          proj.sy > cam.height + screenPad
        ) {
          return null;
        }

        const layer = layerMap.get(indexed.loc.seed.layerId);
        const accent =
          theme === 'dark'
            ? layer?.darkAccentHex ?? '#38BDF8'
            : layer?.lightAccentHex ?? '#0F4C81';

        return {
          indexed,
          loc: indexed.loc,
          sx: proj.sx,
          sy: proj.sy,
          accent,
          isSelected: indexed.loc.seed.id === selectedLocationId,
          isHighlighted: indexed.loc.seed.id === highlightedLocationId,
          isDiscovered: discoveredIds.has(indexed.loc.seed.id),
        };
      };

      if (markerMode === 'sleep') {
        const awake: ProjectedPoiItem[] = [];
        const seen = new Set<string>();
        if (selectedLocationId) {
          const sel = poiSpatialIndex.byId.get(selectedLocationId);
          if (sel) {
            seen.add(sel.loc.seed.id);
            const p = projectIndexed(sel);
            if (p) awake.push(p);
          }
        }
        if (highlightedLocationId && !seen.has(highlightedLocationId)) {
          const hl = poiSpatialIndex.byId.get(highlightedLocationId);
          if (hl) {
            seen.add(hl.loc.seed.id);
            const p = projectIndexed(hl);
            if (p) awake.push(p);
          }
        }
        for (const item of poiSpatialIndex.alwaysKeep) {
          if (seen.has(item.loc.seed.id)) continue;
          seen.add(item.loc.seed.id);
          const p = projectIndexed(item);
          if (p) awake.push(p);
        }
        awake.sort((a, b) => a.sy - b.sy);
        return {
          singles: awake,
          clusters: [] as PoiCluster[],
        };
      }

      const visBounds = computeVisibleWorldBounds(cam);
      const rawCandidates = queryVisiblePois(
        poiSpatialIndex,
        visBounds,
        selectedLocationId,
        highlightedLocationId
      );
      const isSearchingPois = searchText.trim().length > 0;
      const candidates = rawCandidates.filter((indexed) =>
        isPoiVisibleAtZoom(indexed.loc, displayEffectiveVis, {
          selectedLocationId,
          highlightedLocationId,
          routeStopIds,
          isSearching: isSearchingPois,
        })
      );

      if (markerMode === 'spotlight') {
        const sourceRadius = SPOTLIGHT_HEX_RADIUS_PX / spotlightMag;
        const pinned: ProjectedPoiItem[] = [];
        const insideLens: Array<{ item: ProjectedPoiItem; distSq: number }> =
          [];

        for (const indexed of candidates) {
          const p = projectIndexed(indexed);
          if (!p) continue;
          const insideHex = isPointInsideHexagon(
            p.sx,
            p.sy,
            activeSpotlightPos.x,
            activeSpotlightPos.y,
            sourceRadius
          );
          if (insideHex) {
            const magPt = projectPointInMagnifiedHexagon(
              { x: p.sx, y: p.sy },
              activeSpotlightPos,
              spotlightMag
            );
            const magnifiedItem: ProjectedPoiItem = {
              ...p,
              sx: magPt.x,
              sy: magPt.y,
            };
            if (p.isSelected || p.isHighlighted || p.loc.isCustomWaypoint) {
              pinned.push(magnifiedItem);
            } else {
              const dx = p.sx - activeSpotlightPos.x;
              const dy = p.sy - activeSpotlightPos.y;
              insideLens.push({ item: magnifiedItem, distSq: dx * dx + dy * dy });
            }
          } else if (p.isSelected || p.isHighlighted || p.loc.isCustomWaypoint) {
            pinned.push(p);
          }
        }

        insideLens.sort((a, b) => {
          const scoreA = a.distSq / 1800 - a.item.indexed.prominence * 1.4;
          const scoreB = b.distSq / 1800 - b.item.indexed.prominence * 1.4;
          return scoreA - scoreB;
        });

        const occupied = new Set<string>();
        const singles: ProjectedPoiItem[] = [...pinned];
        let lensCount = 0;
        for (const entry of insideLens) {
          if (lensCount >= 16) break;
          const cell = `${Math.floor(entry.item.sx / 28)}:${Math.floor(entry.item.sy / 28)}`;
          if (occupied.has(cell)) continue;
          occupied.add(cell);
          singles.push(entry.item);
          lensCount++;
        }

        singles.sort((a, b) => a.sy - b.sy);
        return {
          singles,
          clusters: [] as PoiCluster[],
        };
      }

      if (expandedCluster && expandedCluster.mode === 'fan') {
        return {
          singles: [] as ProjectedPoiItem[],
          clusters: [] as PoiCluster[],
        };
      }

      const scopedCandidates = isolatedMemberIds
        ? filterToIsolatedCluster(candidates, isolatedMemberIds)
        : candidates;

      const projected: ProjectedPoiItem[] = [];
      for (const indexed of scopedCandidates) {
        const p = projectIndexed(indexed, 18);
        if (p) projected.push(p);
      }

      const result = clusterProjectedPois(projected, {
        zoom: displayPose.zoom,
        isSearching: searchText.trim().length > 0,
        focusClarityMode,
        viewportWidth: cam.width,
        viewportHeight: cam.height,
        isolatedMemberIds,
        viewportMarginPx: 12,
      });

      return {
        singles: result.singles,
        clusters: result.clusters,
      };
    }, [
      activeSpotlightPos.x,
      activeSpotlightPos.y,
      discoveredIds,
      displayCameraMatrices,
      displayEffectiveVis,
      displayPose.zoom,
      elevScale,
      expandedCluster,
      focusClarityMode,
      highlightedLocationId,
      isolatedMemberIds,
      layerMap,
      markerMode,
      poiSpatialIndex,
      routeStopIds,
      searchText,
      selectedLocationId,
      spotlightMag,
      terrainFilters.showElevationRelief,
      theme,
    ]);

    const radialFanLayout = useMemo(() => {
      if (
        !expandedCluster ||
        expandedCluster.mode !== 'fan' ||
        markerMode !== 'clusters'
      ) {
        return null;
      }
      const rawElev = terrainFilters.showElevationRelief
        ? expandedCluster.anchorElev
        : 0;
      const proj = projectWorldToScreen(
        displayCameraMatrices,
        expandedCluster.anchorWorld.x,
        expandedCluster.anchorWorld.y,
        rawElev * elevScale + 4
      );
      if (
        !proj.visible ||
        proj.sx < -40 ||
        proj.sx > viewport.width + 40 ||
        proj.sy < -40 ||
        proj.sy > viewport.height + 40
      ) {
        return null;
      }

      const hasOverflow =
        expandedCluster.totalCount > expandedCluster.members.length;
      const layout = computeHexHoneycombLayout(
        proj.sx,
        proj.sy,
        expandedCluster.members.length,
        viewport.width,
        viewport.height,
        hasOverflow
      );

      const hexTiles: HexClusterTileItem[] = [];
      for (
        let idx = 0;
        idx < expandedCluster.members.length && idx < layout.slots.length;
        idx++
      ) {
        const loc = expandedCluster.members[idx];
        const layer = layerMap.get(loc.seed.layerId);
        const accent =
          theme === 'dark'
            ? layer?.darkAccentHex ?? '#38BDF8'
            : layer?.lightAccentHex ?? '#0F4C81';
        hexTiles.push({
          loc,
          slot: layout.slots[idx],
          accent,
          isSelected: loc.seed.id === selectedLocationId,
          isHighlighted: loc.seed.id === highlightedLocationId,
          isDiscovered: discoveredIds.has(loc.seed.id),
        });
      }

      return {
        clusterId: expandedCluster.id,
        areaLabel: expandedCluster.areaLabel,
        totalCount: expandedCluster.totalCount,
        anchorWorld: expandedCluster.anchorWorld,
        layout,
        hexTiles,
      };
    }, [
      discoveredIds,
      displayCameraMatrices,
      elevScale,
      expandedCluster,
      highlightedLocationId,
      layerMap,
      markerMode,
      selectedLocationId,
      terrainFilters.showElevationRelief,
      theme,
      viewport.height,
      viewport.width,
    ]);

    const handleClusterClick = useCallback((cluster: PoiCluster) => {
      const curZoom = livePoseRef.current.zoom;
      const canFanOut = cluster.count <= 12 || curZoom >= 17.5;
      setHoveredClusterId(null);
      const memberIds = new Set(cluster.members.map((m) => m.loc.seed.id));
      const topMembers = cluster.members.slice(0, 12);
      const avgElev =
        topMembers.reduce((sum, m) => sum + m.indexed.elevMeters, 0) /
        Math.max(1, topMembers.length);

      if (canFanOut) {
        setExpandedCluster({
          id: cluster.id,
          areaLabel: cluster.areaLabel,
          anchorWorld: cluster.worldCenter,
          anchorElev: avgElev,
          memberIds,
          members: topMembers.map((m) => m.loc),
          totalCount: cluster.count,
          zoomAtOpen: curZoom,
          zoomOutThreshold: Math.max(11.1, curZoom - 0.55),
          zoomBeforeGlide: curZoom,
          armedForZoomOut: true,
          mode: 'fan',
        });
        return;
      }

      const nextZoom = Math.min(18.0, Math.max(curZoom + 1.85, 15.6));
      setExpandedCluster({
        id: cluster.id,
        areaLabel: cluster.areaLabel,
        anchorWorld: cluster.worldCenter,
        anchorElev: avgElev,
        memberIds,
        members: cluster.members.map((m) => m.loc),
        totalCount: cluster.count,
        zoomAtOpen: nextZoom,
        zoomOutThreshold: Math.max(11.2, nextZoom - 0.75),
        zoomBeforeGlide: curZoom,
        armedForZoomOut: false,
        mode: 'focused',
      });
      isExternalGlideRef.current = false;
      targetPoseRef.current = {
        ...livePoseRef.current,
        worldX: cluster.worldCenter.x,
        worldY: cluster.worldCenter.y,
        zoom: nextZoom,
      };
      velocityRef.current = { vx: 0, vy: 0, vHeading: 0, vTilt: 0 };
      wakeLoopRef.current();
    }, []);

    const handleZoomIntoExpandedCluster = useCallback(() => {
      if (!expandedCluster) return;
      const targetWorld = expandedCluster.anchorWorld;
      const nextZoom = Math.min(
        19.0,
        Math.max(livePoseRef.current.zoom + 1.4, 17.6)
      );
      setExpandedCluster((prev) =>
        prev
          ? {
              ...prev,
              mode: 'focused',
              zoomAtOpen: nextZoom,
            }
          : null
      );
      isExternalGlideRef.current = false;
      targetPoseRef.current = {
        ...livePoseRef.current,
        worldX: targetWorld.x,
        worldY: targetWorld.y,
        zoom: nextZoom,
      };
      velocityRef.current = { vx: 0, vy: 0, vHeading: 0, vTilt: 0 };
      wakeLoopRef.current();
    }, [expandedCluster]);

    const projectedLabels = useMemo(() => {
      const districtState = displayEffectiveVis.layerStates.districts;
      if (!showDistrictZones && districtState.override !== 'on') return [];
      if (districtState.override === 'off') return [];
      const cam = displayCameraMatrices;
      const labels: Array<{
        id: string;
        text: string;
        sx: number;
        sy: number;
        major: boolean;
      }> = [];

      if (
        !displayEffectiveVis.showSubDistrictLabels ||
        sections.length === 0 ||
        focusClarityMode
      ) {
        for (const r of GTADB_REGION_JUMPS) {
          const calCenter = transformWorldPoint(
            r.worldCenter,
            districtsLayerTransform
          );
          const proj = projectWorldToScreen(cam, calCenter.x, calCenter.y, 40);
          if (
            proj.visible &&
            proj.sx > 30 &&
            proj.sx < cam.width - 30 &&
            proj.sy > 30 &&
            proj.sy < cam.height - 30
          ) {
            labels.push({
              id: r.id,
              text: r.label,
              sx: proj.sx,
              sy: proj.sy,
              major: true,
            });
          }
        }
        return labels;
      }

      const occupied = new Set<string>();
      for (const sec of sections) {
        const calCenter = transformWorldPoint(
          sec.center,
          districtsLayerTransform
        );
        const proj = projectWorldToScreen(cam, calCenter.x, calCenter.y, 24);
        if (
          !proj.visible ||
          proj.sx < 40 ||
          proj.sx > cam.width - 40 ||
          proj.sy < 30 ||
          proj.sy > cam.height - 30
        ) {
          continue;
        }
        const cell = `${Math.floor(proj.sx / 120)}:${Math.floor(proj.sy / 54)}`;
        if (occupied.has(cell)) continue;
        occupied.add(cell);
        labels.push({
          id: sec.id,
          text: sec.name,
          sx: proj.sx,
          sy: proj.sy,
          major: false,
        });
        if (labels.length >= 22) break;
      }
      return labels;
    }, [
      displayCameraMatrices,
      displayEffectiveVis,
      districtsLayerTransform,
      focusClarityMode,
      sections,
      showDistrictZones,
    ]);

    const projectedRouteStops = useMemo(() => {
      const out: Array<{
        letter: string;
        label: string;
        sx: number;
        sy: number;
        isStart: boolean;
        isEnd: boolean;
      }> = [];
      const active = routeStops.filter((s): s is RouteStop => Boolean(s));
      active.forEach((stop, idx) => {
        const wp = stop.worldPoint ?? legacyMapPointToGtadbWorld(stop.mapPoint);
        const rawElev =
          terrainFilters.showElevationRelief && elevationGrid
            ? Math.max(0, sampleElevationMeters(elevationGrid, wp.x, wp.y) ?? 0)
            : 0;
        const proj = projectWorldToScreen(
          displayCameraMatrices,
          wp.x,
          wp.y,
          rawElev * elevScale + 18
        );
        if (proj.visible) {
          out.push({
            letter: String.fromCharCode(65 + Math.min(25, idx)),
            label: stop.label,
            sx: proj.sx,
            sy: proj.sy,
            isStart: idx === 0,
            isEnd: idx === active.length - 1,
          });
        }
      });
      return out;
    }, [
      displayCameraMatrices,
      elevScale,
      elevationGrid,
      routeStops,
      terrainFilters.showElevationRelief,
    ]);

    const projectedPendingWaypoint = useMemo(() => {
      if (!pendingWaypointWorldPoint) return null;
      const rawElev =
        terrainFilters.showElevationRelief && elevationGrid
          ? Math.max(
              0,
              sampleElevationMeters(
                elevationGrid,
                pendingWaypointWorldPoint.x,
                pendingWaypointWorldPoint.y
              ) ?? 0
            )
          : 0;
      const proj = projectWorldToScreen(
        displayCameraMatrices,
        pendingWaypointWorldPoint.x,
        pendingWaypointWorldPoint.y,
        rawElev * elevScale + 6
      );
      return proj.visible ? proj : null;
    }, [
      displayCameraMatrices,
      elevScale,
      elevationGrid,
      pendingWaypointWorldPoint,
      terrainFilters.showElevationRelief,
    ]);

    const basePinSizePx = displayPose.zoom >= 16.0 ? 31 : 28;

    return (
      <div
        ref={containerRef}
        data-testid="gtadb-3d-map-stage"
        onContextMenu={(e) => e.preventDefault()}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onDoubleClick={(e) => {
          if (mapPickMode !== 'none') return;
          const target = e.target as HTMLElement;
          if (
            target.closest('button') ||
            target.closest('[data-spotlight-controls="true"]')
          ) {
            return;
          }
          if (performance.now() - lastDoubleTapActivateTsRef.current < 500) {
            return;
          }
          const rect = containerRef.current?.getBoundingClientRect();
          if (!rect) return;
          lastDoubleTapActivateTsRef.current = performance.now();
          lastCanvasTapRef.current = null;
          velocityRef.current = { vx: 0, vy: 0, vHeading: 0, vTilt: 0 };
          targetPoseRef.current = { ...livePoseRef.current };
          setExpandedCluster(null);
          updateSpotlightAtLocalPoint(
            e.clientX - rect.left,
            e.clientY - rect.top
          );
          triggerSpotlightPulse();
          if (latestRef.current.markerMode !== 'spotlight') {
            latestRef.current.onChangeMarkerMode?.('spotlight');
          }
        }}
        className={`relative isolate w-full h-full overflow-hidden select-none touch-none ${
          mapPickMode !== 'none'
            ? 'cursor-crosshair'
            : 'cursor-grab active:cursor-grabbing'
        }`}
      >
        {/* Layer 0 (z-0): Three.js 8K Satellite Drone Water, Relief, 3D Cities & Roads Canvas */}
        <canvas
          ref={canvasRef}
          data-gtadb-canvas="true"
          style={{ transform: 'translateZ(0)' }}
          className="absolute inset-0 z-0 w-full h-full block"
        />

        {webglUnavailable && (
          <div className="absolute inset-0 z-[5] flex items-center justify-center bg-[#081326] text-slate-100 p-6 text-center">
            <div className="max-w-md rounded-2xl border border-white/15 bg-[#0F172A]/95 p-5 shadow-2xl">
              <p className="text-sm font-semibold">3D WebGL Renderer Unavailable</p>
              <p className="mt-1.5 text-xs text-slate-300">
                Enable hardware acceleration or WebGL2 in your browser to view the 8K satellite Leonida 3D map.
              </p>
            </div>
          </div>
        )}

        {/* Layer 0.5 (z-[8]): Optional Recalibration Alignment Grid & Center Reticle */}
        {mapCalibration?.showAlignmentOverlay && (
          <div
            aria-hidden="true"
            data-testid="recalibration-alignment-overlay"
            className="pointer-events-none absolute inset-0 overflow-hidden z-[8]"
          >
            <svg className="w-full h-full block">
              {(() => {
                const cam = displayCameraMatrices;
                const bounds = computeVisibleWorldBounds(cam);
                const step = displayPose.zoom >= 16 ? 500 : 1000;
                const minGx = Math.floor(bounds.minX / step) * step;
                const maxGx = Math.ceil(bounds.maxX / step) * step;
                const minGy = Math.floor(bounds.minY / step) * step;
                const maxGy = Math.ceil(bounds.maxY / step) * step;
                const lines: React.ReactNode[] = [];
                let count = 0;

                for (let gx = minGx; gx <= maxGx && count < 32; gx += step) {
                  const p0 = projectWorldToScreen(cam, gx, minGy, 2);
                  const p1 = projectWorldToScreen(cam, gx, maxGy, 2);
                  if (p0.visible && p1.visible) {
                    lines.push(
                      <line
                        key={`gx-${gx}`}
                        x1={p0.sx}
                        y1={p0.sy}
                        x2={p1.sx}
                        y2={p1.sy}
                        stroke={theme === 'dark' ? '#F472B6' : '#BE185D'}
                        strokeOpacity="0.22"
                        strokeWidth="1"
                        strokeDasharray="4 6"
                      />
                    );
                    count++;
                  }
                }
                for (let gy = minGy; gy <= maxGy && count < 64; gy += step) {
                  const p0 = projectWorldToScreen(cam, minGx, gy, 2);
                  const p1 = projectWorldToScreen(cam, maxGx, gy, 2);
                  if (p0.visible && p1.visible) {
                    lines.push(
                      <line
                        key={`gy-${gy}`}
                        x1={p0.sx}
                        y1={p0.sy}
                        x2={p1.sx}
                        y2={p1.sy}
                        stroke={theme === 'dark' ? '#A855F7' : '#7E22CE'}
                        strokeOpacity="0.22"
                        strokeWidth="1"
                        strokeDasharray="4 6"
                      />
                    );
                    count++;
                  }
                }
                return lines;
              })()}
            </svg>

            <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 flex flex-col items-center">
              <div className="relative w-11 h-11 flex items-center justify-center">
                <span className="absolute inset-x-0 top-1/2 h-px bg-[#EC4899]/75" />
                <span className="absolute inset-y-0 left-1/2 w-px bg-[#EC4899]/75" />
                <span className="w-4 h-4 rounded-full border border-[#F472B6]/85 shadow-[0_0_10px_rgba(236,72,153,0.45)]" />
              </div>
              <span className="mt-1 px-2 py-0.5 rounded-md vice-floating-pill text-[10px] font-mono-tabular font-semibold text-[#FDF2F8] whitespace-nowrap">
                X {Math.round(displayPose.worldX)}m · Y {Math.round(displayPose.worldY)}m
              </span>
            </div>
          </div>
        )}

        {/* Layer 1 (z-10): Cartographic Region & Neighborhood Labels */}
        {showDistrictZones && (
          <div className="pointer-events-none absolute inset-0 overflow-hidden z-10">
            {projectedLabels.map((lbl) => (
              <div
                key={lbl.id}
                style={{
                  transform: `translate3d(${Math.round(lbl.sx)}px, ${Math.round(lbl.sy)}px, 0) translate(-50%, -50%)`,
                  backfaceVisibility: 'hidden',
                }}
                className="absolute left-0 top-0 text-center whitespace-nowrap"
              >
                <span
                  className={`font-display uppercase tracking-widest font-bold transition-opacity duration-200 ${
                    lbl.major ? 'text-xs sm:text-sm' : 'text-[11px]'
                  } ${focusClarityMode ? 'opacity-30' : ''} ${
                    theme === 'dark'
                      ? 'text-[#F1F5F9] [text-shadow:0_1px_3px_rgba(4,9,16,1),0_3px_10px_rgba(4,9,16,0.92)]'
                      : 'text-[#0F172A] [text-shadow:0_1px_2px_rgba(255,255,255,0.98),0_0_7px_rgba(255,255,255,0.95)]'
                  }`}
                >
                  {lbl.text}
                </span>
              </div>
            ))}
          </div>
        )}

        {/* Layer 1.5 (z-[13]): Hexagonal Surrounding Focus Vignette Mask (solid alpha — zero CSS backdrop-filter) */}
        {markerMode === 'spotlight' && (
          <div
            aria-hidden="true"
            data-testid="spotlight-surround-blur"
            style={{
              clipPath: hexSurroundClipPath,
              WebkitClipPath: hexSurroundClipPath,
            }}
            className={`pointer-events-none absolute inset-0 z-[13] transition-opacity duration-200 ${
              theme === 'dark' ? 'bg-[#070D16]/62' : 'bg-slate-900/28'
            }`}
          />
        )}

        {/* Layer 2 (z-[14]): Hexagonal Tabletop Magnifier Viewer */}
        {markerMode === 'spotlight' && (
          <div
            data-testid="spotlight-radar-lens"
            data-magnification={spotlightMag.toFixed(2)}
            data-dragging-dock={isDraggingSpotlightDock ? 'true' : 'false'}
            style={{
              transform: `translate3d(${Math.round(activeSpotlightPos.x)}px, ${Math.round(activeSpotlightPos.y)}px, 0) translate(-50%, -50%)`,
              width: `${HEX_W}px`,
              height: `${HEX_H}px`,
              backfaceVisibility: 'hidden',
            }}
            className="pointer-events-none absolute left-0 top-0 z-[14] hex-magnifier-shadow"
          >
            {spotlightPulseKey > 0 && (
              <svg
                key={spotlightPulseKey}
                aria-hidden="true"
                viewBox={`0 0 ${HEX_W} ${HEX_H}`}
                width={HEX_W}
                height={HEX_H}
                onAnimationEnd={() => setSpotlightPulseKey(0)}
                className="spotlight-activate-ripple pointer-events-none absolute inset-0 w-full h-full overflow-visible"
              >
                <polygon
                  points={hexOuterSvgPoints}
                  fill="none"
                  stroke={theme === 'dark' ? '#F472B6' : '#BE185D'}
                  strokeWidth="2.4"
                  strokeLinejoin="round"
                />
              </svg>
            )}

            <canvas
              ref={magnifierCanvasRef}
              data-testid="spotlight-magnifier-canvas"
              style={{
                clipPath: HEX_CLIP_POLYGON,
                WebkitClipPath: HEX_CLIP_POLYGON,
              }}
              className="pointer-events-none absolute inset-0 w-full h-full block"
            />

            <svg
              aria-hidden="true"
              viewBox={`0 0 ${HEX_W} ${HEX_H}`}
              width={HEX_W}
              height={HEX_H}
              className="pointer-events-none absolute inset-0 block w-full h-full overflow-visible"
            >
              <defs>
                <linearGradient
                  id="hex-vice-stroke"
                  x1="0%"
                  y1="0%"
                  x2="100%"
                  y2="100%"
                >
                  <stop
                    offset="0%"
                    stopColor={theme === 'dark' ? '#F472B6' : '#BE185D'}
                  />
                  <stop
                    offset="100%"
                    stopColor={theme === 'dark' ? '#A855F7' : '#7E22CE'}
                  />
                </linearGradient>
                <linearGradient
                  id="hex-tabletop-glare"
                  x1="0%"
                  y1="0%"
                  x2="100%"
                  y2="100%"
                >
                  <stop offset="0%" stopColor="#FDF2F8" stopOpacity="0.22" />
                  <stop offset="28%" stopColor="#FDF2F8" stopOpacity="0.06" />
                  <stop offset="65%" stopColor="#FFFFFF" stopOpacity="0.0" />
                  <stop
                    offset="100%"
                    stopColor={theme === 'dark' ? '#EC4899' : '#9333EA'}
                    stopOpacity="0.16"
                  />
                </linearGradient>
              </defs>
              <polygon
                points={hexOuterSvgPoints}
                fill="url(#hex-tabletop-glare)"
                stroke="url(#hex-vice-stroke)"
                strokeOpacity="0.96"
                strokeWidth="2.6"
                strokeLinejoin="round"
              />
              <polygon
                points={hexInnerSvgPoints}
                fill="none"
                stroke={theme === 'dark' ? '#FCE7F3' : '#4A1259'}
                strokeOpacity={theme === 'dark' ? '0.32' : '0.24'}
                strokeWidth="1"
                strokeLinejoin="round"
              />
              {hexFacetVertices.map((v, idx) => (
                <circle
                  key={`hex-v-${idx}`}
                  cx={v.x.toFixed(1)}
                  cy={v.y.toFixed(1)}
                  r="2.8"
                  fill={theme === 'dark' ? '#F472B6' : '#BE185D'}
                  stroke={theme === 'dark' ? '#240A3D' : '#FFFFFF'}
                  strokeWidth="1.1"
                />
              ))}
            </svg>

            <div className="pointer-events-none absolute left-1/2 -translate-x-1/2 -top-3.5 z-10 px-3 py-0.5 rounded-full vice-floating-pill text-[10px] font-bold tracking-wider text-[#FDF2F8] shadow-md whitespace-nowrap">
              {spotlightMag.toFixed(2)}× MAGNIFIER
            </div>

            <div
              data-spotlight-controls="true"
              data-testid="spotlight-zoom-dock"
              onPointerDown={handleSpotlightDockPointerDown}
              onPointerMove={handleSpotlightDockPointerMove}
              onPointerUp={handleSpotlightDockPointerUp}
              onPointerCancel={handleSpotlightDockPointerUp}
              onLostPointerCapture={handleSpotlightDockPointerUp}
              title="Grab and drag to glide the Spotlight lens across the map"
              className={`pointer-events-auto absolute left-1/2 -translate-x-1/2 -bottom-12 flex items-center gap-1 px-2 py-1 rounded-full vice-floating-pill shadow-xl whitespace-nowrap touch-none select-none transition-transform duration-150 ${
                isDraggingSpotlightDock
                  ? 'cursor-grabbing scale-[1.03] ring-2 ring-[#F472B6]/80'
                  : 'cursor-grab'
              }`}
            >
              <span
                data-testid="spotlight-drag-handle"
                aria-label="Drag handle to move Spotlight lens"
                className="px-2 py-1 rounded-full bg-white/10 text-[#FBCFE8] inline-flex items-center gap-1.5 text-[10px] font-semibold tracking-wide pointer-events-none"
              >
                <GripHorizontal className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Drag</span>
              </span>

              <div className="w-px h-4 bg-pink-300/25 mx-0.5" />

              {MAG_PRESETS.map((preset) => {
                const isSelectedPreset = Math.abs(spotlightMag - preset) < 0.14;
                return (
                  <button
                    key={preset}
                    type="button"
                    data-testid={`spotlight-mag-${preset.toFixed(1)}`}
                    onClick={(ev) => {
                      ev.stopPropagation();
                      const clamped = clampSpotlightMagnification(preset);
                      spotlightMagRef.current = clamped;
                      setSpotlightMag(clamped);
                    }}
                    className={`min-h-7 px-2 py-1 rounded-full text-[10px] font-bold tabular-nums transition-colors cursor-pointer ${
                      isSelectedPreset
                        ? 'vice-dock-pill-active'
                        : 'text-[#FCE7F3] hover:bg-pink-400/20'
                    }`}
                  >
                    {preset.toFixed(1)}×
                  </button>
                );
              })}

              <button
                type="button"
                data-testid="spotlight-close-btn"
                onClick={(ev) => {
                  ev.stopPropagation();
                  onChangeMarkerMode?.('clusters');
                }}
                aria-label="Close Hexagonal Spotlight"
                className="ml-0.5 w-7 h-7 rounded-full flex items-center justify-center text-[#FBCFE8] hover:text-white hover:bg-pink-400/25 transition-colors cursor-pointer"
              >
                <X className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>
        )}

        {/* Layer 3 (z-[18]): GPU-Isolated TOP MAP LAYER — POIs, Clusters, Radial Fan-Out & Route Stops */}
        <div
          data-testid="poi-top-layer"
          style={{
            transform: 'translate3d(0, 0, 0)',
            contain: 'layout style',
          }}
          className="pointer-events-none absolute inset-0 overflow-hidden isolate z-[18]"
        >
          {markerLayout.singles.map(
            ({
              loc,
              sx,
              sy,
              isSelected,
              isHighlighted,
              accent,
              isDiscovered,
            }) => {
              const isHovered = hoveredId === loc.seed.id;
              const isPulsing = Boolean(isHighlighted || isSelected);

              return (
                <button
                  key={loc.seed.id}
                  type="button"
                  data-poi-id={loc.seed.id}
                  data-pulsing={isPulsing ? 'true' : 'false'}
                  onClick={(ev) => {
                    ev.stopPropagation();
                    setExpandedCluster(null);
                    onSelectLocation(loc);
                  }}
                  onPointerEnter={() => setHoveredId(loc.seed.id)}
                  onPointerLeave={() =>
                    setHoveredId((prev) => (prev === loc.seed.id ? null : prev))
                  }
                  aria-label={`${loc.seed.gameLabel} (${loc.seed.gameDistrict})`}
                  style={{
                    transform: `translate3d(${Math.round(sx)}px, ${Math.round(sy)}px, 0) translate(-50%, -92%)`,
                    zIndex: isHighlighted
                      ? 54
                      : isSelected
                        ? 50
                        : isHovered
                          ? 40
                          : 10,
                    backfaceVisibility: 'hidden',
                    WebkitBackfaceVisibility: 'hidden',
                  }}
                  className="pointer-events-auto absolute left-0 top-0 p-0 border-0 bg-transparent cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#F472B6] rounded-full"
                >
                  <Minimal3DPoiPin
                    layerId={loc.seed.layerId}
                    subCategoryId={loc.seed.subCategoryId}
                    poiGroupId={loc.seed.poiGroupId}
                    label={loc.seed.gameLabel}
                    accentHex={accent}
                    theme={theme}
                    isSelected={isSelected}
                    isHovered={isHovered || Boolean(isHighlighted)}
                    isPulsing={isPulsing}
                    isDiscovered={isDiscovered}
                    sizePx={basePinSizePx}
                  />
                  {(isSelected || isHovered || isHighlighted) && (
                    <span className="vice-popover-pop-up pointer-events-none absolute left-1/2 -translate-x-1/2 -top-8 px-2.5 py-0.5 rounded-md vice-floating-pill text-[11px] font-semibold text-white whitespace-nowrap shadow-md">
                      {loc.seed.gameLabel}
                    </span>
                  )}
                </button>
              );
            }
          )}

          {markerLayout.clusters.map((cluster) => (
            <PoiClusterMarker
              key={cluster.id}
              cluster={cluster}
              theme={theme}
              layerMap={layerMap}
              isHovered={hoveredClusterId === cluster.id}
              canFanOut={cluster.count <= 12 || displayPose.zoom >= 17.5}
              onHoverChange={setHoveredClusterId}
              onClick={handleClusterClick}
            />
          ))}

          {radialFanLayout && (
            <HexClusterHoneycomb
              clusterId={radialFanLayout.clusterId}
              areaLabel={radialFanLayout.areaLabel}
              totalCount={radialFanLayout.totalCount}
              layout={radialFanLayout.layout}
              tiles={radialFanLayout.hexTiles}
              theme={theme}
              hoveredId={hoveredId}
              onHoverChange={setHoveredId}
              onSelectLocation={(loc) => {
                setExpandedCluster(null);
                onSelectLocation(loc);
              }}
              onClose={() => setExpandedCluster(null)}
              onZoomIn={handleZoomIntoExpandedCluster}
            />
          )}

          {expandedCluster && markerMode === 'clusters' && !radialFanLayout && (
            <div
              data-testid="isolated-cluster-banner"
              className="pointer-events-auto absolute bottom-16 left-1/2 -translate-x-1/2 z-[40] flex items-center gap-3 px-3.5 py-2 rounded-full vice-floating-pill text-xs text-[#FDF2F8] shadow-lg"
            >
              <span className="font-semibold whitespace-nowrap">
                {expandedCluster.areaLabel}
              </span>
              <span className="text-[#F5D0FE] font-mono-tabular whitespace-nowrap">
                {expandedCluster.totalCount} places
              </span>
              <button
                type="button"
                data-testid="isolated-cluster-show-all"
                onClick={(ev) => {
                  ev.stopPropagation();
                  setExpandedCluster(null);
                }}
                className="pl-2.5 border-l border-pink-300/30 text-[#F472B6] hover:text-white font-semibold whitespace-nowrap cursor-pointer transition-colors"
              >
                Show all
              </button>
            </div>
          )}

          {projectedPendingWaypoint && (
            <div
              style={{
                transform: `translate3d(${Math.round(projectedPendingWaypoint.sx)}px, ${Math.round(projectedPendingWaypoint.sy)}px, 0) translate(-50%, -100%)`,
                backfaceVisibility: 'hidden',
              }}
              className="absolute left-0 top-0 z-[52] flex flex-col items-center"
            >
              <span className="px-2 py-0.5 rounded-full vice-cta-primary text-[10px] font-semibold whitespace-nowrap shadow-md mb-1">
                New Pin
              </span>
              <span className="w-4 h-4 rounded-full bg-[#EC4899] border-2 border-white shadow-lg" />
            </div>
          )}

          {projectedRouteStops.map((stop) => (
            <div
              key={`${stop.letter}-${stop.label}`}
              style={{
                transform: `translate3d(${Math.round(stop.sx)}px, ${Math.round(stop.sy)}px, 0) translate(-50%, -100%)`,
                backfaceVisibility: 'hidden',
              }}
              className="absolute left-0 top-0 z-[55] flex flex-col items-center"
            >
              <span className="px-2 py-0.5 mb-1 rounded-full vice-floating-pill text-[10px] font-semibold text-[#FDF2F8] whitespace-nowrap max-w-[160px] truncate">
                {stop.label}
              </span>
              <span
                className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold text-white border-2 border-white shadow-lg ${
                  stop.isStart
                    ? 'bg-[#9333EA]'
                    : stop.isEnd
                      ? 'bg-[#BE185D]'
                      : 'bg-[#EC4899]'
                }`}
              >
                {stop.letter}
              </span>
            </div>
          ))}
        </div>
      </div>
    );
  }
);
