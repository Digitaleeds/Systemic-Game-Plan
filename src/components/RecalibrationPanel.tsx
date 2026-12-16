import React, { useState } from 'react';
import {
  Building2,
  ChevronDown,
  ChevronUp,
  Crosshair,
  Grid2x2,
  Layers,
  MapPin,
  Mountain,
  RefreshCw,
  RotateCcw,
  Route,
  Sliders,
} from 'lucide-react';
import type {
  CalibrationLayerId,
  CalibrationTargetId,
  GtadbTileStyle,
  MapCalibrationConfig,
  PoiSnapRules,
  RecalibrationReport,
  RecurringSyncSummary,
} from '../types/map';
import {
  createDefaultStyleCalibrationProfile,
  hasCustomOffsetsForStyle,
} from '../utils/mapRecalibration';

interface RecalibrationPanelProps {
  tileStyle: GtadbTileStyle;
  calibration: MapCalibrationConfig;
  report: RecalibrationReport;
  syncSummary?: RecurringSyncSummary;
  isSyncing?: boolean;
  onChangeCalibration: (
    updater: (prev: MapCalibrationConfig) => MapCalibrationConfig
  ) => void;
  onRerunAutoSnap: () => void;
  onResyncAll?: () => void;
  onResetCurrentStyle: () => void;
}

const TARGET_OPTIONS: Array<{ id: CalibrationTargetId; label: string }> = [
  { id: 'all', label: 'All Linked' },
  { id: 'pois', label: 'POIs' },
  { id: 'wireframes', label: '3D Bldgs' },
  { id: 'roads', label: 'Roads' },
  { id: 'districts', label: 'Districts' },
  { id: 'elevation', label: 'Elevation' },
  { id: 'minimap', label: 'Minimap' },
];

interface RuleSwitchProps {
  label: string;
  icon: React.ReactNode;
  checked: boolean;
  onToggle: () => void;
  testId: string;
}

function RuleSwitch({
  label,
  icon,
  checked,
  onToggle,
  testId,
}: RuleSwitchProps) {
  return (
    <button
      type="button"
      onClick={onToggle}
      role="switch"
      aria-checked={checked}
      data-testid={testId}
      className="w-full min-h-9 px-2 py-1 rounded-xl flex items-center justify-between gap-2 text-left text-[11px] font-medium text-[#3B0F4C] dark:text-[#FDF4FF] hover:bg-[#BE185D]/8 dark:hover:bg-[#F472B6]/12 transition-colors cursor-pointer"
    >
      <span className="inline-flex items-center gap-2 min-w-0">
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

function formatSignedMeters(val: number): string {
  const rounded = Number(val.toFixed(1));
  if (Math.abs(rounded) < 0.05) return '0.0 m';
  return `${rounded > 0 ? '+' : ''}${rounded.toFixed(1)} m`;
}

export const RecalibrationPanel = React.memo(function RecalibrationPanel({
  tileStyle,
  calibration,
  report,
  syncSummary,
  isSyncing = false,
  onChangeCalibration,
  onRerunAutoSnap,
  onResyncAll,
  onResetCurrentStyle,
}: RecalibrationPanelProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [target, setTarget] = useState<CalibrationTargetId>('all');
  const [justReran, setJustReran] = useState(false);

  const styleProfile =
    calibration.byTileStyle[tileStyle] ??
    createDefaultStyleCalibrationProfile();

  const currentDx =
    target === 'all' ? styleProfile.global.dx : styleProfile.layers[target].dx;
  const currentDy =
    target === 'all' ? styleProfile.global.dy : styleProfile.layers[target].dy;
  const currentScale = styleProfile.global.scale;
  const currentElevOffset = styleProfile.global.elevationOffset;
  const currentElevScale = styleProfile.global.elevationScale;

  const hasCustom = hasCustomOffsetsForStyle(calibration, tileStyle);

  const patchTargetOffset = (axis: 'dx' | 'dy', nextValue: number) => {
    const min = target === 'all' ? -400 : -250;
    const max = target === 'all' ? 400 : 250;
    const clamped = Math.max(min, Math.min(max, Number(nextValue.toFixed(1))));

    onChangeCalibration((prev) => {
      const curStyle =
        prev.byTileStyle[tileStyle] ?? createDefaultStyleCalibrationProfile();
      if (target === 'all') {
        return {
          ...prev,
          enabled: true,
          byTileStyle: {
            ...prev.byTileStyle,
            [tileStyle]: {
              ...curStyle,
              global: {
                ...curStyle.global,
                [axis]: clamped,
              },
            },
          },
        };
      }
      const layerId = target as CalibrationLayerId;
      return {
        ...prev,
        enabled: true,
        byTileStyle: {
          ...prev.byTileStyle,
          [tileStyle]: {
            ...curStyle,
            layers: {
              ...curStyle.layers,
              [layerId]: {
                ...curStyle.layers[layerId],
                [axis]: clamped,
              },
            },
          },
        },
      };
    });
  };

  const patchGlobalField = (
    field: 'scale' | 'elevationOffset' | 'elevationScale',
    nextValue: number
  ) => {
    onChangeCalibration((prev) => {
      const curStyle =
        prev.byTileStyle[tileStyle] ?? createDefaultStyleCalibrationProfile();
      return {
        ...prev,
        enabled: true,
        byTileStyle: {
          ...prev.byTileStyle,
          [tileStyle]: {
            ...curStyle,
            global: {
              ...curStyle.global,
              [field]: nextValue,
            },
          },
        },
      };
    });
  };

  const toggleSnapRule = (key: keyof PoiSnapRules) => {
    onChangeCalibration((prev) => ({
      ...prev,
      enabled: true,
      snapRules: {
        ...prev.snapRules,
        [key]: !prev.snapRules[key],
      },
    }));
  };

  const handleRerunClick = () => {
    onRerunAutoSnap();
    setJustReran(true);
    window.setTimeout(() => setJustReran(false), 1200);
  };

  const summaryParts: string[] = [];
  if (report.roadSnapped > 0) summaryParts.push(`${report.roadSnapped} road`);
  if (report.buildingSnapped > 0)
    summaryParts.push(`${report.buildingSnapped} bldg`);
  if (report.terrainCorrected + report.shorelineSnapped > 0) {
    summaryParts.push(
      `${report.terrainCorrected + report.shorelineSnapped} terrain`
    );
  }
  if (report.averageShiftMeters > 0) {
    summaryParts.push(`Δ ${report.averageShiftMeters.toFixed(0)}m`);
  }
  const syncTimeLabel = (() => {
    const rawTs = syncSummary?.lastSyncedAt || report.calibratedAt;
    const d = new Date(rawTs);
    if (Number.isNaN(d.getTime())) return 'Live';
    return d.toLocaleTimeString([], {
      hour: 'numeric',
      minute: '2-digit',
    });
  })();

  const summaryLine = syncSummary
    ? `Synced ${syncSummary.syncedPoisCount} POIs · ${syncSummary.syncedMissionsCount} missions · ${syncTimeLabel}`
    : summaryParts.length > 0
      ? summaryParts.join(' · ')
      : report.datasetsReady.elevation ||
          report.datasetsReady.roads ||
          report.datasetsReady.wireframes
        ? `${report.totalPois} POIs aligned`
        : 'Waiting for terrain & road data';

  return (
    <section
      aria-label="Map and POI internal recalibration"
      className="pt-3 border-t border-[#A21CAF]/14 dark:border-[#F472B6]/16 space-y-2.5"
    >
      <button
        type="button"
        onClick={() => setIsOpen((v) => !v)}
        aria-expanded={isOpen}
        data-testid="settings-recalibration-toggle"
        className="w-full min-h-10 px-2 py-1.5 rounded-xl flex items-center justify-between gap-2 text-left hover:bg-[#BE185D]/8 dark:hover:bg-[#F472B6]/12 transition-colors cursor-pointer"
      >
        <span className="min-w-0">
          <span className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#86198F] dark:text-[#F0ABFC]">
            <Crosshair className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>Recalibration &amp; Sync</span>
            {hasCustom && (
              <span className="text-[10px] font-normal normal-case text-[#9D174D] dark:text-[#F9A8D4]">
                (Custom)
              </span>
            )}
          </span>
          <span
            data-testid="recalibration-summary-caption"
            className="block mt-0.5 text-[11px] font-mono-tabular text-[#6B21A8]/80 dark:text-[#E9D5FF]/75 truncate"
          >
            {summaryLine}
          </span>
        </span>
        {isOpen ? (
          <ChevronUp
            className="w-4 h-4 text-[#7E22CE] dark:text-[#F472B6] shrink-0"
            aria-hidden="true"
          />
        ) : (
          <ChevronDown
            className="w-4 h-4 text-[#7E22CE] dark:text-[#F472B6] shrink-0"
            aria-hidden="true"
          />
        )}
      </button>

      {isOpen && (
        <div
          data-testid="recalibration-controls-panel"
          className="space-y-3.5 pt-1"
        >
          {/* Target Layer Selector */}
          <div className="space-y-1.5">
            <span className="block text-[10px] font-semibold uppercase tracking-wider text-[#6B21A8]/80 dark:text-[#E9D5FF]/75">
              Target Layer
            </span>
            <div
              role="group"
              aria-label="Calibration target layer"
              className="grid grid-cols-3 gap-1 p-1 vice-segmented-track rounded-xl"
            >
              {TARGET_OPTIONS.map((opt) => {
                const active = target === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    data-testid={`recal-target-${opt.id}`}
                    aria-pressed={active}
                    onClick={() => setTarget(opt.id)}
                    className={`min-h-8 px-1.5 py-1 text-[10px] font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                      active
                        ? 'vice-cta-primary'
                        : 'text-[#4A1259] dark:text-[#F5D0FE] hover:text-[#2A0938] dark:hover:text-white'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* East / West (X) Offset */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-[11px]">
              <label
                htmlFor="recal-offset-x"
                className="font-medium text-[#4A1259] dark:text-[#F5D0FE]"
              >
                East / West (X)
              </label>
              <span
                data-testid="recal-offset-x-readout"
                className="font-mono-tabular font-semibold text-[#3B0F4C] dark:text-[#FDF4FF]"
              >
                {formatSignedMeters(currentDx)}
              </span>
            </div>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => patchTargetOffset('dx', currentDx - 10)}
                aria-label="Shift west 10 meters"
                className="min-w-8 min-h-8 px-1.5 rounded-lg text-[10px] font-mono-tabular font-semibold vice-segmented-track text-[#4A1259] dark:text-[#F5D0FE] hover:bg-[#BE185D]/14 dark:hover:bg-[#F472B6]/18 cursor-pointer"
              >
                -10
              </button>
              <button
                type="button"
                onClick={() => patchTargetOffset('dx', currentDx - 1)}
                aria-label="Shift west 1 meter"
                className="min-w-7 min-h-8 px-1 rounded-lg text-[10px] font-mono-tabular font-semibold vice-segmented-track text-[#4A1259] dark:text-[#F5D0FE] hover:bg-[#BE185D]/14 dark:hover:bg-[#F472B6]/18 cursor-pointer"
              >
                -1
              </button>
              <input
                id="recal-offset-x"
                type="range"
                min={target === 'all' ? -250 : -150}
                max={target === 'all' ? 250 : 150}
                step={0.5}
                value={currentDx}
                onChange={(e) => patchTargetOffset('dx', Number(e.target.value))}
                className="flex-1 min-w-0 accent-[#BE185D] dark:accent-[#EC4899] cursor-pointer"
              />
              <button
                type="button"
                onClick={() => patchTargetOffset('dx', currentDx + 1)}
                aria-label="Shift east 1 meter"
                className="min-w-7 min-h-8 px-1 rounded-lg text-[10px] font-mono-tabular font-semibold vice-segmented-track text-[#4A1259] dark:text-[#F5D0FE] hover:bg-[#BE185D]/14 dark:hover:bg-[#F472B6]/18 cursor-pointer"
              >
                +1
              </button>
              <button
                type="button"
                onClick={() => patchTargetOffset('dx', currentDx + 10)}
                aria-label="Shift east 10 meters"
                className="min-w-8 min-h-8 px-1.5 rounded-lg text-[10px] font-mono-tabular font-semibold vice-segmented-track text-[#4A1259] dark:text-[#F5D0FE] hover:bg-[#BE185D]/14 dark:hover:bg-[#F472B6]/18 cursor-pointer"
              >
                +10
              </button>
            </div>
          </div>

          {/* North / South (Y) Offset */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-[11px]">
              <label
                htmlFor="recal-offset-y"
                className="font-medium text-[#4A1259] dark:text-[#F5D0FE]"
              >
                North / South (Y)
              </label>
              <span
                data-testid="recal-offset-y-readout"
                className="font-mono-tabular font-semibold text-[#3B0F4C] dark:text-[#FDF4FF]"
              >
                {formatSignedMeters(currentDy)}
              </span>
            </div>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => patchTargetOffset('dy', currentDy - 10)}
                aria-label="Shift south 10 meters"
                className="min-w-8 min-h-8 px-1.5 rounded-lg text-[10px] font-mono-tabular font-semibold vice-segmented-track text-[#4A1259] dark:text-[#F5D0FE] hover:bg-[#BE185D]/14 dark:hover:bg-[#F472B6]/18 cursor-pointer"
              >
                -10
              </button>
              <button
                type="button"
                onClick={() => patchTargetOffset('dy', currentDy - 1)}
                aria-label="Shift south 1 meter"
                className="min-w-7 min-h-8 px-1 rounded-lg text-[10px] font-mono-tabular font-semibold vice-segmented-track text-[#4A1259] dark:text-[#F5D0FE] hover:bg-[#BE185D]/14 dark:hover:bg-[#F472B6]/18 cursor-pointer"
              >
                -1
              </button>
              <input
                id="recal-offset-y"
                type="range"
                min={target === 'all' ? -250 : -150}
                max={target === 'all' ? 250 : 150}
                step={0.5}
                value={currentDy}
                onChange={(e) => patchTargetOffset('dy', Number(e.target.value))}
                className="flex-1 min-w-0 accent-[#BE185D] dark:accent-[#EC4899] cursor-pointer"
              />
              <button
                type="button"
                onClick={() => patchTargetOffset('dy', currentDy + 1)}
                aria-label="Shift north 1 meter"
                className="min-w-7 min-h-8 px-1 rounded-lg text-[10px] font-mono-tabular font-semibold vice-segmented-track text-[#4A1259] dark:text-[#F5D0FE] hover:bg-[#BE185D]/14 dark:hover:bg-[#F472B6]/18 cursor-pointer"
              >
                +1
              </button>
              <button
                type="button"
                onClick={() => patchTargetOffset('dy', currentDy + 10)}
                aria-label="Shift north 10 meters"
                className="min-w-8 min-h-8 px-1.5 rounded-lg text-[10px] font-mono-tabular font-semibold vice-segmented-track text-[#4A1259] dark:text-[#F5D0FE] hover:bg-[#BE185D]/14 dark:hover:bg-[#F472B6]/18 cursor-pointer"
              >
                +10
              </button>
            </div>
          </div>

          {/* Uniform Scale & Elevation Z controls (shown for All Linked or Elevation) */}
          {(target === 'all' || target === 'elevation') && (
            <div className="space-y-2.5 pt-1">
              {target === 'all' && (
                <div className="space-y-1">
                  <div className="flex items-center justify-between text-[11px]">
                    <label
                      htmlFor="recal-scale-slider"
                      className="font-medium text-[#4A1259] dark:text-[#F5D0FE]"
                    >
                      Uniform Scale
                    </label>
                    <span className="font-mono-tabular font-semibold text-[#3B0F4C] dark:text-[#FDF4FF]">
                      {currentScale.toFixed(4)}×
                    </span>
                  </div>
                  <input
                    id="recal-scale-slider"
                    type="range"
                    min={0.96}
                    max={1.04}
                    step={0.0005}
                    value={currentScale}
                    onChange={(e) =>
                      patchGlobalField('scale', Number(e.target.value))
                    }
                    className="w-full accent-[#BE185D] dark:accent-[#EC4899] cursor-pointer"
                  />
                </div>
              )}

              <div className="space-y-1">
                <div className="flex items-center justify-between text-[11px]">
                  <label
                    htmlFor="recal-elev-offset"
                    className="font-medium text-[#4A1259] dark:text-[#F5D0FE]"
                  >
                    3D Elevation Z-Offset
                  </label>
                  <span className="font-mono-tabular font-semibold text-[#3B0F4C] dark:text-[#FDF4FF]">
                    {formatSignedMeters(currentElevOffset)}
                  </span>
                </div>
                <input
                  id="recal-elev-offset"
                  type="range"
                  min={-40}
                  max={40}
                  step={0.5}
                  value={currentElevOffset}
                  onChange={(e) =>
                    patchGlobalField('elevationOffset', Number(e.target.value))
                  }
                  className="w-full accent-[#BE185D] dark:accent-[#EC4899] cursor-pointer"
                />
              </div>

              <div className="space-y-1">
                <div className="flex items-center justify-between text-[11px]">
                  <label
                    htmlFor="recal-elev-scale"
                    className="font-medium text-[#4A1259] dark:text-[#F5D0FE]"
                  >
                    3D Height Scale
                  </label>
                  <span className="font-mono-tabular font-semibold text-[#3B0F4C] dark:text-[#FDF4FF]">
                    {currentElevScale.toFixed(2)}×
                  </span>
                </div>
                <input
                  id="recal-elev-scale"
                  type="range"
                  min={0.5}
                  max={2.0}
                  step={0.05}
                  value={currentElevScale}
                  onChange={(e) =>
                    patchGlobalField('elevationScale', Number(e.target.value))
                  }
                  className="w-full accent-[#BE185D] dark:accent-[#EC4899] cursor-pointer"
                />
              </div>
            </div>
          )}

          {/* Auto-Snap Grounding Rules */}
          <div className="pt-2 border-t border-[#A21CAF]/12 dark:border-[#F472B6]/14 space-y-0.5">
            <span className="block px-1 pb-1 text-[10px] font-semibold uppercase tracking-wider text-[#6B21A8]/80 dark:text-[#E9D5FF]/75">
              POI Auto-Snap Rules
            </span>
            <RuleSwitch
              label="Terrain Land & Water Mask"
              icon={<Mountain className="w-3.5 h-3.5" aria-hidden="true" />}
              checked={calibration.snapRules.terrainMask}
              onToggle={() => toggleSnapRule('terrainMask')}
              testId="recal-rule-terrain"
            />
            <RuleSwitch
              label="Snap Road & Vehicle POIs"
              icon={<Route className="w-3.5 h-3.5" aria-hidden="true" />}
              checked={calibration.snapRules.roadSnapping}
              onToggle={() => toggleSnapRule('roadSnapping')}
              testId="recal-rule-roads"
            />
            <RuleSwitch
              label="Snap Venues to 3D Buildings"
              icon={<Building2 className="w-3.5 h-3.5" aria-hidden="true" />}
              checked={calibration.snapRules.buildingSnapping}
              onToggle={() => toggleSnapRule('buildingSnapping')}
              testId="recal-rule-buildings"
            />
            <RuleSwitch
              label="De-overlap Dense Clusters"
              icon={<MapPin className="w-3.5 h-3.5" aria-hidden="true" />}
              checked={calibration.snapRules.clusterSeparation}
              onToggle={() => toggleSnapRule('clusterSeparation')}
              testId="recal-rule-deoverlap"
            />
            <RuleSwitch
              label="3D Elevation Z-Grounding"
              icon={<Layers className="w-3.5 h-3.5" aria-hidden="true" />}
              checked={calibration.snapRules.elevationGrounding}
              onToggle={() => toggleSnapRule('elevationGrounding')}
              testId="recal-rule-elev-z"
            />
            <RuleSwitch
              label="Alignment Grid & Crosshair"
              icon={<Grid2x2 className="w-3.5 h-3.5" aria-hidden="true" />}
              checked={calibration.showAlignmentOverlay}
              onToggle={() =>
                onChangeCalibration((prev) => ({
                  ...prev,
                  showAlignmentOverlay: !prev.showAlignmentOverlay,
                }))
              }
              testId="recal-toggle-grid"
            />
          </div>

          {/* Recurring Sync Audit Summary */}
          {syncSummary && (
            <div
              data-testid="recalibration-sync-status"
              className="px-2.5 py-2 rounded-xl vice-subsurface text-[11px] font-mono-tabular text-[#4A1259] dark:text-[#F5E1FF] space-y-0.5"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-sans font-semibold text-[#86198F] dark:text-[#F0ABFC]">
                  Cycle #{syncSummary.cycleCount} · {syncSummary.dataSourceLabel}
                </span>
                <span>{syncTimeLabel}</span>
              </div>
              <div className="text-[10px] text-[#6B21A8]/85 dark:text-[#E9D5FF]/80">
                {syncSummary.verifiedLandmarksCount} verified · {summaryParts.length > 0 ? summaryParts.join(' · ') : `${report.totalPois} grounded`}
                {syncSummary.reconciledStopsCount > 0
                  ? ` · ${syncSummary.reconciledStopsCount} stops updated`
                  : ''}
              </div>
            </div>
          )}

          {/* Primary Actions */}
          <div className="flex items-center gap-1.5 pt-1">
            {onResyncAll && (
              <button
                type="button"
                onClick={onResyncAll}
                disabled={isSyncing}
                data-testid="recal-resync-all-btn"
                className="flex-1 min-h-9 px-2.5 py-1.5 rounded-xl vice-cta-primary text-[11px] font-semibold inline-flex items-center justify-center gap-1 whitespace-nowrap shrink-0 cursor-pointer transition-transform active:scale-[0.98] disabled:opacity-65"
              >
                <RefreshCw
                  className={`w-3.5 h-3.5 shrink-0 ${isSyncing ? 'animate-spin' : ''}`}
                  aria-hidden="true"
                />
                <span>{isSyncing ? 'Syncing…' : 'Resync All'}</span>
              </button>
            )}
            <button
              type="button"
              onClick={handleRerunClick}
              data-testid="recal-rerun-btn"
              className={`min-h-9 px-2.5 py-1.5 rounded-xl text-[11px] font-semibold inline-flex items-center justify-center gap-1 whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                onResyncAll
                  ? 'border border-[#A21CAF]/22 dark:border-[#F472B6]/26 text-[#4A1259] dark:text-[#FDF2F8] hover:bg-[#BE185D]/10 dark:hover:bg-[#F472B6]/16'
                  : 'flex-1 vice-cta-primary'
              }`}
            >
              <RefreshCw
                className={`w-3.5 h-3.5 shrink-0 ${justReran ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
              <span>{justReran ? 'Snapped' : 'Re-snap'}</span>
            </button>
            <button
              type="button"
              onClick={onResetCurrentStyle}
              data-testid="recal-reset-btn"
              title="Reset manual offsets for the active map style"
              className="min-h-9 px-2.5 py-1.5 rounded-xl border border-[#A21CAF]/22 dark:border-[#F472B6]/26 text-[11px] font-semibold text-[#4A1259] dark:text-[#FDF2F8] hover:bg-[#BE185D]/10 dark:hover:bg-[#F472B6]/16 inline-flex items-center justify-center gap-1 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Reset</span>
            </button>
          </div>

          <p className="text-[10px] text-[#6B21A8]/75 dark:text-[#E9D5FF]/65 leading-relaxed flex items-center gap-1.5">
            <Sliders className="w-3 h-3 shrink-0" aria-hidden="true" />
            <span>
              Auto-resyncs POIs, routes &amp; guide every 3 min; custom pins stay locked.
            </span>
          </p>
        </div>
      )}
    </section>
  );
});
