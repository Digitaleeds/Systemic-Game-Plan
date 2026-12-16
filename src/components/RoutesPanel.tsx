import { useMemo, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  AlertCircle,
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  BookmarkPlus,
  Car,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Crosshair,
  Download,
  FolderOpen,
  MapPin,
  Mountain,
  Navigation,
  Palmtree,
  Plus,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type {
  DistanceUnit,
  DurationMode,
  GtadbSection,
  ResolvedLocation,
  RouteProfile,
  RouteStop,
  RouteSummary,
  SavedRoutePreset,
  SavedRoutesExportDocument,
} from '../types/map';
import {
  GTADB_REGION_JUMPS,
  gtadbWorldToLegacyMapPoint,
} from '../utils/gtadbGeo';
import {
  evaluateGta6Scope,
  type ScopeRedirectSuggestion,
} from '../utils/gta6ScopeGuard';
import { formatDistance, formatDuration } from '../utils/mapLogic';
import {
  buildSavedRoutesExportDocument,
  buildSingleRouteExportFilename,
  countActiveStops,
  createSavedRoutePreset,
  parseSavedRoutesDocument,
} from '../utils/savedRoutesStorage';
import { ScopeRedirectBanner } from './ScopeRedirectBanner';

interface RoutesPanelProps {
  locations: ResolvedLocation[];
  sections: GtadbSection[];
  routeStops: Array<RouteStop | null>;
  onUpdateStop: (index: number, stop: RouteStop | null) => void;
  onAddStop: () => void;
  onRemoveStop: (index: number) => void;
  onReverseStops: () => void;
  onMoveStop: (index: number, direction: -1 | 1) => void;
  onSetSampleRoute: (stops: RouteStop[]) => void;
  pickingStopIndex: number | null;
  onTogglePickStopOnMap: (index: number) => void;
  routeProfile: RouteProfile;
  onChangeRouteProfile: (profile: RouteProfile) => void;
  durationMode: DurationMode;
  onChangeDurationMode: (mode: DurationMode) => void;
  distanceUnit: DistanceUnit;
  onChangeDistanceUnit: (unit: DistanceUnit) => void;
  routeSummary: RouteSummary | null;
  isRouting: boolean;
  routeError: string | null;
  onClearRoute: () => void;
  savedRoutes: SavedRoutePreset[];
  onSaveRoute: (name?: string) => SavedRoutePreset | null;
  onLoadSavedRoute: (preset: SavedRoutePreset) => void;
  onDeleteSavedRoute: (id: string) => void;
  onImportSavedRoutes: (routes: SavedRoutePreset[]) => void;
  onHighlightLocation?: (locationId: string | null) => void;
  onSelectScopeSuggestion?: (suggestion: ScopeRedirectSuggestion) => void;
}

interface StopAutocompleteFieldProps {
  index: number;
  letter: string;
  placeholder: string;
  selectedStop: RouteStop | null;
  locations: ResolvedLocation[];
  sections: GtadbSection[];
  canRemove: boolean;
  canMoveUp: boolean;
  canMoveDown: boolean;
  isPickingOnMap: boolean;
  onTogglePickOnMap: () => void;
  onSelectStop: (stop: RouteStop | null) => void;
  onMoveUp: () => void;
  onMoveDown: () => void;
  onRemoveStop: () => void;
  onHighlightLocation?: (locationId: string | null) => void;
  onSelectScopeSuggestion?: (suggestion: ScopeRedirectSuggestion) => void;
}

function StopAutocompleteField({
  index,
  letter,
  placeholder,
  selectedStop,
  locations,
  sections,
  canRemove,
  canMoveUp,
  canMoveDown,
  isPickingOnMap,
  onTogglePickOnMap,
  onSelectStop,
  onMoveUp,
  onMoveDown,
  onRemoveStop,
  onHighlightLocation,
  onSelectScopeSuggestion,
}: StopAutocompleteFieldProps) {
  const [query, setQuery] = useState('');
  const [focused, setFocused] = useState(false);

  const matches = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!focused) return [];
    const results: RouteStop[] = [];

    if (!q) {
      // Show canonical region hubs + top prominent landmarks when empty
      for (const loc of locations.slice(0, 8)) {
        results.push({
          id: loc.seed.id,
          label: loc.seed.gameLabel,
          subtitle: `${loc.seed.gameDistrict} · ${loc.seed.regionName}`,
          mapPoint: loc.mapPoint,
          worldPoint: loc.worldPoint,
        });
      }
      return results;
    }

    for (const sec of sections) {
      if (results.length >= 4) break;
      if (
        sec.name.toLowerCase().includes(q) ||
        sec.municipality.toLowerCase().includes(q) ||
        sec.county.toLowerCase().includes(q)
      ) {
        results.push({
          id: `sec-${sec.id}`,
          label: sec.name,
          subtitle: [sec.municipality, sec.county].filter(Boolean).join(', ') || 'Neighborhood',
          mapPoint: gtadbWorldToLegacyMapPoint(sec.center),
          worldPoint: sec.center,
        });
      }
    }

    for (const loc of locations) {
      if (results.length >= 12) break;
      if (
        loc.seed.gameLabel.toLowerCase().includes(q) ||
        loc.seed.gameDistrict.toLowerCase().includes(q) ||
        (loc.seed.categoryHint?.toLowerCase().includes(q) ?? false)
      ) {
        results.push({
          id: loc.seed.id,
          label: loc.seed.gameLabel,
          subtitle: `${loc.seed.gameDistrict} · ${loc.seed.regionName}`,
          mapPoint: loc.mapPoint,
          worldPoint: loc.worldPoint,
        });
      }
    }

    return results;
  }, [focused, locations, query, sections]);

  const stopScopeEval = useMemo(
    () =>
      evaluateGta6Scope(query, {
        surface: 'route-search',
        hasLocalDatasetMatch: matches.length > 0,
      }),
    [matches.length, query]
  );

  const badgeTone =
    index === 0
      ? 'bg-[#9333EA]'
      : 'bg-[#BE185D]';

  return (
    <div className="space-y-1.5 relative">
      <div className="flex items-center gap-1">
        <span
          className={`w-6 h-6 rounded-full ${badgeTone} text-white text-[11px] font-bold flex items-center justify-center shrink-0`}
          aria-hidden="true"
        >
          {letter}
        </span>

        <div
          className="relative flex-1 min-w-0"
          onBlur={(e) => {
            if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
              setFocused(false);
              onHighlightLocation?.(null);
            }
          }}
        >
          {selectedStop && !focused ? (
            <button
              type="button"
              onClick={() => {
                setQuery(selectedStop.label);
                setFocused(true);
              }}
              className="w-full min-h-9 px-2.5 py-1.5 text-left rounded-lg vice-input flex items-center justify-between gap-2 cursor-text"
            >
              <div className="min-w-0">
                <div className="text-xs font-semibold text-[#240B3D] dark:text-white truncate">
                  {selectedStop.label}
                </div>
                <div className="text-[10px] text-[#6B4380] dark:text-[#E8C5DB] truncate">
                  {selectedStop.subtitle}
                </div>
              </div>
              <span
                role="button"
                tabIndex={0}
                aria-label={`Clear stop ${letter}`}
                onClick={(e) => {
                  e.stopPropagation();
                  onSelectStop(null);
                  setQuery('');
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    e.stopPropagation();
                    onSelectStop(null);
                    setQuery('');
                  }
                }}
                className="p-1 rounded text-[#7C568F] dark:text-[#F0C8DE] hover:text-[#240B3D] dark:hover:text-white shrink-0"
              >
                <X className="w-3.5 h-3.5" aria-hidden="true" />
              </span>
            </button>
          ) : (
            <input
              type="text"
              value={query}
              onFocus={() => setFocused(true)}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={placeholder}
              aria-label={`Route stop ${letter}`}
              className="w-full min-h-9 px-2.5 py-1.5 text-xs rounded-lg vice-input"
            />
          )}

          {focused && !stopScopeEval.allowed && (
            <div className="absolute left-0 right-0 top-10 z-40">
              <ScopeRedirectBanner
                compact
                evaluation={stopScopeEval}
                testId={`route-stop-scope-redirect-${index}`}
                onClearQuery={() => setQuery('')}
                onSelectSuggestion={(sug) => {
                  if (sug.searchQuery) {
                    setQuery(sug.searchQuery);
                  } else {
                    setQuery('');
                    setFocused(false);
                  }
                  onSelectScopeSuggestion?.(sug);
                }}
              />
            </div>
          )}

          {focused && stopScopeEval.allowed && matches.length > 0 && (
            <ul
              role="listbox"
              aria-label={`Suggestions for stop ${letter}`}
              onPointerLeave={() => onHighlightLocation?.(null)}
              className="absolute left-0 right-0 top-10 z-40 bg-[#FFF9FC] dark:bg-[#2A1048] border border-[#C9349B]/30 dark:border-[#FFD5E4]/25 rounded-lg shadow-xl max-h-48 overflow-y-auto"
            >
              {matches.map((item) => (
                <li key={item.id}>
                  <button
                    type="button"
                    onPointerEnter={() => onHighlightLocation?.(item.id)}
                    onPointerLeave={() => onHighlightLocation?.(null)}
                    onFocus={() => onHighlightLocation?.(item.id)}
                    onBlur={() => onHighlightLocation?.(null)}
                    onMouseDown={(e) => {
                      e.preventDefault();
                      onHighlightLocation?.(null);
                      onSelectStop(item);
                      setQuery('');
                      setFocused(false);
                    }}
                    onClick={() => {
                      onHighlightLocation?.(null);
                      onSelectStop(item);
                      setQuery('');
                      setFocused(false);
                    }}
                    className="w-full text-left px-2.5 py-2 text-xs text-[#240B3D] dark:text-white hover:bg-[#C9349B]/10 dark:hover:bg-white/10 focus-visible:bg-[#C9349B]/12 dark:focus-visible:bg-white/14 focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-[#C9349B] dark:focus-visible:outline-[#FFB458] flex items-start gap-2 border-b last:border-b-0 border-[#C9349B]/12 dark:border-white/10 cursor-pointer"
                  >
                    <MapPin
                      className="w-3.5 h-3.5 mt-0.5 shrink-0 text-[#C9349B] dark:text-[#FFB458]"
                      aria-hidden="true"
                    />
                    <div className="min-w-0">
                      <div className="font-medium truncate">{item.label}</div>
                      <div className="text-[10px] text-[#6B4380] dark:text-[#E8C5DB] truncate">
                        {item.subtitle}
                      </div>
                    </div>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="flex flex-col gap-0.5 shrink-0">
          <button
            type="button"
            onClick={onMoveUp}
            disabled={!canMoveUp}
            title={`Move stop ${letter} up`}
            aria-label={`Move stop ${letter} up`}
            data-testid={`move-stop-up-${index}`}
            className="w-5 h-4 rounded border border-[#C9349B]/20 dark:border-white/15 text-[#5D2978] dark:text-[#F8D7E8] hover:bg-[#C9349B]/10 dark:hover:bg-white/10 disabled:opacity-30 disabled:cursor-not-allowed flex items-center justify-center cursor-pointer"
          >
            <ArrowUp className="w-2.5 h-2.5" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={onMoveDown}
            disabled={!canMoveDown}
            title={`Move stop ${letter} down`}
            aria-label={`Move stop ${letter} down`}
            data-testid={`move-stop-down-${index}`}
            className="w-5 h-4 rounded border border-[#C9349B]/20 dark:border-white/15 text-[#5D2978] dark:text-[#F8D7E8] hover:bg-[#C9349B]/10 dark:hover:bg-white/10 disabled:opacity-30 disabled:cursor-not-allowed flex items-center justify-center cursor-pointer"
          >
            <ArrowDown className="w-2.5 h-2.5" aria-hidden="true" />
          </button>
        </div>

        <button
          type="button"
          onClick={onTogglePickOnMap}
          aria-pressed={isPickingOnMap}
          title="Pick stop on map"
          aria-label={`Pick stop ${letter} on map`}
          className={`min-w-8 min-h-9 px-2 rounded-lg border flex items-center justify-center shrink-0 cursor-pointer transition-colors ${
            isPickingOnMap
              ? 'border-[#C9349B] dark:border-[#FFB458] bg-[#C9349B]/15 dark:bg-[#FFB458]/20 text-[#8F196C] dark:text-[#FFE1A8]'
              : 'border-[#C9349B]/25 dark:border-[#FFD5E4]/25 text-[#5D2978] dark:text-[#F8D7E8] hover:bg-[#C9349B]/10 dark:hover:bg-white/10'
          }`}
        >
          <Crosshair className="w-3.5 h-3.5" aria-hidden="true" />
        </button>

        {canRemove && (
          <button
            type="button"
            onClick={onRemoveStop}
            aria-label={`Remove stop ${letter}`}
            className="min-w-8 min-h-9 px-1.5 rounded-lg border border-[#C9349B]/20 dark:border-white/15 text-[#7C568F] dark:text-[#E8C5DB] hover:text-rose-600 dark:hover:text-[#F87572] flex items-center justify-center shrink-0 cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        )}
      </div>
    </div>
  );
}

function formatSettingsSummary(preset: {
  routeProfile: RouteProfile;
  durationMode: DurationMode;
  distanceUnit: DistanceUnit;
}): string {
  const profileLabel = preset.routeProfile === 'scenic' ? 'Scenic' : 'Fastest';
  const etaLabel =
    preset.durationMode === 'in-game' ? 'In-game ETA' : 'Real-life ETA';
  const unitLabel = preset.distanceUnit === 'meters' ? 'Metric' : 'Miles';
  return `${profileLabel} · ${etaLabel} · ${unitLabel}`;
}

function downloadRoutesJson(
  payload: SavedRoutesExportDocument,
  filename: string
): void {
  const json = JSON.stringify(payload, null, 2);
  const blob = new Blob([json], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function RoutesPanel({
  locations,
  sections,
  routeStops,
  onUpdateStop,
  onAddStop,
  onRemoveStop,
  onReverseStops,
  onMoveStop,
  onSetSampleRoute,
  pickingStopIndex,
  onTogglePickStopOnMap,
  routeProfile,
  onChangeRouteProfile,
  durationMode,
  onChangeDurationMode,
  distanceUnit,
  onChangeDistanceUnit,
  routeSummary,
  isRouting,
  routeError,
  onClearRoute,
  savedRoutes,
  onSaveRoute,
  onLoadSavedRoute,
  onDeleteSavedRoute,
  onImportSavedRoutes,
  onHighlightLocation,
  onSelectScopeSuggestion,
}: RoutesPanelProps) {
  const [stepsExpanded, setStepsExpanded] = useState(true);
  const [saveRouteName, setSaveRouteName] = useState('');
  const [routeJsonStatus, setRouteJsonStatus] = useState<{
    tone: 'ok' | 'error';
    text: string;
  } | null>(null);
  const importFileInputRef = useRef<HTMLInputElement | null>(null);

  const activeStopCount = useMemo(
    () => countActiveStops(routeStops),
    [routeStops]
  );
  const hasRoutableStops = activeStopCount >= 2;

  const primaryEtaMillis = routeSummary
    ? durationMode === 'in-game'
      ? routeSummary.inGameDurationMillis ?? routeSummary.durationMillis * 12
      : routeSummary.durationMillis
    : 0;

  const secondaryEtaMillis = routeSummary
    ? durationMode === 'in-game'
      ? routeSummary.durationMillis
      : routeSummary.inGameDurationMillis ?? routeSummary.durationMillis * 12
    : 0;

  const handleLoadSample = () => {
    const pgh = GTADB_REGION_JUMPS.find((r) => r.id === 'port-gellhorn')!;
    const amb = GTADB_REGION_JUMPS.find((r) => r.id === 'ambrosia')!;
    const vb = GTADB_REGION_JUMPS.find((r) => r.id === 'vice-beach')!;
    onSetSampleRoute([
      {
        id: 'sample-pgh',
        label: pgh.label,
        subtitle: pgh.county,
        mapPoint: gtadbWorldToLegacyMapPoint(pgh.worldCenter),
        worldPoint: pgh.worldCenter,
      },
      {
        id: 'sample-amb',
        label: amb.label,
        subtitle: amb.county,
        mapPoint: gtadbWorldToLegacyMapPoint(amb.worldCenter),
        worldPoint: amb.worldCenter,
      },
      {
        id: 'sample-vb',
        label: vb.label,
        subtitle: vb.county,
        mapPoint: gtadbWorldToLegacyMapPoint(vb.worldCenter),
        worldPoint: vb.worldCenter,
      },
    ]);
  };

  const handleSaveSubmit = (e: FormEvent) => {
    e.preventDefault();
    const saved = onSaveRoute(saveRouteName);
    if (!saved) {
      setRouteJsonStatus({
        tone: 'error',
        text: 'Select at least 2 stops before saving a multi-stop route.',
      });
      return;
    }
    setSaveRouteName('');
    setRouteJsonStatus({
      tone: 'ok',
      text: `Saved "${saved.name}" (${countActiveStops(saved.stops)} stops · ${formatSettingsSummary(saved)}).`,
    });
  };

  const handleExportActive = () => {
    const preset = createSavedRoutePreset({
      name: saveRouteName || undefined,
      stops: routeStops,
      routeProfile,
      durationMode,
      distanceUnit,
    });
    if (!preset) {
      setRouteJsonStatus({
        tone: 'error',
        text: 'Add at least 2 stops before exporting your active route as JSON.',
      });
      return;
    }
    const doc = buildSavedRoutesExportDocument([preset]);
    downloadRoutesJson(doc, buildSingleRouteExportFilename(preset.name));
    setRouteJsonStatus({
      tone: 'ok',
      text: `Exported "${preset.name}" (${countActiveStops(preset.stops)} stops · ${formatSettingsSummary(preset)}) to JSON.`,
    });
  };

  const handleExportAll = () => {
    if (savedRoutes.length === 0) return;
    const doc = buildSavedRoutesExportDocument(savedRoutes);
    const dateStamp = new Date().toISOString().slice(0, 10);
    downloadRoutesJson(doc, `gta-vi-planner-routes-${dateStamp}.json`);
    setRouteJsonStatus({
      tone: 'ok',
      text: `Exported ${doc.routes.length} saved multi-stop ${doc.routes.length === 1 ? 'route' : 'routes'} with exact stop order and settings.`,
    });
  };

  const handleExportSingleSaved = (preset: SavedRoutePreset) => {
    const doc = buildSavedRoutesExportDocument([preset]);
    downloadRoutesJson(doc, buildSingleRouteExportFilename(preset.name));
    setRouteJsonStatus({
      tone: 'ok',
      text: `Exported "${preset.name}" (${countActiveStops(preset.stops)} stops) to JSON.`,
    });
  };

  const handleImportFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    try {
      const rawText = await file.text();
      const imported = parseSavedRoutesDocument(rawText);
      onImportSavedRoutes(imported);

      // Load the first imported route automatically when the active route builder has < 2 stops
      if (!hasRoutableStops) {
        onLoadSavedRoute(imported[0]);
      }

      const first = imported[0];
      setRouteJsonStatus({
        tone: 'ok',
        text:
          imported.length === 1
            ? `Imported "${first.name}" (${countActiveStops(first.stops)} stops · ${formatSettingsSummary(first)}) from "${file.name}".`
            : `Imported ${imported.length} multi-stop routes from "${file.name}" preserving stop order and settings.`,
      });
    } catch (err) {
      setRouteJsonStatus({
        tone: 'error',
        text:
          err instanceof Error
            ? err.message
            : 'Unable to import the selected route JSON file.',
      });
    }
  };

  const handleLoadPreset = (preset: SavedRoutePreset) => {
    onLoadSavedRoute(preset);
    setRouteJsonStatus({
      tone: 'ok',
      text: `Loaded "${preset.name}" (${countActiveStops(preset.stops)} stops · ${formatSettingsSummary(preset)}).`,
    });
  };

  return (
    <div className="flex-1 overflow-y-auto p-4 space-y-4">
      {/* Multi-Stop Route Builder */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-semibold text-[#3B146B] dark:text-[#FFF0F6]">
            Multi-stop GTADB road route
          </span>
          <div className="flex items-center gap-1.5">
            {routeStops.length < 8 && (
              <button
                type="button"
                onClick={onAddStop}
                data-testid="add-route-stop-btn"
                className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold rounded-md border border-[#C9349B]/28 dark:border-[#FFB458]/35 text-[#8F196D] dark:text-[#FFB458] hover:bg-[#C9349B]/10 dark:hover:bg-white/10 cursor-pointer whitespace-nowrap"
              >
                <Plus className="w-3 h-3" aria-hidden="true" />
                <span>Add stop</span>
              </button>
            )}
            <button
              type="button"
              onClick={onReverseStops}
              disabled={!hasRoutableStops}
              className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium rounded-md border border-[#C9349B]/25 dark:border-[#FFD5E4]/25 text-[#5D2978] dark:text-[#FFE3EE] hover:bg-[#C9349B]/10 dark:hover:bg-white/10 disabled:opacity-40 cursor-pointer whitespace-nowrap"
            >
              <ArrowUpDown className="w-3 h-3" aria-hidden="true" />
              <span>Reverse</span>
            </button>
          </div>
        </div>

        <div className="space-y-2">
          {routeStops.map((stop, idx) => {
            const letter = String.fromCharCode(65 + Math.min(25, idx));
            const placeholder =
              idx === 0
                ? 'Search start landmark or neighborhood...'
                : idx === routeStops.length - 1
                  ? 'Search destination...'
                  : `Search stop ${letter}...`;
            return (
              <StopAutocompleteField
                key={`stop-${idx}`}
                index={idx}
                letter={letter}
                placeholder={placeholder}
                selectedStop={stop}
                locations={locations}
                sections={sections}
                canRemove={routeStops.length > 2}
                canMoveUp={idx > 0}
                canMoveDown={idx < routeStops.length - 1}
                isPickingOnMap={pickingStopIndex === idx}
                onTogglePickOnMap={() => onTogglePickStopOnMap(idx)}
                onSelectStop={(next) => onUpdateStop(idx, next)}
                onMoveUp={() => onMoveStop(idx, -1)}
                onMoveDown={() => onMoveStop(idx, 1)}
                onRemoveStop={() => onRemoveStop(idx)}
                onHighlightLocation={onHighlightLocation}
                onSelectScopeSuggestion={onSelectScopeSuggestion}
              />
            );
          })}
        </div>
      </div>

      {/* Fastest vs Scenic Mode */}
      <div className="space-y-2 pt-3 border-t border-[#C9349B]/20 dark:border-[#FFD5E4]/18">
        <span className="block text-xs font-semibold text-[#3B146B] dark:text-[#FFF0F6]">
          Route profile
        </span>
        <div
          role="group"
          aria-label="Route profile"
          className="grid grid-cols-2 gap-1.5 p-1 vice-segmented-track rounded-lg"
        >
          <button
            type="button"
            onClick={() => onChangeRouteProfile('fastest')}
            aria-pressed={routeProfile === 'fastest'}
            data-testid="route-profile-fastest-btn"
            className={`min-h-9 px-3 py-1.5 text-xs font-semibold rounded-md inline-flex items-center justify-center gap-1.5 transition-all cursor-pointer whitespace-nowrap ${
              routeProfile === 'fastest'
                ? 'vice-cta-primary'
                : 'text-[#5D2978] dark:text-[#F3CEE3] hover:text-[#240B3D] dark:hover:text-white'
            }`}
          >
            <Car className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Fastest</span>
          </button>
          <button
            type="button"
            onClick={() => onChangeRouteProfile('scenic')}
            aria-pressed={routeProfile === 'scenic'}
            data-testid="route-profile-scenic-btn"
            className={`min-h-9 px-3 py-1.5 text-xs font-semibold rounded-md inline-flex items-center justify-center gap-1.5 transition-all cursor-pointer whitespace-nowrap ${
              routeProfile === 'scenic'
                ? 'vice-cta-primary'
                : 'text-[#5D2978] dark:text-[#F3CEE3] hover:text-[#240B3D] dark:hover:text-white'
            }`}
          >
            <Palmtree className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Scenic</span>
          </button>
        </div>

        {/* ETA Scale (Real-life 1x vs In-game 12x) & Units (Miles vs Meters) */}
        <div className="grid grid-cols-2 gap-2 pt-1">
          <div className="space-y-1">
            <span className="text-[11px] font-medium text-[#6B4380] dark:text-[#E8C5DB] block">
              ETA clock
            </span>
            <div
              role="group"
              aria-label="Duration clock scale"
              className="grid grid-cols-2 gap-0.5 p-0.5 vice-segmented-track rounded-md"
            >
              <button
                type="button"
                onClick={() => onChangeDurationMode('real-life')}
                aria-pressed={durationMode === 'real-life'}
                data-testid="duration-mode-reallife-btn"
                className={`min-h-7 px-1.5 text-[10px] font-semibold rounded transition-all whitespace-nowrap cursor-pointer ${
                  durationMode === 'real-life'
                    ? 'vice-cta-primary'
                    : 'text-[#5D2978] dark:text-[#F3CEE3]'
                }`}
              >
                Real-life
              </button>
              <button
                type="button"
                onClick={() => onChangeDurationMode('in-game')}
                aria-pressed={durationMode === 'in-game'}
                data-testid="duration-mode-ingame-btn"
                className={`min-h-7 px-1.5 text-[10px] font-semibold rounded transition-all whitespace-nowrap cursor-pointer ${
                  durationMode === 'in-game'
                    ? 'vice-cta-primary'
                    : 'text-[#5D2978] dark:text-[#F3CEE3]'
                }`}
              >
                In-game
              </button>
            </div>
          </div>

          <div className="space-y-1">
            <span className="text-[11px] font-medium text-[#6B4380] dark:text-[#E8C5DB] block">
              Distance unit
            </span>
            <div
              role="group"
              aria-label="Distance units"
              className="grid grid-cols-2 gap-0.5 p-0.5 vice-segmented-track rounded-md"
            >
              <button
                type="button"
                onClick={() => onChangeDistanceUnit('miles')}
                aria-pressed={distanceUnit === 'miles'}
                data-testid="distance-unit-miles-btn"
                className={`min-h-7 px-1.5 text-[10px] font-semibold rounded transition-all whitespace-nowrap cursor-pointer ${
                  distanceUnit === 'miles'
                    ? 'vice-cta-primary'
                    : 'text-[#5D2978] dark:text-[#F3CEE3]'
                }`}
              >
                Miles
              </button>
              <button
                type="button"
                onClick={() => onChangeDistanceUnit('meters')}
                aria-pressed={distanceUnit === 'meters'}
                data-testid="distance-unit-meters-btn"
                className={`min-h-7 px-1.5 text-[10px] font-semibold rounded transition-all whitespace-nowrap cursor-pointer ${
                  distanceUnit === 'meters'
                    ? 'vice-cta-primary'
                    : 'text-[#5D2978] dark:text-[#F3CEE3]'
                }`}
              >
                Metric
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Route Status / Summary / Turn-by-Turn */}
      <div className="pt-3 border-t border-[#C9349B]/20 dark:border-[#FFD5E4]/18 space-y-3">
        {isRouting ? (
          <div className="p-3 rounded-lg vice-subsurface flex items-center gap-2 text-xs font-medium text-[#3B146B] dark:text-[#FFE3EE]">
            <Navigation
              className="w-4 h-4 text-[#C9349B] dark:text-[#FFB458] shrink-0 animate-pulse"
              aria-hidden="true"
            />
            <span>Routing over GTADB Leonida road network...</span>
          </div>
        ) : routeError ? (
          <div className="p-3 rounded-lg bg-[#FCE7F3] dark:bg-[#5E163B]/70 border border-[#F43F5E]/40 flex items-start gap-2 text-xs text-[#9F1239] dark:text-[#FFD5E4]">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
            <span>{routeError}</span>
          </div>
        ) : routeSummary ? (
          <div
            className="rounded-lg vice-subsurface overflow-hidden"
            data-testid="route-summary-card"
          >
            <div className="p-3.5 space-y-2">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-xs font-medium text-[#6B4380] dark:text-[#E8C5DB] truncate">
                    {routeSummary.summaryLabel}
                  </div>
                  <div className="font-display text-xl font-bold text-[#240B3D] dark:text-white font-mono-tabular mt-0.5 tracking-wide">
                    {formatDuration(primaryEtaMillis)}{' '}
                    <span className="text-sm font-normal text-[#6B4380] dark:text-[#E8C5DB]">
                      ({formatDistance(routeSummary.distanceMeters, distanceUnit)})
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={onClearRoute}
                  data-testid="clear-route-btn"
                  className="min-h-8 px-2.5 py-1 text-xs font-medium rounded-md border border-[#C9349B]/30 dark:border-[#FFD5E4]/25 text-[#5D2978] dark:text-[#FFE3EE] hover:bg-[#C9349B]/10 dark:hover:bg-white/10 shrink-0 cursor-pointer transition-colors"
                >
                  Clear
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] font-mono-tabular text-[#5F3873] dark:text-[#E8C5DB]">
                <span className="inline-flex items-center gap-1">
                  <Clock className="w-3 h-3 text-[#C9349B] dark:text-[#FFB458]" aria-hidden="true" />
                  <span>
                    {durationMode === 'real-life' ? 'In-game' : 'Real-life'}:{' '}
                    {formatDuration(secondaryEtaMillis)}
                  </span>
                </span>
                {typeof routeSummary.elevationGainMeters === 'number' && (
                  <span className="inline-flex items-center gap-1">
                    <Mountain className="w-3 h-3 text-[#C9349B] dark:text-[#FFB458]" aria-hidden="true" />
                    <span>+{Math.round(routeSummary.elevationGainMeters)} m climb</span>
                  </span>
                )}
              </div>
            </div>

            {routeSummary.steps.length > 0 && (
              <div className="border-t border-[#C9349B]/20 dark:border-[#FFD5E4]/18">
                <button
                  type="button"
                  onClick={() => setStepsExpanded((v) => !v)}
                  aria-expanded={stepsExpanded}
                  className="w-full px-3.5 py-2 flex items-center justify-between text-xs font-semibold text-[#3B146B] dark:text-[#FFF0F6] hover:bg-[#C9349B]/8 dark:hover:bg-white/8 cursor-pointer transition-colors"
                >
                  <span>Turn-by-turn roads ({routeSummary.steps.length})</span>
                  {stepsExpanded ? (
                    <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
                  ) : (
                    <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
                  )}
                </button>
                {stepsExpanded && (
                  <ol className="divide-y divide-[#C9349B]/15 dark:divide-[#FFD5E4]/12 max-h-56 overflow-y-auto bg-white/60 dark:bg-[#220B3D]/55">
                    {routeSummary.steps.map((step, idx) => (
                      <li
                        key={`${idx}-${step.instruction}`}
                        className="px-3.5 py-2.5 text-xs space-y-0.5"
                      >
                        <div className="text-[#240B3D] dark:text-white leading-snug">
                          {idx + 1}. {step.instruction}
                        </div>
                        <div className="text-[11px] font-mono-tabular text-[#6B4380] dark:text-[#E8C5DB]">
                          {formatDistance(step.distanceMeters, distanceUnit)} ·{' '}
                          {formatDuration(
                            durationMode === 'in-game'
                              ? step.durationMillis * 12
                              : step.durationMillis
                          )}
                        </div>
                      </li>
                    ))}
                  </ol>
                )}
              </div>
            )}
          </div>
        ) : (
          <div className="p-4 rounded-xl border border-dashed border-[#C9349B]/35 dark:border-[#FFD5E4]/28 bg-white/40 dark:bg-[#220B3D]/35 text-center space-y-2.5">
            <p className="text-xs text-[#6B4380] dark:text-[#E8C5DB] leading-relaxed">
              Add 2 or more stops to route across the real GTADB Leonida road
              network with real-life & in-game ETAs and elevation gain.
            </p>
            <button
              type="button"
              onClick={handleLoadSample}
              data-testid="load-sample-route-btn"
              className="min-h-9 px-3.5 py-1.5 text-xs font-semibold rounded-lg vice-cta-primary cursor-pointer"
            >
              Sample: Port Gellhorn → Ambrosia → Vice Beach
            </button>
          </div>
        )}
      </div>

      {/* Saved Multi-Stop Routes & JSON Export / Import */}
      <section
        aria-label="Saved route lists and JSON export or import"
        data-testid="saved-routes-section"
        className="pt-3 border-t border-[#C9349B]/20 dark:border-[#FFD5E4]/18 space-y-3"
      >
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-semibold text-[#3B146B] dark:text-[#FFF0F6]">
            Saved route lists ({savedRoutes.length})
          </span>
          <span className="text-[10px] font-medium text-[#6B4380] dark:text-[#E8C5DB]">
            Preserves order & settings
          </span>
        </div>

        {/* Save Active Multi-Stop Route */}
        <form onSubmit={handleSaveSubmit} className="flex items-center gap-1.5">
          <input
            type="text"
            value={saveRouteName}
            onChange={(e) => setSaveRouteName(e.target.value)}
            placeholder="Route list name (optional)..."
            aria-label="Route preset name"
            data-testid="route-save-name-input"
            maxLength={120}
            className="flex-1 min-w-0 min-h-9 px-2.5 py-1.5 text-xs rounded-lg vice-input"
          />
          <button
            type="submit"
            disabled={!hasRoutableStops}
            data-testid="route-save-btn"
            className="min-h-9 px-2.5 py-1.5 text-xs font-semibold rounded-lg vice-cta-primary disabled:opacity-40 disabled:cursor-not-allowed inline-flex items-center gap-1.5 shrink-0 cursor-pointer whitespace-nowrap"
          >
            <BookmarkPlus className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Save</span>
          </button>
        </form>

        {/* JSON Export & Import Controls */}
        <input
          ref={importFileInputRef}
          type="file"
          accept=".json,application/json"
          onChange={(e) => void handleImportFileChange(e)}
          className="hidden"
          data-testid="route-import-file-input"
        />

        <div className="grid grid-cols-3 gap-1.5">
          <button
            type="button"
            onClick={handleExportActive}
            disabled={!hasRoutableStops}
            data-testid="route-export-active-btn"
            className="min-h-8 px-2 py-1 text-[11px] font-semibold rounded-lg border border-[#C9349B]/30 dark:border-[#FFD5E4]/25 text-[#4A1259] dark:text-[#FFE3EE] hover:bg-[#C9349B]/10 dark:hover:bg-white/10 disabled:opacity-40 disabled:cursor-not-allowed inline-flex items-center justify-center gap-1 cursor-pointer whitespace-nowrap transition-colors"
          >
            <Download className="w-3 h-3 shrink-0" aria-hidden="true" />
            <span>Export</span>
          </button>

          <button
            type="button"
            onClick={handleExportAll}
            disabled={savedRoutes.length === 0}
            data-testid="route-export-all-btn"
            className="min-h-8 px-2 py-1 text-[11px] font-semibold rounded-lg border border-[#C9349B]/30 dark:border-[#FFD5E4]/25 text-[#4A1259] dark:text-[#FFE3EE] hover:bg-[#C9349B]/10 dark:hover:bg-white/10 disabled:opacity-40 disabled:cursor-not-allowed inline-flex items-center justify-center gap-1 cursor-pointer whitespace-nowrap transition-colors"
          >
            <Download className="w-3 h-3 shrink-0" aria-hidden="true" />
            <span>All ({savedRoutes.length})</span>
          </button>

          <button
            type="button"
            onClick={() => importFileInputRef.current?.click()}
            data-testid="route-import-json-btn"
            className="min-h-8 px-2 py-1 text-[11px] font-semibold rounded-lg border border-[#C9349B]/30 dark:border-[#FFB458]/35 text-[#8F196D] dark:text-[#FFB458] hover:bg-[#C9349B]/10 dark:hover:bg-white/10 inline-flex items-center justify-center gap-1 cursor-pointer whitespace-nowrap transition-colors"
          >
            <Upload className="w-3 h-3 shrink-0" aria-hidden="true" />
            <span>Import JSON</span>
          </button>
        </div>

        {/* Status / Validation Feedback */}
        {routeJsonStatus && (
          <div
            role="status"
            data-testid="route-json-status"
            className={`p-2.5 rounded-lg text-xs flex items-start gap-2 ${
              routeJsonStatus.tone === 'ok'
                ? 'bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-500/35 text-emerald-900 dark:text-emerald-200'
                : 'bg-rose-50 dark:bg-rose-950/60 border border-rose-500/35 text-rose-900 dark:text-rose-200'
            }`}
          >
            {routeJsonStatus.tone === 'ok' ? (
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
            ) : (
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
            )}
            <span className="min-w-0 leading-snug">{routeJsonStatus.text}</span>
          </div>
        )}

        {/* Saved Routes List */}
        {savedRoutes.length === 0 ? (
          <div className="p-3 rounded-lg vice-subsurface text-[11px] text-[#5F3873] dark:text-[#E8C5DB] leading-relaxed">
            Save multi-stop routes to keep your stop sequence, profile, ETA clock, and units ready to reload or share via JSON.
          </div>
        ) : (
          <ul
            data-testid="saved-routes-list"
            className="space-y-2"
          >
            {savedRoutes.map((preset) => {
              const orderedStops = preset.stops
                .map((stop, idx) =>
                  stop
                    ? `${String.fromCharCode(65 + Math.min(25, idx))}. ${stop.label}`
                    : null
                )
                .filter((v): v is string => Boolean(v));
              const stopCount = orderedStops.length;

              return (
                <li
                  key={preset.id}
                  data-testid={`saved-route-card-${preset.id}`}
                  className="p-3 rounded-xl vice-subsurface space-y-2"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-[#240B3D] dark:text-white truncate">
                        {preset.name}
                      </div>
                      <div className="text-[10px] font-medium text-[#6B4380] dark:text-[#E8C5DB] mt-0.5">
                        {stopCount} stops · {formatSettingsSummary(preset)}
                      </div>
                    </div>
                  </div>

                  <div
                    className="text-[11px] text-[#3B146B] dark:text-[#F5D0FE] leading-snug line-clamp-2"
                    title={orderedStops.join(' → ')}
                  >
                    {orderedStops.join(' → ')}
                  </div>

                  <div className="flex items-center gap-1.5 pt-0.5">
                    <button
                      type="button"
                      onClick={() => handleLoadPreset(preset)}
                      data-testid={`saved-route-load-${preset.id}`}
                      className="flex-1 min-h-8 px-2.5 py-1 text-[11px] font-semibold rounded-md vice-cta-primary inline-flex items-center justify-center gap-1 cursor-pointer"
                    >
                      <FolderOpen className="w-3 h-3" aria-hidden="true" />
                      <span>Load route</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleExportSingleSaved(preset)}
                      aria-label={`Export ${preset.name} as JSON`}
                      title="Export route as JSON"
                      data-testid={`saved-route-export-${preset.id}`}
                      className="min-w-8 min-h-8 px-2 rounded-md border border-[#C9349B]/28 dark:border-[#FFD5E4]/25 text-[#5D2978] dark:text-[#FFE3EE] hover:bg-[#C9349B]/10 dark:hover:bg-white/10 inline-flex items-center justify-center cursor-pointer transition-colors"
                    >
                      <Download className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteSavedRoute(preset.id)}
                      aria-label={`Delete saved route ${preset.name}`}
                      title="Delete saved route"
                      data-testid={`saved-route-delete-${preset.id}`}
                      className="min-w-8 min-h-8 px-2 rounded-md border border-[#C9349B]/22 dark:border-white/18 text-[#7C568F] dark:text-[#E8C5DB] hover:text-rose-600 dark:hover:text-[#F87572] inline-flex items-center justify-center cursor-pointer transition-colors"
                    >
                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
