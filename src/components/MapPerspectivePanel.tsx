import React, { useEffect, useState } from 'react';
import {
  Box,
  Building2,
  Compass,
  Layers,
  Map as MapIcon,
  Mountain,
  RotateCcw,
  RotateCw,
  SlidersHorizontal,
  Sparkles,
  X,
} from 'lucide-react';
import type {
  CameraState,
  GtadbTileStyle,
  LegendOverrideMode,
  PopoutDockMode,
  TerrainFilters,
} from '../types/map';
import { GTADB_TILE_STYLE_OPTIONS } from '../utils/gtadbGeo';
import {
  CAMERA_PERSPECTIVE_PRESETS,
  clampTiltDeg,
  formatCardinalDirection,
  MAX_CAMERA_TILT_DEG,
  normalizeHeadingDeg,
  resolveBuildingModelControlState,
  resolveViewPerspectiveMode,
  rotateHeadingBy,
  ROTATION_STEP_PRESETS,
  TILT_QUICK_ANGLES,
  type ViewPerspectiveMode,
} from '../utils/viewportControlLogic';

interface MapPerspectivePanelProps {
  camera: CameraState;
  tileStyle: GtadbTileStyle;
  onChangeTileStyle: (style: GtadbTileStyle) => void;
  onChangeCamera: (patch: Partial<CameraState>) => void;
  onFocus3DSkyline: () => void;
  terrainFilters: TerrainFilters;
  effectiveBuildingsVisible: boolean;
  legendBuildingsOverride: LegendOverrideMode | undefined;
  onToggle3DBuildingModels: () => void;
  onToggleElevationRelief: () => void;
  wireframeObjectCount: number;
  allUiHidden: boolean;
  rightDrawerOpen: boolean;
  hasSelectedLocation: boolean;
  popoutDockMode: PopoutDockMode;
  compactTopOffset?: boolean;
}

export const MapPerspectivePanel = React.memo(function MapPerspectivePanel({
  camera,
  tileStyle,
  onChangeTileStyle,
  onChangeCamera,
  onFocus3DSkyline,
  terrainFilters,
  effectiveBuildingsVisible,
  legendBuildingsOverride,
  onToggle3DBuildingModels,
  onToggleElevationRelief,
  wireframeObjectCount,
  allUiHidden,
  rightDrawerOpen,
  hasSelectedLocation,
  popoutDockMode,
  compactTopOffset = false,
}: MapPerspectivePanelProps) {
  const [isOpen, setIsOpen] = useState(false);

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

  const tiltDeg = clampTiltDeg(camera.tilt);
  const headingDeg = normalizeHeadingDeg(camera.heading);
  const cardinal = formatCardinalDirection(headingDeg);
  const perspectiveMode = resolveViewPerspectiveMode(tiltDeg);
  const buildingState = resolveBuildingModelControlState({
    show3DWireframes: terrainFilters.show3DWireframes,
    effectiveBuildingsVisible,
    legendBuildingsOverride,
    zoom: camera.zoom,
  });

  const handleSelectPerspective = (mode: ViewPerspectiveMode) => {
    if (mode === 'skyline') {
      onFocus3DSkyline();
      return;
    }
    const preset = CAMERA_PERSPECTIVE_PRESETS.find((p) => p.id === mode);
    if (!preset) return;
    onChangeCamera({ tilt: preset.targetTilt });
  };

  const topOffsetClass = compactTopOffset
    ? popoutDockMode === 'top-drawer'
      ? 'top-[106px] md:top-[62px]'
      : 'top-[52px] md:top-3'
    : popoutDockMode === 'top-drawer'
      ? 'top-[202px] md:top-[116px]'
      : 'top-[150px] md:top-[62px]';

  const rightOffsetClass = rightDrawerOpen
    ? hasSelectedLocation
      ? 'right-3.5 md:right-[372px] lg:right-[692px]'
      : 'right-3.5 lg:right-[336px]'
    : hasSelectedLocation
      ? 'right-3.5 md:right-[372px]'
      : 'right-3.5';

  const mobileVisibilityClass = hasSelectedLocation ? 'hidden md:block' : '';

  return (
    <div
      className={`absolute ${topOffsetClass} ${rightOffsetClass} ${mobileVisibilityClass} ${
        isOpen ? 'z-30' : 'z-20'
      } transition-[right,top] duration-200 pointer-events-none`}
    >
      <div className="pointer-events-auto flex flex-col items-end gap-2">
        <button
          type="button"
          onClick={() => setIsOpen((v) => !v)}
          aria-expanded={isOpen}
          aria-controls="vice-map-perspective-panel"
          data-testid="perspective-panel-toggle-btn"
          className={`min-h-9 px-3 py-1.5 rounded-full inline-flex items-center gap-2 text-xs font-semibold tracking-wide whitespace-nowrap shrink-0 transition-[transform,filter,box-shadow] duration-200 ease-[cubic-bezier(0.34,1.52,0.64,1)] hover:scale-[1.03] active:scale-[0.97] cursor-pointer ${
            isOpen
              ? 'vice-cta-primary shadow-lg'
              : 'vice-floating-pill text-white hover:brightness-110'
          }`}
        >
          {perspectiveMode === '2d' ? (
            <MapIcon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          ) : (
            <Box className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          )}
          <span>{perspectiveMode === '2d' ? '2D Map' : '3D View'}</span>
          <span className="font-mono-tabular text-[11px] opacity-90">
            · {tiltDeg}° · {headingDeg}° {cardinal}
          </span>
        </button>

        {isOpen && (
          <aside
            id="vice-map-perspective-panel"
            aria-label="GTA 6 map 2D, 3D building models, tilt, and rotation controls"
            data-testid="perspective-control-panel"
            className="w-[21rem] max-w-[calc(100vw-1.75rem)] max-h-[calc(100dvh-16rem)] md:max-h-[min(74vh,38rem)] flex flex-col rounded-2xl vice-frosted-panel vice-popover-pop-down origin-top-right overflow-hidden"
          >
            {/* Header */}
            <div className="px-3.5 py-2.5 flex items-center justify-between gap-2 border-b border-[#A21CAF]/20 dark:border-[#F472B6]/22">
              <div className="min-w-0">
                <h2 className="font-display text-xs font-bold uppercase tracking-[0.14em] text-[#3B0F4C] dark:text-[#FDF4FF] truncate flex items-center gap-1.5">
                  <SlidersHorizontal
                    className="w-3.5 h-3.5 text-[#BE185D] dark:text-[#F472B6] shrink-0"
                    aria-hidden="true"
                  />
                  <span>Map View, 3D &amp; Rotation</span>
                </h2>
                <p
                  data-testid="perspective-panel-summary"
                  className="text-[11px] font-medium text-[#581C87] dark:text-[#F5D0FE] truncate font-mono-tabular"
                >
                  {perspectiveMode === '2d'
                    ? '2D Overhead'
                    : perspectiveMode === 'skyline'
                      ? '3D Skyline'
                      : '3D Perspective'}{' '}
                  · Tilt {tiltDeg}° · {headingDeg}° {cardinal}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                aria-label="Close view and rotation controls"
                data-testid="perspective-panel-close-btn"
                className="w-8 h-8 rounded-xl flex items-center justify-center text-[#581C87] dark:text-[#F5D0FE] hover:bg-[#BE185D]/14 dark:hover:bg-[#F472B6]/20 cursor-pointer shrink-0 transition-colors"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            <div className="flex-1 min-h-0 overflow-y-auto atlas-scroll-smooth px-3.5 py-3 space-y-3.5">
              {/* Section 1: 2D / 3D Perspective Switch */}
              <section
                aria-label="Map view perspective mode"
                className="space-y-1.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#9D174D] dark:text-[#F9A8D4]">
                    View Perspective
                  </span>
                  <span className="text-[10.5px] font-medium text-[#581C87] dark:text-[#E9D5FF] font-mono-tabular">
                    {perspectiveMode === '2d'
                      ? 'Flat 0°'
                      : `${tiltDeg}° Depth`}
                  </span>
                </div>
                <div
                  role="group"
                  aria-label="2D and 3D map perspective presets"
                  className="grid grid-cols-3 gap-1.5 p-1 rounded-xl vice-segmented-track"
                >
                  {CAMERA_PERSPECTIVE_PRESETS.map((preset) => {
                    const active = perspectiveMode === preset.id;
                    const IconEl =
                      preset.id === '2d'
                        ? MapIcon
                        : preset.id === 'skyline'
                          ? Sparkles
                          : Box;
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        data-testid={`perspective-mode-btn-${preset.id}`}
                        aria-pressed={active}
                        onClick={() => handleSelectPerspective(preset.id)}
                        title={preset.description}
                        className={`min-h-8 px-2 py-1 rounded-lg inline-flex items-center justify-center gap-1.5 text-[11px] font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                          active
                            ? 'vice-cta-primary shadow-xs'
                            : 'text-[#3B0F4C] dark:text-[#FDF4FF] hover:bg-[#BE185D]/10 dark:hover:bg-[#F472B6]/16'
                        }`}
                      >
                        <IconEl
                          className="w-3.5 h-3.5 shrink-0"
                          aria-hidden="true"
                        />
                        <span>{preset.label}</span>
                      </button>
                    );
                  })}
                </div>
              </section>

              {/* Section 2: 2D Base Map Layer Style */}
              <section
                aria-label="2D map base layer style"
                className="space-y-1.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.16em] text-[#9D174D] dark:text-[#F9A8D4]">
                    <Layers className="w-3 h-3 shrink-0" aria-hidden="true" />
                    <span>2D Map Base View</span>
                  </span>
                </div>
                <div
                  role="group"
                  aria-label="2D map base layers"
                  className="grid grid-cols-2 gap-1.5"
                >
                  {GTADB_TILE_STYLE_OPTIONS.map((styleOpt) => {
                    const active = tileStyle === styleOpt.id;
                    return (
                      <button
                        key={styleOpt.id}
                        type="button"
                        data-testid={`perspective-tile-style-${styleOpt.id}`}
                        aria-pressed={active}
                        onClick={() => onChangeTileStyle(styleOpt.id)}
                        title={styleOpt.subtitle}
                        className={`min-h-8 px-2 py-1 rounded-lg border text-[11px] font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                          active
                            ? 'vice-cta-primary border-transparent shadow-xs'
                            : 'border-[#A21CAF]/22 dark:border-[#F472B6]/26 bg-white/85 dark:bg-[#2F1547]/85 text-[#3B0F4C] dark:text-[#FDF4FF] hover:bg-[#FCE7F3] dark:hover:bg-[#431E63]'
                        }`}
                      >
                        {styleOpt.label}
                      </button>
                    );
                  })}
                </div>
              </section>

              {/* Section 3: 3D Building Models & Terrain Relief */}
              <section
                aria-label="3D building models and elevation"
                className="pt-2.5 border-t border-[#A21CAF]/18 dark:border-[#F472B6]/20 space-y-1.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#9D174D] dark:text-[#F9A8D4]">
                    3D Structures &amp; Terrain
                  </span>
                  <span
                    data-testid="perspective-3d-buildings-status"
                    className="text-[10.5px] font-medium text-[#581C87] dark:text-[#E9D5FF] font-mono-tabular"
                  >
                    {buildingState.statusSummary}
                  </span>
                </div>

                <button
                  type="button"
                  role="switch"
                  aria-checked={buildingState.is3DBuildingsEnabled}
                  data-testid="perspective-3d-buildings-switch"
                  onClick={onToggle3DBuildingModels}
                  className="w-full min-h-10 px-2.5 py-1.5 rounded-xl vice-subsurface flex items-center justify-between gap-3 text-left hover:brightness-[0.98] dark:hover:brightness-110 transition cursor-pointer"
                >
                  <span className="inline-flex items-center gap-2.5 min-w-0">
                    <Building2
                      className="w-4 h-4 text-[#BE185D] dark:text-[#F472B6] shrink-0"
                      aria-hidden="true"
                    />
                    <span className="min-w-0 leading-tight">
                      <span className="block text-xs font-semibold text-[#3B0F4C] dark:text-[#FDF4FF] truncate">
                        3D Building Models
                      </span>
                      <span className="block text-[10.5px] text-[#581C87] dark:text-[#E9D5FF] truncate font-mono-tabular">
                        {wireframeObjectCount.toLocaleString()} extruded towers
                      </span>
                    </span>
                  </span>
                  <span
                    aria-hidden="true"
                    className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors ${
                      buildingState.is3DBuildingsEnabled
                        ? 'bg-gradient-to-r from-[#BE185D] to-[#7E22CE] dark:from-[#EC4899] dark:to-[#A855F7]'
                        : 'bg-[#E9D5F5] dark:bg-[#3B1854]'
                    }`}
                  >
                    <span
                      className={`inline-block h-3.5 w-3.5 rounded-full bg-white shadow-xs transition-transform ${
                        buildingState.is3DBuildingsEnabled
                          ? 'translate-x-[18px]'
                          : 'translate-x-[3px]'
                      }`}
                    />
                  </span>
                </button>

                <button
                  type="button"
                  role="switch"
                  aria-checked={terrainFilters.showElevationRelief}
                  data-testid="perspective-elevation-switch"
                  onClick={onToggleElevationRelief}
                  className="w-full min-h-9 px-2.5 py-1.5 rounded-xl flex items-center justify-between gap-3 text-left text-xs font-medium text-[#3B0F4C] dark:text-[#FDF4FF] hover:bg-[#BE185D]/10 dark:hover:bg-[#F472B6]/14 transition-colors cursor-pointer"
                >
                  <span className="inline-flex items-center gap-2.5 min-w-0">
                    <Mountain
                      className="w-3.5 h-3.5 text-[#9D174D] dark:text-[#F472B6] shrink-0"
                      aria-hidden="true"
                    />
                    <span className="truncate">3D Elevation Relief</span>
                  </span>
                  <span
                    aria-hidden="true"
                    className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors ${
                      terrainFilters.showElevationRelief
                        ? 'bg-gradient-to-r from-[#BE185D] to-[#7E22CE] dark:from-[#EC4899] dark:to-[#A855F7]'
                        : 'bg-[#E9D5F5] dark:bg-[#3B1854]'
                    }`}
                  >
                    <span
                      className={`inline-block h-3.5 w-3.5 rounded-full bg-white shadow-xs transition-transform ${
                        terrainFilters.showElevationRelief
                          ? 'translate-x-[18px]'
                          : 'translate-x-[3px]'
                      }`}
                    />
                  </span>
                </button>
              </section>

              {/* Section 4: Camera Tilt Slider & Quick Angles */}
              <section
                aria-label="Camera tilt angle"
                className="pt-2.5 border-t border-[#A21CAF]/18 dark:border-[#F472B6]/20 space-y-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor="perspective-tilt-range"
                    className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#9D174D] dark:text-[#F9A8D4]"
                  >
                    Camera Tilt
                  </label>
                  <span
                    data-testid="perspective-tilt-readout"
                    className="font-mono-tabular text-xs font-bold text-[#3B0F4C] dark:text-[#FDF4FF]"
                  >
                    {tiltDeg}°
                  </span>
                </div>

                <input
                  id="perspective-tilt-range"
                  type="range"
                  min={0}
                  max={MAX_CAMERA_TILT_DEG}
                  step={1}
                  value={tiltDeg}
                  data-testid="perspective-tilt-slider"
                  aria-label="Camera tilt angle in degrees"
                  onChange={(e) =>
                    onChangeCamera({ tilt: Number(e.target.value) })
                  }
                  className="w-full h-2 rounded-lg appearance-none cursor-pointer bg-[#E9D5F5] dark:bg-[#3B1854] accent-[#BE185D] dark:accent-[#F472B6]"
                />

                <div
                  role="group"
                  aria-label="Quick camera tilt angles"
                  className="grid grid-cols-4 gap-1.5"
                >
                  {TILT_QUICK_ANGLES.map((angle) => {
                    const active = Math.abs(tiltDeg - angle) <= 2;
                    return (
                      <button
                        key={angle}
                        type="button"
                        data-testid={`perspective-tilt-preset-${angle}`}
                        aria-pressed={active}
                        onClick={() => onChangeCamera({ tilt: angle })}
                        className={`min-h-7 px-1.5 py-1 rounded-lg border font-mono-tabular text-[11px] font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                          active
                            ? 'vice-cta-primary border-transparent shadow-xs'
                            : 'border-[#A21CAF]/22 dark:border-[#F472B6]/26 bg-white/85 dark:bg-[#2F1547]/85 text-[#3B0F4C] dark:text-[#FDF4FF] hover:bg-[#FCE7F3] dark:hover:bg-[#431E63]'
                        }`}
                      >
                        {angle === 0 ? '0° 2D' : `${angle}°`}
                      </button>
                    );
                  })}
                </div>
              </section>

              {/* Section 5: Map Rotation / Compass Heading */}
              <section
                aria-label="Map rotation and compass heading"
                className="pt-2.5 border-t border-[#A21CAF]/18 dark:border-[#F472B6]/20 space-y-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor="perspective-heading-range"
                    className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.16em] text-[#9D174D] dark:text-[#F9A8D4]"
                  >
                    <Compass
                      className="w-3.5 h-3.5 shrink-0 transition-transform duration-150"
                      style={{ transform: `rotate(${-headingDeg}deg)` }}
                      aria-hidden="true"
                    />
                    <span>Map Rotation</span>
                  </label>
                  <div className="flex items-center gap-2">
                    <span
                      data-testid="perspective-heading-readout"
                      className="font-mono-tabular text-xs font-bold text-[#3B0F4C] dark:text-[#FDF4FF]"
                    >
                      {headingDeg}° {cardinal}
                    </span>
                    <button
                      type="button"
                      data-testid="perspective-reset-north-btn"
                      onClick={() => onChangeCamera({ heading: 0 })}
                      disabled={headingDeg === 0}
                      className={`min-h-6 px-2 py-0.5 rounded-md border text-[10.5px] font-semibold whitespace-nowrap shrink-0 transition-colors ${
                        headingDeg === 0
                          ? 'opacity-45 cursor-not-allowed border-[#A21CAF]/18 dark:border-[#F472B6]/20 text-[#581C87] dark:text-[#E9D5FF]'
                          : 'border-[#A21CAF]/30 dark:border-[#F472B6]/35 bg-white/85 dark:bg-[#2F1547]/85 text-[#9D174D] dark:text-[#F9A8D4] hover:bg-[#FCE7F3] dark:hover:bg-[#431E63] cursor-pointer'
                      }`}
                    >
                      North 0°
                    </button>
                  </div>
                </div>

                <input
                  id="perspective-heading-range"
                  type="range"
                  min={0}
                  max={359}
                  step={1}
                  value={headingDeg}
                  data-testid="perspective-heading-slider"
                  aria-label="Map rotation heading in degrees"
                  onChange={(e) =>
                    onChangeCamera({ heading: Number(e.target.value) })
                  }
                  className="w-full h-2 rounded-lg appearance-none cursor-pointer bg-[#E9D5F5] dark:bg-[#3B1854] accent-[#BE185D] dark:accent-[#F472B6]"
                />

                <div
                  role="group"
                  aria-label="Step map rotation"
                  className="grid grid-cols-4 gap-1.5"
                >
                  {ROTATION_STEP_PRESETS.map((step) => {
                    const isLeft = step.delta < 0;
                    const IconEl = isLeft ? RotateCcw : RotateCw;
                    return (
                      <button
                        key={step.delta}
                        type="button"
                        data-testid={`perspective-rotate-step-${step.delta}`}
                        onClick={() =>
                          onChangeCamera({
                            heading: rotateHeadingBy(headingDeg, step.delta),
                          })
                        }
                        className="min-h-7 px-1.5 py-1 rounded-lg border border-[#A21CAF]/22 dark:border-[#F472B6]/26 bg-white/85 dark:bg-[#2F1547]/85 text-[#3B0F4C] dark:text-[#FDF4FF] hover:bg-[#FCE7F3] dark:hover:bg-[#431E63] inline-flex items-center justify-center gap-1 font-mono-tabular text-[11px] font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer"
                      >
                        <IconEl className="w-3 h-3 shrink-0" aria-hidden="true" />
                        <span>{step.label}</span>
                      </button>
                    );
                  })}
                </div>
              </section>
            </div>
          </aside>
        )}
      </div>
    </div>
  );
});
