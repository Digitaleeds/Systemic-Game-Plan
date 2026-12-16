import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type {
  GtadbSection,
  ResolvedLocation,
  RouteStop,
  SavedPlaceSnapshot,
  SavedRoutePreset,
} from '../types/map';
import { type ElevationGrid, GTADB_ELEVATION_META } from './gtadbGeo';
import {
  buildRoadSpatialIndex,
  createDefaultMapCalibrationConfig,
} from './mapRecalibration';
import { GTA6_STORY_MISSIONS } from './missionTrackerLogic';
import { reconcileAllPlannerEntities } from './recurringSync';
import type { RawGtadbRoadGraph } from './roadNetworkGeometry';

function makeGrid(elevFn: (x: number, y: number) => number): ElevationGrid {
  const { width, height, zeroX, zeroY, scaleXY, metersPerValue, elevationOffset } =
    GTADB_ELEVATION_META;
  const pixels = new Uint16Array(width * height);
  const encode = (m: number) =>
    Math.max(0, Math.min(65535, Math.round((m - elevationOffset) / metersPerValue)));
  pixels.fill(encode(4));

  const minCol = Math.max(0, Math.floor(zeroX - 6000 * scaleXY));
  const maxCol = Math.min(width - 1, Math.ceil(zeroX + 6000 * scaleXY));
  const minRow = Math.max(0, Math.floor(zeroY - 7000 * scaleXY));
  const maxRow = Math.min(height - 1, Math.ceil(zeroY + 7000 * scaleXY));

  for (let row = minRow; row <= maxRow; row++) {
    const wy = (zeroY - row) / scaleXY;
    for (let col = minCol; col <= maxCol; col++) {
      const wx = (col - zeroX) / scaleXY;
      pixels[row * width + col] = encode(elevFn(wx, wy));
    }
  }
  return { width, height, pixels };
}

describe('recurringSync — unified POI, Route, Saved Place & Guide reconciliation', () => {
  it('enriches POIs with live GTADB sections, snaps unverified stops, reconciles saved routes/places & mission counties', () => {
    const sections: GtadbSection[] = [
      {
        id: 'sec-pelican',
        name: 'Pelican Valley',
        county: 'Mariana County',
        municipality: 'Grassrivers',
        points: [
          [-4600, -4600],
          [-3400, -4600],
          [-3400, -3500],
          [-4600, -3500],
        ],
        bounds: [-4600, -4600, -3400, -3500],
        center: { x: -4000, y: -4050 },
      },
      {
        id: 'sec-downtown',
        name: 'Downtown',
        county: 'Vice-Dale County',
        municipality: 'Vice City',
        points: [
          [-1000, -500],
          [300, -500],
          [300, 600],
          [-1000, 600],
        ],
        bounds: [-1000, -500, 300, 600],
        center: { x: -350, y: 50 },
      },
    ];

    const elevationGrid = makeGrid((x, y) =>
      x < -3000 && y < -3000 ? 3.5 : 14.0
    );

    const roadGraph: RawGtadbRoadGraph = {
      nodes: [
        [-400, -400],
        [-400, 400],
      ],
      edges: [[0, 1, 0, 800]],
      types: ['primary'],
    };
    const roadIndex = buildRoadSpatialIndex(roadGraph);

    const gasPoi: ResolvedLocation = {
      seed: {
        id: 'cat-gas-station-1',
        layerId: 'businesses',
        poiGroupId: 'vehicles',
        subCategoryId: 'gas-station',
        subCategoryLabel: 'Gas Station',
        regionId: 'vice-city',
        regionName: 'Vice City',
        gameDistrict: 'Old District',
        gameLabel: 'RON Gas · Downtown',
        gameNote: 'Gas station',
        sourceTag: 'Official Reveal',
        mapPoint: { x: 66, y: 51 },
        worldPoint: { x: -360, y: 20 },
        focusTilt: 48,
        focusHeading: 0,
        focusZoom: 16,
        focusRange: 620,
      },
      placeId: 'cat-gas-station-1',
      mapPoint: { x: 66, y: 51 },
      worldPoint: { x: -360, y: 20 },
      rating: null,
      userRatingCount: null,
      photoUrl: null,
      websiteUri: null,
    };

    const missionPoi: ResolvedLocation = {
      seed: {
        id: 'cat-story-mission-11',
        layerId: 'landmarks',
        poiGroupId: 'missions',
        subCategoryId: 'story-mission',
        subCategoryLabel: 'Story Mission',
        regionId: 'grassrivers',
        regionName: 'Grassrivers',
        gameDistrict: 'Old Marsh',
        gameLabel: 'Old Name',
        gameNote: 'Old Note',
        linkedMissionId: 'ch4-grassrivers-airboat-hunt',
        sourceTag: 'Official Reveal',
        mapPoint: { x: 40, y: 70 },
        worldPoint: { x: -4100, y: -4100 },
        focusTilt: 48,
        focusHeading: 0,
        focusZoom: 16,
        focusRange: 620,
      },
      placeId: 'cat-story-mission-11',
      mapPoint: { x: 40, y: 70 },
      worldPoint: { x: -4100, y: -4100 },
      rating: null,
      userRatingCount: null,
      photoUrl: null,
      websiteUri: null,
    };

    const routeStops: Array<RouteStop | null> = [
      {
        id: 'cat-gas-station-1',
        label: 'RON Gas · Downtown',
        subtitle: 'Old District',
        mapPoint: { x: 66, y: 51 },
        worldPoint: { x: -360, y: 20 },
      },
      {
        id: 'map-stop-1-10-20',
        label: 'Map Pin B',
        subtitle: 'Custom pick',
        mapPoint: { x: 70, y: 52 },
        worldPoint: { x: 10, y: 20 },
      },
    ];

    const savedRoutes: SavedRoutePreset[] = [
      {
        id: 'route-preset-1',
        name: 'Downtown Run',
        createdAt: '2026-11-29T00:00:00Z',
        updatedAt: '2026-11-29T00:00:00Z',
        stops: [...routeStops],
        routeProfile: 'fastest',
        durationMode: 'real-life',
        distanceUnit: 'miles',
      },
    ];

    const savedPlaces: SavedPlaceSnapshot[] = [
      {
        id: 'snap-1',
        title: 'Gas Snapshot',
        note: '',
        createdAt: '2026-11-29T00:00:00Z',
        viewMode: 'leonidaAtlas',
        captureSource: 'canvas-hires',
        camera: {
          mapCenter: { x: 66, y: 51 },
          worldCenter: { x: -360, y: 20 },
          tileStyle: 'day',
          zoom: 16,
          tilt: 45,
          heading: 0,
          range: 600,
        },
        selectedLocationId: 'cat-gas-station-1',
        selectedLocationLabel: 'Old Gas Name',
        width: 800,
        height: 450,
        imageDataUrl: 'data:image/png;base64,',
        thumbnailDataUrl: 'data:image/png;base64,',
      },
    ];

    const result = reconcileAllPlannerEntities({
      rawLocations: [gasPoi, missionPoi],
      sections,
      elevationGrid,
      roadIndex,
      buildingIndex: null,
      calibration: createDefaultMapCalibrationConfig(),
      tileStyle: 'day',
      routeStops,
      savedRoutes,
      savedPlaces,
      missions: GTA6_STORY_MISSIONS,
      cycleCount: 3,
      dataSourceLabel: 'GTADB Live',
      lastSyncedAt: '2026-11-29T16:00:00Z',
    });

    // Gas POI enriched with Downtown + Vice-Dale County and snapped to road x = -400
    const outGas = result.locations.find((l) => l.seed.id === 'cat-gas-station-1')!;
    assert.equal(outGas.county, 'Vice-Dale County');
    assert.equal(outGas.seed.gameDistrict, 'Downtown');
    assert.equal(outGas.worldPoint?.x, -400);

    // Story mission POI synced 1:1 with M-11 canonical coordinates & title
    const outMissionPoi = result.locations.find(
      (l) => l.seed.id === 'cat-story-mission-11'
    )!;
    assert.equal(outMissionPoi.seed.gameLabel, 'Sawgrass Night Run');
    assert.equal(outMissionPoi.county, 'Mariana County');
    assert.equal(outMissionPoi.seed.gameDistrict, 'Pelican Valley');

    // Active route stop 0 reconciled while custom stop 1 kept intact in order
    assert.equal(result.routesChanged, true);
    assert.equal(result.routeStops[0]?.worldPoint?.x, -400);
    assert.equal(result.routeStops[1]?.id, 'map-stop-1-10-20');

    // Saved route preset & saved place updated
    assert.equal(result.savedRoutesChanged, true);
    assert.equal(result.savedRoutes[0].stops[0]?.worldPoint?.x, -400);
    assert.equal(result.savedPlacesChanged, true);
    assert.equal(result.savedPlaces[0].selectedLocationLabel, 'RON Gas · Downtown');
    assert.equal(result.savedPlaces[0].camera.worldCenter?.x, -400);

    // M-11 mission elevation populated
    const m11 = result.missions.find((m) => m.id === 'ch4-grassrivers-airboat-hunt')!;
    assert.equal(m11.county, 'Mariana County');
    assert.ok(typeof m11.groundElevationMeters === 'number');

    // Summary audit counts
    assert.equal(result.summary.cycleCount, 3);
    assert.equal(result.summary.syncedPoisCount, 2);
    assert.equal(result.summary.reconciledRoutesCount, 2);
    assert.equal(result.summary.reconciledStopsCount, 2);
    assert.equal(result.summary.reconciledSavedPlacesCount, 1);
    assert.equal(result.summary.syncedMissionsCount, GTA6_STORY_MISSIONS.length);
  });
});
