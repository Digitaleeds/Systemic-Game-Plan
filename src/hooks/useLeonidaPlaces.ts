import { useCallback, useEffect, useRef, useState } from 'react';
import { fetchGtadbCatalog } from '../services/gtadbApi';
import type {
  GtadbSection,
  GtadbWorldPoint,
  LayerId,
  MapCoord2D,
  ResolvedLocation,
} from '../types/map';
import {
  findSectionAtPoint,
  GTADB_DEFAULT_WORLD_CENTER,
  gtadbWorldToLegacyMapPoint,
  inferRegionFromGtadb,
  legacyMapPointToGtadbWorld,
} from '../utils/gtadbGeo';
import { buildStrictLeonidaCatalog } from '../utils/poiCatalogBuilder';
import {
  buildWikigtaviLocationUrl,
  type WikigtaviSourceSummary,
} from '../utils/wikigtaviSource';

export interface CustomWaypointInput {
  label: string;
  district: string;
  layerId: LayerId;
  note: string;
  mapPoint?: MapCoord2D;
  worldPoint?: GtadbWorldPoint;
}

export interface UseLeonidaPlacesResult {
  locations: ResolvedLocation[];
  sections: GtadbSection[];
  dataSourceLabel: string;
  wikigtaviStatus: WikigtaviSourceSummary | null;
  syncedAt: string;
  isLoading: boolean;
  error: string | null;
  enrichPlaceDetails: (seedId: string) => Promise<void>;
  addCustomWaypoint: (input: CustomWaypointInput) => ResolvedLocation;
  mergeImportedLocations: (imported: ResolvedLocation[]) => void;
  refreshCatalog: (forceRefresh?: boolean) => Promise<void>;
  retryLoad: () => void;
}

function buildFallbackSeedLocations(): ResolvedLocation[] {
  return buildStrictLeonidaCatalog([]);
}

export function useLeonidaPlaces(): UseLeonidaPlacesResult {
  const [locations, setLocations] = useState<ResolvedLocation[]>(
    buildFallbackSeedLocations
  );
  const [sections, setSections] = useState<GtadbSection[]>([]);
  const [dataSourceLabel, setDataSourceLabel] = useState<string>(
    'Loading WikiGTAVI...'
  );
  const [wikigtaviStatus, setWikigtaviStatus] =
    useState<WikigtaviSourceSummary | null>(null);
  const [syncedAt, setSyncedAt] = useState<string>(() => new Date().toISOString());
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadNonce, setReloadNonce] = useState(0);
  const sectionsRef = useRef<GtadbSection[]>([]);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const refreshCatalog = useCallback(async (forceRefresh = false) => {
    try {
      const catalog = await fetchGtadbCatalog({ forceRefresh });
      if (!mountedRef.current) return;
      sectionsRef.current = catalog.sections;
      setSections(catalog.sections);
      setDataSourceLabel(catalog.sourceLabel);
      setWikigtaviStatus(catalog.wikigtaviStatus);
      setSyncedAt(catalog.syncedAt ?? new Date().toISOString());
      setError(null);

      // Preserve any custom/imported waypoints the user already created
      setLocations((prev) => {
        const customOnes = prev.filter((item) => item.isCustomWaypoint);
        return [...customOnes, ...catalog.locations];
      });
    } catch (err) {
      if (!mountedRef.current) return;
      setDataSourceLabel((prev) =>
        prev === 'Loading WikiGTAVI...' ? 'WikiGTAVI · Open Source' : prev
      );
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to reach map data server. Showing WikiGTAVI fallback catalog.'
      );
    } finally {
      if (mountedRef.current) {
        setIsLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    setIsLoading(true);
    setError(null);
    void refreshCatalog(reloadNonce > 0);
  }, [reloadNonce, refreshCatalog]);

  const enrichPlaceDetails = useCallback(async (_seedId: string) => {
    // GTADB landmarks include verified coordinates and in-game media
  }, []);

  const addCustomWaypoint = useCallback(
    (input: CustomWaypointInput): ResolvedLocation => {
      const id = `wp-${Date.now()}`;
      const label = input.label.trim() || 'Custom Waypoint';
      const worldPoint =
        input.worldPoint ??
        (input.mapPoint
          ? legacyMapPointToGtadbWorld(input.mapPoint)
          : GTADB_DEFAULT_WORLD_CENTER);
      const mapPoint = input.mapPoint ?? gtadbWorldToLegacyMapPoint(worldPoint);
      const sec = findSectionAtPoint(sectionsRef.current, worldPoint.x, worldPoint.y);
      const district = input.district.trim() || sec?.name || 'Vice City';
      const { regionId, regionName } = inferRegionFromGtadb(
        district,
        worldPoint,
        sec
      );

      const wikiUrl = buildWikigtaviLocationUrl({
        label,
        regionId,
        district,
      });

      const resolved: ResolvedLocation = {
        seed: {
          id,
          layerId: input.layerId,
          regionId,
          regionName,
          gameDistrict: district,
          gameLabel: label,
          gameNote:
            input.note.trim() || 'Personal waypoint pinned in GTA-VI Planner.',
          categoryHint: 'Custom Player Pin',
          sourceTag: 'Community Mapping',
          mapPoint,
          worldPoint,
          focusTilt: 48,
          focusHeading: 340,
          focusZoom: 16.5,
          focusRange: 650,
        },
        placeId: id,
        mapPoint,
        worldPoint,
        county: sec?.county,
        municipality: sec?.municipality,
        prominence: 10,
        rating: null,
        userRatingCount: null,
        photoUrl: null,
        websiteUri: wikiUrl,
        wikiSourceUrl: wikiUrl,
        isCustomWaypoint: true,
      };

      setLocations((prev) => [resolved, ...prev]);
      return resolved;
    },
    []
  );

  const mergeImportedLocations = useCallback((imported: ResolvedLocation[]) => {
    if (imported.length === 0) return;
    setLocations((prev) => {
      const byId: Record<string, ResolvedLocation> = {};
      for (const loc of prev) {
        byId[loc.seed.id] = loc;
      }
      for (const item of imported) {
        const existing = byId[item.seed.id];
        const worldPoint =
          item.worldPoint ??
          existing?.worldPoint ??
          legacyMapPointToGtadbWorld(item.mapPoint);
        byId[item.seed.id] = existing
          ? {
              ...existing,
              ...item,
              worldPoint,
              mapPoint: item.mapPoint ?? existing.mapPoint,
            }
          : { ...item, worldPoint, prominence: item.prominence ?? 6 };
      }
      const importedIds = new Set(imported.map((i) => i.seed.id));
      const ordered = [
        ...imported,
        ...prev.filter((p) => !importedIds.has(p.seed.id)),
      ];
      return ordered.map((item) => byId[item.seed.id]);
    });
  }, []);

  const retryLoad = useCallback(() => {
    setReloadNonce((n) => n + 1);
  }, []);

  return {
    locations,
    sections,
    dataSourceLabel,
    wikigtaviStatus,
    syncedAt,
    isLoading,
    error,
    enrichPlaceDetails,
    addCustomWaypoint,
    mergeImportedLocations,
    refreshCatalog,
    retryLoad,
  };
}
