import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  Building2,
  Car,
  Check,
  Compass,
  Crosshair,
  ExternalLink,
  FileDown,
  Home,
  Loader2,
  Map as MapIcon,
  MapPin,
  PawPrint,
  Radio,
  RefreshCw,
  RotateCcw,
  Search,
  Shield,
  Skull,
  Sparkles,
  Store,
  Users,
  Wrench,
  X,
} from 'lucide-react';
import {
  LEONIDA_CODEX_BASELINE_VERSION,
  LEONIDA_CODEX_DATABASES,
  LEONIDA_CODEX_PILLARS,
} from '../data/leonidaCodexCatalog';
import { checkWikigtaviCodexUpdates } from '../services/gtadbApi';
import type {
  CodexAppliedPatchMap,
  CodexDatabaseId,
  CodexEntry,
  CodexPillarId,
  CodexUpdateCandidate,
  CodexUpdateCheckResponse,
} from '../types/codex';
import type { LeonidaRegionId } from '../types/map';
import { GTADB_REGION_JUMPS } from '../utils/gtadbGeo';
import {
  type CodexCompletionFilter,
  computeCodexTelemetry,
  filterCodexEntries,
  getCodexSubFiltersForCategory,
} from '../utils/leonidaCodexStore';
import { WIKIGTAVI_GUIDES_URL } from '../utils/wikigtaviSource';
import { CodexPdfModal } from './CodexPdfModal';

interface LeonidaCodexViewProps {
  entries: ReadonlyArray<CodexEntry>;
  checkedSet: ReadonlySet<string>;
  appliedPatches: CodexAppliedPatchMap;
  activeCategory: CodexDatabaseId | 'all';
  onChangeActiveCategory: (category: CodexDatabaseId | 'all') => void;
  selectedEntryId: string | null;
  onSelectEntryId: (id: string | null) => void;
  onToggleChecked: (entry: CodexEntry) => void;
  onApplyPatchCandidate: (candidate: CodexUpdateCandidate) => void;
  onApplyAllPatchCandidates: (candidates: CodexUpdateCandidate[]) => void;
  onRevertEntryPatch: (entryId: string) => void;
  onPinEntryOnMap: (entry: CodexEntry) => void;
  onOpenMissionInGuide: (missionId: string) => void;
  onSwitchToMap: () => void;
}

const PAGE_SIZE = 48;

function getCategoryIcon(category: CodexDatabaseId) {
  switch (category) {
    case 'characters':
      return Users;
    case 'locations':
      return MapPin;
    case 'gangs':
      return Skull;
    case 'wildlife':
      return PawPrint;
    case 'weapons':
      return Crosshair;
    case 'equipment':
      return Wrench;
    case 'vehicles':
      return Car;
    case 'properties':
      return Home;
    case 'missions':
      return Compass;
    case 'activities':
      return Sparkles;
    case 'businesses':
      return Store;
    case 'radio':
      return Radio;
    default:
      return Building2;
  }
}

function formatMoney(amount?: number): string | null {
  if (typeof amount !== 'number' || !Number.isFinite(amount)) return null;
  if (amount <= 0) return 'Free';
  return `$${amount.toLocaleString()}`;
}

function getEntryPriceLabel(entry: CodexEntry): string | null {
  return (
    formatMoney(entry.ammuNationPrice) ??
    formatMoney(entry.vehiclePrice) ??
    formatMoney(entry.propertyPrice) ??
    formatMoney(entry.equipmentCost)
  );
}

const StatBarsGrid: React.FC<{
  rows: Array<{ label: string; value: number }>;
  compact?: boolean;
}> = ({ rows, compact = false }) => (
  <div
    className={compact ? 'grid grid-cols-5 gap-1.5 pt-1' : 'space-y-2'}
    aria-label="Performance statistics"
  >
    {rows.map((row) => (
      <div
        key={row.label}
        className={compact ? 'space-y-0.5' : 'flex items-center gap-2.5 text-xs'}
      >
        <div
          className={
            compact
              ? 'flex items-center justify-between text-[10px] font-mono-tabular text-[#5B216E] dark:text-[#E9D5FF]/85'
              : 'w-14 shrink-0 font-semibold text-[#5B216E] dark:text-[#E9D5FF]'
          }
        >
          <span>{row.label}</span>
          {compact && <span>{row.value}</span>}
        </div>
        <div
          className={
            compact
              ? 'h-1.5 rounded-full bg-[#A21CAF]/14 dark:bg-white/12 overflow-hidden'
              : 'flex-1 h-2 rounded-full bg-[#A21CAF]/14 dark:bg-white/12 overflow-hidden'
          }
        >
          <div
            className="h-full rounded-full vice-progress-fill"
            style={{ width: `${Math.max(4, Math.min(100, row.value))}%` }}
          />
        </div>
        {!compact && (
          <span className="w-8 text-right font-mono-tabular font-semibold">
            {row.value}
          </span>
        )}
      </div>
    ))}
  </div>
);

export const LeonidaCodexView: React.FC<LeonidaCodexViewProps> = React.memo(
  ({
    entries,
    checkedSet,
    appliedPatches,
    activeCategory,
    onChangeActiveCategory,
    selectedEntryId,
    onSelectEntryId,
    onToggleChecked,
    onApplyPatchCandidate,
    onApplyAllPatchCandidates,
    onRevertEntryPatch,
    onPinEntryOnMap,
    onOpenMissionInGuide,
    onSwitchToMap,
  }) => {
    const [activePillar, setActivePillar] = useState<CodexPillarId | 'all'>('all');
    const [regionId, setRegionId] = useState<LeonidaRegionId | 'all'>('all');
    const [subFilter, setSubFilter] = useState<string>('all');
    const [completionFilter, setCompletionFilter] =
      useState<CodexCompletionFilter>('all');
    const [searchQuery, setSearchQuery] = useState('');
    const [visibleLimit, setVisibleLimit] = useState(PAGE_SIZE);
    const [pdfModalOpen, setPdfModalOpen] = useState(false);

    // Manual WikiGTAVI Delta Update State
    const [isCheckingUpdates, setIsCheckingUpdates] = useState(false);
    const [updateResponse, setUpdateResponse] =
      useState<CodexUpdateCheckResponse | null>(null);
    const [updateError, setUpdateError] = useState<string | null>(null);
    const [showUpdateDrawer, setShowUpdateDrawer] = useState(false);
    const inspectorRef = useRef<HTMLElement | null>(null);

    const handleInspectEntry = useCallback(
      (id: string) => {
        onSelectEntryId(id);
        if (typeof window !== 'undefined' && window.innerWidth < 1280) {
          window.requestAnimationFrame(() => {
            inspectorRef.current?.scrollIntoView({
              behavior: 'smooth',
              block: 'start',
            });
          });
        }
      },
      [onSelectEntryId]
    );

    // Sync pillar when category changes and reset category-specific sub-filter
    useEffect(() => {
      if (activeCategory === 'all') {
        setSubFilter('all');
        return;
      }
      const dbMeta = LEONIDA_CODEX_DATABASES.find((d) => d.id === activeCategory);
      if (dbMeta) {
        setActivePillar(dbMeta.pillar);
      }
      setSubFilter('all');
      setVisibleLimit(PAGE_SIZE);
    }, [activeCategory]);

    useEffect(() => {
      setVisibleLimit(PAGE_SIZE);
    }, [regionId, subFilter, completionFilter, searchQuery, activePillar]);

    const telemetry = useMemo(
      () => computeCodexTelemetry(entries, checkedSet),
      [entries, checkedSet]
    );

    const filteredEntries = useMemo(
      () =>
        filterCodexEntries(
          entries,
          {
            pillar: activeCategory === 'all' ? activePillar : 'all',
            category: activeCategory,
            regionId,
            subFilter,
            completion: completionFilter,
            searchQuery,
          },
          checkedSet
        ),
      [
        entries,
        activeCategory,
        activePillar,
        regionId,
        subFilter,
        completionFilter,
        searchQuery,
        checkedSet,
      ]
    );

    const visibleEntries = useMemo(
      () => filteredEntries.slice(0, visibleLimit),
      [filteredEntries, visibleLimit]
    );

    const selectedEntry = useMemo(
      () =>
        entries.find((e) => e.id === selectedEntryId) ??
        filteredEntries[0] ??
        null,
      [entries, selectedEntryId, filteredEntries]
    );

    const subFilters = useMemo(
      () => getCodexSubFiltersForCategory(activeCategory),
      [activeCategory]
    );

    const activeCategoryMeta = useMemo(
      () =>
        activeCategory === 'all'
          ? null
          : LEONIDA_CODEX_DATABASES.find((d) => d.id === activeCategory) ?? null,
      [activeCategory]
    );

    const hasNarrowedFilters =
      activeCategory !== 'all' ||
      activePillar !== 'all' ||
      regionId !== 'all' ||
      subFilter !== 'all' ||
      completionFilter !== 'all' ||
      searchQuery.trim().length > 0;

    const handleResetFilters = useCallback(() => {
      onChangeActiveCategory('all');
      setActivePillar('all');
      setRegionId('all');
      setSubFilter('all');
      setCompletionFilter('all');
      setSearchQuery('');
    }, [onChangeActiveCategory]);

    const handleCheckUpdates = useCallback(async () => {
      setIsCheckingUpdates(true);
      setUpdateError(null);
      setShowUpdateDrawer(true);
      try {
        const targetPool =
          filteredEntries.length > 0
            ? filteredEntries.slice(0, 12)
            : entries.slice(0, 12);
        const result = await checkWikigtaviCodexUpdates({
          category: activeCategory,
          baselineVersion: LEONIDA_CODEX_BASELINE_VERSION,
          sampleTargets: targetPool.map((item) => ({
            id: item.id,
            name: item.name,
            category: item.category,
            subtitle: item.subtitle,
            summary: item.summary,
          })),
        });
        setUpdateResponse(result);
      } catch (err) {
        setUpdateError(
          err instanceof Error
            ? err.message
            : 'Unable to check www.wikigtavi.com for updates right now.'
        );
      } finally {
        setIsCheckingUpdates(false);
      }
    }, [activeCategory, entries, filteredEntries]);

    const renderDetailInspectorBody = (entry: CodexEntry) => {
      const isChecked = checkedSet.has(entry.id);
      const isPatched = Boolean(appliedPatches[entry.id]);
      const priceLabel = getEntryPriceLabel(entry);
      const CatIcon = getCategoryIcon(entry.category);

      return (
        <div className="space-y-4">
          {/* Header */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#BE185D] dark:text-[#F472B6]">
                <CatIcon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span className="capitalize">{entry.category}</span>
                <span aria-hidden="true">·</span>
                <span>{entry.regionLabel}</span>
              </span>
              {priceLabel && (
                <span className="font-mono-tabular text-xs font-bold text-[#0F766E] dark:text-[#5EEAD4]">
                  {priceLabel}
                </span>
              )}
            </div>

            <h2 className="font-display text-2xl font-extrabold leading-tight text-[#3B0F4C] dark:text-[#FDF4FF]">
              {entry.name}
            </h2>
            <p className="text-xs font-medium text-[#5B216E] dark:text-[#E9D5FF]/85">
              {entry.subtitle}
            </p>
          </div>

          {/* Primary Actions */}
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              data-testid="codex-inspector-toggle-check"
              aria-pressed={isChecked}
              onClick={() => onToggleChecked(entry)}
              className={`inline-flex items-center gap-1.5 min-h-9 px-3.5 py-1.5 rounded-xl text-xs font-semibold cursor-pointer transition-colors ${
                isChecked
                  ? 'vice-cta-primary'
                  : 'vice-dock-pill'
              }`}
            >
              <Check className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>{isChecked ? 'Checked / Owned' : 'Mark Checked'}</span>
            </button>

            <button
              type="button"
              data-testid="codex-inspector-pin-map"
              onClick={() => onPinEntryOnMap(entry)}
              className="vice-dock-pill inline-flex items-center gap-1.5 min-h-9 px-3.5 py-1.5 rounded-xl text-xs font-semibold cursor-pointer"
            >
              <MapPin className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Pin on 3D Map</span>
            </button>

            {entry.linkedStoryMissionId && (
              <button
                type="button"
                data-testid="codex-inspector-open-guide"
                onClick={() => onOpenMissionInGuide(entry.linkedStoryMissionId!)}
                className="vice-dock-pill inline-flex items-center gap-1.5 min-h-9 px-3.5 py-1.5 rounded-xl text-xs font-semibold cursor-pointer"
              >
                <BookOpen className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Strategy Guide</span>
              </button>
            )}
          </div>

          <p className="text-xs sm:text-[13px] leading-relaxed text-[#3B0F4C] dark:text-[#FDF4FF]/92">
            {entry.summary}
          </p>

          {/* 5-Stat Bars for Weapons or Vehicles */}
          {entry.weaponStats && (
            <div className="vice-subsurface rounded-xl p-3.5 space-y-2.5">
              <div className="text-xs font-bold text-[#3B0F4C] dark:text-[#FDF4FF]">
                Ammu-Nation Ballistics Profile
              </div>
              <StatBarsGrid
                rows={[
                  { label: 'DMG', value: entry.weaponStats.damage },
                  { label: 'ROF', value: entry.weaponStats.fireRate },
                  { label: 'RNG', value: entry.weaponStats.range },
                  { label: 'ACC', value: entry.weaponStats.accuracy },
                  { label: 'MOB', value: entry.weaponStats.mobility },
                ]}
              />
            </div>
          )}

          {entry.vehicleStats && (
            <div className="vice-subsurface rounded-xl p-3.5 space-y-2.5">
              <div className="text-xs font-bold text-[#3B0F4C] dark:text-[#FDF4FF]">
                5-Stat Garage Telemetry Card
              </div>
              <StatBarsGrid
                rows={[
                  { label: 'Speed', value: entry.vehicleStats.topSpeed },
                  { label: 'Accel', value: entry.vehicleStats.acceleration },
                  { label: 'Braking', value: entry.vehicleStats.braking },
                  { label: 'Handle', value: entry.vehicleStats.handling },
                  { label: 'Armor', value: entry.vehicleStats.armor },
                ]}
              />
            </div>
          )}

          {/* Category-Specific Structured Spec Table */}
          <dl className="vice-subsurface rounded-xl p-3.5 grid grid-cols-2 gap-x-3 gap-y-2.5 text-xs">
            <div>
              <dt className="text-[11px] text-[#6D2869] dark:text-[#E9D5FF]/75">
                District
              </dt>
              <dd className="font-semibold">{entry.district}</dd>
            </div>
            <div>
              <dt className="text-[11px] text-[#6D2869] dark:text-[#E9D5FF]/75">
                Region
              </dt>
              <dd className="font-semibold">{entry.regionLabel}</dd>
            </div>

            {entry.role && (
              <div>
                <dt className="text-[11px] text-[#6D2869] dark:text-[#E9D5FF]/75">
                  Role
                </dt>
                <dd className="font-semibold">{entry.role}</dd>
              </div>
            )}
            {entry.voiceActor && (
              <div>
                <dt className="text-[11px] text-[#6D2869] dark:text-[#E9D5FF]/75">
                  Voice Actor
                </dt>
                <dd className="font-semibold">{entry.voiceActor}</dd>
              </div>
            )}
            {entry.affiliation && (
              <div>
                <dt className="text-[11px] text-[#6D2869] dark:text-[#E9D5FF]/75">
                  Affiliation
                </dt>
                <dd className="font-semibold">{entry.affiliation}</dd>
              </div>
            )}
            {entry.storyStatus && (
              <div>
                <dt className="text-[11px] text-[#6D2869] dark:text-[#E9D5FF]/75">
                  Story Status
                </dt>
                <dd className="font-semibold">{entry.storyStatus}</dd>
              </div>
            )}
            {entry.county && (
              <div>
                <dt className="text-[11px] text-[#6D2869] dark:text-[#E9D5FF]/75">
                  County
                </dt>
                <dd className="font-semibold">{entry.county}</dd>
              </div>
            )}
            {entry.sectorType && (
              <div>
                <dt className="text-[11px] text-[#6D2869] dark:text-[#E9D5FF]/75">
                  Sector Type
                </dt>
                <dd className="font-semibold">{entry.sectorType}</dd>
              </div>
            )}
            {entry.leader && (
              <div>
                <dt className="text-[11px] text-[#6D2869] dark:text-[#E9D5FF]/75">
                  Faction Leader
                </dt>
                <dd className="font-semibold">{entry.leader}</dd>
              </div>
            )}
            {entry.territory && (
              <div>
                <dt className="text-[11px] text-[#6D2869] dark:text-[#E9D5FF]/75">
                  Territory
                </dt>
                <dd className="font-semibold">{entry.territory}</dd>
              </div>
            )}
            {entry.rivals && (
              <div>
                <dt className="text-[11px] text-[#6D2869] dark:text-[#E9D5FF]/75">
                  Rivals
                </dt>
                <dd className="font-semibold">{entry.rivals}</dd>
              </div>
            )}
            {entry.habitat && (
              <div>
                <dt className="text-[11px] text-[#6D2869] dark:text-[#E9D5FF]/75">
                  Habitat
                </dt>
                <dd className="font-semibold">{entry.habitat}</dd>
              </div>
            )}
            {entry.rarity && (
              <div>
                <dt className="text-[11px] text-[#6D2869] dark:text-[#E9D5FF]/75">
                  Rarity
                </dt>
                <dd className="font-semibold">{entry.rarity}</dd>
              </div>
            )}
            {entry.weaponClass && (
              <div>
                <dt className="text-[11px] text-[#6D2869] dark:text-[#E9D5FF]/75">
                  Weapon Class
                </dt>
                <dd className="font-semibold">{entry.weaponClass}</dd>
              </div>
            )}
            {entry.carryLimit && (
              <div>
                <dt className="text-[11px] text-[#6D2869] dark:text-[#E9D5FF]/75">
                  Carry Limit
                </dt>
                <dd className="font-semibold font-mono-tabular">
                  {entry.carryLimit}
                </dd>
              </div>
            )}
            {entry.manufacturer && (
              <div>
                <dt className="text-[11px] text-[#6D2869] dark:text-[#E9D5FF]/75">
                  Manufacturer
                </dt>
                <dd className="font-semibold">{entry.manufacturer}</dd>
              </div>
            )}
            {entry.vehicleClass && (
              <div>
                <dt className="text-[11px] text-[#6D2869] dark:text-[#E9D5FF]/75">
                  Vehicle Class
                </dt>
                <dd className="font-semibold">{entry.vehicleClass}</dd>
              </div>
            )}
            {entry.propertyType && (
              <div>
                <dt className="text-[11px] text-[#6D2869] dark:text-[#E9D5FF]/75">
                  Property Type
                </dt>
                <dd className="font-semibold">{entry.propertyType}</dd>
              </div>
            )}
            {typeof entry.garageSlots === 'number' && (
              <div>
                <dt className="text-[11px] text-[#6D2869] dark:text-[#E9D5FF]/75">
                  Garage Slots
                </dt>
                <dd className="font-semibold font-mono-tabular">
                  {entry.garageSlots} bays
                </dd>
              </div>
            )}
            {entry.chapterLabel && (
              <div>
                <dt className="text-[11px] text-[#6D2869] dark:text-[#E9D5FF]/75">
                  Chapter
                </dt>
                <dd className="font-semibold">{entry.chapterLabel}</dd>
              </div>
            )}
            {entry.mapLabel && (
              <div>
                <dt className="text-[11px] text-[#6D2869] dark:text-[#E9D5FF]/75">
                  Map Label
                </dt>
                <dd className="font-semibold">{entry.mapLabel}</dd>
              </div>
            )}
            {entry.businessRole && (
              <div>
                <dt className="text-[11px] text-[#6D2869] dark:text-[#E9D5FF]/75">
                  Operation Role
                </dt>
                <dd className="font-semibold">{entry.businessRole}</dd>
              </div>
            )}
            {entry.djName && (
              <div>
                <dt className="text-[11px] text-[#6D2869] dark:text-[#E9D5FF]/75">
                  Station DJ
                </dt>
                <dd className="font-semibold">{entry.djName}</dd>
              </div>
            )}
            {entry.frequency && (
              <div>
                <dt className="text-[11px] text-[#6D2869] dark:text-[#E9D5FF]/75">
                  Frequency
                </dt>
                <dd className="font-semibold font-mono-tabular">
                  {entry.frequency}
                </dd>
              </div>
            )}
          </dl>

          {/* Spawn Locations for Vehicles */}
          {entry.spawnLocations && entry.spawnLocations.length > 0 && (
            <div className="space-y-1.5">
              <h3 className="text-xs font-bold">Known Spawn Sectors</h3>
              <ul className="text-xs text-[#5B216E] dark:text-[#E9D5FF]/85 space-y-1 list-disc list-inside">
                {entry.spawnLocations.map((loc) => (
                  <li key={loc}>{loc}</li>
                ))}
              </ul>
            </div>
          )}

          {/* Walkthrough Steps for Missions */}
          {entry.walkthroughSteps && entry.walkthroughSteps.length > 0 && (
            <div className="space-y-1.5">
              <h3 className="text-xs font-bold">Walkthrough Checklist</h3>
              <ol className="text-xs text-[#5B216E] dark:text-[#E9D5FF]/85 space-y-1 list-decimal list-inside">
                {entry.walkthroughSteps.map((step) => (
                  <li key={step}>{step}</li>
                ))}
              </ol>
            </div>
          )}

          {/* Tracklist for Radio Stations */}
          {entry.tracklist && entry.tracklist.length > 0 && (
            <div className="space-y-1.5">
              <h3 className="text-xs font-bold">
                Licensed Tracklist ({entry.tracklist.length})
              </h3>
              <ol className="vice-subsurface rounded-xl p-3 space-y-1.5 text-xs">
                {entry.tracklist.map((track, idx) => (
                  <li
                    key={`${track.title}-${track.artist}`}
                    className="flex items-baseline justify-between gap-2"
                  >
                    <span className="font-semibold truncate">
                      {idx + 1}. {track.title}
                    </span>
                    <span className="text-[11px] text-[#6D2869] dark:text-[#E9D5FF]/75 shrink-0">
                      {track.artist}
                    </span>
                  </li>
                ))}
              </ol>
            </div>
          )}

          {/* Unboxed Metadata Line + WikiGTAVI Footer */}
          <div className="pt-2 border-t border-[#A21CAF]/16 dark:border-[#F472B6]/20 flex flex-wrap items-center justify-between gap-2 text-[11px]">
            <span className="text-[#6D2869] dark:text-[#E9D5FF]/80">
              Baseline {entry.baselineVersion}
              {isPatched ? ' · WikiGTAVI Patched' : ''}
            </span>
            <div className="flex items-center gap-3">
              {isPatched && (
                <button
                  type="button"
                  data-testid="codex-revert-patch-btn"
                  onClick={() => onRevertEntryPatch(entry.id)}
                  className="inline-flex items-center gap-1 font-semibold text-amber-700 dark:text-amber-300 hover:underline cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" aria-hidden="true" />
                  <span>Revert Patch</span>
                </button>
              )}
              <a
                href={entry.wikigtaviUrl || WIKIGTAVI_GUIDES_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 font-semibold text-[#9D174D] dark:text-[#FBCFE8] hover:underline"
              >
                <span>www.wikigtavi.com</span>
                <ExternalLink className="w-3 h-3" aria-hidden="true" />
              </a>
            </div>
          </div>
        </div>
      );
    };

    return (
      <section
        aria-label="GTA-VI Planner: Leonida Codex"
        data-testid="leonida-codex-workspace"
        className="w-full h-full flex flex-col overflow-hidden bg-[#FAF0F8] dark:bg-[#160921] text-[#3B0F4C] dark:text-[#FDF4FF]"
      >
        <div className="flex-1 min-h-0 overflow-y-auto atlas-scroll-smooth pt-[108px] md:pt-[78px] pb-12 px-4 sm:px-6 lg:px-8">
          <div className="max-w-[1440px] mx-auto space-y-5">
            {/* Editorial Masthead */}
            <header className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-4 border-b border-[#A21CAF]/18 dark:border-[#F472B6]/22">
              <div className="space-y-1 min-w-0">
                <p className="text-xs font-semibold text-[#BE185D] dark:text-[#F472B6] font-mono-tabular">
                  {telemetry.totalEntries.toLocaleString()} Bundled Entries
                  <span aria-hidden="true"> · </span>
                  12 Databases
                  <span aria-hidden="true"> · </span>
                  Instant Offline Ready
                  {telemetry.patchedEntriesCount > 0 && (
                    <>
                      <span aria-hidden="true"> · </span>
                      {telemetry.patchedEntriesCount} Wiki Patched
                    </>
                  )}
                </p>
                <h1 className="font-display text-3xl sm:text-4xl font-extrabold tracking-wide text-balance leading-tight">
                  GTA-VI Planner: Leonida Codex
                </h1>
                <p className="text-xs sm:text-sm text-[#5B216E] dark:text-[#E9D5FF]/85 max-w-2xl">
                  Complete 3-pillar Leonida encyclopedia stored locally for zero-latency search, checklists, and 5-stat telemetry, using{' '}
                  <a
                    href={WIKIGTAVI_GUIDES_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-semibold underline text-[#9D174D] dark:text-[#FBCFE8]"
                  >
                    www.wikigtavi.com
                  </a>{' '}
                  strictly to check for new updates and field diffs.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                <div className="text-left sm:text-right mr-1">
                  <div className="text-[11px] font-medium text-[#6D2869] dark:text-[#E9D5FF]/80">
                    Codex Checklist
                  </div>
                  <div className="flex items-baseline gap-2">
                    <span
                      data-testid="codex-checklist-count"
                      className="font-display text-2xl font-extrabold font-mono-tabular"
                    >
                      {telemetry.checkedEntries}/{telemetry.totalEntries}
                    </span>
                    <span className="text-xs font-mono-tabular text-[#6D2869] dark:text-[#E9D5FF]/80">
                      ({telemetry.completionPercent}%)
                    </span>
                  </div>
                </div>

                <button
                  type="button"
                  data-testid="codex-check-updates-btn"
                  disabled={isCheckingUpdates}
                  onClick={() => void handleCheckUpdates()}
                  className="vice-dock-pill inline-flex items-center gap-1.5 min-h-10 px-3.5 py-2 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
                >
                  {isCheckingUpdates ? (
                    <Loader2
                      className="w-4 h-4 animate-spin shrink-0"
                      aria-hidden="true"
                    />
                  ) : (
                    <RefreshCw className="w-4 h-4 shrink-0" aria-hidden="true" />
                  )}
                  <span>
                    {isCheckingUpdates ? 'Checking WikiGTAVI...' : 'Check Updates'}
                  </span>
                </button>

                <button
                  type="button"
                  data-testid="codex-export-pdf-btn"
                  onClick={() => setPdfModalOpen(true)}
                  className="vice-dock-pill inline-flex items-center gap-1.5 min-h-10 px-3.5 py-2 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <FileDown className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>Export PDF</span>
                </button>

                <button
                  type="button"
                  data-testid="codex-open-map-btn"
                  onClick={onSwitchToMap}
                  className="vice-cta-primary inline-flex items-center gap-2 min-h-10 px-4 py-2 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <MapIcon className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>Open 3D Map</span>
                </button>
              </div>
            </header>

            {/* Manual WikiGTAVI Delta Update Diff Panel */}
            {showUpdateDrawer && (
              <div
                data-testid="codex-updates-panel"
                className="vice-glass-panel rounded-2xl p-4 sm:p-5 space-y-3"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="space-y-1">
                    <div className="text-xs font-bold text-[#BE185D] dark:text-[#F472B6] inline-flex items-center gap-1.5">
                      <Shield className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span>WikiGTAVI Delta Update Inspector</span>
                    </div>
                    {isCheckingUpdates ? (
                      <p className="text-xs text-[#5B216E] dark:text-[#E9D5FF]/85">
                        Querying www.wikigtavi.com for field diffs against baseline{' '}
                        {LEONIDA_CODEX_BASELINE_VERSION}...
                      </p>
                    ) : updateError ? (
                      <p
                        role="alert"
                        className="text-xs font-medium text-rose-700 dark:text-[#FFA3B0]"
                      >
                        {updateError}
                      </p>
                    ) : updateResponse ? (
                      <p className="text-xs text-[#5B216E] dark:text-[#E9D5FF]/90">
                        <strong className="font-semibold">
                          {updateResponse.status === 'updates-available'
                            ? `${updateResponse.candidates.length} update diff(s) detected`
                            : updateResponse.status === 'up-to-date'
                              ? 'Local Codex is Up-to-Date'
                              : 'Source Status Notice'}
                        </strong>
                        {' — '}
                        {updateResponse.note}
                      </p>
                    ) : null}
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {updateResponse && updateResponse.candidates.length > 0 && (
                      <button
                        type="button"
                        data-testid="codex-apply-all-updates-btn"
                        onClick={() =>
                          onApplyAllPatchCandidates(updateResponse.candidates)
                        }
                        className="vice-cta-primary min-h-8 px-3 py-1 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap"
                      >
                        Apply All ({updateResponse.candidates.length})
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setShowUpdateDrawer(false)}
                      aria-label="Dismiss WikiGTAVI update inspector"
                      className="w-8 h-8 rounded-lg border border-[#A21CAF]/22 dark:border-[#F472B6]/26 flex items-center justify-center cursor-pointer"
                    >
                      <X className="w-4 h-4" aria-hidden="true" />
                    </button>
                  </div>
                </div>

                {updateResponse && updateResponse.candidates.length > 0 && (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1">
                    {updateResponse.candidates.map((cand) => {
                      const alreadyApplied = Boolean(appliedPatches[cand.entryId]);
                      return (
                        <div
                          key={cand.id}
                          className="vice-subsurface rounded-xl p-3 space-y-2 text-xs"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-bold">{cand.entryName}</span>
                            {alreadyApplied ? (
                              <button
                                type="button"
                                onClick={() => onRevertEntryPatch(cand.entryId)}
                                className="text-[11px] font-semibold text-amber-700 dark:text-amber-300 hover:underline cursor-pointer"
                              >
                                Revert Applied Patch
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() => onApplyPatchCandidate(cand)}
                                className="vice-cta-primary px-2.5 py-1 rounded-md text-[11px] font-semibold cursor-pointer"
                              >
                                Apply Patch
                              </button>
                            )}
                          </div>
                          <p className="text-[11px] text-[#5B216E] dark:text-[#E9D5FF]/85">
                            {cand.summary}
                          </p>
                          {cand.diffs.map((d) => (
                            <div
                              key={`${cand.id}-${d.field}`}
                              className="text-[11px] font-mono-tabular bg-black/5 dark:bg-white/5 rounded-md p-2 space-y-0.5"
                            >
                              <div className="font-semibold">{d.label}</div>
                              <div className="opacity-75 line-through">
                                {d.previousValue}
                              </div>
                              <div className="text-[#0F766E] dark:text-[#5EEAD4]">
                                {d.newValue}
                              </div>
                            </div>
                          ))}
                        </div>
                      );
                    })}
                  </div>
                )}

                {updateResponse && updateResponse.sources.length > 0 && (
                  <div className="flex flex-wrap items-center gap-3 text-[11px] pt-1">
                    {updateResponse.sources.map((src) => (
                      <a
                        key={src.uri}
                        href={src.uri}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 font-semibold text-[#9D174D] dark:text-[#FBCFE8] hover:underline"
                      >
                        <span>{src.title}</span>
                        <ExternalLink className="w-3 h-3" aria-hidden="true" />
                      </a>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Main 3-Column / Responsive Codex Workbench */}
            <div className="grid grid-cols-1 lg:grid-cols-[260px_1fr] xl:grid-cols-[260px_1fr_360px] gap-5 items-start">
              {/* Column 1: 3 Pillars & 12 Database Selector */}
              <aside
                aria-label="Leonida Codex 12 databases"
                className="vice-glass-panel rounded-2xl p-3.5 space-y-4 lg:sticky lg:top-4"
              >
                <button
                  type="button"
                  data-testid="codex-cat-all"
                  aria-pressed={activeCategory === 'all' && activePillar === 'all'}
                  onClick={() => {
                    onChangeActiveCategory('all');
                    setActivePillar('all');
                  }}
                  className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-xl text-xs font-bold cursor-pointer transition-colors ${
                    activeCategory === 'all' && activePillar === 'all'
                      ? 'vice-cta-primary'
                      : 'hover:bg-[#A21CAF]/10 dark:hover:bg-white/8 text-[#3B0F4C] dark:text-[#FDF4FF]'
                  }`}
                >
                  <span>All 12 Databases</span>
                  <span className="font-mono-tabular">
                    {telemetry.checkedEntries}/{telemetry.totalEntries}
                  </span>
                </button>

                <div className="space-y-4">
                  {LEONIDA_CODEX_PILLARS.map((pillar) => {
                    const pCounts = telemetry.countsByPillar[pillar.id];
                    const pillarDbs = LEONIDA_CODEX_DATABASES.filter(
                      (db) => db.pillar === pillar.id
                    );
                    return (
                      <div key={pillar.id} className="space-y-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            onChangeActiveCategory('all');
                            setActivePillar(pillar.id);
                          }}
                          className={`w-full flex items-center justify-between px-2 py-1 text-[11px] font-bold uppercase tracking-wider cursor-pointer rounded-md ${
                            activeCategory === 'all' && activePillar === pillar.id
                              ? 'text-[#BE185D] dark:text-[#F472B6] bg-[#BE185D]/10 dark:bg-[#F472B6]/14'
                              : 'text-[#6D2869] dark:text-[#E9D5FF]/75 hover:text-[#3B0F4C] dark:hover:text-white'
                          }`}
                        >
                          <span>{pillar.label}</span>
                          <span className="font-mono-tabular">
                            {pCounts?.total ?? 0}
                          </span>
                        </button>

                        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-1 gap-1">
                          {pillarDbs.map((db) => {
                            const Icon = getCategoryIcon(db.id);
                            const counts = telemetry.countsByCategory[db.id];
                            const isSelected = activeCategory === db.id;
                            return (
                              <button
                                key={db.id}
                                type="button"
                                data-testid={`codex-cat-${db.id}`}
                                aria-pressed={isSelected}
                                onClick={() => onChangeActiveCategory(db.id)}
                                className={`w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl text-xs font-semibold cursor-pointer transition-colors ${
                                  isSelected
                                    ? 'vice-cta-primary'
                                    : 'text-[#3B0F4C] dark:text-[#FDF4FF] hover:bg-[#A21CAF]/10 dark:hover:bg-white/8'
                                }`}
                              >
                                <span className="inline-flex items-center gap-2 min-w-0">
                                  <Icon
                                    className="w-3.5 h-3.5 shrink-0"
                                    aria-hidden="true"
                                  />
                                  <span className="truncate">{db.label}</span>
                                </span>
                                <span className="font-mono-tabular text-[11px] shrink-0 opacity-90">
                                  {counts ? `${counts.checked}/${counts.total}` : db.targetCount}
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </aside>

              {/* Column 2: Search, Sub-Filters & Paginated Card Grid */}
              <div className="min-w-0 space-y-4">
                {/* Category Description + Filter Controls */}
                <div className="vice-glass-panel rounded-2xl p-4 space-y-3">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <div>
                      <h2 className="font-display text-xl font-extrabold">
                        {activeCategoryMeta
                          ? `${activeCategoryMeta.label} (${filteredEntries.length})`
                          : `Complete Codex Catalog (${filteredEntries.length})`}
                      </h2>
                      <p className="text-xs text-[#5B216E] dark:text-[#E9D5FF]/80">
                        {activeCategoryMeta
                          ? `${activeCategoryMeta.description} · Fields: ${activeCategoryMeta.keyFieldsLabel}`
                          : 'Unified view across People & World, Arsenal, and Life & Culture.'}
                      </p>
                    </div>
                    {hasNarrowedFilters && (
                      <button
                        type="button"
                        data-testid="codex-reset-filters-btn"
                        onClick={handleResetFilters}
                        className="text-xs font-semibold text-[#9D174D] dark:text-[#FBCFE8] hover:underline cursor-pointer"
                      >
                        Reset Filters
                      </button>
                    )}
                  </div>

                  {/* Search + Region + Completion Filter */}
                  <div className="grid grid-cols-1 sm:grid-cols-[1fr_180px_auto] gap-2.5">
                    <div className="relative">
                      <label htmlFor="codex-search-input" className="sr-only">
                        Search Leonida Codex
                      </label>
                      <Search
                        className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[#6D2869] dark:text-[#E9D5FF]/70 pointer-events-none"
                        aria-hidden="true"
                      />
                      <input
                        id="codex-search-input"
                        data-testid="codex-search-input"
                        type="search"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder="Search characters, guns, cars, fences, DJs, tracks..."
                        className="vice-input w-full min-h-9 pl-9 pr-3 py-1.5 rounded-xl text-xs"
                      />
                    </div>

                    <div>
                      <label htmlFor="codex-region-select" className="sr-only">
                        Filter by Leonida region
                      </label>
                      <select
                        id="codex-region-select"
                        data-testid="codex-region-select"
                        value={regionId}
                        onChange={(e) =>
                          setRegionId(
                            e.target.value as LeonidaRegionId | 'all'
                          )
                        }
                        className="vice-input w-full min-h-9 px-2.5 py-1.5 rounded-xl text-xs font-medium"
                      >
                        <option value="all">All Leonida Regions</option>
                        {GTADB_REGION_JUMPS.map((r) => (
                          <option key={r.id} value={r.id}>
                            {r.label}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div
                      role="group"
                      aria-label="Filter by completion status"
                      className="inline-flex items-center gap-0.5 p-1 vice-segmented-track rounded-xl"
                    >
                      {(
                        [
                          { id: 'all', label: 'All' },
                          { id: 'checked', label: 'Checked' },
                          { id: 'remaining', label: 'Remaining' },
                        ] as const
                      ).map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          aria-pressed={completionFilter === opt.id}
                          onClick={() => setCompletionFilter(opt.id)}
                          className={`min-h-7 px-2.5 py-1 text-xs font-semibold rounded-lg cursor-pointer whitespace-nowrap ${
                            completionFilter === opt.id
                              ? 'vice-cta-primary'
                              : 'text-[#5B216E] dark:text-[#E9D5FF]'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Category-Specific Sub-Filters */}
                  {subFilters.length > 1 && (
                    <div
                      role="group"
                      aria-label="Category sub-filters"
                      className="flex flex-wrap items-center gap-1.5 pt-0.5"
                    >
                      {subFilters.map((sf) => {
                        const active = subFilter === sf.id;
                        return (
                          <button
                            key={sf.id}
                            type="button"
                            data-testid={`codex-subfilter-${sf.id}`}
                            aria-pressed={active}
                            onClick={() => setSubFilter(sf.id)}
                            className={`min-h-8 px-3 py-1 rounded-xl text-xs font-semibold cursor-pointer whitespace-nowrap transition-colors ${
                              active
                                ? 'vice-cta-primary'
                                : 'vice-dock-pill'
                            }`}
                          >
                            {sf.label}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Cards Grid */}
                {visibleEntries.length === 0 ? (
                  <div className="vice-glass-panel rounded-2xl p-8 text-center space-y-2">
                    <p className="font-display text-lg font-bold">
                      No matching Codex entries
                    </p>
                    <p className="text-xs text-[#5B216E] dark:text-[#E9D5FF]/80">
                      Try clearing your search query or switching regions.
                    </p>
                    <button
                      type="button"
                      onClick={handleResetFilters}
                      className="vice-cta-primary min-h-9 px-4 py-1.5 rounded-xl text-xs font-semibold cursor-pointer"
                    >
                      Show All 1,359 Entries
                    </button>
                  </div>
                ) : (
                  <>
                    <div
                      data-testid="codex-cards-grid"
                      className="grid grid-cols-1 md:grid-cols-2 gap-3"
                    >
                      {visibleEntries.map((entry) => {
                        const isChecked = checkedSet.has(entry.id);
                        const isSelected = selectedEntry?.id === entry.id;
                        const priceLabel = getEntryPriceLabel(entry);
                        const metaParts = [
                          entry.regionLabel,
                          entry.weaponClass ??
                            entry.vehicleClass ??
                            entry.businessRole ??
                            entry.habitat ??
                            entry.missionKind ??
                            entry.propertyType ??
                            entry.sectorType ??
                            entry.genre,
                          priceLabel,
                          entry.missable ? 'Missable' : null,
                          entry.isWikiUpdated ? 'Wiki Patched' : null,
                        ].filter((v): v is string => Boolean(v));

                        return (
                          <article
                            key={entry.id}
                            data-testid={`codex-card-${entry.id}`}
                            className={`rounded-2xl p-3.5 border transition-colors flex flex-col justify-between gap-2.5 ${
                              isSelected
                                ? 'bg-[#BE185D]/10 dark:bg-[#F472B6]/14 border-[#BE185D]/50 dark:border-[#F472B6]/55'
                                : 'vice-glass-panel'
                            }`}
                          >
                            <div className="space-y-1.5">
                              <div className="flex items-start justify-between gap-2">
                                <button
                                  type="button"
                                  onClick={() => handleInspectEntry(entry.id)}
                                  className="text-left min-w-0 flex-1 cursor-pointer group"
                                >
                                  <h3 className="font-display text-lg font-bold leading-snug group-hover:text-[#BE185D] dark:group-hover:text-[#F472B6] truncate">
                                    {entry.name}
                                  </h3>
                                </button>

                                <button
                                  type="button"
                                  data-testid={`codex-check-${entry.id}`}
                                  aria-label={`Mark ${entry.name} as owned or completed`}
                                  aria-pressed={isChecked}
                                  onClick={() => onToggleChecked(entry)}
                                  className={`w-6 h-6 rounded-md border flex items-center justify-center shrink-0 cursor-pointer transition-colors ${
                                    isChecked
                                      ? 'bg-[#0D9488] border-[#0D9488] text-white'
                                      : 'border-[#A21CAF]/35 dark:border-[#F472B6]/45 hover:border-[#BE185D]'
                                  }`}
                                >
                                  {isChecked && (
                                    <Check className="w-3.5 h-3.5" aria-hidden="true" />
                                  )}
                                </button>
                              </div>

                              {/* Zero-pill typographic metadata row */}
                              <div className="text-[11px] font-medium text-[#6D2869] dark:text-[#E9D5FF]/85 font-mono-tabular truncate">
                                {metaParts.join(' · ')}
                              </div>

                              <p className="text-xs text-[#3B0F4C]/90 dark:text-[#FDF4FF]/88 line-clamp-2 leading-relaxed">
                                {entry.summary}
                              </p>

                              {entry.weaponStats && (
                                <StatBarsGrid
                                  compact
                                  rows={[
                                    { label: 'DMG', value: entry.weaponStats.damage },
                                    { label: 'ROF', value: entry.weaponStats.fireRate },
                                    { label: 'RNG', value: entry.weaponStats.range },
                                    { label: 'ACC', value: entry.weaponStats.accuracy },
                                    { label: 'MOB', value: entry.weaponStats.mobility },
                                  ]}
                                />
                              )}

                              {entry.vehicleStats && (
                                <StatBarsGrid
                                  compact
                                  rows={[
                                    { label: 'SPD', value: entry.vehicleStats.topSpeed },
                                    { label: 'ACC', value: entry.vehicleStats.acceleration },
                                    { label: 'BRK', value: entry.vehicleStats.braking },
                                    { label: 'HND', value: entry.vehicleStats.handling },
                                    { label: 'ARM', value: entry.vehicleStats.armor },
                                  ]}
                                />
                              )}
                            </div>

                            <div className="flex items-center justify-between gap-2 pt-1 border-t border-[#A21CAF]/12 dark:border-[#F472B6]/16 text-[11px]">
                              <button
                                type="button"
                                onClick={() => handleInspectEntry(entry.id)}
                                className="font-semibold text-[#9D174D] dark:text-[#FBCFE8] hover:underline cursor-pointer"
                              >
                                Inspect Dossier
                              </button>

                              <div className="flex items-center gap-3">
                                {entry.linkedStoryMissionId && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      onOpenMissionInGuide(
                                        entry.linkedStoryMissionId!
                                      )
                                    }
                                    className="font-semibold text-[#5B216E] dark:text-[#E9D5FF] hover:text-[#BE185D] cursor-pointer"
                                  >
                                    Walkthrough
                                  </button>
                                )}
                                <button
                                  type="button"
                                  onClick={() => onPinEntryOnMap(entry)}
                                  className="inline-flex items-center gap-1 font-semibold text-[#5B216E] dark:text-[#E9D5FF] hover:text-[#BE185D] cursor-pointer"
                                >
                                  <MapPin className="w-3 h-3" aria-hidden="true" />
                                  <span>Pin</span>
                                </button>
                              </div>
                            </div>
                          </article>
                        );
                      })}
                    </div>

                    {visibleEntries.length < filteredEntries.length && (
                      <div className="flex items-center justify-center pt-2">
                        <button
                          type="button"
                          data-testid="codex-load-more-btn"
                          onClick={() =>
                            setVisibleLimit((cur) => cur + PAGE_SIZE)
                          }
                          className="vice-dock-pill min-h-10 px-5 py-2 rounded-xl text-xs font-semibold cursor-pointer font-mono-tabular"
                        >
                          Load More ({visibleEntries.length} of{' '}
                          {filteredEntries.length} shown)
                        </button>
                      </div>
                    )}
                  </>
                )}
              </div>

              {/* Column 3: Sticky Desktop Detail Inspector */}
              <aside
                ref={inspectorRef}
                aria-label="Selected Codex Entry Inspector"
                data-testid="codex-detail-inspector"
                className="vice-glass-panel rounded-2xl p-4 sm:p-5 xl:sticky xl:top-4"
              >
                {selectedEntry ? (
                  renderDetailInspectorBody(selectedEntry)
                ) : (
                  <p className="text-xs text-[#5B216E] dark:text-[#E9D5FF]/80">
                    Select any Codex entry to inspect detailed telemetry, tracklists, spawn points, and walkthrough data.
                  </p>
                )}
              </aside>
            </div>
          </div>
        </div>

        {/* Codex Vector PDF Studio Modal */}
        <CodexPdfModal
          open={pdfModalOpen}
          onClose={() => setPdfModalOpen(false)}
          allEntries={entries}
          filteredEntries={filteredEntries}
          checkedSet={checkedSet}
          activeCategory={activeCategory}
          activePillar={activePillar}
        />
      </section>
    );
  }
);
