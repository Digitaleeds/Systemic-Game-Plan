import test from 'node:test';
import assert from 'node:assert/strict';
import type { ResolvedLocation } from '../types/map';
import {
  ALL_LEGEND_LAYER_IDS,
  countActiveLegendOverrides,
  cycleLegendLayerOverride,
  filterPoisForZoomLegend,
  getZoomThresholdLabel,
  isPoiVisibleAtZoom,
  resolveEffectiveLegendVisibility,
  resolveZoomTier,
  ZOOM_PRESET_TIERS,
} from './zoomLegendLogic';

function makePoi(
  id: string,
  overrides: Partial<ResolvedLocation> & {
    layerId?: ResolvedLocation['seed']['layerId'];
    poiGroupId?: ResolvedLocation['seed']['poiGroupId'];
    subCategoryId?: string;
    sourceTag?: ResolvedLocation['seed']['sourceTag'];
  } = {}
): ResolvedLocation {
  return {
    seed: {
      id,
      layerId: overrides.layerId ?? 'landmarks',
      poiGroupId: overrides.poiGroupId,
      subCategoryId: overrides.subCategoryId ?? 'landmark',
      regionId: 'vice-city',
      regionName: 'Vice City',
      gameDistrict: 'Downtown',
      gameLabel: `POI ${id}`,
      gameNote: 'Test location',
      sourceTag: overrides.sourceTag ?? 'GTADB Live',
      mapPoint: { x: 64, y: 52 },
      worldPoint: { x: 100, y: 200 },
      focusTilt: 45,
      focusHeading: 0,
      focusZoom: 16,
      focusRange: 600,
    },
    placeId: `gtadb:${id}`,
    mapPoint: { x: 64, y: 52 },
    worldPoint: { x: 100, y: 200 },
    prominence: overrides.prominence ?? 3.5,
    rating: null,
    userRatingCount: null,
    photoUrl: null,
    websiteUri: null,
    isCustomWaypoint: overrides.isCustomWaypoint,
  };
}

const DEFAULT_BASE = {
  show3DWireframes: true,
  showDistrictZones: true,
  showShipwrecks: true,
};

test('resolveZoomTier classifies all 4 zoom tiers accurately', () => {
  assert.equal(ZOOM_PRESET_TIERS.length, 4);
  assert.equal(resolveZoomTier(11.5).id, 'state');
  assert.equal(resolveZoomTier(12.19).id, 'state');
  assert.equal(resolveZoomTier(13.2).id, 'region');
  assert.equal(resolveZoomTier(14.19).id, 'region');
  assert.equal(resolveZoomTier(14.6).id, 'district');
  assert.equal(resolveZoomTier(16.4).id, 'street');
});

test('resolveEffectiveLegendVisibility tracks only 3D detail layers without road overlays', () => {
  assert.deepEqual(ALL_LEGEND_LAYER_IDS, [
    'buildings',
    'districts',
    'shipwreck',
    'minorPois',
  ]);

  const street = resolveEffectiveLegendVisibility(16.4, {}, DEFAULT_BASE);
  assert.equal(street.zoomTier, 'street');
  assert.equal('roads' in street, false);
  assert.equal(street.buildings, true);
  assert.equal(street.districts, true);
  assert.equal(street.showSubDistrictLabels, true);
  assert.equal(street.shipwrecks, true);
  assert.equal(street.minorPois, true);

  const district = resolveEffectiveLegendVisibility(14.8, {}, DEFAULT_BASE);
  assert.equal(district.zoomTier, 'district');
  assert.equal(district.buildings, true);
  assert.equal(district.districts, true);
  assert.equal(district.minorPois, true);
  assert.equal(district.shipwrecks, false);

  const region = resolveEffectiveLegendVisibility(13.2, {}, DEFAULT_BASE);
  assert.equal(region.zoomTier, 'region');
  assert.equal(region.buildings, false);
  assert.equal(region.districts, false);
  assert.equal(region.shipwrecks, false);
  assert.equal(region.minorPois, false);

  const state = resolveEffectiveLegendVisibility(11.5, {}, DEFAULT_BASE);
  assert.equal(state.zoomTier, 'state');
  assert.equal(state.buildings, false);
  assert.equal(state.districts, false);
  assert.equal(state.shipwrecks, false);
  assert.equal(state.minorPois, false);
});

test('manual overrides pin or mute 3D canvas detail layers cleanly', () => {
  const vis = resolveEffectiveLegendVisibility(
    11.5,
    { buildings: 'on', minorPois: 'off' },
    DEFAULT_BASE
  );
  assert.equal(vis.buildings, true);
  assert.equal(vis.minorPois, false);
  assert.equal(vis.activeOverrideCount, 2);
  assert.equal(
    countActiveLegendOverrides({ buildings: 'on', minorPois: 'off' }),
    2
  );

  assert.equal(getZoomThresholdLabel('districts'), 'z14.2+');
  assert.equal(getZoomThresholdLabel('buildings'), 'z14.4+');
  assert.equal(getZoomThresholdLabel('minorPois'), 'z14.8+');
  assert.equal(getZoomThresholdLabel('shipwreck'), 'z15.4+');
});

test('cycleLegendLayerOverride flips visibility immediately on first click and cycles back to auto', () => {
  assert.equal(cycleLegendLayerOverride('auto', false), 'on');
  assert.equal(cycleLegendLayerOverride('on', false), 'off');
  assert.equal(cycleLegendLayerOverride('off', false), 'auto');

  assert.equal(cycleLegendLayerOverride('auto', true), 'off');
  assert.equal(cycleLegendLayerOverride('off', true), 'on');
  assert.equal(cycleLegendLayerOverride('on', true), 'auto');
});

test('isPoiVisibleAtZoom simplifies minor POIs at State/Region zoom while keeping core anchors, selected, custom, and route stops', () => {
  const stateVis = resolveEffectiveLegendVisibility(11.5, {}, DEFAULT_BASE);
  const streetVis = resolveEffectiveLegendVisibility(16.4, {}, DEFAULT_BASE);

  const minorCollectible = makePoi('col-1', {
    layerId: 'collectibles',
    prominence: 3.1,
  });
  const majorLandmark = makePoi('lm-major', {
    layerId: 'landmarks',
    prominence: 5.2,
  });
  const safehouse = makePoi('sh-1', {
    layerId: 'safehouses',
    prominence: 4.0,
  });
  const customWp = makePoi('wp-1', {
    layerId: 'businesses',
    prominence: 2.0,
    isCustomWaypoint: true,
  });
  const missionPoi = makePoi('mis-1', {
    layerId: 'landmarks',
    poiGroupId: 'missions',
    prominence: 3.4,
  });

  assert.equal(isPoiVisibleAtZoom(minorCollectible, stateVis), false);
  assert.equal(isPoiVisibleAtZoom(majorLandmark, stateVis), true);
  assert.equal(isPoiVisibleAtZoom(safehouse, stateVis), true);
  assert.equal(isPoiVisibleAtZoom(customWp, stateVis), true);
  assert.equal(isPoiVisibleAtZoom(missionPoi, stateVis), true);

  assert.equal(
    isPoiVisibleAtZoom(minorCollectible, stateVis, {
      selectedLocationId: 'col-1',
    }),
    true
  );
  assert.equal(
    isPoiVisibleAtZoom(minorCollectible, stateVis, {
      routeStopIds: new Set(['col-1']),
    }),
    true
  );
  assert.equal(
    isPoiVisibleAtZoom(minorCollectible, stateVis, {
      isSearching: true,
    }),
    true
  );

  assert.equal(isPoiVisibleAtZoom(minorCollectible, streetVis), true);

  const filteredState = filterPoisForZoomLegend(
    [minorCollectible, majorLandmark, safehouse, customWp, missionPoi],
    stateVis
  );
  assert.equal(filteredState.length, 4);
  assert.ok(!filteredState.some((p) => p.seed.id === 'col-1'));
});
