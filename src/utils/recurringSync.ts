import type {
  GtadbSection,
  GtadbTileStyle,
  MapCalibrationConfig,
  RecurringSyncSummary,
  ResolvedLocation,
  RouteStop,
  SavedPlaceSnapshot,
  SavedRoutePreset,
} from '../types/map';
import {
  type ElevationGrid,
  findSectionAtPoint,
  gtadbWorldToLegacyMapPoint,
  inferRegionFromGtadb,
  legacyMapPointToGtadbWorld,
} from './gtadbGeo';
import {
  applyPoiLayerTransform,
  autoSnapLocations,
  type AutoSnapResult,
  type BuildingSpatialIndex,
  resolveLayerTransform,
  type RoadSpatialIndex,
} from './mapRecalibration';
import {
  GTA6_STORY_MISSIONS,
  reconcileStoryMissionsWithGtadb,
  type StoryMissionSpec,
} from './missionTrackerLogic';

export interface ReconcilePlannerEntitiesParams {
  rawLocations: ResolvedLocation[];
  sections: GtadbSection[];
  elevationGrid: ElevationGrid | null;
  roadIndex: RoadSpatialIndex | null;
  buildingIndex: BuildingSpatialIndex | null;
  calibration: MapCalibrationConfig;
  tileStyle: GtadbTileStyle;
  routeStops: Array<RouteStop | null>;
  savedRoutes: SavedRoutePreset[];
  savedPlaces: SavedPlaceSnapshot[];
  missions?: ReadonlyArray<StoryMissionSpec>;
  cycleCount: number;
  dataSourceLabel: string;
  lastSyncedAt: string;
}

export interface ReconcilePlannerEntitiesResult {
  locations: ResolvedLocation[];
  autoSnapResult: AutoSnapResult;
  missions: StoryMissionSpec[];
  routeStops: Array<RouteStop | null>;
  savedRoutes: SavedRoutePreset[];
  savedPlaces: SavedPlaceSnapshot[];
  routesChanged: boolean;
  savedRoutesChanged: boolean;
  savedPlacesChanged: boolean;
  summary: RecurringSyncSummary;
}

function buildLocationLookup(
  locations: ReadonlyArray<ResolvedLocation>
): Map<string, ResolvedLocation> {
  const byId = new Map<string, ResolvedLocation>();
  for (let i = 0; i < locations.length; i++) {
    const loc = locations[i];
    byId.set(loc.seed.id, loc);
    if (loc.placeId) {
      byId.set(loc.placeId, loc);
    }
    if (loc.gtadbId) {
      byId.set(`gtadb-${loc.gtadbId}`, loc);
    }
  }
  return byId;
}

function formatStopSubtitle(loc: ResolvedLocation): string {
  const parts = [loc.seed.gameDistrict];
  if (loc.county && !loc.seed.gameDistrict.includes(loc.county)) {
    parts.push(loc.county);
  } else if (loc.seed.regionName && loc.seed.regionName !== loc.seed.gameDistrict) {
    parts.push(loc.seed.regionName);
  }
  return parts.filter(Boolean).join(' · ');
}

function reconcileStopList(
  stops: Array<RouteStop | null>,
  lookup: Map<string, ResolvedLocation>
): { stops: Array<RouteStop | null>; updatedCount: number } {
  let updatedCount = 0;
  const nextStops = stops.map((stop) => {
    if (!stop) return null;
    if (stop.id.startsWith('map-stop-') || stop.id.startsWith('pick-')) {
      return stop;
    }
    const matched = lookup.get(stop.id);
    if (!matched) return stop;

    const nextWorld =
      matched.worldPoint ?? legacyMapPointToGtadbWorld(matched.mapPoint);
    const nextMap = matched.mapPoint ?? gtadbWorldToLegacyMapPoint(nextWorld);
    const curWorld = stop.worldPoint ?? legacyMapPointToGtadbWorld(stop.mapPoint);

    const worldDrift = Math.hypot(
      nextWorld.x - curWorld.x,
      nextWorld.y - curWorld.y
    );
    const nextSubtitle = formatStopSubtitle(matched) || stop.subtitle;
    const nextLabel = matched.seed.gameLabel || stop.label;

    if (
      worldDrift <= 0.5 &&
      stop.subtitle === nextSubtitle &&
      stop.label === nextLabel
    ) {
      return stop;
    }

    updatedCount++;
    return {
      ...stop,
      label: nextLabel,
      subtitle: nextSubtitle,
      mapPoint: nextMap,
      worldPoint: nextWorld,
    };
  });

  return {
    stops: updatedCount > 0 ? nextStops : stops,
    updatedCount,
  };
}

/**
 * Pure deterministic reconciliation pass across ALL GTA-VI Planner entities:
 * Missions, POIs (with live GTADB section county/district enrichment & snapping),
 * Multi-Stop Route Stops, Saved Route Presets, and Saved Place Snapshots.
 */
export function reconcileAllPlannerEntities(
  params: ReconcilePlannerEntitiesParams
): ReconcilePlannerEntitiesResult {
  const {
    rawLocations,
    sections,
    elevationGrid,
    roadIndex,
    buildingIndex,
    calibration,
    tileStyle,
    routeStops,
    savedRoutes,
    savedPlaces,
    missions: inputMissions = GTA6_STORY_MISSIONS,
    cycleCount,
    dataSourceLabel,
    lastSyncedAt,
  } = params;

  // 1. Reconcile story missions against live GTADB sections & terrain elevation
  const missions = reconcileStoryMissionsWithGtadb(
    inputMissions,
    sections,
    elevationGrid
  );
  const missionById = new Map(missions.map((m) => [m.id, m]));

  // 2. Enrich rawLocations with live GTADB section county/district/region & mission alignment
  const enrichedRaw: ResolvedLocation[] = rawLocations.map((loc) => {
    const wp = loc.worldPoint ?? legacyMapPointToGtadbWorld(loc.mapPoint);
    const sec =
      sections.length > 0 ? findSectionAtPoint(sections, wp.x, wp.y) : null;

    const linkedMission = loc.seed.linkedMissionId
      ? missionById.get(loc.seed.linkedMissionId)
      : undefined;

    if (linkedMission) {
      const missionWorld = linkedMission.worldPoint;
      const missionMap = gtadbWorldToLegacyMapPoint(missionWorld);
      return {
        ...loc,
        county: linkedMission.county || sec?.county || loc.county,
        municipality: sec?.municipality || loc.municipality,
        worldPoint: missionWorld,
        mapPoint: missionMap,
        rawWorldPoint: missionWorld,
        seed: {
          ...loc.seed,
          gameLabel: linkedMission.title,
          gameNote: linkedMission.summary,
          chapter: linkedMission.chapter,
          regionId: linkedMission.regionId,
          regionName: linkedMission.regionLabel,
          gameDistrict: linkedMission.district,
          activities: linkedMission.objectives.map((o) => o.label),
          worldPoint: missionWorld,
          mapPoint: missionMap,
        },
      };
    }

    if (!sec) return loc;

    const nextCounty = sec.county?.trim() || loc.county;
    const nextMunicipality = sec.municipality?.trim() || loc.municipality;
    const isLockedSeed =
      loc.isCustomWaypoint ||
      loc.isCustomSearch ||
      loc.seed.id.startsWith('mission-');

    if (isLockedSeed) {
      if (nextCounty === loc.county && nextMunicipality === loc.municipality) {
        return loc;
      }
      return {
        ...loc,
        county: nextCounty,
        municipality: nextMunicipality,
      };
    }

    const nextDistrict = sec.name?.trim() || loc.seed.gameDistrict;
    const { regionId, regionName } = inferRegionFromGtadb(
      `${loc.seed.gameLabel} ${nextDistrict}`,
      wp,
      sec
    );

    if (
      nextCounty === loc.county &&
      nextMunicipality === loc.municipality &&
      nextDistrict === loc.seed.gameDistrict &&
      regionId === loc.seed.regionId &&
      regionName === loc.seed.regionName
    ) {
      return loc;
    }

    return {
      ...loc,
      county: nextCounty,
      municipality: nextMunicipality,
      seed: {
        ...loc.seed,
        gameDistrict: nextDistrict,
        regionId,
        regionName,
      },
    };
  });

  // 3. Stage A auto-snap + Stage B tile-style affine transform
  const autoSnapResult = autoSnapLocations({
    locations: enrichedRaw,
    elevationGrid,
    roadIndex,
    buildingIndex,
    enabled: calibration.enabled,
    snapRules: calibration.snapRules,
  });

  const poiTransform = resolveLayerTransform(calibration, tileStyle, 'pois');
  const locations = applyPoiLayerTransform(
    autoSnapResult.locations,
    poiTransform
  );

  // 4. Reconcile active multi-stop route & saved route presets (keeping exact stop order & settings)
  const lookup = buildLocationLookup(locations);
  const activeRouteRes = reconcileStopList(routeStops, lookup);
  const routesChanged = activeRouteRes.updatedCount > 0;
  let reconciledStopsCount = activeRouteRes.updatedCount;
  let reconciledRoutesCount = activeRouteRes.updatedCount > 0 ? 1 : 0;

  let savedRoutesChanged = false;
  const nextSavedRoutes = savedRoutes.map((preset) => {
    const res = reconcileStopList(preset.stops, lookup);
    if (res.updatedCount === 0) return preset;
    savedRoutesChanged = true;
    reconciledRoutesCount++;
    reconciledStopsCount += res.updatedCount;
    return {
      ...preset,
      stops: res.stops,
    };
  });

  // 5. Reconcile saved place snapshots if their referenced POI moved or renamed
  let reconciledSavedPlacesCount = 0;
  let savedPlacesChanged = false;
  const nextSavedPlaces = savedPlaces.map((snap) => {
    if (!snap.selectedLocationId) return snap;
    const matched = lookup.get(snap.selectedLocationId);
    if (!matched) return snap;

    const targetWorld =
      matched.worldPoint ?? legacyMapPointToGtadbWorld(matched.mapPoint);
    const targetMap = matched.mapPoint ?? gtadbWorldToLegacyMapPoint(targetWorld);
    const curWorld =
      snap.camera.worldCenter ??
      legacyMapPointToGtadbWorld(snap.camera.mapCenter);
    const drift = Math.hypot(
      targetWorld.x - curWorld.x,
      targetWorld.y - curWorld.y
    );
    const nextLabel = matched.seed.gameLabel || snap.selectedLocationLabel;

    if (drift <= 2.0 && snap.selectedLocationLabel === nextLabel) {
      return snap;
    }

    savedPlacesChanged = true;
    reconciledSavedPlacesCount++;
    return {
      ...snap,
      selectedLocationLabel: nextLabel,
      camera: {
        ...snap.camera,
        worldCenter: targetWorld,
        mapCenter: targetMap,
      },
    };
  });

  const summary: RecurringSyncSummary = {
    cycleCount,
    lastSyncedAt,
    dataSourceLabel,
    syncedPoisCount: locations.length,
    verifiedLandmarksCount: autoSnapResult.report.verifiedPreserved,
    reconciledRoutesCount,
    reconciledStopsCount,
    reconciledSavedPlacesCount,
    syncedMissionsCount: missions.length,
    datasetsReady: {
      sections: sections.length > 0,
      elevation: Boolean(elevationGrid),
      roads: Boolean(roadIndex && roadIndex.segmentCount > 0),
      wireframes: Boolean(buildingIndex && buildingIndex.buildingCount > 0),
    },
  };

  return {
    locations,
    autoSnapResult,
    missions,
    routeStops: activeRouteRes.stops,
    savedRoutes: savedRoutesChanged ? nextSavedRoutes : savedRoutes,
    savedPlaces: savedPlacesChanged ? nextSavedPlaces : savedPlaces,
    routesChanged,
    savedRoutesChanged,
    savedPlacesChanged,
    summary,
  };
}
