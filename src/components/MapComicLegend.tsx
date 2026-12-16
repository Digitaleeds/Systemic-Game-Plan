import React, { useEffect, useState } from 'react';
import {
  BookOpen,
  Building2,
  Compass,
  Layers,
  MapPin,
  Maximize2,
  RotateCcw,
  Ship,
  Sparkles,
  X,
} from 'lucide-react';
import type {
  EffectiveCanvasVisibility,
  LegendLayerId,
  LegendOverridesMap,
  PopoutDockMode,
  ThemeMode,
  ZoomTierId,
} from '../types/map';
import {
  getZoomThresholdLabel,
  resolveZoomTier,
  ZOOM_PRESET_TIERS,
} from '../utils/zoomLegendLogic';

interface MapComicLegendProps {
  theme: ThemeMode;
  zoom: number;
  effectiveVisibility: EffectiveCanvasVisibility;
  legendOverrides: LegendOverridesMap;
  onToggleLegendLayer: (layerId: LegendLayerId) => void;
  onResetLegendOverrides: () => void;
  onJumpZoomPreset: (tierId: ZoomTierId) => void;
  comicBookStyle: boolean;
  onToggleComicBookStyle: () => void;
  onZoomToFit?: () => void;
  fitPoiCount?: number;
  allUiHidden: boolean;
  leftDrawerOpen: boolean;
  popoutDockMode: PopoutDockMode;
  compactTopOffset?: boolean;
  minimapOpen?: boolean;
}

interface StructureLayerSpec {
  id: LegendLayerId;
  label: string;
  detail: string;
  icon: 'buildings' | 'districts' | 'shipwreck' | 'minorPois';
}

interface BiomeSwatchSpec {
  id: string;
  label: string;
  detail: string;
  renderSvg: (isDark: boolean) => React.ReactNode;
}

const STRUCTURE_LAYERS: StructureLayerSpec[] = [
  {
    id: 'buildings',
    label: '3D Extruded Skyline',
    detail: 'Architectural towers & blocks',
    icon: 'buildings',
  },
  {
    id: 'districts',
    label: 'District Boundaries',
    detail: 'Neighborhood polygon borders',
    icon: 'districts',
  },
  {
    id: 'shipwreck',
    label: 'Submerged Shipwrecks',
    detail: 'Shallow reef hulls & dive pins',
    icon: 'shipwreck',
  },
  {
    id: 'minorPois',
    label: 'Minor POIs & Stashes',
    detail: 'Collectibles & side markers',
    icon: 'minorPois',
  },
];

const BIOME_SWATCHES: BiomeSwatchSpec[] = [
  {
    id: 'city',
    label: 'City Downtown Core',
    detail: '3D towers & satellite block detail',
    renderSvg: (isDark) => (
      <svg viewBox="0 0 28 20" className="w-7 h-5 shrink-0" aria-hidden="true">
        <rect
          x="1"
          y="1"
          width="26"
          height="18"
          rx="4"
          fill={isDark ? '#3D2D66' : '#CFC8EB'}
          stroke={isDark ? '#F5BDFA' : '#260838'}
          strokeWidth="1.5"
        />
        <rect
          x="5"
          y="5"
          width="7"
          height="10"
          fill={isDark ? '#9E59B8' : '#F7D9D2'}
          stroke={isDark ? '#1C082E' : '#260838'}
          strokeWidth="1.1"
        />
        <rect
          x="14"
          y="3.5"
          width="8.5"
          height="11.5"
          fill={isDark ? '#C266B8' : '#FFF0E8'}
          stroke={isDark ? '#1C082E' : '#260838'}
          strokeWidth="1.1"
        />
      </svg>
    ),
  },
  {
    id: 'housing',
    label: 'Housing & Suburbs',
    detail: 'Coastal & inland residential neighborhoods',
    renderSvg: (isDark) => (
      <svg viewBox="0 0 28 20" className="w-7 h-5 shrink-0" aria-hidden="true">
        <rect
          x="1"
          y="1"
          width="26"
          height="18"
          rx="4"
          fill={isDark ? '#8C3E57' : '#F7B59E'}
          stroke={isDark ? '#F9A8D4' : '#260838'}
          strokeWidth="1.5"
        />
        <polygon
          points="6,11 10,6.5 14,11"
          fill={isDark ? '#FCA5A5' : '#FFF1E6'}
          stroke="#260838"
          strokeWidth="1"
        />
        <polygon
          points="15,12 19,7.5 23,12"
          fill={isDark ? '#FDBA74' : '#FFE4D6'}
          stroke="#260838"
          strokeWidth="1"
        />
      </svg>
    ),
  },
  {
    id: 'country',
    label: 'Countryside & Hills',
    detail: 'Emerald plains & Mt. Kalaga ridges',
    renderSvg: (isDark) => (
      <svg viewBox="0 0 28 20" className="w-7 h-5 shrink-0" aria-hidden="true">
        <rect
          x="1"
          y="1"
          width="26"
          height="18"
          rx="4"
          fill={isDark ? '#246E46' : '#4CC96E'}
          stroke={isDark ? '#6EE7B7' : '#260838'}
          strokeWidth="1.5"
        />
        <path
          d="M2 14 Q9 8 15 12 T26 9 L26 18 L2 18 Z"
          fill={isDark ? '#8F5C38' : '#F0C766'}
          stroke={isDark ? '#240836' : '#3D1447'}
          strokeWidth="1.1"
        />
      </svg>
    ),
  },
  {
    id: 'swamp',
    label: 'Swamps & Wetlands',
    detail: 'Grassrivers sawgrass marsh',
    renderSvg: (isDark) => (
      <svg viewBox="0 0 28 20" className="w-7 h-5 shrink-0" aria-hidden="true">
        <rect
          x="1"
          y="1"
          width="26"
          height="18"
          rx="4"
          fill={isDark ? '#1B5E52' : '#3EA66E'}
          stroke={isDark ? '#A3E635' : '#260838'}
          strokeWidth="1.5"
        />
        <ellipse
          cx="10"
          cy="9"
          rx="4.5"
          ry="2.5"
          fill={isDark ? '#548C2E' : '#96CC47'}
        />
        <ellipse
          cx="18.5"
          cy="13"
          rx="4"
          ry="2.2"
          fill={isDark ? '#124045' : '#247D6E'}
        />
      </svg>
    ),
  },
  {
    id: 'ocean',
    label: 'Coastal Shelf & Ocean',
    detail: 'Turquoise shallows to Atlantic navy',
    renderSvg: (isDark) => (
      <svg viewBox="0 0 28 20" className="w-7 h-5 shrink-0" aria-hidden="true">
        <rect
          x="1"
          y="1"
          width="26"
          height="18"
          rx="4"
          fill={isDark ? '#091936' : '#102B54'}
          stroke={isDark ? '#38BDF8' : '#102B54'}
          strokeWidth="1.4"
        />
        <path
          d="M2 14 Q9 10.5 16 12.5 T26 11 L26 18 L2 18 Z"
          fill={isDark ? '#13446B' : '#1E7DA8'}
          stroke={isDark ? '#091936' : '#0B2347'}
          strokeWidth="0.85"
        />
        <path
          d="M2 10.5 Q8.5 7 15 9.2 T26 8.2 L26 13.5 Q18 14.5 12 12 T2 13.8 Z"
          fill={isDark ? '#1B7D91' : '#29CED0'}
          stroke={isDark ? '#0F2D52' : '#134E6F'}
          strokeWidth="0.8"
        />
        <path
          d="M2 6.8 Q8 4.2 14 6.2 T26 5.2 L26 9 Q18 10.2 12 8.2 T2 10 Z"
          fill={isDark ? '#36C4B8' : '#9DF7E8'}
          stroke={isDark ? '#175E80' : '#1B7E8C'}
          strokeWidth="0.75"
        />
      </svg>
    ),
  },
];

function getLayerStatusMeta(
  layerState: EffectiveCanvasVisibility['layerStates'][LegendLayerId]
): {
  label: string;
  toneClass: string;
} {
  if (layerState.override === 'on') {
    return {
      label: 'Pinned',
      toneClass:
        'bg-[#0E7490]/14 text-[#0E7490] border-[#0E7490]/35 dark:bg-[#22D3EE]/18 dark:text-[#A5F3FC] dark:border-[#22D3EE]/40',
    };
  }
  if (layerState.override === 'off') {
    return {
      label: 'Muted',
      toneClass:
        'bg-[#9F1239]/12 text-[#9F1239] border-[#9F1239]/30 dark:bg-[#FB7185]/16 dark:text-[#FECDD3] dark:border-[#FB7185]/35',
    };
  }
  if (layerState.visible) {
    return {
      label: 'Visible',
      toneClass:
        'bg-[#047857]/12 text-[#065F46] border-[#047857]/30 dark:bg-[#34D399]/16 dark:text-[#A7F3D0] dark:border-[#34D399]/35',
    };
  }
  return {
    label: 'Zoomed',
    toneClass:
      'bg-[#581C87]/10 text-[#581C87] border-[#581C87]/25 dark:bg-[#E9D5FF]/12 dark:text-[#E9D5FF] dark:border-[#E9D5FF]/25',
  };
}

export const MapComicLegend = React.memo(function MapComicLegend({
  theme,
  zoom,
  effectiveVisibility,
  legendOverrides: _legendOverrides,
  onToggleLegendLayer,
  onResetLegendOverrides,
  onJumpZoomPreset,
  comicBookStyle,
  onToggleComicBookStyle,
  onZoomToFit,
  fitPoiCount = 0,
  allUiHidden,
  leftDrawerOpen,
  popoutDockMode,
  compactTopOffset = false,
  minimapOpen = false,
}: MapComicLegendProps) {
  const [isOpen, setIsOpen] = useState(false);
  const isDark = theme === 'dark';
  const activeTier = resolveZoomTier(zoom);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen]);

  if (allUiHidden) return null;

  const topOffsetClass = compactTopOffset
    ? popoutDockMode === 'top-drawer'
      ? 'top-[62px]'
      : 'top-3'
    : popoutDockMode === 'top-drawer'
      ? 'top-[158px] md:top-[116px]'
      : 'top-[106px] md:top-[62px]';
  const leftOffsetClass = leftDrawerOpen ? 'left-[22.25rem]' : 'left-3.5';
  const canFitPois = Boolean(onZoomToFit && fitPoiCount > 0);

  return (
    <div
      className={`absolute ${topOffsetClass} ${leftOffsetClass} z-20 transition-[left,top] duration-200 pointer-events-none`}
    >
      <div className="pointer-events-auto flex flex-col items-start gap-2">
        <div
          data-tutorial-target="spotlight-controls"
          className="flex items-center gap-2"
        >
          <button
            type="button"
            onClick={() => setIsOpen((v) => !v)}
            aria-expanded={isOpen}
            aria-controls="vice-comic-map-legend-panel"
            data-testid="map-legend-toggle-btn"
            className={`min-h-9 px-3 py-1.5 rounded-full inline-flex items-center gap-2 text-xs font-semibold tracking-wide whitespace-nowrap shrink-0 transition-[transform,filter,box-shadow] duration-200 ease-[cubic-bezier(0.34,1.52,0.64,1)] hover:scale-[1.03] active:scale-[0.97] cursor-pointer ${
              isOpen
                ? 'vice-cta-primary shadow-lg'
                : 'vice-floating-pill text-white hover:brightness-110'
            }`}
          >
            <BookOpen className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>Legend</span>
            <span className="font-mono-tabular text-[11px] opacity-90">
              · {activeTier.label} z{zoom.toFixed(1)}
            </span>
          </button>

          {onZoomToFit && (
            <button
              type="button"
              onClick={onZoomToFit}
              disabled={!canFitPois}
              data-testid="legend-zoom-to-fit-btn"
              aria-label={
                fitPoiCount > 0
                  ? `Zoom to fit ${fitPoiCount} visible ${fitPoiCount === 1 ? 'place' : 'places'}`
                  : 'No visible places to fit'
              }
              title={
                fitPoiCount > 0
                  ? `Frame all ${fitPoiCount} visible ${fitPoiCount === 1 ? 'place' : 'places'} in view`
                  : 'No visible places to fit'
              }
              className={`min-h-9 px-3 py-1.5 rounded-full inline-flex items-center gap-1.5 text-xs font-semibold tracking-wide whitespace-nowrap shrink-0 transition-[transform,filter,box-shadow] duration-200 ease-[cubic-bezier(0.34,1.52,0.64,1)] vice-floating-pill text-white ${
                canFitPois
                  ? 'hover:brightness-110 hover:scale-[1.03] active:scale-[0.97] cursor-pointer'
                  : 'opacity-45 cursor-not-allowed'
              }`}
            >
              <Maximize2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Zoom to Fit</span>
            </button>
          )}
        </div>

        {isOpen && (
          <aside
            id="vice-comic-map-legend-panel"
            aria-label="Simplified Leonida map legend"
            data-testid="map-legend-panel"
            className={`w-[20rem] max-w-[calc(100vw-2rem)] ${
              minimapOpen
                ? 'max-h-[min(56vh,calc(100vh-19.5rem))]'
                : 'max-h-[min(74vh,36rem)]'
            } flex flex-col rounded-2xl vice-frosted-panel vice-popover-pop-down origin-top-left overflow-hidden`}
          >
            <div className="px-3.5 py-2.5 flex items-center justify-between gap-2 border-b border-[#A21CAF]/20 dark:border-[#F472B6]/22">
              <div className="min-w-0">
                <h2 className="font-display text-xs font-bold uppercase tracking-[0.14em] text-[#3B0F4C] dark:text-[#FDF4FF] truncate">
                  Leonida Map Legend
                </h2>
                <p
                  data-testid="legend-active-tier-summary"
                  className="text-[11px] font-medium text-[#581C87] dark:text-[#F5D0FE] truncate"
                >
                  {activeTier.title} · {effectiveVisibility.zoomTierSummary}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                aria-label="Close map legend"
                className="w-8 h-8 rounded-xl flex items-center justify-center text-[#581C87] dark:text-[#F5D0FE] hover:bg-[#BE185D]/14 dark:hover:bg-[#F472B6]/20 cursor-pointer shrink-0 transition-colors"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            {/* Interactive Zoom Detail Tiers & Preset Jumps */}
            <div
              data-testid="legend-zoom-tiers"
              className="px-3.5 py-2.5 border-b border-[#A21CAF]/16 dark:border-[#F472B6]/18 bg-[#FDF2F8]/65 dark:bg-[#220D35]/70 space-y-2"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.14em] text-[#9D174D] dark:text-[#F472B6]">
                  <Layers className="w-3 h-3 shrink-0" aria-hidden="true" />
                  <span>Zoom Detail Tiers</span>
                </span>
                <div className="flex items-center gap-2">
                  {effectiveVisibility.activeOverrideCount > 0 && (
                    <button
                      type="button"
                      data-testid="legend-reset-auto-btn"
                      onClick={onResetLegendOverrides}
                      className="inline-flex items-center gap-1 text-[10.5px] font-semibold text-[#9D174D] dark:text-[#F9A8D4] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <RotateCcw className="w-3 h-3 shrink-0" aria-hidden="true" />
                      <span>Reset Auto ({effectiveVisibility.activeOverrideCount})</span>
                    </button>
                  )}
                  <span
                    data-testid="legend-live-zoom-readout"
                    className="font-mono-tabular text-[11px] font-bold text-[#3B0F4C] dark:text-[#FDF4FF]"
                  >
                    z{zoom.toFixed(1)}
                  </span>
                </div>
              </div>

              <div
                role="group"
                aria-label="Zoom detail presets"
                className="grid grid-cols-4 gap-1"
              >
                {ZOOM_PRESET_TIERS.map((tier) => {
                  const active = activeTier.id === tier.id;
                  return (
                    <button
                      key={tier.id}
                      type="button"
                      data-testid={`legend-zoom-preset-${tier.id}`}
                      aria-pressed={active}
                      onClick={() => onJumpZoomPreset(tier.id)}
                      title={`${tier.title} (z${tier.targetZoom.toFixed(1)}): ${tier.detailHint}`}
                      className={`min-h-8 px-1.5 py-1 rounded-lg border text-center transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        active
                          ? 'vice-cta-primary border-transparent shadow-xs'
                          : 'border-[#A21CAF]/22 dark:border-[#F472B6]/24 bg-white/80 dark:bg-[#2F1547]/80 text-[#3B0F4C] dark:text-[#FDF4FF] hover:bg-[#FCE7F3] dark:hover:bg-[#431E63]'
                      }`}
                    >
                      <div className="text-[11px] font-semibold leading-tight">
                        {tier.label}
                      </div>
                      <div
                        className={`text-[9.5px] font-mono-tabular leading-tight ${
                          active
                            ? 'text-white/90'
                            : 'text-[#6B21A8] dark:text-[#E9D5FF]'
                        }`}
                      >
                        z{tier.targetZoom.toFixed(1)}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex-1 min-h-0 overflow-y-auto atlas-scroll-smooth px-3.5 py-3 space-y-4">
              {/* Section 1: 3D Structures, Districts & Coastal Layers */}
              <section
                aria-label="Structures, districts, and coastal layers"
                data-testid="legend-structure-layers"
                className="space-y-1.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#9D174D] dark:text-[#F472B6]">
                    3D Canvas &amp; Detail Layers
                  </h3>
                  <span className="text-[10px] text-[#581C87] dark:text-[#E9D5FF]">
                    Click row to Pin / Mute
                  </span>
                </div>
                <ul className="space-y-1">
                  {STRUCTURE_LAYERS.map((spec) => {
                    const layerState = effectiveVisibility.layerStates[spec.id];
                    const statusMeta = getLayerStatusMeta(layerState);
                    const thresholdLabel = getZoomThresholdLabel(spec.id);

                    const IconEl =
                      spec.icon === 'buildings'
                        ? Building2
                        : spec.icon === 'districts'
                          ? Compass
                          : spec.icon === 'shipwreck'
                            ? Ship
                            : MapPin;

                    return (
                      <li key={spec.id}>
                        <button
                          type="button"
                          data-testid={`legend-layer-btn-${spec.id}`}
                          aria-pressed={layerState.visible}
                          onClick={() => onToggleLegendLayer(spec.id)}
                          className={`w-full px-2 py-1.5 rounded-xl flex items-center justify-between gap-2 text-left transition-colors cursor-pointer ${
                            layerState.visible
                              ? 'hover:bg-[#BE185D]/10 dark:hover:bg-[#F472B6]/14'
                              : 'bg-[#581C87]/6 dark:bg-white/4 hover:bg-[#BE185D]/10 dark:hover:bg-[#F472B6]/12'
                          }`}
                        >
                          <div
                            className={`flex items-center gap-2.5 min-w-0 transition-opacity ${
                              layerState.visible ? 'opacity-100' : 'opacity-45'
                            }`}
                          >
                            <span className="w-7 h-5 rounded-md border border-[#A21CAF]/25 dark:border-[#F472B6]/30 bg-white/80 dark:bg-[#2F1547] flex items-center justify-center shrink-0">
                              <IconEl
                                className="w-3.5 h-3.5 text-[#9D174D] dark:text-[#F472B6]"
                                aria-hidden="true"
                              />
                            </span>
                            <div className="min-w-0 leading-tight">
                              <div className="text-xs font-semibold text-[#3B0F4C] dark:text-[#FDF4FF] truncate">
                                {spec.label}
                              </div>
                              <div className="text-[10px] text-[#581C87] dark:text-[#E9D5FF] truncate">
                                {spec.detail} ·{' '}
                                <span className="font-mono-tabular">
                                  {thresholdLabel}
                                </span>
                              </div>
                            </div>
                          </div>

                          <span
                            data-testid={`legend-layer-status-${spec.id}`}
                            className={`px-1.5 py-0.5 rounded-md border text-[10px] font-semibold whitespace-nowrap shrink-0 ${statusMeta.toneClass}`}
                          >
                            {statusMeta.label}
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </section>

              {/* Section 2: Active GPS Trip Line Reference */}
              <section
                aria-label="Active GPS Route Reference"
                className="pt-3 border-t border-[#A21CAF]/18 dark:border-[#F472B6]/20 space-y-1.5"
              >
                <h3 className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#9D174D] dark:text-[#F472B6]">
                  Trip Navigation
                </h3>
                <div className="flex items-center gap-2.5 text-left">
                  <svg
                    viewBox="0 0 44 16"
                    className="w-11 h-4 shrink-0"
                    aria-hidden="true"
                  >
                    <rect
                      x="1"
                      y="3"
                      width="42"
                      height="10"
                      rx="5"
                      fill={isDark ? '#1A0628' : '#260838'}
                    />
                    <rect
                      x="3"
                      y="5"
                      width="19"
                      height="6"
                      rx="3"
                      fill={isDark ? '#FF47AD' : '#DB1475'}
                    />
                    <rect
                      x="22"
                      y="5"
                      width="19"
                      height="6"
                      rx="3"
                      fill={isDark ? '#1AEBD1' : '#0AB8A3'}
                    />
                  </svg>
                  <div className="min-w-0 leading-tight">
                    <div className="text-xs font-semibold text-[#3B0F4C] dark:text-[#FDF4FF] truncate">
                      Active GPS Route
                    </div>
                    <div className="text-[10.5px] text-[#581C87] dark:text-[#F3E8FF] truncate">
                      Fastest (pink) · Scenic (cyan) when routing
                    </div>
                  </div>
                </div>
              </section>

              {/* Section 3: Land Biomes & Waterways */}
              <section
                aria-label="Land biomes and waterways"
                className="pt-3 border-t border-[#A21CAF]/18 dark:border-[#F472B6]/20 space-y-2"
              >
                <h3 className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#9D174D] dark:text-[#F472B6]">
                  Land Biomes &amp; Waterways
                </h3>
                <ul className="space-y-1.5">
                  {BIOME_SWATCHES.map((item) => (
                    <li
                      key={item.id}
                      className="flex items-center gap-2.5 text-left"
                    >
                      {item.renderSvg(isDark)}
                      <div className="min-w-0 leading-tight">
                        <div className="text-xs font-semibold text-[#3B0F4C] dark:text-[#FDF4FF] truncate">
                          {item.label}
                        </div>
                        <div className="text-[10.5px] text-[#581C87] dark:text-[#F3E8FF] truncate">
                          {item.detail}
                        </div>
                      </div>
                    </li>
                  ))}
                </ul>
              </section>
            </div>

            <div className="px-3.5 py-2.5 border-t border-[#A21CAF]/14 dark:border-[#F472B6]/16 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-medium text-[#581C87] dark:text-[#F5D0FE] inline-flex items-center gap-1.5">
                  <Sparkles
                    className="w-3.5 h-3.5 text-[#BE185D] dark:text-[#F472B6] shrink-0"
                    aria-hidden="true"
                  />
                  <span>Comic Book Ink</span>
                </span>
                <button
                  type="button"
                  role="switch"
                  aria-checked={comicBookStyle}
                  onClick={onToggleComicBookStyle}
                  data-testid="legend-comic-style-switch"
                  className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors cursor-pointer ${
                    comicBookStyle
                      ? 'bg-gradient-to-r from-[#BE185D] to-[#7E22CE] dark:from-[#EC4899] dark:to-[#A855F7]'
                      : 'bg-[#E9D5F5] dark:bg-[#3B1854]'
                  }`}
                >
                  <span
                    className={`inline-block h-3.5 w-3.5 rounded-full bg-white shadow-xs transition-transform ${
                      comicBookStyle ? 'translate-x-[18px]' : 'translate-x-[3px]'
                    }`}
                  />
                </button>
              </div>
            </div>
          </aside>
        )}
      </div>
    </div>
  );
});
