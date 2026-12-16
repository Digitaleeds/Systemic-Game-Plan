import type {
  EffectiveCanvasVisibility,
  LegendLayerId,
  LegendOverrideMode,
  LegendOverridesMap,
  ResolvedLocation,
  ZoomTierId,
} from '../types/map';

export interface ZoomPresetTierSpec {
  id: ZoomTierId;
  label: string;
  title: string;
  targetZoom: number;
  minZoom: number;
  maxZoom: number;
  detailHint: string;
}

export const ZOOM_PRESET_TIERS: readonly ZoomPresetTierSpec[] = [
  {
    id: 'state',
    label: 'State',
    title: 'State Overview',
    targetZoom: 11.5,
    minZoom: 0,
    maxZoom: 12.19,
    detailHint: 'Major landmarks & ocean shelf',
  },
  {
    id: 'region',
    label: 'Region',
    title: 'Regional Satellite',
    targetZoom: 13.2,
    minZoom: 12.2,
    maxZoom: 14.19,
    detailHint: 'Natural HD satellite overview',
  },
  {
    id: 'district',
    label: 'District',
    title: 'District Detail',
    targetZoom: 14.6,
    minZoom: 14.2,
    maxZoom: 15.39,
    detailHint: 'Districts, 3D towers & POIs',
  },
  {
    id: 'street',
    label: 'Street',
    title: 'Street Tactical',
    targetZoom: 16.4,
    minZoom: 15.4,
    maxZoom: 20,
    detailHint: 'Full skyline, wrecks & all POIs',
  },
];

export const ALL_LEGEND_LAYER_IDS: readonly LegendLayerId[] = [
  'buildings',
  'districts',
  'shipwreck',
  'minorPois',
];

export interface BaseLegendLayerFilters {
  show3DWireframes: boolean;
  showDistrictZones: boolean;
  showShipwrecks: boolean;
}

export function resolveZoomTier(zoom: number): ZoomPresetTierSpec {
  const safeZoom = Number.isFinite(zoom) ? zoom : 13.2;
  for (const tier of ZOOM_PRESET_TIERS) {
    if (safeZoom >= tier.minZoom && safeZoom <= tier.maxZoom) {
      return tier;
    }
  }
  return safeZoom < 12.2
    ? ZOOM_PRESET_TIERS[0]
    : ZOOM_PRESET_TIERS[ZOOM_PRESET_TIERS.length - 1];
}

export function resolveAutoLayerVisibility(
  zoom: number,
  baseFilters: BaseLegendLayerFilters
): Record<LegendLayerId, boolean> {
  const safeZoom = Number.isFinite(zoom) ? zoom : 13.2;
  return {
    districts: baseFilters.showDistrictZones && safeZoom >= 14.2,
    buildings: baseFilters.show3DWireframes && safeZoom >= 14.4,
    minorPois: safeZoom >= 14.8,
    shipwreck: baseFilters.showShipwrecks && safeZoom >= 15.4,
  };
}

export function resolveEffectiveLegendVisibility(
  zoom: number,
  overrides: LegendOverridesMap,
  baseFilters: BaseLegendLayerFilters
): EffectiveCanvasVisibility {
  const tier = resolveZoomTier(zoom);
  const autoMap = resolveAutoLayerVisibility(zoom, baseFilters);

  const layerStates = {} as EffectiveCanvasVisibility['layerStates'];
  let activeOverrideCount = 0;

  for (const layerId of ALL_LEGEND_LAYER_IDS) {
    const autoVisible = autoMap[layerId];
    const rawOverride = overrides[layerId] ?? 'auto';
    if (rawOverride !== 'auto') {
      activeOverrideCount++;
    }
    const visible =
      rawOverride === 'on'
        ? true
        : rawOverride === 'off'
          ? false
          : autoVisible;

    layerStates[layerId] = {
      visible,
      autoVisible,
      override: rawOverride,
    };
  }

  return {
    zoomTier: tier.id,
    zoomTierLabel: tier.label,
    zoomTierSummary: tier.detailHint,
    buildings: layerStates.buildings.visible,
    districts: layerStates.districts.visible,
    showSubDistrictLabels:
      layerStates.districts.visible &&
      (zoom >= 14.3 || layerStates.districts.override === 'on'),
    shipwrecks: layerStates.shipwreck.visible,
    minorPois: layerStates.minorPois.visible,
    layerStates,
    activeOverrideCount,
  };
}

/**
 * Cycles a legend layer override cleanly so the very first click immediately flips
 * the layer's current visibility:
 * - auto (visible) -> off -> on -> auto
 * - auto (hidden)  -> on -> off -> auto
 */
export function cycleLegendLayerOverride(
  currentOverride: LegendOverrideMode | undefined,
  autoVisible: boolean
): LegendOverrideMode {
  const mode = currentOverride ?? 'auto';
  if (autoVisible) {
    if (mode === 'auto') return 'off';
    if (mode === 'off') return 'on';
    return 'auto';
  }
  if (mode === 'auto') return 'on';
  if (mode === 'on') return 'off';
  return 'auto';
}

export function countActiveLegendOverrides(
  overrides: LegendOverridesMap
): number {
  let count = 0;
  for (const id of ALL_LEGEND_LAYER_IDS) {
    const val = overrides[id];
    if (val === 'on' || val === 'off') {
      count++;
    }
  }
  return count;
}

export interface ZoomPoiVisibilityContext {
  selectedLocationId?: string | null;
  highlightedLocationId?: string | null;
  routeStopIds?: Set<string>;
  isSearching?: boolean;
}

/**
 * Simplifies minor POIs & collectibles when zoomed out while always preserving
 * selected/highlighted pins, custom waypoints, active route stops, mission anchors,
 * safehouses, and high-prominence regional landmarks.
 */
export function isPoiVisibleAtZoom(
  loc: ResolvedLocation,
  visibility: EffectiveCanvasVisibility,
  context: ZoomPoiVisibilityContext = {}
): boolean {
  if (loc.isCustomWaypoint) return true;
  if (context.selectedLocationId && loc.seed.id === context.selectedLocationId) {
    return true;
  }
  if (
    context.highlightedLocationId &&
    loc.seed.id === context.highlightedLocationId
  ) {
    return true;
  }
  if (context.routeStopIds && context.routeStopIds.has(loc.seed.id)) {
    return true;
  }
  if (context.isSearching) {
    return true;
  }

  const minorState = visibility.layerStates.minorPois;
  if (minorState.override === 'on') {
    return true;
  }

  if (loc.seed.poiGroupId === 'missions' || loc.seed.layerId === 'safehouses') {
    return true;
  }

  const prominence = loc.prominence ?? 0;

  // If user explicitly muted minorPois while zoomed in, keep only flagship landmarks (>= 4.8)
  if (minorState.override === 'off' || !visibility.minorPois) {
    if (visibility.zoomTier === 'state') {
      return (
        prominence >= 4.8 ||
        (loc.seed.sourceTag !== 'GTADB Live' && !loc.seed.subCategoryId)
      );
    }
    return (
      prominence >= 4.6 ||
      (loc.seed.sourceTag !== 'GTADB Live' && !loc.seed.subCategoryId)
    );
  }

  return true;
}

export function filterPoisForZoomLegend(
  locations: ReadonlyArray<ResolvedLocation>,
  visibility: EffectiveCanvasVisibility,
  context: ZoomPoiVisibilityContext = {}
): ResolvedLocation[] {
  if (
    visibility.minorPois &&
    visibility.layerStates.minorPois.override !== 'off'
  ) {
    return locations as ResolvedLocation[];
  }
  return locations.filter((loc) =>
    isPoiVisibleAtZoom(loc, visibility, context)
  );
}

export function getZoomThresholdLabel(layerId: LegendLayerId): string {
  switch (layerId) {
    case 'districts':
      return 'z14.2+';
    case 'buildings':
      return 'z14.4+';
    case 'minorPois':
      return 'z14.8+';
    case 'shipwreck':
      return 'z15.4+';
  }
}
