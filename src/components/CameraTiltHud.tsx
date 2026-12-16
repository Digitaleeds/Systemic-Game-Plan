import React, { useCallback, useEffect, useState } from 'react';
import {
  Box,
  ChevronDown,
  ChevronUp,
  Compass,
  Focus,
  HardDrive,
  HelpCircle,
  Layers,
  Minus,
  Mountain,
  Plus,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Trash2,
  Waves,
} from 'lucide-react';
import type {
  CameraState,
  ChapterFilterValue,
  GtadbTileStyle,
  MapCalibrationConfig,
  MarkerDisplayMode,
  PopoutDockMode,
  RecalibrationReport,
  RecurringSyncSummary,
  TerrainFilters,
  WheelCorner,
} from '../types/map';
import {
  type CacheStatsSnapshot,
  type ClearCacheResult,
  fetchCacheStats,
  formatBytesCompact,
} from '../utils/cacheManager';
import { GTADB_TILE_STYLE_OPTIONS } from '../utils/gtadbGeo';
import { RecalibrationPanel } from './RecalibrationPanel';

interface CameraTiltHudProps {
  camera: CameraState;
  tileStyle: GtadbTileStyle;
  onChangeTileStyle: (style: GtadbTileStyle) => void;
  onChangeCamera: (patch: Partial<CameraState>) => void;
  terrainFilters: TerrainFilters;
  markerMode: MarkerDisplayMode;
  onChangeMarkerMode: (mode: MarkerDisplayMode) => void;
  focusClarityMode: boolean;
  onToggleFocusClarityMode: () => void;
  activeChapter: ChapterFilterValue;
  onChangeActiveChapter: (chapter: ChapterFilterValue) => void;
  onToggleUltraLand: () => void;
  onToggleUltraWater: () => void;
  onToggle3DWireframes: () => void;
  onToggleElevationRelief: () => void;
  onToggleComicBookStyle: () => void;
  wireframeObjectCount: number;
  showDistrictZones: boolean;
  onToggleDistrictZones: () => void;
  onFocus3DSkyline: () => void;
  popoutDockMode: PopoutDockMode;
  onChangePopoutDockMode: (mode: PopoutDockMode) => void;
  wheelCorner: WheelCorner;
  onChangeWheelCorner: (corner: WheelCorner) => void;
  mapCalibration: MapCalibrationConfig;
  recalibrationReport: RecalibrationReport;
  syncSummary?: RecurringSyncSummary;
  isSyncing?: boolean;
  onChangeMapCalibration: (
    updater: (prev: MapCalibrationConfig) => MapCalibrationConfig
  ) => void;
  onRerunAutoSnap: () => void;
  onResyncAll?: () => void;
  onResetCurrentStyleCalibration: () => void;
  onFreeUpCache: () => Promise<ClearCacheResult>;
  onOpenTutorial?: () => void;
  onOpenDiagnostics?: () => void;
}

const POPOUT_DOCK_OPTIONS: Array<{
  id: PopoutDockMode;
  label: string;
  hint: string;
}> = [
  {
    id: 'bottom-drawer',
    label: 'Bottom',
    hint: 'Sideways pinkish-purple pill drawer along the bottom edge.',
  },
  {
    id: 'top-drawer',
    label: 'Top',
    hint: 'Sideways pinkish-purple pill drawer below the top header.',
  },
  {
    id: 'corner-radial',
    label: 'Corner',
    hint: 'Classic lower-corner radial action wheel.',
  },
];

const WHEEL_CORNER_OPTIONS: Array<{ id: WheelCorner; label: string }> = [
  { id: 'bottom-left', label: 'Bottom Left' },
  { id: 'bottom-right', label: 'Bottom Right' },
];

const MARKER_MODE_OPTIONS: Array<{
  id: MarkerDisplayMode;
  label: string;
  hint: string;
}> = [
  {
    id: 'clusters',
    label: 'Clusters',
    hint: 'Select a cluster to isolate its places. Zoom out to repopulate.',
  },
  {
    id: 'spotlight',
    label: 'Spotlight',
    hint: 'Double-tap anywhere to place Spotlight; grab its zoom dock to drag the lens.',
  },
  {
    id: 'sleep',
    label: 'Sleep',
    hint: 'Keeps background pins asleep for a quiet, unobstructed view.',
  },
];

interface MinimalSwitchRowProps {
  label: string;
  icon: React.ReactNode;
  checked: boolean;
  onToggle: () => void;
  testId?: string;
}

function MinimalSwitchRow({
  label,
  icon,
  checked,
  onToggle,
  testId,
}: MinimalSwitchRowProps) {
  return (
    <button
      type="button"
      onClick={onToggle}
      role="switch"
      aria-checked={checked}
      data-testid={testId}
      className="w-full min-h-9 px-2.5 py-1.5 rounded-xl flex items-center justify-between gap-3 text-left text-xs font-medium text-[#3B0F4C] dark:text-[#FDF4FF] hover:bg-[#BE185D]/8 dark:hover:bg-[#F472B6]/12 transition-colors cursor-pointer"
    >
      <span className="inline-flex items-center gap-2.5 min-w-0">
        <span className="text-[#9D174D] dark:text-[#F472B6] shrink-0">
          {icon}
        </span>
        <span className="truncate">{label}</span>
      </span>
      <span
        aria-hidden="true"
        className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors ${
          checked
            ? 'bg-gradient-to-r from-[#BE185D] to-[#7E22CE] dark:from-[#EC4899] dark:to-[#A855F7]'
            : 'bg-[#E9D5F5] dark:bg-[#3B1854]'
        }`}
      >
        <span
          className={`inline-block h-3.5 w-3.5 rounded-full bg-white shadow-xs transition-transform ${
            checked ? 'translate-x-[18px]' : 'translate-x-[3px]'
          }`}
        />
      </span>
    </button>
  );
}

export const CameraTiltHud = React.memo(function CameraTiltHud({
  camera,
  tileStyle,
  onChangeTileStyle,
  onChangeCamera,
  terrainFilters,
  markerMode,
  onChangeMarkerMode,
  focusClarityMode,
  onToggleFocusClarityMode,
  onToggleUltraLand,
  onToggleUltraWater,
  onToggle3DWireframes,
  onToggleElevationRelief,
  onToggleComicBookStyle,
  showDistrictZones,
  onToggleDistrictZones,
  onFocus3DSkyline,
  popoutDockMode,
  onChangePopoutDockMode,
  wheelCorner,
  onChangeWheelCorner,
  mapCalibration,
  recalibrationReport,
  syncSummary,
  isSyncing,
  onChangeMapCalibration,
  onRerunAutoSnap,
  onResyncAll,
  onResetCurrentStyleCalibration,
  onFreeUpCache,
  onOpenTutorial,
  onOpenDiagnostics,
}: CameraTiltHudProps) {
  const [moreOpen, setMoreOpen] = useState(false);
  const [cacheStats, setCacheStats] = useState<CacheStatsSnapshot | null>(null);
  const [isClearingCache, setIsClearingCache] = useState(false);
  const [cacheFeedback, setCacheFeedback] = useState<string | null>(null);

  const refreshCacheStats = useCallback(() => {
    void fetchCacheStats().then((stats) => setCacheStats(stats));
  }, []);

  useEffect(() => {
    refreshCacheStats();
  }, [refreshCacheStats]);

  const handleClearCacheClick = async () => {
    if (isClearingCache) return;
    setIsClearingCache(true);
    setCacheFeedback(null);
    try {
      const res = await onFreeUpCache();
      const parts: string[] = [];
      if (res.freedBytes > 0) parts.push(formatBytesCompact(res.freedBytes));
      if (res.clearedGpuTiles > 0) parts.push(`${res.clearedGpuTiles} tiles`);
      if (res.removedServerFiles > 0)
        parts.push(`${res.removedServerFiles} files`);
      if (res.clearedStaleLocalKeys > 0)
        parts.push(`${res.clearedStaleLocalKeys} stale keys`);
      setCacheFeedback(
        parts.length > 0
          ? `Freed ${parts.join(' · ')}`
          : 'Cache already clean'
      );
      refreshCacheStats();
    } finally {
      setIsClearingCache(false);
    }
  };

  const maxTilt = 65;
  const is2D = camera.tilt <= 2;
  const is3D = camera.tilt > 2 && camera.tilt < 58;
  const normalizedHeading = Math.round(((camera.heading % 360) + 360) % 360);

  return (
    <div
      aria-label="Camera, map style, and view settings"
      className="w-full h-full overflow-y-auto atlas-scroll-smooth p-4 space-y-5"
    >
      {/* Section 1: View & Camera */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-[#6B21A8] dark:text-[#F0ABFC]">
            View
          </span>
          <span
            className="text-xs font-mono-tabular text-[#5B216E] dark:text-[#E9D5FF]"
            data-testid="tilt-readout"
          >
            {camera.tilt.toFixed(0)}°
          </span>
        </div>

        <div
          role="group"
          aria-label="Map view perspective"
          className="grid grid-cols-3 gap-1 p-1 vice-segmented-track rounded-xl"
        >
          <button
            type="button"
            data-testid="view-mode-2d"
            aria-pressed={is2D}
            onClick={() => onChangeCamera({ tilt: 0 })}
            className={`min-h-8 px-2 py-1 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
              is2D
                ? 'vice-cta-primary'
                : 'text-[#3B0F4C] dark:text-[#FDF4FF] hover:text-[#BE185D] dark:hover:text-white'
            }`}
          >
            2D Flat
          </button>
          <button
            type="button"
            data-testid="view-mode-3d"
            aria-pressed={is3D}
            onClick={() => onChangeCamera({ tilt: 45 })}
            className={`min-h-8 px-2 py-1 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
              is3D
                ? 'vice-cta-primary'
                : 'text-[#3B0F4C] dark:text-[#FDF4FF] hover:text-[#BE185D] dark:hover:text-white'
            }`}
          >
            3D Depth
          </button>
          <button
            type="button"
            data-testid="view-mode-skyline"
            aria-pressed={!is2D && !is3D}
            onClick={onFocus3DSkyline}
            className={`min-h-8 px-2 py-1 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
              !is2D && !is3D
                ? 'vice-cta-primary'
                : 'text-[#3B0F4C] dark:text-[#FDF4FF] hover:text-[#BE185D] dark:hover:text-white'
            }`}
          >
            Skyline
          </button>
        </div>

        <input
          id="ifruit-tilt-slider"
          aria-label="Camera tilt angle"
          type="range"
          min={0}
          max={maxTilt}
          step={1}
          value={Math.min(camera.tilt, maxTilt)}
          onChange={(e) => onChangeCamera({ tilt: Number(e.target.value) })}
          className="w-full accent-[#BE185D] dark:accent-[#EC4899] cursor-pointer"
        />

        <div className="flex items-center justify-between gap-2 pt-0.5">
          <div className="inline-flex items-center gap-1 p-0.5 rounded-xl vice-segmented-track">
            <button
              type="button"
              onClick={() =>
                onChangeCamera({ zoom: Math.max(11.0, camera.zoom - 1) })
              }
              aria-label="Zoom out"
              className="w-8 h-8 flex items-center justify-center rounded-lg text-slate-700 dark:text-slate-200 hover:bg-slate-900/6 dark:hover:bg-white/10 cursor-pointer"
            >
              <Minus className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
            <span className="px-2 text-xs font-mono-tabular text-slate-700 dark:text-slate-200">
              Z{camera.zoom.toFixed(1)}
            </span>
            <button
              type="button"
              onClick={() =>
                onChangeCamera({ zoom: Math.min(19.5, camera.zoom + 1) })
              }
              aria-label="Zoom in"
              className="w-8 h-8 flex items-center justify-center rounded-lg text-slate-700 dark:text-slate-200 hover:bg-slate-900/6 dark:hover:bg-white/10 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>

          <button
            type="button"
            onClick={() => onChangeCamera({ heading: 0 })}
            aria-label="Reset north"
            className="min-h-8 px-2.5 py-1 rounded-xl text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-900/6 dark:hover:bg-white/10 inline-flex items-center gap-1.5 cursor-pointer transition-colors"
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            <span>North</span>
          </button>
        </div>
      </section>

      {/* Section 2: Map Style & Markers */}
      <section className="space-y-3 pt-4 border-t border-[#A21CAF]/14 dark:border-[#F472B6]/16">
        <span className="block text-[11px] font-semibold uppercase tracking-wider text-[#86198F] dark:text-[#F0ABFC]">
          Map Style
        </span>

        <div
          role="group"
          aria-label="Map tile style"
          className="grid grid-cols-2 gap-1 p-1 vice-segmented-track rounded-xl"
        >
          {GTADB_TILE_STYLE_OPTIONS.map((opt) => {
            const active = tileStyle === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => onChangeTileStyle(opt.id)}
                aria-pressed={active}
                data-testid={`tile-style-${opt.id}`}
                className={`min-h-8 px-1.5 py-1 text-[11px] font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                  active
                    ? 'vice-cta-primary'
                    : 'text-slate-700 dark:text-slate-200 hover:text-slate-950 dark:hover:text-white'
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>

        <div className="pt-1 space-y-2">
          <span className="block text-[11px] font-semibold uppercase tracking-wider text-[#6B21A8] dark:text-[#F0ABFC]">
            Markers
          </span>
          <div
            role="group"
            aria-label="POI marker display mode"
            className="grid grid-cols-3 gap-1 p-1 vice-segmented-track rounded-xl"
          >
            {MARKER_MODE_OPTIONS.map((opt) => {
              const active = markerMode === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onChangeMarkerMode(opt.id)}
                  aria-pressed={active}
                  data-testid={`settings-marker-mode-${opt.id}`}
                  className={`min-h-8 px-1.5 py-1 text-[11px] font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                    active
                      ? 'vice-cta-primary'
                      : 'text-[#3B0F4C] dark:text-[#FDF4FF] hover:text-[#BE185D] dark:hover:text-white'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
          <p className="text-[11px] text-[#5B216E] dark:text-[#E9D5FF] leading-relaxed">
            {MARKER_MODE_OPTIONS.find((m) => m.id === markerMode)?.hint}
          </p>
        </div>

        <div className="pt-1 space-y-0.5">
          <MinimalSwitchRow
            label="Comic Book Style"
            icon={<Sparkles className="w-4 h-4" aria-hidden="true" />}
            checked={terrainFilters.comicBookStyle === true}
            onToggle={onToggleComicBookStyle}
            testId="settings-comic-book-style-btn"
          />
          <MinimalSwitchRow
            label="3D Buildings"
            icon={<Box className="w-4 h-4" aria-hidden="true" />}
            checked={terrainFilters.show3DWireframes}
            onToggle={onToggle3DWireframes}
            testId="settings-3d-wireframes-btn"
          />
          <MinimalSwitchRow
            label="Terrain Depth"
            icon={<Mountain className="w-4 h-4" aria-hidden="true" />}
            checked={terrainFilters.showElevationRelief}
            onToggle={onToggleElevationRelief}
            testId="settings-elevation-relief-btn"
          />
          <MinimalSwitchRow
            label="Clean Focus"
            icon={<Focus className="w-4 h-4" aria-hidden="true" />}
            checked={focusClarityMode}
            onToggle={onToggleFocusClarityMode}
            testId="settings-focus-clarity-btn"
          />
          <MinimalSwitchRow
            label="Districts"
            icon={<Layers className="w-4 h-4" aria-hidden="true" />}
            checked={showDistrictZones}
            onToggle={onToggleDistrictZones}
          />
        </div>

        {/* Dedicated Pop-Out Menu Docking Setting */}
        <div className="pt-3 border-t border-[#A21CAF]/14 dark:border-[#F472B6]/16 space-y-2">
          <span className="block text-[11px] font-semibold uppercase tracking-wider text-[#86198F] dark:text-[#F0ABFC]">
            Menu Dock
          </span>
          <div
            role="group"
            aria-label="Pop-out menu dock mode"
            className="grid grid-cols-3 gap-1 p-1 vice-segmented-track rounded-xl"
          >
            {POPOUT_DOCK_OPTIONS.map((opt) => {
              const active = popoutDockMode === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onChangePopoutDockMode(opt.id)}
                  aria-pressed={active}
                  data-testid={`settings-dock-mode-${opt.id}`}
                  className={`min-h-8 px-1.5 py-1 text-[11px] font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                    active
                      ? 'vice-cta-primary'
                      : 'text-slate-700 dark:text-slate-200 hover:text-slate-950 dark:hover:text-white'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
          <p className="text-[11px] text-[#5B216E] dark:text-[#E9D5FF] leading-relaxed">
            {POPOUT_DOCK_OPTIONS.find((d) => d.id === popoutDockMode)?.hint}
          </p>

          {popoutDockMode === 'corner-radial' && (
            <div
              role="group"
              aria-label="Action wheel corner placement"
              className="grid grid-cols-2 gap-1 p-1 vice-segmented-track rounded-xl"
            >
              {WHEEL_CORNER_OPTIONS.map((opt) => {
                const active = wheelCorner === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => onChangeWheelCorner(opt.id)}
                    aria-pressed={active}
                    data-testid={`wheel-corner-${opt.id}`}
                    className={`min-h-8 px-2 py-1 text-[11px] font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                      active
                        ? 'vice-cta-primary'
                        : 'text-slate-700 dark:text-slate-200 hover:text-slate-950 dark:hover:text-white'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {/* Section 2.5: Internal Map & POI Recalibration */}
      <RecalibrationPanel
        tileStyle={tileStyle}
        calibration={mapCalibration}
        report={recalibrationReport}
        syncSummary={syncSummary}
        isSyncing={isSyncing}
        onChangeCalibration={onChangeMapCalibration}
        onRerunAutoSnap={onRerunAutoSnap}
        onResyncAll={onResyncAll}
        onResetCurrentStyle={onResetCurrentStyleCalibration}
      />

      {/* Section 2.75: Storage & Free Up Cache */}
      <section
        aria-label="Storage and cache management"
        className="pt-3 border-t border-[#A21CAF]/14 dark:border-[#F472B6]/16 space-y-2.5"
      >
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#86198F] dark:text-[#F0ABFC]">
            <HardDrive className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>Map Cache</span>
          </span>
          <span
            data-testid="settings-cache-size-readout"
            className="text-[11px] font-mono-tabular text-[#5B216E] dark:text-[#E9D5FF]"
          >
            {cacheStats
              ? `${formatBytesCompact(cacheStats.totalReclaimableBytes)} reclaimable`
              : 'Checking…'}
          </span>
        </div>

        <button
          type="button"
          onClick={handleClearCacheClick}
          disabled={isClearingCache}
          data-testid="settings-free-cache-btn"
          className="w-full min-h-10 px-3 py-2 rounded-xl border border-[#A21CAF]/22 dark:border-[#F472B6]/26 bg-[#BE185D]/6 dark:bg-[#F472B6]/10 hover:bg-[#BE185D]/12 dark:hover:bg-[#F472B6]/18 text-xs font-semibold text-[#3B0F4C] dark:text-[#FDF4FF] inline-flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer transition-colors disabled:opacity-60"
        >
          <Trash2 className="w-3.5 h-3.5 shrink-0 text-[#BE185D] dark:text-[#F472B6]" aria-hidden="true" />
          <span>{isClearingCache ? 'Freeing Cache…' : 'Free Up Cache'}</span>
        </button>

        {cacheFeedback ? (
          <p
            data-testid="settings-cache-feedback"
            className="text-[11px] font-medium text-[#9D174D] dark:text-[#F9A8D4]"
          >
            {cacheFeedback}
          </p>
        ) : (
          <p className="text-[11px] text-[#5B216E] dark:text-[#E9D5FF] leading-relaxed">
            Clears temporary tile, photo, GPU &amp; stale caches. Keeps saved places, checklist &amp; guides safe.
          </p>
        )}

        {onOpenDiagnostics && (
          <button
            type="button"
            onClick={onOpenDiagnostics}
            data-testid="settings-open-diagnostics-btn"
            className="w-full min-h-9 px-3 py-2 rounded-xl border border-[#A21CAF]/24 dark:border-[#F472B6]/28 bg-white/80 dark:bg-[#2F1547]/80 hover:bg-[#FCE7F3] dark:hover:bg-[#431E63] text-xs font-semibold text-[#3B0F4C] dark:text-[#FDF4FF] inline-flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer transition-colors"
          >
            <ShieldCheck
              className="w-3.5 h-3.5 shrink-0 text-[#BE185D] dark:text-[#F472B6]"
              aria-hidden="true"
            />
            <span>System Health, Contrast QA &amp; Issue Report</span>
          </button>
        )}
      </section>

      {/* Section 3: Collapsible More Options */}
      <section className="pt-3 border-t border-[#A21CAF]/14 dark:border-[#F472B6]/16">
        <button
          type="button"
          onClick={() => setMoreOpen((v) => !v)}
          aria-expanded={moreOpen}
          data-testid="camera-more-options-toggle"
          className="w-full min-h-9 px-2 py-1.5 rounded-xl flex items-center justify-between text-xs font-semibold text-[#5B216E] dark:text-[#F5D0FE] hover:text-[#3B0F4C] dark:hover:text-white hover:bg-[#BE185D]/8 dark:hover:bg-[#F472B6]/12 transition-colors cursor-pointer"
        >
          <span>More options</span>
          {moreOpen ? (
            <ChevronUp className="w-4 h-4" aria-hidden="true" />
          ) : (
            <ChevronDown className="w-4 h-4" aria-hidden="true" />
          )}
        </button>

        {moreOpen && (
          <div className="pt-3 space-y-4">
            {/* Compass Heading */}
            <div className="space-y-1.5 px-1">
              <div className="flex items-center justify-between text-xs">
                <label
                  htmlFor="ifruit-heading-slider"
                  className="text-[#5B216E] dark:text-[#E9D5FF] inline-flex items-center gap-1.5"
                >
                  <Compass className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Compass</span>
                </label>
                <span
                  className="font-mono-tabular text-[#3B0F4C] dark:text-[#FDF4FF]"
                  data-testid="heading-readout"
                >
                  {normalizedHeading}°
                </span>
              </div>
              <input
                id="ifruit-heading-slider"
                type="range"
                min={0}
                max={359}
                step={1}
                value={normalizedHeading}
                onChange={(e) =>
                  onChangeCamera({ heading: Number(e.target.value) })
                }
                className="w-full accent-[#BE185D] dark:accent-[#EC4899] cursor-pointer"
              />
            </div>

            {/* Detail Surface Toggles */}
            <div className="space-y-0.5">
              <MinimalSwitchRow
                label="Sun Relief"
                icon={<Mountain className="w-4 h-4" aria-hidden="true" />}
                checked={terrainFilters.ultraRealisticLand}
                onToggle={onToggleUltraLand}
                testId="settings-ultra-land-btn"
              />
              <MinimalSwitchRow
                label="Water & Rivers"
                icon={<Waves className="w-4 h-4" aria-hidden="true" />}
                checked={terrainFilters.ultraRealisticWater}
                onToggle={onToggleUltraWater}
                testId="settings-ultra-water-btn"
              />
            </div>

            {onOpenTutorial && (
              <button
                type="button"
                onClick={onOpenTutorial}
                data-testid="settings-open-tutorial-btn"
                className="w-full min-h-9 px-3 py-1.5 text-xs font-medium rounded-xl border border-[#A21CAF]/22 dark:border-[#F472B6]/26 text-[#4A1259] dark:text-[#FDF2F8] hover:bg-[#BE185D]/10 dark:hover:bg-[#F472B6]/16 inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors"
              >
                <HelpCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Quick Setup Guide</span>
              </button>
            )}
          </div>
        )}
      </section>
    </div>
  );
});
