import type {
  GtadbSection,
  GtadbTileStyle,
  GtadbWorldPoint,
  LayerId,
  LeonidaRegionId,
  MapCoord2D,
} from '../types/map';

/** Official GTADB GTA VI (State of Leonida) world dimensions in meters */
export const GTADB_MAP_SIZE = 32768;
export const GTADB_MAP_ZERO = 16384;

/** Official GTADB elevation.bin grid metadata (1536 x 1748 uint16 little-endian) */
export const GTADB_ELEVATION_META = {
  width: 1536,
  height: 1748,
  scaleXY: 0.083188297074,
  zeroX: 1108.532445611,
  zeroY: 938.090772693,
  metersPerValue: 0.010814713959581938,
  elevationOffset: -303.1033271360121,
} as const;

/** Clean text-free Leonida map illustration asset and exact GTADB meter alignment */
export const ILLUSTRATED_MAP_URL = '/assets/leonida-illustrated-map.jpg';

export const ILLUSTRATED_MAP_WORLD_BOUNDS = {
  west: -10865,
  east: 3604,
  south: -9026,
  north: 10609,
} as const;

export function computeIllustratedTileUvRect(
  tileWest: number,
  tileEast: number,
  tileSouth: number,
  tileNorth: number
): {
  uvX: number;
  uvY: number;
  uvW: number;
  uvH: number;
  overlaps: boolean;
} {
  const spanX = ILLUSTRATED_MAP_WORLD_BOUNDS.east - ILLUSTRATED_MAP_WORLD_BOUNDS.west;
  const spanY = ILLUSTRATED_MAP_WORLD_BOUNDS.north - ILLUSTRATED_MAP_WORLD_BOUNDS.south;
  const uvX = (tileWest - ILLUSTRATED_MAP_WORLD_BOUNDS.west) / spanX;
  const uvY = (ILLUSTRATED_MAP_WORLD_BOUNDS.north - tileNorth) / spanY;
  const uvW = (tileEast - tileWest) / spanX;
  const uvH = (tileNorth - tileSouth) / spanY;
  const overlaps =
    uvX + uvW > 0 && uvX < 1 && uvY + uvH > 0 && uvY < 1;
  return { uvX, uvY, uvW, uvH, overlaps };
}

/** Exact available tile index ranges per GTADB tile style and zoom level */
export const GTADB_TILE_RANGES: Record<
  GtadbTileStyle,
  Record<number, [[number, number], [number, number]]>
> = {
  illustrated: {
    0: [
      [0, 0],
      [2, 3],
    ],
    1: [
      [1, 1],
      [5, 6],
    ],
    2: [
      [2, 2],
      [10, 12],
    ],
    3: [
      [4, 4],
      [20, 25],
    ],
    4: [
      [8, 8],
      [41, 51],
    ],
    5: [
      [17, 17],
      [83, 103],
    ],
    6: [
      [34, 34],
      [167, 206],
    ],
  },
  day: {
    0: [
      [0, 0],
      [2, 3],
    ],
    1: [
      [1, 1],
      [5, 6],
    ],
    2: [
      [2, 2],
      [10, 12],
    ],
    3: [
      [4, 4],
      [20, 25],
    ],
    4: [
      [8, 8],
      [41, 51],
    ],
    5: [
      [17, 17],
      [83, 103],
    ],
    6: [
      [34, 34],
      [167, 206],
    ],
  },
  'yanis,18': {
    0: [
      [0, 0],
      [3, 3],
    ],
    1: [
      [1, 1],
      [6, 6],
    ],
    2: [
      [2, 2],
      [12, 12],
    ],
    3: [
      [5, 5],
      [25, 24],
    ],
    4: [
      [10, 10],
      [51, 49],
    ],
    5: [
      [21, 21],
      [103, 99],
    ],
  },
  'dupzor,51': {
    0: [
      [0, 0],
      [2, 2],
    ],
    1: [
      [0, 1],
      [4, 5],
    ],
    2: [
      [0, 2],
      [9, 11],
    ],
    3: [
      [0, 4],
      [19, 23],
    ],
    4: [
      [0, 8],
      [38, 47],
    ],
    5: [
      [0, 17],
      [77, 94],
    ],
  },
};

export const GTADB_TILE_STYLE_OPTIONS: Array<{
  id: GtadbTileStyle;
  label: string;
  subtitle: string;
  maxZoom: number;
  dayOceanRgb: [number, number, number];
  darkOceanRgb: [number, number, number];
}> = [
  {
    id: 'illustrated',
    label: 'Illustrated',
    subtitle: 'Clean text-free Leonida poster cartography',
    maxZoom: 6,
    dayOceanRgb: [8, 110, 131],
    darkOceanRgb: [5, 28, 48],
  },
  {
    id: 'day',
    label: 'Day Atlas',
    subtitle: 'Official GTADB vector-style map tiles',
    maxZoom: 6,
    dayOceanRgb: [16, 43, 84],
    darkOceanRgb: [9, 25, 54],
  },
  {
    id: 'yanis,18',
    label: 'Yanis V18',
    subtitle: 'Community satellite & terrain cartography',
    maxZoom: 5,
    dayOceanRgb: [16, 43, 84],
    darkOceanRgb: [9, 25, 54],
  },
  {
    id: 'dupzor,51',
    label: 'Dupzor V51',
    subtitle: 'Community Leonida satellite & atlas map',
    maxZoom: 5,
    dayOceanRgb: [16, 43, 84],
    darkOceanRgb: [9, 25, 54],
  },
];

/** Canonical GTADB meter centers for the 7 major Leonida regions */
export const GTADB_REGION_JUMPS: Array<{
  id: LeonidaRegionId;
  label: string;
  county: string;
  worldCenter: GtadbWorldPoint;
  zoom: number;
  tilt: number;
  heading: number;
  accentHex: string;
}> = [
  {
    id: 'vice-city',
    label: 'Vice City',
    county: 'Vice-Dale County',
    worldCenter: { x: -558, y: -67 },
    zoom: 15.2,
    tilt: 46,
    heading: 342,
    accentHex: '#38E8FF',
  },
  {
    id: 'vice-beach',
    label: 'Vice Beach',
    county: 'Vice-Dale County',
    worldCenter: { x: 1720, y: 900 },
    zoom: 15.5,
    tilt: 48,
    heading: 325,
    accentHex: '#F87572',
  },
  {
    id: 'port-gellhorn',
    label: 'Port Gellhorn',
    county: 'Kelly County',
    worldCenter: { x: -6887, y: 3829 },
    zoom: 14.8,
    tilt: 42,
    heading: 12,
    accentHex: '#FFB458',
  },
  {
    id: 'ambrosia',
    label: 'Ambrosia',
    county: 'Kelly County',
    worldCenter: { x: -2812, y: 4021 },
    zoom: 14.8,
    tilt: 42,
    heading: 0,
    accentHex: '#E066FF',
  },
  {
    id: 'grassrivers',
    label: 'Grassrivers',
    county: 'Mariana County',
    worldCenter: { x: -4340, y: -3260 },
    zoom: 14.0,
    tilt: 38,
    heading: 350,
    accentHex: '#2EE6A6',
  },
  {
    id: 'leonida-keys',
    label: 'Keys',
    county: 'Mariana County',
    worldCenter: { x: -2665, y: -5978 },
    zoom: 14.3,
    tilt: 42,
    heading: 335,
    accentHex: '#2AF5D6',
  },
  {
    id: 'mount-kalaga',
    label: 'Mt. Kalaga',
    county: 'Lummox County',
    worldCenter: { x: -3371, y: 6392 },
    zoom: 14.4,
    tilt: 52,
    heading: 10,
    accentHex: '#C9349B',
  },
];

export const GTADB_DEFAULT_WORLD_CENTER: GtadbWorldPoint = {
  x: 180,
  y: 420,
};

export interface TileWorldBounds {
  west: number;
  east: number;
  north: number;
  south: number;
  tileMeters: number;
}

export function tileWorldBounds(z: number, x: number, y: number): TileWorldBounds {
  const tilesPerSide = 4 * Math.pow(2, z);
  const tileMeters = GTADB_MAP_SIZE / tilesPerSide;
  const west = x * tileMeters - GTADB_MAP_ZERO;
  const east = west + tileMeters;
  const north = GTADB_MAP_ZERO - y * tileMeters;
  const south = north - tileMeters;
  return { west, east, north, south, tileMeters };
}

export function tileInRange(
  tileSet: GtadbTileStyle,
  z: number,
  x: number,
  y: number
): boolean {
  const range = GTADB_TILE_RANGES[tileSet]?.[z];
  if (!range) return false;
  const [[rx0, ry0], [rx1, ry1]] = range;
  return x >= rx0 && x <= rx1 && y >= ry0 && y <= ry1;
}

export function getTileGridWorldBounds(
  tileSet: GtadbTileStyle,
  z: number
): { minX: number; maxX: number; minY: number; maxY: number } {
  if (tileSet === 'illustrated') {
    return {
      minX: ILLUSTRATED_MAP_WORLD_BOUNDS.west,
      maxX: ILLUSTRATED_MAP_WORLD_BOUNDS.east,
      minY: ILLUSTRATED_MAP_WORLD_BOUNDS.south,
      maxY: ILLUSTRATED_MAP_WORLD_BOUNDS.north,
    };
  }
  const styleRanges = GTADB_TILE_RANGES[tileSet] ?? GTADB_TILE_RANGES.day;
  const range = styleRanges[z] ?? styleRanges[0];
  const [[rx0, ry0], [rx1, ry1]] = range;
  const topLeft = tileWorldBounds(z, rx0, ry0);
  const bottomRight = tileWorldBounds(z, rx1, ry1);
  return {
    minX: topLeft.west,
    maxX: bottomRight.east,
    minY: bottomRight.south,
    maxY: topLeft.north,
  };
}

export function getGtadbTileUrl(
  tileSet: GtadbTileStyle,
  z: number,
  x: number,
  y: number
): string {
  return `/api/gtadb/tiles/${encodeURIComponent(tileSet)}/${z}/${y}/${x}`;
}

/**
 * Converts iFruit UI zoom (11.0 .. 19.5) to pixels-per-meter on screen.
 * At zoom 13.0 -> ~0.078 px/m (~16km visible across a 1280px screen).
 * At zoom 17.5 -> ~1.75 px/m (~730m street block view).
 */
export function uiZoomToPixelsPerMeter(zoom: number): number {
  const clamped = Math.max(10.8, Math.min(19.5, zoom));
  return 0.08 * Math.pow(2, clamped - 13.0);
}

/**
 * Selects the optimal GTADB tile pyramid level (0..maxZoom) for the current pixelsPerMeter.
 */
export function pixelsPerMeterToTileZoom(
  pixelsPerMeter: number,
  tileSet: GtadbTileStyle
): number {
  const maxZoom =
    GTADB_TILE_STYLE_OPTIONS.find((s) => s.id === tileSet)?.maxZoom ?? 5;
  // Bias +0.85 LOD so sharper high-resolution tiles stream earlier and eliminate blurry upscaling
  const ideal = Math.log2(Math.max(1, pixelsPerMeter * 32)) + 0.85;
  return Math.max(0, Math.min(maxZoom, Math.round(ideal)));
}

/** Decoded GTADB elevation heightmap grid */
export interface ElevationGrid {
  width: number;
  height: number;
  pixels: Uint16Array;
}

export function parseElevationBin(buffer: ArrayBuffer): ElevationGrid | null {
  const expectedBytes =
    GTADB_ELEVATION_META.width * GTADB_ELEVATION_META.height * 2;
  if (buffer.byteLength < expectedBytes) {
    return null;
  }
  const view = new DataView(buffer);
  const total = GTADB_ELEVATION_META.width * GTADB_ELEVATION_META.height;
  const pixels = new Uint16Array(total);
  for (let i = 0; i < total; i++) {
    pixels[i] = view.getUint16(i * 2, true);
  }
  return {
    width: GTADB_ELEVATION_META.width,
    height: GTADB_ELEVATION_META.height,
    pixels,
  };
}

/**
 * Bilinearly samples true GTADB terrain elevation in meters at any world (x, y) meter coordinate.
 */
export function sampleElevationMeters(
  grid: ElevationGrid | null,
  worldX: number,
  worldY: number
): number | null {
  if (!grid) return null;
  const hx = GTADB_ELEVATION_META.zeroX + worldX * GTADB_ELEVATION_META.scaleXY;
  const hy = GTADB_ELEVATION_META.zeroY - worldY * GTADB_ELEVATION_META.scaleXY;
  if (hx < 0 || hx > grid.width - 1 || hy < 0 || hy > grid.height - 1) {
    return null;
  }
  const x0 = Math.floor(hx);
  const y0 = Math.floor(hy);
  const x1 = Math.min(x0 + 1, grid.width - 1);
  const y1 = Math.min(y0 + 1, grid.height - 1);
  const fx = hx - x0;
  const fy = hy - y0;

  const p00 = grid.pixels[y0 * grid.width + x0];
  const p10 = grid.pixels[y0 * grid.width + x1];
  const p01 = grid.pixels[y1 * grid.width + x0];
  const p11 = grid.pixels[y1 * grid.width + x1];

  const top = p00 + (p10 - p00) * fx;
  const bottom = p01 + (p11 - p01) * fx;
  const val = top + (bottom - top) * fy;

  return (
    val * GTADB_ELEVATION_META.metersPerValue +
    GTADB_ELEVATION_META.elevationOffset
  );
}

/** Fast ray-cast point-in-polygon test against GTADB section boundaries */
export function pointInPolygon(
  x: number,
  y: number,
  polygon: Array<[number, number]>
): boolean {
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const xi = polygon[i][0];
    const yi = polygon[i][1];
    const xj = polygon[j][0];
    const yj = polygon[j][1];
    const intersects =
      yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi + 1e-12) + xi;
    if (intersects) inside = !inside;
  }
  return inside;
}

export function findSectionAtPoint(
  sections: GtadbSection[],
  worldX: number,
  worldY: number
): GtadbSection | null {
  for (let i = 0; i < sections.length; i++) {
    const s = sections[i];
    const [minX, minY, maxX, maxY] = s.bounds;
    if (worldX < minX || worldX > maxX || worldY < minY || worldY > maxY) {
      continue;
    }
    if (pointInPolygon(worldX, worldY, s.points)) {
      return s;
    }
  }
  return null;
}

/**
 * Maps GTADB meter coordinates (-10000..+4500 X, -8500..+9000 Y) to legacy 0..100 grid
 * so Saved Places, Sheets imports, and presets remain backward-compatible.
 */
export function gtadbWorldToLegacyMapPoint(pt: GtadbWorldPoint): MapCoord2D {
  const x = ((pt.x + 10000) / 14500) * 100;
  const y = ((9000 - pt.y) / 17500) * 100;
  return {
    x: Number(Math.max(0, Math.min(100, x)).toFixed(2)),
    y: Number(Math.max(0, Math.min(100, y)).toFixed(2)),
  };
}

export function legacyMapPointToGtadbWorld(pt: MapCoord2D): GtadbWorldPoint {
  return {
    x: Number(((pt.x / 100) * 14500 - 10000).toFixed(2)),
    y: Number((9000 - (pt.y / 100) * 17500).toFixed(2)),
  };
}

/** Infers one of the 7 Leonida regions from GTADB county/municipality/coordinates */
export function inferRegionFromGtadb(
  label: string,
  world: GtadbWorldPoint,
  section?: GtadbSection | null
): { regionId: LeonidaRegionId; regionName: string } {
  const hay = `${label} ${section?.municipality ?? ''} ${section?.county ?? ''}`.toLowerCase();
  if (hay.includes('vice beach') || hay.includes('ocean beach') || hay.includes('washington beach')) {
    return { regionId: 'vice-beach', regionName: 'Vice Beach' };
  }
  if (hay.includes('port gellhorn') || hay.includes('watson bay')) {
    return { regionId: 'port-gellhorn', regionName: 'Port Gellhorn' };
  }
  if (hay.includes('ambrosia')) {
    return { regionId: 'ambrosia', regionName: 'Ambrosia' };
  }
  if (hay.includes('kalaga') || hay.includes('lummox') || world.y > 5000) {
    return { regionId: 'mount-kalaga', regionName: 'Mount Kalaga' };
  }
  if (
    hay.includes('key lento') ||
    hay.includes('keys') ||
    hay.includes('goose key') ||
    hay.includes('gator keys') ||
    world.y < -4800
  ) {
    return { regionId: 'leonida-keys', regionName: 'Leonida Keys' };
  }
  if (hay.includes('grassrivers') || (world.x < -2500 && world.y < -800)) {
    return { regionId: 'grassrivers', regionName: 'Grassrivers' };
  }
  if (hay.includes('kelly county') && world.x < -4500) {
    return { regionId: 'port-gellhorn', regionName: 'Port Gellhorn' };
  }
  if (world.x > 950 && world.y > -1200 && world.y < 3600) {
    return { regionId: 'vice-beach', regionName: 'Vice Beach' };
  }
  return { regionId: 'vice-city', regionName: 'Vice City' };
}

/** Maps GTADB category tags into one of iFruit's 8 interactive map layers */
export function classifyGtadbCategories(
  categories: string[],
  label: string
): LayerId {
  const joined = `${categories.join(' ')} ${label}`.toLowerCase();

  if (
    categories.some((c) =>
      ['#airport', '#train', '#bus', '#marina', 'transportation'].includes(c)
    ) ||
    joined.includes('airport') ||
    joined.includes('station') ||
    joined.includes('bridge') ||
    joined.includes('port ')
  ) {
    return 'transit';
  }
  if (
    categories.includes('natural') ||
    joined.includes('park') ||
    joined.includes('grassrivers') ||
    joined.includes('kalaga') ||
    joined.includes('island') ||
    joined.includes('bay')
  ) {
    if (
      joined.includes('beach') ||
      joined.includes('pier') ||
      joined.includes('key') ||
      joined.includes('marina') ||
      joined.includes('boardwalk')
    ) {
      return 'beach';
    }
    return 'wilderness';
  }
  if (
    categories.includes('hotel') ||
    joined.includes('beach') ||
    joined.includes('resort') ||
    joined.includes('pool')
  ) {
    return 'beach';
  }
  if (
    categories.includes('residential') &&
    (categories.includes('enterable') ||
      joined.includes('motel') ||
      joined.includes('apartment') ||
      joined.includes('house') ||
      joined.includes('villa'))
  ) {
    return 'safehouses';
  }
  if (
    categories.some((c) =>
      ['retail', 'restaurant', 'industrial', '#gas', '#supermarket', 'office'].includes(c)
    )
  ) {
    return 'businesses';
  }
  if (
    categories.includes('leisure') ||
    categories.includes('events') ||
    categories.includes('enterable')
  ) {
    return 'collectibles';
  }
  if (categories.includes('government') || categories.includes('public')) {
    return 'districts';
  }
  if (categories.includes('landmark') || categories.includes('l1')) {
    return 'landmarks';
  }
  if (categories.includes('residential')) {
    return 'districts';
  }
  return 'landmarks';
}

export function formatGtadbMeters(x: number, y: number): string {
  return `X ${Math.round(x)} m · Y ${Math.round(y)} m`;
}

export function formatElevationMeters(meters: number | null): string {
  if (meters === null || !Number.isFinite(meters)) return '—';
  return `${Math.round(meters)} m`;
}
