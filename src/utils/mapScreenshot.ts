import { drawMinimal3DPinOnCanvas } from '../components/Minimal3DPoiPin';
import { LEONIDA_LAYERS } from '../data/leonidaLayers';
import type {
  CameraState,
  GtadbTileStyle,
  MapViewMode,
  ResolvedLocation,
  RouteProfile,
  RouteStop,
  RouteSummary,
  TerrainFilters,
  ThemeMode,
} from '../types/map';
import {
  buildGtadbCameraMatrices,
  projectWorldToScreen,
} from './gtadbCamera';
import {
  formatGtadbMeters,
  GTADB_DEFAULT_WORLD_CENTER,
  GTADB_TILE_STYLE_OPTIONS,
  legacyMapPointToGtadbWorld,
} from './gtadbGeo';

export interface CaptureMapInput {
  mapStageElement: HTMLElement | null;
  viewMode: MapViewMode;
  tileStyle?: GtadbTileStyle;
  theme: ThemeMode;
  camera: CameraState;
  terrainFilters?: TerrainFilters;
  locations: ResolvedLocation[];
  discoveredIds: Set<string>;
  showDistrictZones: boolean;
  showTrafficLayer: boolean;
  routeStops?: Array<RouteStop | null>;
  routeOrigin?: RouteStop | null;
  routeDestination?: RouteStop | null;
  routeProfile: RouteProfile;
  routeSummary: RouteSummary | null;
  preferDisplayCapture?: boolean;
  /** Invoked synchronously before reading the WebGL2 canvas so preserveDrawingBuffer can stay false for 60+ FPS */
  onBeforeCapture?: () => void;
}

export interface CapturedMapImage {
  imageDataUrl: string;
  thumbnailDataUrl: string;
  width: number;
  height: number;
  captureSource: 'canvas-hires' | 'display-capture' | 'leonida-reference';
}

function loadHtmlImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`Failed to load image: ${src}`));
    img.src = src;
  });
}

export async function createThumbnailDataUrl(
  imageDataUrl: string,
  maxWidth = 480
): Promise<string> {
  const img = await loadHtmlImage(imageDataUrl);
  const ratio = Math.min(1, maxWidth / Math.max(1, img.naturalWidth));
  const w = Math.max(1, Math.round(img.naturalWidth * ratio));
  const h = Math.max(1, Math.round(img.naturalHeight * ratio));
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return imageDataUrl;
  ctx.drawImage(img, 0, 0, w, h);
  return canvas.toDataURL('image/jpeg', 0.82);
}

/**
 * Captures the live same-origin GTADB WebGL2 / 2D canvas and composites projected
 * minimal sunset teardrop POI pins, multi-stop route badges, and a Vice reference stamp.
 */
export async function captureCurrentMapView(
  input: CaptureMapInput
): Promise<CapturedMapImage> {
  const liveCanvas = input.mapStageElement?.querySelector(
    'canvas[data-gtadb-canvas="true"]'
  ) as HTMLCanvasElement | null;

  const rect = input.mapStageElement?.getBoundingClientRect();
  const baseW = Math.max(960, Math.round(rect?.width ?? 1280));
  const baseH = Math.max(600, Math.round(rect?.height ?? 760));
  const pixelRatio = Math.min(2, 2560 / baseW);
  const width = Math.round(baseW * pixelRatio);
  const height = Math.round(baseH * pixelRatio);

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Browser canvas context is unavailable.');
  }

  const isDark = input.theme === 'dark';
  ctx.fillStyle = isDark ? '#0F1D2C' : '#2E7292';
  ctx.fillRect(0, 0, width, height);

  // 1. Trigger synchronous fresh WebGL2 frame (preserveDrawingBuffer: false) and copy to high-res canvas
  let drewLiveCanvas = false;
  if (liveCanvas && liveCanvas.width > 0 && liveCanvas.height > 0) {
    try {
      input.onBeforeCapture?.();
      ctx.drawImage(liveCanvas, 0, 0, width, height);
      drewLiveCanvas = true;
    } catch {
      drewLiveCanvas = false;
    }
  }

  const cam = buildGtadbCameraMatrices(input.camera, width, height, 0);

  // 2. Composite visible sunset teardrop POI pins (spatial de-cluttered up to 90 pins)
  const layerById = new Map(LEONIDA_LAYERS.map((l) => [l.id, l]));
  const occupied = new Set<string>();
  const projectedPins: Array<{
    loc: ResolvedLocation;
    sx: number;
    sy: number;
  }> = [];

  const minCell = 36 * pixelRatio;
  for (const loc of input.locations) {
    if (projectedPins.length >= 90) break;
    const wp = loc.worldPoint ?? legacyMapPointToGtadbWorld(loc.mapPoint);
    const pt = projectWorldToScreen(cam, wp.x, wp.y, 4);
    if (
      !pt.visible ||
      pt.sx < -40 ||
      pt.sx > width + 40 ||
      pt.sy < -40 ||
      pt.sy > height + 40
    ) {
      continue;
    }
    const cell = `${Math.floor(pt.sx / minCell)}:${Math.floor(pt.sy / minCell)}`;
    if (occupied.has(cell)) continue;
    occupied.add(cell);
    projectedPins.push({ loc, sx: pt.sx, sy: pt.sy });
  }

  projectedPins.sort((a, b) => a.sy - b.sy);
  const pinScale = Math.max(0.58, Math.min(1.12, 0.62 * pixelRatio));
  for (const { loc, sx, sy } of projectedPins) {
    const layer = layerById.get(loc.seed.layerId);
    const accent = isDark
      ? layer?.darkAccentHex ?? '#38E8FF'
      : layer?.lightAccentHex ?? '#C9349B';
    drawMinimal3DPinOnCanvas(
      ctx,
      sx,
      sy,
      accent,
      loc.seed.layerId,
      loc.seed.gameLabel,
      pinScale,
      input.discoveredIds.has(loc.seed.id)
    );
  }

  // 3. Composite Multi-Stop Route Badges (A, B, C...)
  const activeStops: RouteStop[] =
    input.routeStops && input.routeStops.length > 0
      ? input.routeStops.filter((s): s is RouteStop => Boolean(s))
      : [input.routeOrigin, input.routeDestination].filter(
          (s): s is RouteStop => Boolean(s)
        );

  activeStops.forEach((stop, idx) => {
    const wp = stop.worldPoint ?? legacyMapPointToGtadbWorld(stop.mapPoint);
    const pt = projectWorldToScreen(cam, wp.x, wp.y, 18);
    if (!pt.visible) return;
    const letter = String.fromCharCode(65 + Math.min(25, idx));
    const bg =
      idx === 0
        ? '#9333EA'
        : idx === activeStops.length - 1
          ? '#BE185D'
          : '#EC4899';

    ctx.save();
    ctx.beginPath();
    ctx.arc(pt.sx, pt.sy - 14 * pixelRatio, 13 * pixelRatio, 0, Math.PI * 2);
    ctx.fillStyle = bg;
    ctx.fill();
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 2.5 * pixelRatio;
    ctx.stroke();
    ctx.fillStyle = '#FFFFFF';
    ctx.font = `700 ${Math.round(13 * pixelRatio)}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(letter, pt.sx, pt.sy - 13.5 * pixelRatio);
    ctx.restore();
  });

  // 4. Crisp Vice Plum-Violet Cartographic Stamp in Bottom-Left Corner
  const worldCenter = input.camera.worldCenter ?? GTADB_DEFAULT_WORLD_CENTER;
  const styleLabel =
    GTADB_TILE_STYLE_OPTIONS.find((s) => s.id === (input.tileStyle ?? 'day'))
      ?.label ?? 'Day Atlas';
  const stampText = `GTA-VI Planner · State of Leonida (${styleLabel} 3D) · ${formatGtadbMeters(worldCenter.x, worldCenter.y)}`;

  ctx.save();
  const stampPad = 14 * pixelRatio;
  ctx.font = `700 ${Math.round(11.5 * pixelRatio)}px "Barlow Condensed", "DM Sans", system-ui, sans-serif`;
  const textW = ctx.measureText(stampText).width;
  const boxW = textW + 22 * pixelRatio;
  const boxH = 26 * pixelRatio;
  const stampGrad = ctx.createLinearGradient(
    stampPad,
    height - boxH - stampPad,
    stampPad + boxW,
    height - stampPad
  );
  stampGrad.addColorStop(0, 'rgba(59, 20, 107, 0.92)');
  stampGrad.addColorStop(1, 'rgba(148, 42, 112, 0.88)');
  ctx.fillStyle = stampGrad;
  ctx.beginPath();
  ctx.roundRect(
    stampPad,
    height - boxH - stampPad,
    boxW,
    boxH,
    8 * pixelRatio
  );
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 194, 214, 0.42)';
  ctx.lineWidth = 1 * pixelRatio;
  ctx.stroke();
  ctx.fillStyle = '#FFF5FA';
  ctx.textBaseline = 'middle';
  ctx.fillText(
    stampText,
    stampPad + 11 * pixelRatio,
    height - boxH / 2 - stampPad
  );
  ctx.restore();

  const imageDataUrl = canvas.toDataURL('image/png');
  const thumbnailDataUrl = await createThumbnailDataUrl(imageDataUrl, 480);

  return {
    imageDataUrl,
    thumbnailDataUrl,
    width,
    height,
    captureSource: drewLiveCanvas ? 'canvas-hires' : 'leonida-reference',
  };
}
