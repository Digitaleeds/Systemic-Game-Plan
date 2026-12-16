import test from 'node:test';
import assert from 'node:assert/strict';
import type {
  GtadbWireframeDataset,
  ResolvedLocation,
} from '../types/map';
import {
  type ElevationGrid,
  GTADB_ELEVATION_META,
} from './gtadbGeo';
import type { RawGtadbRoadGraph } from './roadNetworkGeometry';
import {
  applyPoiLayerTransform,
  autoSnapLocations,
  buildBuildingSpatialIndex,
  buildLayerModelMatrix,
  buildRoadSpatialIndex,
  createDefaultMapCalibrationConfig,
  createDefaultPoiSnapRules,
  inverseTransformWorldPoint,
  resolveLayerTransform,
  sanitizeMapCalibrationConfig,
  transformWorldPoint,
} from './mapRecalibration';
import {
  ESSENTIAL_LOCAL_STORAGE_KEYS,
  findStaleLocalStorageKeys,
  formatBytesCompact,
} from './cacheManager';

function makeSyntheticElevationGrid(
  elevationAtWorld: (wx: number, wy: number) => number
): ElevationGrid {
  const { width, height, zeroX, zeroY, scaleXY, metersPerValue, elevationOffset } =
    GTADB_ELEVATION_META;
  const pixels = new Uint16Array(width * height);
  const encode = (meters: number) =>
    Math.max(
      0,
      Math.min(65535, Math.round((meters - elevationOffset) / metersPerValue))
    );

  // Fill entire grid with baseline water, then populate the central test window [-600..600]
  pixels.fill(encode(-4));
  const minCol = Math.max(0, Math.floor(zeroX - 600 * scaleXY));
  const maxCol = Math.min(width - 1, Math.ceil(zeroX + 600 * scaleXY));
  const minRow = Math.max(0, Math.floor(zeroY - 600 * scaleXY));
  const maxRow = Math.min(height - 1, Math.ceil(zeroY + 600 * scaleXY));

  for (let row = minRow; row <= maxRow; row++) {
    const wy = (zeroY - row) / scaleXY;
    for (let col = minCol; col <= maxCol; col++) {
      const wx = (col - zeroX) / scaleXY;
      pixels[row * width + col] = encode(elevationAtWorld(wx, wy));
    }
  }

  return { width, height, pixels };
}

function makeMockLocation(
  id: string,
  x: number,
  y: number,
  overrides: {
    subCategoryId?: string;
    poiGroupId?: ResolvedLocation['seed']['poiGroupId'];
    layerId?: ResolvedLocation['seed']['layerId'];
    sourceTag?: ResolvedLocation['seed']['sourceTag'];
    gtadbId?: string;
    isCustomWaypoint?: boolean;
  } = {}
): ResolvedLocation {
  return {
    seed: {
      id,
      gameLabel: `Test ${id}`,
      gameDistrict: 'Vice Beach',
      regionId: 'vice-city',
      regionName: 'Vice-Dale County',
      layerId: overrides.layerId ?? 'landmarks',
      poiGroupId: overrides.poiGroupId ?? 'poi',
      subCategoryId: overrides.subCategoryId ?? 'landmark',
      gameNote: 'Test location',
      mapPoint: { x: 50, y: 50 },
      worldPoint: { x, y },
      focusTilt: 45,
      focusHeading: 0,
      focusZoom: 16,
      focusRange: 650,
      sourceTag: overrides.sourceTag ?? 'Community Mapping',
    },
    placeId: `place-${id}`,
    mapPoint: { x: 50, y: 50 },
    worldPoint: { x, y },
    rating: null,
    userRatingCount: null,
    photoUrl: null,
    websiteUri: null,
    gtadbId: overrides.gtadbId,
    isCustomWaypoint: overrides.isCustomWaypoint,
  };
}

test('resolveLayerTransform combines global + per-layer offsets and respects enabled flag', () => {
  const cfg = createDefaultMapCalibrationConfig();
  assert.ok(cfg.byTileStyle.illustrated);
  cfg.byTileStyle.day.global = {
    dx: 40,
    dy: -25,
    scale: 1.02,
    elevationOffset: 6,
    elevationScale: 1.3,
  };
  cfg.byTileStyle.day.layers.pois = { dx: 12, dy: 5 };
  cfg.byTileStyle.day.layers.roads = { dx: -8, dy: 10 };

  const poiT = resolveLayerTransform(cfg, 'day', 'pois');
  assert.equal(poiT.dx, 52);
  assert.equal(poiT.dy, -20);
  assert.equal(poiT.scale, 1.02);
  assert.equal(poiT.elevationOffset, 6);
  assert.equal(poiT.elevationScale, 1.3);

  const roadT = resolveLayerTransform(cfg, 'day', 'roads');
  assert.equal(roadT.dx, 32);
  assert.equal(roadT.dy, -15);

  // Disabled config returns identity
  cfg.enabled = false;
  const disabledT = resolveLayerTransform(cfg, 'day', 'pois');
  assert.deepEqual(disabledT, {
    dx: 0,
    dy: 0,
    scale: 1,
    elevationOffset: 0,
    elevationScale: 1,
  });
});

test('transformWorldPoint and inverseTransformWorldPoint round-trip cleanly', () => {
  const transform = {
    dx: 74.5,
    dy: -112.25,
    scale: 1.035,
    elevationOffset: 4,
    elevationScale: 1.2,
  };
  const original = { x: -460.2, y: 815.7 };
  const forward = transformWorldPoint(original, transform);
  const back = inverseTransformWorldPoint(forward, transform);
  assert.ok(Math.abs(back.x - original.x) < 1e-6);
  assert.ok(Math.abs(back.y - original.y) < 1e-6);

  const mat = buildLayerModelMatrix(transform);
  assert.ok(Math.abs(mat[0] - transform.scale) < 1e-5);
  assert.ok(Math.abs(mat[5] - transform.elevationScale) < 1e-5);
  assert.ok(Math.abs(mat[10] - transform.scale) < 1e-5);
  assert.ok(Math.abs(mat[12] - transform.dx) < 1e-5);
  assert.ok(Math.abs(mat[13] - transform.elevationOffset) < 1e-5);
  assert.ok(Math.abs(mat[14] - -transform.dy) < 1e-5);
  assert.equal(mat[15], 1);
});

test('autoSnapLocations snaps roads, buildings, terrain/water masks, and clusters while locking verified & custom anchors', () => {
  // Elevation: x >= 0 is dry land (+12m), x < 0 is water (-4m)
  const elevationGrid = makeSyntheticElevationGrid((wx) => (wx >= 0 ? 12 : -4));

  const roadGraph: RawGtadbRoadGraph = {
    nodes: [
      [200, -200],
      [200, 200],
    ],
    edges: [[0, 1, 0, 400]],
    types: ['primary'],
  };
  const roadIndex = buildRoadSpatialIndex(roadGraph);

  const wireframes: GtadbWireframeDataset = {
    objectCount: 1,
    segmentCount: 4,
    groups: [
      {
        colorHex: '#ff66cc',
        segmentCount: 4,
        vertices: new Float32Array([
          292, 92, 0, 308, 92, 24,
          308, 92, 0, 308, 108, 24,
          308, 108, 0, 292, 108, 24,
          292, 108, 0, 292, 92, 24,
        ]),
      },
    ],
  };
  const buildingIndex = buildBuildingSpatialIndex(wireframes);

  const roadPoi = makeMockLocation('leonida-gas-1', 155, 20, {
    subCategoryId: 'gas-station',
    poiGroupId: 'vehicles',
  });
  const buildingPoi = makeMockLocation('leonida-bank-1', 282, 82, {
    subCategoryId: 'bank',
    poiGroupId: 'robberies',
  });
  const submergedLandPoi = makeMockLocation('leonida-camp-1', -65, 40, {
    subCategoryId: 'viewpoint',
    poiGroupId: 'poi',
  });
  const offshorePoi = makeMockLocation('leonida-wreck-1', -45, -80, {
    subCategoryId: 'shipwreck',
    poiGroupId: 'exploration',
  });
  const coastalPoi = makeMockLocation('leonida-pier-1', 6, 0, {
    subCategoryId: 'ferry-terminal',
    poiGroupId: 'exploration',
  });
  const verifiedAnchor = makeMockLocation('gtadb-live-1', -30, 50, {
    sourceTag: 'GTADB Live',
    gtadbId: '9912',
  });
  const customPin = makeMockLocation('custom-pin-1', -40, 80, {
    isCustomWaypoint: true,
  });

  const res = autoSnapLocations({
    locations: [
      roadPoi,
      buildingPoi,
      submergedLandPoi,
      offshorePoi,
      coastalPoi,
      verifiedAnchor,
      customPin,
    ],
    elevationGrid,
    roadIndex,
    buildingIndex,
    enabled: true,
    snapRules: createDefaultPoiSnapRules(),
  });

  assert.equal(res.report.roadSnapped, 1);
  assert.equal(res.report.buildingSnapped, 1);
  assert.ok(res.report.terrainCorrected >= 1);
  assert.equal(res.report.verifiedPreserved, 1);
  assert.ok(res.report.averageShiftMeters > 0);

  const byId = new Map(res.locations.map((l) => [l.seed.id, l]));

  // 1. Road POI snaps onto road centerline x = 200
  const rOut = byId.get('leonida-gas-1')!;
  assert.equal(rOut.snapSource, 'road');
  assert.deepEqual(rOut.worldPoint, { x: 200, y: 20 });
  assert.deepEqual(rOut.rawWorldPoint, { x: 155, y: 20 });
  assert.ok((rOut.recalibrationShiftMeters ?? 0) > 40);
  assert.ok((rOut.groundElevation ?? 0) > 10);

  // 2. Building POI snaps onto 3D building footprint perimeter around (300, 100)
  const bOut = byId.get('leonida-bank-1')!;
  assert.equal(bOut.snapSource, 'building');
  assert.ok(Math.hypot((bOut.worldPoint?.x ?? 0) - 300, (bOut.worldPoint?.y ?? 0) - 100) < 20);
  assert.ok((bOut.recalibrationShiftMeters ?? 0) > 0);

  // 3. Underwater land POI shifts onto dry land (x >= 0)
  const tOut = byId.get('leonida-camp-1')!;
  assert.equal(tOut.snapSource, 'terrain');
  assert.ok((tOut.worldPoint?.x ?? -1) >= 0);

  // 4. Offshore shipwreck in water keeps water snapSource and clamped elevation = 0
  const wOut = byId.get('leonida-wreck-1')!;
  assert.equal(wOut.snapSource, 'water');
  assert.deepEqual(wOut.worldPoint, { x: -45, y: -80 });
  assert.equal(wOut.groundElevation, 0);

  // 5. Coastal POI stays shoreline
  const cOut = byId.get('leonida-pier-1')!;
  assert.equal(cOut.snapSource, 'shoreline');

  // 6. Verified GTADB Live anchor & custom waypoint remain horizontally immovable
  const vOut = byId.get('gtadb-live-1')!;
  assert.equal(vOut.snapSource, 'verified');
  assert.deepEqual(vOut.worldPoint, { x: -30, y: 50 });
  assert.equal(vOut.recalibrationShiftMeters, 0);

  const customOut = byId.get('custom-pin-1')!;
  assert.equal(customOut.snapSource, 'custom');
  assert.deepEqual(customOut.worldPoint, { x: -40, y: 80 });
  assert.equal(customOut.recalibrationShiftMeters, 0);

  // Stage B live offset transform shifts coordinates cleanly without mutating rawWorldPoint
  const shifted = applyPoiLayerTransform(res.locations, {
    dx: 15,
    dy: -10,
    scale: 1,
    elevationOffset: 5,
    elevationScale: 1,
  });
  const shiftedGas = shifted.find((l) => l.seed.id === 'leonida-gas-1')!;
  assert.deepEqual(shiftedGas.worldPoint, { x: 215, y: 10 });
  assert.deepEqual(shiftedGas.rawWorldPoint, { x: 155, y: 20 });
});

test('sanitizeMapCalibrationConfig clamps extreme values and recovers malformed inputs', () => {
  const sanitized = sanitizeMapCalibrationConfig({
    enabled: true,
    byTileStyle: {
      day: {
        global: {
          dx: 99999,
          dy: -99999,
          scale: 5,
          elevationOffset: -999,
          elevationScale: 99,
        },
        layers: {
          pois: { dx: 9999, dy: 'bad' },
        },
      },
    },
  });

  assert.equal(sanitized.byTileStyle.day.global.dx, 1200);
  assert.equal(sanitized.byTileStyle.day.global.dy, -1200);
  assert.equal(sanitized.byTileStyle.day.global.scale, 1.1);
  assert.equal(sanitized.byTileStyle.day.global.elevationOffset, -80);
  assert.equal(sanitized.byTileStyle.day.global.elevationScale, 2.5);
  assert.equal(sanitized.byTileStyle.day.layers.pois.dx, 600);
  assert.equal(sanitized.byTileStyle.day.layers.pois.dy, 0);
});

test('cacheManager identifies stale localStorage cache keys while preserving essential map/guide data', () => {
  assert.equal(formatBytesCompact(0), '0 KB');
  assert.equal(formatBytesCompact(512), '512 B');
  assert.equal(formatBytesCompact(2048), '2.0 KB');
  assert.equal(formatBytesCompact(5 * 1024 * 1024), '5.00 MB');

  const entries: Array<[string, string]> = [
    ['ifruit-maps-checklist-v1', '{"discoveredIds":["a"]}'],
    ['ifruit-maps-poi-youtube-v1', '{"a":"https://youtu.be/abc"}'],
    ['ifruit-maps-recalibration-v1', '{}'],
    ['ifruit-maps-terrain-filters-v1', '{"legacy":true}'],
    ['gtadb-legacy-tile-cache', '12345'],
    ['leonida-cache-old-index', 'abc'],
    ['unrelated-user-key', 'keep'],
  ];

  const fakeStorage = {
    get length() {
      return entries.length;
    },
    key(index: number) {
      return entries[index]?.[0] ?? null;
    },
    getItem(k: string) {
      return entries.find(([ek]) => ek === k)?.[1] ?? null;
    },
    setItem() {},
    removeItem() {},
    clear() {},
  } as Storage;

  const stale = findStaleLocalStorageKeys(fakeStorage);
  assert.deepEqual(stale.sort(), [
    'gtadb-legacy-tile-cache',
    'ifruit-maps-terrain-filters-v1',
    'leonida-cache-old-index',
  ]);
  for (const key of stale) {
    assert.equal(ESSENTIAL_LOCAL_STORAGE_KEYS.has(key), false);
  }
});
