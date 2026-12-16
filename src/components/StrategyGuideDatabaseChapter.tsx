import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  Check,
  ExternalLink,
  FileDown,
  MapPin,
  Search,
  X,
} from 'lucide-react';
import {
  LEONIDA_CODEX_DATABASES,
  LEONIDA_CODEX_PILLARS,
} from '../data/leonidaCodexCatalog';
import type {
  CodexDatabaseId,
  CodexEntry,
  CodexPillarId,
} from '../types/codex';
import type { LeonidaRegionId } from '../types/map';
import {
  getCodexCategoryIcon,
  getCodexEntryPriceLabel,
} from '../utils/codexDisplayHelpers';
import { GTADB_REGION_JUMPS } from '../utils/gtadbGeo';
import {
  type CodexCompletionFilter,
  computeCodexTelemetry,
  filterCodexEntries,
  getCodexSubFiltersForCategory,
} from '../utils/leonidaCodexStore';
import { WIKIGTAVI_GUIDES_URL } from '../utils/wikigtaviSource';
import { CodexPdfModal } from './CodexPdfModal';

interface StrategyGuideDatabaseChapterProps {
  sheetSurfaceClass: string;
  subCardClass: string;
  mutedToneClass: string;
  entries: ReadonlyArray<CodexEntry>;
  checkedSet: ReadonlySet<string>;
  activeCategory: CodexDatabaseId;
  onChangeActiveCategory: (category: CodexDatabaseId) => void;
  selectedEntryId: string | null;
  onSelectEntryId: (id: string | null) => void;
  onToggleChecked: (entry: CodexEntry) => void;
  onPinEntryOnMap: (entry: CodexEntry) => void;
  onOpenMissionWalkthrough: (missionId: string) => void;
  onBackToMenu: () => void;
  onOpenFullCodex?: () => void;
  isSplitPane: boolean;
}

const PAGE_SIZE = 36;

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
              ? 'flex items-center justify-between text-[10px] font-mono-tabular opacity-85'
              : 'w-14 shrink-0 font-semibold'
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

export const StrategyGuideDatabaseChapter: React.FC<StrategyGuideDatabaseChapterProps> =
  React.memo(
    ({
      sheetSurfaceClass,
      subCardClass,
      mutedToneClass,
      entries,
      checkedSet,
      activeCategory,
      onChangeActiveCategory,
      selectedEntryId,
      onSelectEntryId,
      onToggleChecked,
      onPinEntryOnMap,
      onOpenMissionWalkthrough,
      onBackToMenu,
      onOpenFullCodex,
      isSplitPane,
    }) => {
      const [searchQuery, setSearchQuery] = useState('');
      const [regionId, setRegionId] = useState<LeonidaRegionId | 'all'>('all');
      const [subFilter, setSubFilter] = useState<string>('all');
      const [completionFilter, setCompletionFilter] =
        useState<CodexCompletionFilter>('all');
      const [visibleLimit, setVisibleLimit] = useState(PAGE_SIZE);
      const [pdfModalOpen, setPdfModalOpen] = useState(false);
      const dossierRef = useRef<HTMLElement | null>(null);

      useEffect(() => {
        setSubFilter('all');
        setVisibleLimit(PAGE_SIZE);
      }, [activeCategory]);

      useEffect(() => {
        setVisibleLimit(PAGE_SIZE);
      }, [searchQuery, regionId, subFilter, completionFilter]);

      const activeDbMeta = useMemo(
        () =>
          LEONIDA_CODEX_DATABASES.find((d) => d.id === activeCategory) ??
          LEONIDA_CODEX_DATABASES[0],
        [activeCategory]
      );

      const activePillarId: CodexPillarId = activeDbMeta.pillar;

      const siblingCategories = useMemo(
        () =>
          LEONIDA_CODEX_DATABASES.filter((d) => d.pillar === activePillarId),
        [activePillarId]
      );

      const telemetry = useMemo(
        () => computeCodexTelemetry(entries, checkedSet),
        [entries, checkedSet]
      );

      const subFilters = useMemo(
        () => getCodexSubFiltersForCategory(activeCategory),
        [activeCategory]
      );

      const filteredEntries = useMemo(
        () =>
          filterCodexEntries(
            entries,
            {
              pillar: 'all',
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

      const selectedEntry = useMemo(() => {
        const matchInCategory = filteredEntries.find(
          (e) => e.id === selectedEntryId
        );
        if (matchInCategory) return matchInCategory;
        const direct = entries.find(
          (e) => e.id === selectedEntryId && e.category === activeCategory
        );
        return direct ?? filteredEntries[0] ?? null;
      }, [filteredEntries, entries, selectedEntryId, activeCategory]);

      const handleSelectRow = (entryId: string) => {
        onSelectEntryId(entryId);
        if (typeof window !== 'undefined' && window.innerWidth < 1280) {
          window.requestAnimationFrame(() => {
            dossierRef.current?.scrollIntoView({
              behavior: 'smooth',
              block: 'start',
            });
          });
        }
      };

      const handleSelectPillar = (pillarId: CodexPillarId) => {
        const firstDb = LEONIDA_CODEX_DATABASES.find(
          (d) => d.pillar === pillarId
        );
        if (firstDb) {
          onChangeActiveCategory(firstDb.id);
        }
      };

      const activeCounts = telemetry.countsByCategory[activeCategory];

      return (
        <div
          data-testid="strategy-guide-database-chapter"
          className="space-y-5"
        >
          {/* Calm Chapter Navigation Header */}
          <div className={`${sheetSurfaceClass} rounded-2xl p-4 sm:p-5 space-y-4`}>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  data-testid="guide-db-back-menu-btn"
                  onClick={onBackToMenu}
                  className="vice-dock-pill inline-flex items-center gap-1.5 min-h-9 px-3 py-1.5 rounded-xl text-xs font-semibold cursor-pointer whitespace-nowrap"
                >
                  <ArrowLeft className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>Guide Menu</span>
                </button>

                {/* Pillar Selector (3 Clean Sections) */}
                <div
                  role="group"
                  aria-label="Leonida reference sections"
                  className="inline-flex items-center gap-1 p-1 vice-segmented-track rounded-xl overflow-x-auto max-w-full"
                >
                  {LEONIDA_CODEX_PILLARS.map((pillar) => {
                    const isActive = pillar.id === activePillarId;
                    return (
                      <button
                        key={pillar.id}
                        type="button"
                        data-testid={`guide-db-pillar-${pillar.id}`}
                        aria-pressed={isActive}
                        onClick={() => handleSelectPillar(pillar.id)}
                        className={`min-h-8 px-2.5 py-1 text-xs font-semibold rounded-lg whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                          isActive
                            ? 'vice-cta-primary'
                            : 'text-[#5B216E] dark:text-[#E9D5FF] hover:text-[#3B0F4C] dark:hover:text-white'
                        }`}
                      >
                        {pillar.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="flex items-center gap-2">
                {onOpenFullCodex && !isSplitPane && (
                  <button
                    type="button"
                    data-testid="guide-db-open-codex-updates"
                    onClick={onOpenFullCodex}
                    className="text-xs font-semibold text-[#9D174D] dark:text-[#FBCFE8] hover:underline cursor-pointer whitespace-nowrap px-2"
                  >
                    Check WikiGTAVI Updates
                  </button>
                )}

                <button
                  type="button"
                  data-testid="guide-db-export-pdf-btn"
                  onClick={() => setPdfModalOpen(true)}
                  className="vice-dock-pill inline-flex items-center gap-1.5 min-h-9 px-3 py-1.5 rounded-xl text-xs font-semibold cursor-pointer whitespace-nowrap"
                >
                  <FileDown className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>Export Chapter PDF</span>
                </button>
              </div>
            </div>

            {/* Only the 4 Sibling Categories inside the Active Pillar */}
            <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#A21CAF]/14 dark:border-[#F472B6]/18">
              <div
                role="tablist"
                aria-label={`${activeDbMeta.label} pillar databases`}
                className="flex flex-wrap items-center gap-1.5"
              >
                {siblingCategories.map((db) => {
                  const Icon = getCodexCategoryIcon(db.id);
                  const counts = telemetry.countsByCategory[db.id];
                  const selected = db.id === activeCategory;
                  return (
                    <button
                      key={db.id}
                      type="button"
                      role="tab"
                      aria-selected={selected}
                      data-testid={`guide-db-tab-${db.id}`}
                      onClick={() => onChangeActiveCategory(db.id)}
                      className={`inline-flex items-center gap-1.5 min-h-9 px-3 py-1.5 rounded-xl text-xs font-semibold cursor-pointer whitespace-nowrap transition-colors ${
                        selected
                          ? 'vice-cta-primary'
                          : 'vice-dock-pill'
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span>{db.label}</span>
                      <span className="font-mono-tabular opacity-85">
                        {counts ? `${counts.checked}/${counts.total}` : db.targetCount}
                      </span>
                    </button>
                  );
                })}
              </div>

              <div className={`text-xs font-mono-tabular ${mutedToneClass}`}>
                {activeDbMeta.label} · {activeCounts?.checked ?? 0}/
                {activeCounts?.total ?? activeDbMeta.targetCount} checked
              </div>
            </div>

            {/* Clean Search + Region + Status + Optional Category Sub-Filter */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
              <div className="relative sm:col-span-2 lg:col-span-1">
                <Search
                  className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[#6D2869] dark:text-[#E9D5FF]/70 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  data-testid="guide-db-search-input"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={`Filter ${activeDbMeta.label.toLowerCase()}...`}
                  aria-label={`Search ${activeDbMeta.label}`}
                  className="vice-input w-full min-h-9 pl-9 pr-8 py-1.5 rounded-xl text-xs"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    aria-label="Clear filter"
                    className="absolute right-2 top-1/2 -translate-y-1/2 w-6 h-6 rounded-full flex items-center justify-center hover:bg-[#A21CAF]/10 dark:hover:bg-white/10 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                )}
              </div>

              <select
                value={regionId}
                onChange={(e) =>
                  setRegionId(e.target.value as LeonidaRegionId | 'all')
                }
                aria-label="Filter by region"
                className="vice-input min-h-9 px-3 py-1.5 rounded-xl text-xs font-medium"
              >
                <option value="all">All 7 Leonida Regions</option>
                {GTADB_REGION_JUMPS.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.label}
                  </option>
                ))}
              </select>

              <select
                value={completionFilter}
                onChange={(e) =>
                  setCompletionFilter(e.target.value as CodexCompletionFilter)
                }
                aria-label="Filter by completion status"
                className="vice-input min-h-9 px-3 py-1.5 rounded-xl text-xs font-medium"
              >
                <option value="all">All Statuses</option>
                <option value="unchecked">Unchecked Only</option>
                <option value="checked">Checked / Owned</option>
              </select>

              {subFilters.length > 0 ? (
                <select
                  data-testid="guide-db-subfilter-select"
                  value={subFilter}
                  onChange={(e) => setSubFilter(e.target.value)}
                  aria-label={`Filter ${activeDbMeta.label} specialization`}
                  className="vice-input min-h-9 px-3 py-1.5 rounded-xl text-xs font-medium"
                >
                  <option value="all">All {activeDbMeta.label}</option>
                  {subFilters.map((sf) => (
                    <option key={sf.id} value={sf.id}>
                      {sf.label}
                    </option>
                  ))}
                </select>
              ) : (
                <div className={`flex items-center text-xs font-mono-tabular px-2 ${mutedToneClass}`}>
                  Showing {filteredEntries.length.toLocaleString()} record
                  {filteredEntries.length === 1 ? '' : 's'}
                </div>
              )}
            </div>
          </div>

          {/* 2-Column Editorial List + Dossier Reader */}
          <div
            className={
              isSplitPane
                ? 'space-y-4'
                : 'grid grid-cols-1 xl:grid-cols-[1fr_410px] gap-5 items-start'
            }
          >
            {/* Left Column: Clean Scannable Entry Menu */}
            <div className={`${sheetSurfaceClass} rounded-2xl overflow-hidden`}>
              <div className="px-4 py-3 border-b border-[#A21CAF]/14 dark:border-[#F472B6]/18 flex items-center justify-between gap-2">
                <div>
                  <h2 className="font-display text-lg font-extrabold">
                    {activeDbMeta.label}
                  </h2>
                  <p className={`text-xs ${mutedToneClass}`}>
                    {activeDbMeta.description}
                  </p>
                </div>
                <span className={`text-xs font-mono-tabular shrink-0 ${mutedToneClass}`}>
                  {visibleEntries.length}/{filteredEntries.length}
                </span>
              </div>

              {visibleEntries.length === 0 ? (
                <div className="p-8 text-center space-y-3">
                  <p className={`text-sm ${mutedToneClass}`}>
                    No {activeDbMeta.label.toLowerCase()} entries matched your filter.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setSearchQuery('');
                      setRegionId('all');
                      setSubFilter('all');
                      setCompletionFilter('all');
                    }}
                    className="vice-dock-pill px-3.5 py-1.5 rounded-xl text-xs font-semibold cursor-pointer"
                  >
                    Clear Filters
                  </button>
                </div>
              ) : (
                <div className="divide-y divide-[#A21CAF]/10 dark:divide-[#F472B6]/12">
                  {visibleEntries.map((entry) => {
                    const isSelected = selectedEntry?.id === entry.id;
                    const isChecked = checkedSet.has(entry.id);
                    const priceLabel = getCodexEntryPriceLabel(entry);

                    return (
                      <div
                        key={entry.id}
                        className={`px-4 py-3 flex items-start justify-between gap-3 transition-colors ${
                          isSelected
                            ? 'bg-[#BE185D]/10 dark:bg-[#F472B6]/14'
                            : 'hover:bg-[#A21CAF]/5 dark:hover:bg-white/4'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => onToggleChecked(entry)}
                          aria-label={
                            isChecked
                              ? `Uncheck ${entry.name}`
                              : `Mark ${entry.name} checked`
                          }
                          aria-pressed={isChecked}
                          className={`mt-0.5 w-6 h-6 rounded-md border flex items-center justify-center shrink-0 cursor-pointer transition-colors ${
                            isChecked
                              ? 'bg-[#BE185D] dark:bg-[#DB2777] border-[#BE185D] dark:border-[#DB2777] text-white'
                              : 'border-[#A21CAF]/35 dark:border-[#F472B6]/40 hover:border-[#BE185D]'
                          }`}
                        >
                          {isChecked && (
                            <Check className="w-3.5 h-3.5" aria-hidden="true" />
                          )}
                        </button>

                        <button
                          type="button"
                          data-testid={`guide-db-entry-${entry.id}`}
                          onClick={() => handleSelectRow(entry.id)}
                          className="min-w-0 flex-1 text-left space-y-1 cursor-pointer"
                        >
                          <div className="flex items-baseline justify-between gap-2">
                            <span
                              className={`text-sm font-bold leading-snug ${
                                isChecked ? 'line-through opacity-75' : ''
                              }`}
                            >
                              {entry.name}
                            </span>
                            {priceLabel && (
                              <span className="font-mono-tabular text-xs font-bold text-[#0F766E] dark:text-[#5EEAD4] shrink-0">
                                {priceLabel}
                              </span>
                            )}
                          </div>

                          <div className={`text-xs truncate ${mutedToneClass}`}>
                            {entry.subtitle} · {entry.regionLabel}
                            {entry.missable ? ' · Missable' : ''}
                          </div>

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
                                {
                                  label: 'ACC',
                                  value: entry.vehicleStats.acceleration,
                                },
                                { label: 'BRK', value: entry.vehicleStats.braking },
                                { label: 'HND', value: entry.vehicleStats.handling },
                                { label: 'ARM', value: entry.vehicleStats.armor },
                              ]}
                            />
                          )}
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}

              {visibleLimit < filteredEntries.length && (
                <div className="p-4 border-t border-[#A21CAF]/14 dark:border-[#F472B6]/18 text-center">
                  <button
                    type="button"
                    data-testid="guide-db-load-more-btn"
                    onClick={() => setVisibleLimit((v) => v + PAGE_SIZE)}
                    className="vice-dock-pill px-4 py-2 rounded-xl text-xs font-semibold cursor-pointer"
                  >
                    Show More ({visibleEntries.length} of{' '}
                    {filteredEntries.length.toLocaleString()})
                  </button>
                </div>
              )}
            </div>

            {/* Right Column: Sticky Editorial Dossier Reader */}
            <aside
              ref={dossierRef}
              data-testid="guide-db-dossier-reader"
              aria-label="Selected database entry dossier"
              className={`${sheetSurfaceClass} rounded-2xl p-5 space-y-4 ${
                isSplitPane ? '' : 'xl:sticky xl:top-4'
              }`}
            >
              {selectedEntry ? (
                (() => {
                  const isChecked = checkedSet.has(selectedEntry.id);
                  const priceLabel = getCodexEntryPriceLabel(selectedEntry);
                  const CatIcon = getCodexCategoryIcon(selectedEntry.category);

                  return (
                    <div className="space-y-4">
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#BE185D] dark:text-[#F472B6]">
                            <CatIcon
                              className="w-3.5 h-3.5 shrink-0"
                              aria-hidden="true"
                            />
                            <span className="capitalize">
                              {selectedEntry.category}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span>{selectedEntry.regionLabel}</span>
                          </span>
                          {priceLabel && (
                            <span className="font-mono-tabular text-xs font-bold text-[#0F766E] dark:text-[#5EEAD4]">
                              {priceLabel}
                            </span>
                          )}
                        </div>

                        <h3 className="font-display text-2xl font-extrabold leading-tight">
                          {selectedEntry.name}
                        </h3>
                        <p className={`text-xs font-medium ${mutedToneClass}`}>
                          {selectedEntry.subtitle}
                        </p>
                      </div>

                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          data-testid="guide-db-toggle-check"
                          aria-pressed={isChecked}
                          onClick={() => onToggleChecked(selectedEntry)}
                          className={`inline-flex items-center gap-1.5 min-h-9 px-3.5 py-1.5 rounded-xl text-xs font-semibold cursor-pointer ${
                            isChecked ? 'vice-cta-primary' : 'vice-dock-pill'
                          }`}
                        >
                          <Check
                            className="w-3.5 h-3.5 shrink-0"
                            aria-hidden="true"
                          />
                          <span>
                            {isChecked ? 'Checked / Owned' : 'Mark Checked'}
                          </span>
                        </button>

                        <button
                          type="button"
                          data-testid="guide-db-pin-map"
                          onClick={() => onPinEntryOnMap(selectedEntry)}
                          className="vice-dock-pill inline-flex items-center gap-1.5 min-h-9 px-3.5 py-1.5 rounded-xl text-xs font-semibold cursor-pointer"
                        >
                          <MapPin
                            className="w-3.5 h-3.5 shrink-0"
                            aria-hidden="true"
                          />
                          <span>Pin on 3D Map</span>
                        </button>

                        {selectedEntry.linkedStoryMissionId && (
                          <button
                            type="button"
                            data-testid="guide-db-open-walkthrough"
                            onClick={() =>
                              onOpenMissionWalkthrough(
                                selectedEntry.linkedStoryMissionId!
                              )
                            }
                            className="vice-dock-pill inline-flex items-center gap-1.5 min-h-9 px-3.5 py-1.5 rounded-xl text-xs font-semibold cursor-pointer"
                          >
                            <BookOpen
                              className="w-3.5 h-3.5 shrink-0"
                              aria-hidden="true"
                            />
                            <span>Walkthrough</span>
                          </button>
                        )}
                      </div>

                      <p className="text-sm leading-relaxed">
                        {selectedEntry.summary}
                      </p>

                      {selectedEntry.weaponStats && (
                        <div className={`${subCardClass} rounded-xl p-3.5 space-y-2.5`}>
                          <div className="text-xs font-bold">
                            Ammu-Nation Ballistics Profile
                          </div>
                          <StatBarsGrid
                            rows={[
                              {
                                label: 'DMG',
                                value: selectedEntry.weaponStats.damage,
                              },
                              {
                                label: 'ROF',
                                value: selectedEntry.weaponStats.fireRate,
                              },
                              {
                                label: 'RNG',
                                value: selectedEntry.weaponStats.range,
                              },
                              {
                                label: 'ACC',
                                value: selectedEntry.weaponStats.accuracy,
                              },
                              {
                                label: 'MOB',
                                value: selectedEntry.weaponStats.mobility,
                              },
                            ]}
                          />
                        </div>
                      )}

                      {selectedEntry.vehicleStats && (
                        <div className={`${subCardClass} rounded-xl p-3.5 space-y-2.5`}>
                          <div className="text-xs font-bold">
                            5-Stat Garage Telemetry
                          </div>
                          <StatBarsGrid
                            rows={[
                              {
                                label: 'Speed',
                                value: selectedEntry.vehicleStats.topSpeed,
                              },
                              {
                                label: 'Accel',
                                value: selectedEntry.vehicleStats.acceleration,
                              },
                              {
                                label: 'Braking',
                                value: selectedEntry.vehicleStats.braking,
                              },
                              {
                                label: 'Handle',
                                value: selectedEntry.vehicleStats.handling,
                              },
                              {
                                label: 'Armor',
                                value: selectedEntry.vehicleStats.armor,
                              },
                            ]}
                          />
                        </div>
                      )}

                      <dl
                        className={`${subCardClass} rounded-xl p-3.5 grid grid-cols-2 gap-x-3 gap-y-2.5 text-xs`}
                      >
                        <div>
                          <dt className={`text-[11px] ${mutedToneClass}`}>
                            District
                          </dt>
                          <dd className="font-semibold">
                            {selectedEntry.district}
                          </dd>
                        </div>
                        <div>
                          <dt className={`text-[11px] ${mutedToneClass}`}>
                            Region
                          </dt>
                          <dd className="font-semibold">
                            {selectedEntry.regionLabel}
                          </dd>
                        </div>
                        {selectedEntry.role && (
                          <div>
                            <dt className={`text-[11px] ${mutedToneClass}`}>
                              Role
                            </dt>
                            <dd className="font-semibold">
                              {selectedEntry.role}
                            </dd>
                          </div>
                        )}
                        {selectedEntry.voiceActor && (
                          <div>
                            <dt className={`text-[11px] ${mutedToneClass}`}>
                              Voice Actor
                            </dt>
                            <dd className="font-semibold">
                              {selectedEntry.voiceActor}
                            </dd>
                          </div>
                        )}
                        {selectedEntry.affiliation && (
                          <div>
                            <dt className={`text-[11px] ${mutedToneClass}`}>
                              Affiliation
                            </dt>
                            <dd className="font-semibold">
                              {selectedEntry.affiliation}
                            </dd>
                          </div>
                        )}
                        {selectedEntry.storyStatus && (
                          <div>
                            <dt className={`text-[11px] ${mutedToneClass}`}>
                              Story Status
                            </dt>
                            <dd className="font-semibold">
                              {selectedEntry.storyStatus}
                            </dd>
                          </div>
                        )}
                        {selectedEntry.leader && (
                          <div>
                            <dt className={`text-[11px] ${mutedToneClass}`}>
                              Faction Leader
                            </dt>
                            <dd className="font-semibold">
                              {selectedEntry.leader}
                            </dd>
                          </div>
                        )}
                        {selectedEntry.territory && (
                          <div>
                            <dt className={`text-[11px] ${mutedToneClass}`}>
                              Territory
                            </dt>
                            <dd className="font-semibold">
                              {selectedEntry.territory}
                            </dd>
                          </div>
                        )}
                        {selectedEntry.habitat && (
                          <div>
                            <dt className={`text-[11px] ${mutedToneClass}`}>
                              Habitat
                            </dt>
                            <dd className="font-semibold">
                              {selectedEntry.habitat}
                            </dd>
                          </div>
                        )}
                        {selectedEntry.weaponClass && (
                          <div>
                            <dt className={`text-[11px] ${mutedToneClass}`}>
                              Weapon Class
                            </dt>
                            <dd className="font-semibold">
                              {selectedEntry.weaponClass}
                            </dd>
                          </div>
                        )}
                        {selectedEntry.carryLimit && (
                          <div>
                            <dt className={`text-[11px] ${mutedToneClass}`}>
                              Carry Limit
                            </dt>
                            <dd className="font-semibold font-mono-tabular">
                              {selectedEntry.carryLimit}
                            </dd>
                          </div>
                        )}
                        {selectedEntry.manufacturer && (
                          <div>
                            <dt className={`text-[11px] ${mutedToneClass}`}>
                              Manufacturer
                            </dt>
                            <dd className="font-semibold">
                              {selectedEntry.manufacturer}
                            </dd>
                          </div>
                        )}
                        {selectedEntry.vehicleClass && (
                          <div>
                            <dt className={`text-[11px] ${mutedToneClass}`}>
                              Vehicle Class
                            </dt>
                            <dd className="font-semibold">
                              {selectedEntry.vehicleClass}
                            </dd>
                          </div>
                        )}
                        {selectedEntry.propertyType && (
                          <div>
                            <dt className={`text-[11px] ${mutedToneClass}`}>
                              Property Type
                            </dt>
                            <dd className="font-semibold">
                              {selectedEntry.propertyType}
                            </dd>
                          </div>
                        )}
                        {typeof selectedEntry.garageSlots === 'number' && (
                          <div>
                            <dt className={`text-[11px] ${mutedToneClass}`}>
                              Garage Slots
                            </dt>
                            <dd className="font-semibold font-mono-tabular">
                              {selectedEntry.garageSlots} bays
                            </dd>
                          </div>
                        )}
                        {selectedEntry.chapterLabel && (
                          <div>
                            <dt className={`text-[11px] ${mutedToneClass}`}>
                              Chapter
                            </dt>
                            <dd className="font-semibold">
                              {selectedEntry.chapterLabel}
                            </dd>
                          </div>
                        )}
                        {selectedEntry.mapLabel && (
                          <div>
                            <dt className={`text-[11px] ${mutedToneClass}`}>
                              Map Label
                            </dt>
                            <dd className="font-semibold">
                              {selectedEntry.mapLabel}
                            </dd>
                          </div>
                        )}
                        {selectedEntry.businessRole && (
                          <div>
                            <dt className={`text-[11px] ${mutedToneClass}`}>
                              Operation Role
                            </dt>
                            <dd className="font-semibold">
                              {selectedEntry.businessRole}
                            </dd>
                          </div>
                        )}
                        {selectedEntry.djName && (
                          <div>
                            <dt className={`text-[11px] ${mutedToneClass}`}>
                              Station DJ
                            </dt>
                            <dd className="font-semibold">
                              {selectedEntry.djName}
                            </dd>
                          </div>
                        )}
                        {selectedEntry.frequency && (
                          <div>
                            <dt className={`text-[11px] ${mutedToneClass}`}>
                              Frequency
                            </dt>
                            <dd className="font-semibold font-mono-tabular">
                              {selectedEntry.frequency}
                            </dd>
                          </div>
                        )}
                      </dl>

                      {selectedEntry.spawnLocations &&
                        selectedEntry.spawnLocations.length > 0 && (
                          <div className="space-y-1.5">
                            <h4 className="text-xs font-bold">
                              Known Spawn Sectors
                            </h4>
                            <ul
                              className={`text-xs space-y-1 list-disc list-inside ${mutedToneClass}`}
                            >
                              {selectedEntry.spawnLocations.map((loc) => (
                                <li key={loc}>{loc}</li>
                              ))}
                            </ul>
                          </div>
                        )}

                      {selectedEntry.walkthroughSteps &&
                        selectedEntry.walkthroughSteps.length > 0 && (
                          <div className="space-y-1.5">
                            <h4 className="text-xs font-bold">
                              Mission Checklist
                            </h4>
                            <ol
                              className={`text-xs space-y-1 list-decimal list-inside ${mutedToneClass}`}
                            >
                              {selectedEntry.walkthroughSteps.map((step) => (
                                <li key={step}>{step}</li>
                              ))}
                            </ol>
                          </div>
                        )}

                      {selectedEntry.tracklist &&
                        selectedEntry.tracklist.length > 0 && (
                          <div className="space-y-1.5">
                            <h4 className="text-xs font-bold">
                              Licensed Tracklist ({selectedEntry.tracklist.length})
                            </h4>
                            <ol
                              className={`${subCardClass} rounded-xl p-3 space-y-1.5 text-xs`}
                            >
                              {selectedEntry.tracklist.map((track, idx) => (
                                <li
                                  key={`${track.title}-${track.artist}`}
                                  className="flex items-baseline justify-between gap-2"
                                >
                                  <span className="font-semibold truncate">
                                    {idx + 1}. {track.title}
                                  </span>
                                  <span
                                    className={`text-[11px] shrink-0 ${mutedToneClass}`}
                                  >
                                    {track.artist}
                                  </span>
                                </li>
                              ))}
                            </ol>
                          </div>
                        )}

                      <div className="pt-2 border-t border-[#A21CAF]/14 dark:border-[#F472B6]/18 flex items-center justify-between gap-2 text-[11px]">
                        <span className={mutedToneClass}>
                          {selectedEntry.baselineVersion}
                        </span>
                        <a
                          href={selectedEntry.wikigtaviUrl || WIKIGTAVI_GUIDES_URL}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 font-semibold text-[#9D174D] dark:text-[#FBCFE8] hover:underline"
                        >
                          <span>www.wikigtavi.com</span>
                          <ExternalLink className="w-3 h-3" aria-hidden="true" />
                        </a>
                      </div>
                    </div>
                  );
                })()
              ) : (
                <p className={`text-xs ${mutedToneClass}`}>
                  Select any entry from the chapter list to inspect its full dossier.
                </p>
              )}
            </aside>
          </div>

          <CodexPdfModal
            open={pdfModalOpen}
            onClose={() => setPdfModalOpen(false)}
            allEntries={entries}
            filteredEntries={filteredEntries}
            checkedSet={checkedSet}
            activeCategory={activeCategory}
            activePillar={activePillarId}
          />
        </div>
      );
    }
  );
