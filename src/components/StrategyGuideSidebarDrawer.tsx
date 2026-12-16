import React, { useEffect, useState } from 'react';
import {
  BookOpen,
  Bookmark,
  CheckCircle2,
  ChevronRight,
  Circle,
  Database,
  ExternalLink,
  Layers,
  PanelLeftClose,
  Pin,
  PinOff,
  RefreshCw,
  RotateCcw,
  Search,
  SlidersHorizontal,
  StickyNote,
  X,
} from 'lucide-react';
import {
  LEONIDA_CODEX_DATABASES,
  LEONIDA_CODEX_PILLARS,
} from '../data/leonidaCodexCatalog';
import type { CodexDatabaseId } from '../types/codex';
import { getCodexCategoryIcon } from '../utils/codexDisplayHelpers';
import type {
  Gta6ScopeEvaluation,
  ScopeRedirectSuggestion,
} from '../utils/gta6ScopeGuard';
import type {
  EvaluatedMission,
  MissionStatusFilter,
  StoryMissionSpec,
} from '../utils/missionTrackerLogic';
import {
  GUIDE_CUSTOMIZABLE_OPTIONS,
  GUIDE_SIDE_VIEW_PRESETS,
  type GuideBooleanOptionKey,
  type GuideColumnWidth,
  type GuideFontScale,
  type GuidePaperSurface,
  type GuideSideViewMode,
  type MissionNotesMap,
  type SidebarTabId,
  type StrategyGuidePreferences,
} from '../utils/strategyGuidePreferences';
import {
  WIKIGTAVI_CANONICAL_SECTIONS,
  type WikigtaviSourceSummary,
  formatWikigtaviStatusBadge,
} from '../utils/wikigtaviSource';
import { ScopeRedirectBanner } from './ScopeRedirectBanner';

interface StrategyGuideSidebarDrawerProps {
  open: boolean;
  pinned: boolean;
  isSplitPane: boolean;
  activeTab: SidebarTabId;
  onChangeTab: (tab: SidebarTabId) => void;
  onClose: () => void;
  onTogglePin: () => void;
  chapterTitle: string;
  missionsShown: EvaluatedMission[];
  allMissions: EvaluatedMission[];
  selectedMissionId: string;
  onSelectMission: (missionId: string) => void;
  onToggleMissionComplete: (mission: StoryMissionSpec) => void;
  searchQuery: string;
  onChangeSearchQuery: (q: string) => void;
  statusFilter: MissionStatusFilter;
  onChangeStatusFilter: (f: MissionStatusFilter) => void;
  guideScopeEval: Gta6ScopeEvaluation;
  onSelectScopeSuggestion?: (suggestion: ScopeRedirectSuggestion) => void;
  prefs: StrategyGuidePreferences;
  onUpdatePrefs: (patch: Partial<StrategyGuidePreferences>) => void;
  onResetPrefs: () => void;
  bookmarks: string[];
  onToggleBookmark: (missionId: string) => void;
  missionNotes: MissionNotesMap;
  wikigtaviStatus: WikigtaviSourceSummary | null;
  onRefreshWikigtavi?: () => void;
  codexCountsByCategory?: Partial<
    Record<CodexDatabaseId, { total: number; checked: number }>
  >;
  activeDatabaseCategory?: CodexDatabaseId;
  onSelectDatabaseCategory?: (category: CodexDatabaseId) => void;
  onOpenGuideMenu?: () => void;
}

const PAPER_SURFACE_OPTIONS: Array<{
  id: GuidePaperSurface;
  label: string;
}> = [
  { id: 'theme', label: 'Vice Editorial' },
  { id: 'archival', label: 'Archival Paper' },
  { id: 'crisp-white', label: 'High Contrast' },
];

const FONT_SCALE_OPTIONS: Array<{ id: GuideFontScale; label: string }> = [
  { id: 'compact', label: 'Compact' },
  { id: 'standard', label: 'Standard' },
  { id: 'large', label: 'Large' },
];

const COLUMN_WIDTH_OPTIONS: Array<{ id: GuideColumnWidth; label: string }> = [
  { id: 'archival-68ch', label: '68ch Editorial' },
  { id: 'wide', label: 'Wide Fill' },
];

export const StrategyGuideSidebarDrawer: React.FC<StrategyGuideSidebarDrawerProps> =
  React.memo(
    ({
      open,
      pinned,
      isSplitPane,
      activeTab,
      onChangeTab,
      onClose,
      onTogglePin,
      chapterTitle,
      missionsShown,
      allMissions,
      selectedMissionId,
      onSelectMission,
      onToggleMissionComplete,
      searchQuery,
      onChangeSearchQuery,
      statusFilter,
      onChangeStatusFilter,
      guideScopeEval,
      onSelectScopeSuggestion,
      prefs,
      onUpdatePrefs,
      onResetPrefs,
      bookmarks,
      onToggleBookmark,
      missionNotes,
      wikigtaviStatus,
      onRefreshWikigtavi,
      codexCountsByCategory,
      activeDatabaseCategory,
      onSelectDatabaseCategory,
      onOpenGuideMenu,
    }) => {
      const [isDesktopLg, setIsDesktopLg] = useState<boolean>(() =>
        typeof window !== 'undefined' &&
        typeof window.matchMedia === 'function'
          ? window.matchMedia('(min-width: 1024px)').matches
          : true
      );

      useEffect(() => {
        if (
          typeof window === 'undefined' ||
          typeof window.matchMedia !== 'function'
        ) {
          return;
        }
        const mql = window.matchMedia('(min-width: 1024px)');
        setIsDesktopLg(mql.matches);
        const onChange = (e: MediaQueryListEvent) => setIsDesktopLg(e.matches);
        mql.addEventListener('change', onChange);
        return () => mql.removeEventListener('change', onChange);
      }, []);

      const isDockedDesktop = pinned && !isSplitPane && isDesktopLg;

      useEffect(() => {
        if (!open || isDockedDesktop) return;
        const onKeyDown = (e: KeyboardEvent) => {
          if (e.key === 'Escape') {
            onClose();
          }
        };
        window.addEventListener('keydown', onKeyDown);
        return () => window.removeEventListener('keydown', onKeyDown);
      }, [open, isDockedDesktop, onClose]);

      const toggleOption = (key: GuideBooleanOptionKey) => {
        onUpdatePrefs({ [key]: !prefs[key] });
      };

      const bookmarkedItems = allMissions.filter((m) =>
        bookmarks.includes(m.spec.id)
      );
      const notedItems = allMissions.filter(
        (m) => (missionNotes[m.spec.id] || '').trim().length > 0
      );

      const drawerContent = (
        <div
          data-testid="guide-slideout-sidebar"
          className={`flex flex-col h-full bg-[#FAF0F8] dark:bg-[#190A26] text-[#3B0F4C] dark:text-[#FDF4FF] border-r border-[#A21CAF]/22 dark:border-[#F472B6]/26 ${
            isDockedDesktop ? 'pt-[104px] md:pt-[82px]' : ''
          }`}
        >
          {/* Drawer Header */}
          <div className="px-4 py-3 border-b border-[#A21CAF]/18 dark:border-[#F472B6]/22 flex items-center justify-between gap-2 shrink-0">
            <div className="min-w-0">
              <p className="text-[11px] font-semibold text-[#9D174D] dark:text-[#F472B6] truncate">
                WikiGTAVI Strategy Drawer
              </p>
              <h2 className="font-display text-base font-bold text-[#3B0F4C] dark:text-[#FDF4FF] truncate">
                {chapterTitle}
              </h2>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              {!isSplitPane && (
                <button
                  type="button"
                  data-testid="guide-sidebar-pin-btn"
                  onClick={onTogglePin}
                  aria-pressed={pinned}
                  title={
                    pinned
                      ? 'Switch sidebar back to slide-out mode'
                      : 'Pin sidebar open on desktop'
                  }
                  className={`hidden lg:inline-flex items-center justify-center w-8 h-8 rounded-lg border transition-colors cursor-pointer ${
                    pinned
                      ? 'bg-[#BE185D] text-white border-[#BE185D]'
                      : 'border-[#A21CAF]/22 dark:border-[#F472B6]/26 text-[#5B216E] dark:text-[#E9D5FF] hover:bg-[#BE185D]/10'
                  }`}
                  aria-label={pinned ? 'Unpin sidebar' : 'Pin sidebar'}
                >
                  {pinned ? (
                    <PinOff className="w-3.5 h-3.5" aria-hidden="true" />
                  ) : (
                    <Pin className="w-3.5 h-3.5" aria-hidden="true" />
                  )}
                </button>
              )}

              {!isDockedDesktop && (
                <button
                  type="button"
                  data-testid="guide-sidebar-close-btn"
                  onClick={onClose}
                  aria-label="Close slide-out guide sidebar"
                  className="inline-flex items-center justify-center w-8 h-8 rounded-lg border border-[#A21CAF]/22 dark:border-[#F472B6]/26 text-[#5B216E] dark:text-[#E9D5FF] hover:bg-[#BE185D]/10 cursor-pointer"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              )}
            </div>
          </div>

          {/* 4-Tab Segmented Switch: Missions | 12 DBs | Options | Saved */}
          <div className="px-3.5 pt-3 pb-2 shrink-0">
            <div
              role="tablist"
              aria-label="Strategy Guide sidebar sections"
              className="grid grid-cols-4 gap-1 p-1 vice-segmented-track rounded-xl"
            >
              {(
                [
                  { id: 'index', label: 'Missions', icon: Layers },
                  { id: 'databases', label: '12 DBs', icon: Database },
                  { id: 'options', label: 'Options', icon: SlidersHorizontal },
                  { id: 'notes', label: 'Saved', icon: Bookmark },
                ] as const
              ).map((tab) => {
                const Icon = tab.icon;
                const active = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    data-testid={`guide-sidebar-tab-${tab.id}`}
                    aria-selected={active}
                    onClick={() => onChangeTab(tab.id)}
                    className={`min-h-8 px-1.5 py-1 text-[11px] font-semibold rounded-lg inline-flex items-center justify-center gap-1 whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                      active
                        ? 'vice-cta-primary'
                        : 'text-[#5B216E] dark:text-[#E9D5FF] hover:text-[#3B0F4C] dark:hover:text-white'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>{tab.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Scrollable Tab Body */}
          <div className="flex-1 min-h-0 overflow-y-auto atlas-scroll-smooth px-3.5 py-2 space-y-4">
            {activeTab === 'index' && (
              <>
                {/* Search */}
                <div className="relative">
                  <Search
                    className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[#6D2869] dark:text-[#E9D5FF]/70 pointer-events-none"
                    aria-hidden="true"
                  />
                  <input
                    type="search"
                    data-testid="guide-mission-search-input"
                    value={searchQuery}
                    onChange={(e) => onChangeSearchQuery(e.target.value)}
                    placeholder="Search GTA 6 missions or districts..."
                    aria-label="Search strategy guide missions"
                    className="vice-input w-full min-h-9 pl-9 pr-3 py-1.5 rounded-xl text-xs"
                  />
                </div>

                {!guideScopeEval.allowed && (
                  <ScopeRedirectBanner
                    compact
                    evaluation={guideScopeEval}
                    testId="guide-scope-redirect-banner"
                    onClearQuery={() => onChangeSearchQuery('')}
                    onSelectSuggestion={(sug) => {
                      if (sug.searchQuery !== undefined) {
                        onChangeSearchQuery(sug.searchQuery);
                      } else {
                        onChangeSearchQuery('');
                      }
                      onSelectScopeSuggestion?.(sug);
                    }}
                  />
                )}

                {/* Status Filter */}
                <div
                  role="group"
                  aria-label="Filter guide missions by status"
                  className="grid grid-cols-3 gap-1 p-1 vice-segmented-track rounded-lg"
                >
                  {(
                    [
                      { id: 'all', label: 'All' },
                      { id: 'active', label: 'Active' },
                      { id: 'completed', label: 'Completed' },
                    ] as const
                  ).map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => onChangeStatusFilter(tab.id)}
                      aria-pressed={statusFilter === tab.id}
                      className={`min-h-8 px-2 py-1 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        statusFilter === tab.id
                          ? 'bg-white dark:bg-[#4A1862] text-[#3B0F4C] dark:text-white shadow-xs'
                          : 'text-[#6D2869] dark:text-[#E9D5FF]/80 hover:text-[#3B0F4C] dark:hover:text-white'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>

                {/* Mission Index List */}
                <div className="space-y-1">
                  {missionsShown.length === 0 ? (
                    <p className="py-6 text-center text-xs text-[#6D2869] dark:text-[#E9D5FF]/80">
                      No GTA 6 missions match your current filter.
                    </p>
                  ) : (
                    missionsShown.map((item) => {
                      const isSelected = item.spec.id === selectedMissionId;
                      const isBookmarked = bookmarks.includes(item.spec.id);
                      const hasNote =
                        (missionNotes[item.spec.id] || '').trim().length > 0;
                      return (
                        <div
                          key={item.spec.id}
                          className={`rounded-xl p-2 flex items-start gap-2 transition-colors border ${
                            isSelected
                              ? 'bg-[#BE185D]/12 dark:bg-[#F472B6]/16 border-[#BE185D]/40 dark:border-[#F472B6]/50'
                              : 'bg-transparent border-transparent hover:bg-[#A21CAF]/7 dark:hover:bg-white/6'
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => onToggleMissionComplete(item.spec)}
                            aria-label={
                              item.isCompleted
                                ? `Mark ${item.spec.title} active`
                                : `Mark ${item.spec.title} completed`
                            }
                            className="mt-0.5 w-6 h-6 rounded-full flex items-center justify-center shrink-0 text-[#BE185D] dark:text-[#F472B6] hover:bg-[#BE185D]/12 cursor-pointer"
                          >
                            {item.isCompleted ? (
                              <CheckCircle2
                                className="w-4 h-4"
                                aria-hidden="true"
                              />
                            ) : (
                              <Circle
                                className="w-4 h-4 opacity-70"
                                aria-hidden="true"
                              />
                            )}
                          </button>

                          <button
                            type="button"
                            onClick={() => {
                              onSelectMission(item.spec.id);
                              if (!isDockedDesktop) onClose();
                            }}
                            data-testid={`guide-mission-item-${item.spec.id}`}
                            className="min-w-0 flex-1 text-left cursor-pointer"
                          >
                            <div className="flex items-baseline justify-between gap-2">
                              <span className="text-xs font-bold text-[#3B0F4C] dark:text-[#FDF4FF] truncate">
                                {item.spec.code} · {item.spec.title}
                              </span>
                              <span className="font-mono-tabular text-[11px] font-semibold text-[#BE185D] dark:text-[#F472B6] shrink-0">
                                {item.progressPercent}%
                              </span>
                            </div>
                            <p className="mt-0.5 text-[11px] text-[#6D2869] dark:text-[#E9D5FF]/80 truncate">
                              Ch {item.spec.chapter} · {item.spec.district}
                              {hasNote ? ' · Note' : ''}
                            </p>
                          </button>

                          <button
                            type="button"
                            onClick={() => onToggleBookmark(item.spec.id)}
                            aria-label={
                              isBookmarked
                                ? `Remove bookmark for ${item.spec.title}`
                                : `Bookmark ${item.spec.title}`
                            }
                            aria-pressed={isBookmarked}
                            className={`mt-0.5 w-6 h-6 rounded-md flex items-center justify-center shrink-0 cursor-pointer transition-colors ${
                              isBookmarked
                                ? 'text-[#BE185D] dark:text-[#F472B6]'
                                : 'text-[#6D2869]/60 dark:text-[#E9D5FF]/45 hover:text-[#BE185D] dark:hover:text-[#F472B6]'
                            }`}
                          >
                            <Bookmark
                              className={`w-3.5 h-3.5 ${
                                isBookmarked ? 'fill-current' : ''
                              }`}
                              aria-hidden="true"
                            />
                          </button>
                        </div>
                      );
                    })
                  )}
                </div>

                {/* WikiGTAVI Canonical Index Links */}
                <div className="pt-3 border-t border-[#A21CAF]/18 dark:border-[#F472B6]/22 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-bold text-[#3B0F4C] dark:text-[#FDF4FF]">
                      WikiGTAVI Open Index
                    </span>
                    {onRefreshWikigtavi && (
                      <button
                        type="button"
                        onClick={onRefreshWikigtavi}
                        className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#9D174D] dark:text-[#FBCFE8] hover:underline cursor-pointer whitespace-nowrap"
                      >
                        <RefreshCw className="w-3 h-3" aria-hidden="true" />
                        <span>Sync</span>
                      </button>
                    )}
                  </div>
                  <p className="text-[11px] text-[#6D2869] dark:text-[#E9D5FF]/80">
                    {formatWikigtaviStatusBadge(wikigtaviStatus)}
                  </p>
                  <div className="space-y-1">
                    {WIKIGTAVI_CANONICAL_SECTIONS.map((sec) => (
                      <a
                        key={sec.id}
                        href={sec.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg text-xs font-medium text-[#4A1259] dark:text-[#F5E1FF] hover:bg-[#A21CAF]/8 dark:hover:bg-white/8 transition-colors"
                      >
                        <span className="truncate">{sec.label}</span>
                        <ExternalLink
                          className="w-3 h-3 shrink-0 text-[#9D174D] dark:text-[#FBCFE8]"
                          aria-hidden="true"
                        />
                      </a>
                    ))}
                  </div>
                </div>
              </>
            )}

            {activeTab === 'databases' && (
              <div
                data-testid="guide-sidebar-databases-panel"
                className="space-y-4 pb-4"
              >
                {onOpenGuideMenu && (
                  <button
                    type="button"
                    onClick={() => {
                      onOpenGuideMenu();
                      if (!isDockedDesktop) onClose();
                    }}
                    className="vice-dock-pill w-full flex items-center justify-between gap-2 px-3 py-2 rounded-xl text-xs font-semibold cursor-pointer"
                  >
                    <span>Open Full Digital Guide Menu</span>
                    <ChevronRight className="w-4 h-4 shrink-0" aria-hidden="true" />
                  </button>
                )}

                {LEONIDA_CODEX_PILLARS.map((pillar) => {
                  const dbs = LEONIDA_CODEX_DATABASES.filter(
                    (d) => d.pillar === pillar.id
                  );
                  return (
                    <div key={pillar.id} className="space-y-1.5">
                      <div className="px-1 text-[11px] font-bold uppercase tracking-wider text-[#6D2869] dark:text-[#E9D5FF]/75">
                        {pillar.label}
                      </div>
                      <div className="space-y-1">
                        {dbs.map((db) => {
                          const Icon = getCodexCategoryIcon(db.id);
                          const counts = codexCountsByCategory?.[db.id];
                          const isSelected = activeDatabaseCategory === db.id;
                          return (
                            <button
                              key={db.id}
                              type="button"
                              data-testid={`guide-sidebar-db-${db.id}`}
                              onClick={() => {
                                onSelectDatabaseCategory?.(db.id);
                                if (!isDockedDesktop) onClose();
                              }}
                              className={`w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl text-xs font-semibold cursor-pointer transition-colors ${
                                isSelected
                                  ? 'vice-cta-primary'
                                  : 'text-[#3B0F4C] dark:text-[#FDF4FF] hover:bg-[#A21CAF]/10 dark:hover:bg-white/8'
                              }`}
                            >
                              <span className="inline-flex items-center gap-2 min-w-0">
                                <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                                <span className="truncate">{db.label}</span>
                              </span>
                              <span className="font-mono-tabular text-[11px] shrink-0 opacity-90">
                                {counts
                                  ? `${counts.checked}/${counts.total}`
                                  : db.targetCount}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {activeTab === 'options' && (
              <div
                data-testid="guide-wiki-options-panel"
                className="space-y-4 pb-4"
              >
                {/* Side View Preset */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-xs font-bold text-[#3B0F4C] dark:text-[#FDF4FF]">
                      Side View Layout
                    </h3>
                    <button
                      type="button"
                      data-testid="guide-options-reset-btn"
                      onClick={onResetPrefs}
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#9D174D] dark:text-[#FBCFE8] hover:underline cursor-pointer whitespace-nowrap"
                    >
                      <RotateCcw className="w-3 h-3" aria-hidden="true" />
                      <span>Reset</span>
                    </button>
                  </div>

                  <div className="space-y-1.5">
                    {GUIDE_SIDE_VIEW_PRESETS.map((preset) => {
                      const active = prefs.sideViewMode === preset.id;
                      return (
                        <button
                          key={preset.id}
                          type="button"
                          data-testid={`guide-option-sideview-${preset.id}`}
                          aria-pressed={active}
                          onClick={() =>
                            onUpdatePrefs({ sideViewMode: preset.id })
                          }
                          className={`w-full text-left p-2.5 rounded-xl border transition-colors cursor-pointer ${
                            active
                              ? 'bg-[#BE185D]/12 dark:bg-[#F472B6]/16 border-[#BE185D]/45 dark:border-[#F472B6]/55'
                              : 'border-[#A21CAF]/16 dark:border-[#F472B6]/20 hover:bg-[#A21CAF]/6 dark:hover:bg-white/6'
                          }`}
                        >
                          <div className="text-xs font-bold text-[#3B0F4C] dark:text-[#FDF4FF]">
                            {preset.label}
                          </div>
                          <div className="mt-0.5 text-[11px] leading-snug text-[#6D2869] dark:text-[#E9D5FF]/80">
                            {preset.description}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Paper Surface */}
                <div className="space-y-2 pt-3 border-t border-[#A21CAF]/16 dark:border-[#F472B6]/20">
                  <h3 className="text-xs font-bold text-[#3B0F4C] dark:text-[#FDF4FF]">
                    Reading Paper Surface
                  </h3>
                  <div className="grid grid-cols-3 gap-1 p-1 vice-segmented-track rounded-lg">
                    {PAPER_SURFACE_OPTIONS.map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        data-testid={`guide-option-surface-${opt.id}`}
                        aria-pressed={prefs.paperSurface === opt.id}
                        onClick={() => onUpdatePrefs({ paperSurface: opt.id })}
                        className={`min-h-8 px-1.5 py-1 text-[11px] font-semibold rounded-md whitespace-nowrap truncate cursor-pointer transition-colors ${
                          prefs.paperSurface === opt.id
                            ? 'vice-cta-primary'
                            : 'text-[#5B216E] dark:text-[#E9D5FF]'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Typography Scale & Measure */}
                <div className="space-y-2 pt-3 border-t border-[#A21CAF]/16 dark:border-[#F472B6]/20">
                  <h3 className="text-xs font-bold text-[#3B0F4C] dark:text-[#FDF4FF]">
                    Type Size &amp; Column Measure
                  </h3>
                  <div className="grid grid-cols-3 gap-1 p-1 vice-segmented-track rounded-lg">
                    {FONT_SCALE_OPTIONS.map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        data-testid={`guide-option-font-${opt.id}`}
                        aria-pressed={prefs.fontScale === opt.id}
                        onClick={() => onUpdatePrefs({ fontScale: opt.id })}
                        className={`min-h-8 px-1.5 py-1 text-[11px] font-semibold rounded-md whitespace-nowrap cursor-pointer transition-colors ${
                          prefs.fontScale === opt.id
                            ? 'vice-cta-primary'
                            : 'text-[#5B216E] dark:text-[#E9D5FF]'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>

                  <div className="grid grid-cols-2 gap-1 p-1 vice-segmented-track rounded-lg">
                    {COLUMN_WIDTH_OPTIONS.map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        data-testid={`guide-option-width-${opt.id}`}
                        aria-pressed={prefs.columnWidth === opt.id}
                        onClick={() => onUpdatePrefs({ columnWidth: opt.id })}
                        className={`min-h-8 px-2 py-1 text-[11px] font-semibold rounded-md whitespace-nowrap cursor-pointer transition-colors ${
                          prefs.columnWidth === opt.id
                            ? 'vice-cta-primary'
                            : 'text-[#5B216E] dark:text-[#E9D5FF]'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Customizable Wiki Content Toggles */}
                <div className="space-y-2 pt-3 border-t border-[#A21CAF]/16 dark:border-[#F472B6]/20">
                  <h3 className="text-xs font-bold text-[#3B0F4C] dark:text-[#FDF4FF]">
                    Customizable Wiki Sections
                  </h3>
                  <div className="space-y-1.5">
                    {GUIDE_CUSTOMIZABLE_OPTIONS.map((opt) => {
                      const checked = prefs[opt.key];
                      return (
                        <label
                          key={opt.key}
                          className="flex items-start justify-between gap-3 p-2.5 rounded-xl border border-[#A21CAF]/14 dark:border-[#F472B6]/18 hover:bg-[#A21CAF]/5 dark:hover:bg-white/5 cursor-pointer"
                        >
                          <div className="min-w-0">
                            <div className="text-xs font-semibold text-[#3B0F4C] dark:text-[#FDF4FF]">
                              {opt.label}
                            </div>
                            <div className="text-[11px] leading-snug text-[#6D2869] dark:text-[#E9D5FF]/78">
                              {opt.description}
                            </div>
                          </div>
                          <input
                            type="checkbox"
                            data-testid={`guide-toggle-${opt.key}`}
                            checked={checked}
                            onChange={() => toggleOption(opt.key)}
                            className="mt-0.5 w-4 h-4 accent-[#BE185D] dark:accent-[#F472B6] rounded shrink-0 cursor-pointer"
                          />
                        </label>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {activeTab === 'notes' && (
              <div className="space-y-4 pb-4">
                <div className="space-y-2">
                  <h3 className="text-xs font-bold text-[#3B0F4C] dark:text-[#FDF4FF] inline-flex items-center gap-1.5">
                    <Bookmark
                      className="w-3.5 h-3.5 text-[#BE185D] dark:text-[#F472B6]"
                      aria-hidden="true"
                    />
                    <span>Bookmarked Missions ({bookmarkedItems.length})</span>
                  </h3>
                  {bookmarkedItems.length === 0 ? (
                    <p className="text-xs text-[#6D2869] dark:text-[#E9D5FF]/80">
                      Tap the bookmark icon on any mission in Index to save quick shortcuts here.
                    </p>
                  ) : (
                    <div className="space-y-1.5">
                      {bookmarkedItems.map((m) => (
                        <button
                          key={m.spec.id}
                          type="button"
                          onClick={() => {
                            onSelectMission(m.spec.id);
                            if (!isDockedDesktop) onClose();
                          }}
                          className="w-full text-left p-2.5 rounded-xl border border-[#A21CAF]/18 dark:border-[#F472B6]/22 hover:bg-[#BE185D]/10 cursor-pointer"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-bold text-[#3B0F4C] dark:text-[#FDF4FF] truncate">
                              {m.spec.code} · {m.spec.title}
                            </span>
                            <span className="font-mono-tabular text-[11px] font-semibold text-[#BE185D] dark:text-[#F472B6]">
                              {m.progressPercent}%
                            </span>
                          </div>
                          <div className="text-[11px] text-[#6D2869] dark:text-[#E9D5FF]/80 truncate">
                            Ch {m.spec.chapter} · {m.spec.district}
                          </div>
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                <div className="space-y-2 pt-3 border-t border-[#A21CAF]/16 dark:border-[#F472B6]/20">
                  <h3 className="text-xs font-bold text-[#3B0F4C] dark:text-[#FDF4FF] inline-flex items-center gap-1.5">
                    <StickyNote
                      className="w-3.5 h-3.5 text-[#BE185D] dark:text-[#F472B6]"
                      aria-hidden="true"
                    />
                    <span>Saved Field Notes ({notedItems.length})</span>
                  </h3>
                  {notedItems.length === 0 ? (
                    <p className="text-xs text-[#6D2869] dark:text-[#E9D5FF]/80">
                      Add personal reminders in any mission&apos;s side panel. Notes are included in PDF exports.
                    </p>
                  ) : (
                    <div className="space-y-1.5">
                      {notedItems.map((m) => (
                        <button
                          key={m.spec.id}
                          type="button"
                          onClick={() => {
                            onSelectMission(m.spec.id);
                            if (!isDockedDesktop) onClose();
                          }}
                          className="w-full text-left p-2.5 rounded-xl border border-[#A21CAF]/18 dark:border-[#F472B6]/22 hover:bg-[#BE185D]/10 cursor-pointer"
                        >
                          <div className="text-xs font-bold text-[#3B0F4C] dark:text-[#FDF4FF] truncate">
                            {m.spec.code} · {m.spec.title}
                          </div>
                          <p className="mt-1 text-[11px] text-[#5B216E] dark:text-[#E9D5FF]/85 line-clamp-2">
                            {missionNotes[m.spec.id]}
                          </p>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Drawer Footer */}
          <div className="px-4 py-2.5 border-t border-[#A21CAF]/18 dark:border-[#F472B6]/22 flex items-center justify-between gap-2 text-[11px] text-[#6D2869] dark:text-[#E9D5FF]/80 shrink-0">
            <span className="inline-flex items-center gap-1.5 truncate">
              <BookOpen className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span className="truncate">www.wikigtavi.com</span>
            </span>
            {!isDockedDesktop && (
              <button
                type="button"
                onClick={onClose}
                className="inline-flex items-center gap-1 font-semibold text-[#9D174D] dark:text-[#FBCFE8] hover:underline cursor-pointer whitespace-nowrap"
              >
                <PanelLeftClose className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Hide</span>
              </button>
            )}
          </div>
        </div>
      );

      // Docked Desktop Rail
      if (isDockedDesktop) {
        return (
          <aside
            aria-label="Pinned Strategy Guide sidebar"
            className="hidden lg:block w-[308px] shrink-0 h-full overflow-hidden"
          >
            {drawerContent}
          </aside>
        );
      }

      // Slide-Out Overlay Drawer (compositor-only translate + opacity transition)
      return (
        <div
          aria-hidden={!open}
          className={`fixed inset-0 z-50 transition-opacity duration-200 ${
            open
              ? 'opacity-100 pointer-events-auto'
              : 'opacity-0 pointer-events-none'
          }`}
        >
          <div
            onClick={onClose}
            className="absolute inset-0 bg-[#12051B]/55"
            aria-hidden="true"
          />
          <aside
            role="dialog"
            aria-modal={open}
            aria-label="Slide-out Strategy Guide index and wiki options"
            className={`relative z-10 h-full w-[min(350px,88vw)] shadow-2xl transition-transform duration-200 ease-out will-change-transform ${
              open ? 'translate-x-0' : '-translate-x-full'
            }`}
          >
            {drawerContent}
          </aside>
        </div>
      );
    }
  );
