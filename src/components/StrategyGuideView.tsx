import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookMarked,
  BookOpen,
  Bookmark,
  Check,
  CheckCircle2,
  Circle,
  Clock,
  Columns2,
  Compass,
  Database,
  ExternalLink,
  Eye,
  FileDown,
  LayoutGrid,
  Loader2,
  Map as MapIcon,
  MapPin,
  Navigation,
  PanelLeftOpen,
  PlayCircle,
  RefreshCw,
  Shield,
  SlidersHorizontal,
  Sparkles,
  StickyNote,
  Trophy,
} from 'lucide-react';
import { LEONIDA_CODEX_ENTRIES } from '../data/leonidaCodexCatalog';
import type { CodexDatabaseId, CodexEntry } from '../types/codex';
import {
  computeCodexTelemetry,
  findLinkedCodexForMission,
} from '../utils/leonidaCodexStore';
import { pullWikigtaviBrief } from '../services/gtadbApi';
import type {
  ChapterFilterScope,
  ChapterFilterValue,
  StoryChapterNumber,
} from '../types/map';
import {
  evaluateGta6Scope,
  type ScopeRedirectSuggestion,
} from '../utils/gta6ScopeGuard';
import { STORY_CHAPTERS } from '../utils/mapLogic';
import {
  GTA6_STORY_MISSIONS,
  type MissionProgressMap,
  type MissionStatusFilter,
  type StoryMissionSpec,
  buildMissionTrackerState,
} from '../utils/missionTrackerLogic';
import { resolveMissionPoster } from '../utils/poiPosterResolver';
import {
  DEFAULT_STRATEGY_GUIDE_PREFERENCES,
  GUIDE_SIDE_VIEW_PRESETS,
  type MissionNotesMap,
  type SidebarTabId,
  type StrategyGuidePreferences,
  countActiveGuideCustomizations,
  loadMissionBookmarks,
  loadMissionNotes,
  loadStrategyGuidePreferences,
  saveMissionBookmarks,
  saveMissionNotes,
  saveStrategyGuidePreferences,
  toggleMissionBookmark,
  updateMissionFieldNote,
} from '../utils/strategyGuidePreferences';
import {
  WIKIGTAVI_GUIDES_URL,
  type WikigtaviBriefResponse,
  type WikigtaviSourceSummary,
  formatWikigtaviStatusBadge,
} from '../utils/wikigtaviSource';
import { StrategyGuideDatabaseChapter } from './StrategyGuideDatabaseChapter';
import { StrategyGuideMenuHub } from './StrategyGuideMenuHub';
import { StrategyGuidePdfModal } from './StrategyGuidePdfModal';
import { StrategyGuideSidebarDrawer } from './StrategyGuideSidebarDrawer';

interface StrategyGuideViewProps {
  activeChapter: ChapterFilterValue;
  onChangeActiveChapter: (chapter: ChapterFilterValue) => void;
  chapterScope: ChapterFilterScope;
  onChangeChapterScope: (scope: ChapterFilterScope) => void;
  missions?: StoryMissionSpec[];
  missionProgress: MissionProgressMap;
  selectedMissionId: string;
  onSelectMissionId: (missionId: string) => void;
  onToggleMissionComplete: (mission: StoryMissionSpec) => void;
  onToggleMissionObjective: (
    mission: StoryMissionSpec,
    objectiveId: string
  ) => void;
  onSwitchToMap: () => void;
  onSwitchToSplit?: () => void;
  isSplitPane?: boolean;
  onLocateMissionOnMap: (mission: StoryMissionSpec) => void;
  onRouteToMissionOnMap: (mission: StoryMissionSpec) => void;
  onSelectScopeSuggestion?: (suggestion: ScopeRedirectSuggestion) => void;
  wikigtaviStatus?: WikigtaviSourceSummary | null;
  onRefreshWikigtavi?: () => void;
  codexEntries?: ReadonlyArray<CodexEntry>;
  codexCheckedSet?: ReadonlySet<string>;
  onToggleCodexEntry?: (entry: CodexEntry) => void;
  onPinCodexEntryOnMap?: (entry: CodexEntry) => void;
  onOpenCodexEntry?: (entry: CodexEntry) => void;
  onOpenFullCodex?: () => void;
  missionJumpNonce?: number;
}

const CHAPTER_FILTERS: ChapterFilterValue[] = ['all', 1, 2, 3, 4, 5];

export const StrategyGuideView: React.FC<StrategyGuideViewProps> = React.memo(
  ({
    activeChapter,
    onChangeActiveChapter,
    chapterScope,
    onChangeChapterScope,
    missions = GTA6_STORY_MISSIONS,
    missionProgress,
    selectedMissionId,
    onSelectMissionId,
    onToggleMissionComplete,
    onToggleMissionObjective,
    onSwitchToMap,
    onSwitchToSplit,
    isSplitPane = false,
    onLocateMissionOnMap,
    onRouteToMissionOnMap,
    onSelectScopeSuggestion,
    wikigtaviStatus = null,
    onRefreshWikigtavi,
    codexEntries = LEONIDA_CODEX_ENTRIES,
    codexCheckedSet,
    onToggleCodexEntry,
    onPinCodexEntryOnMap,
    onOpenCodexEntry,
    onOpenFullCodex,
    missionJumpNonce = 0,
  }) => {
    const emptyCheckedSet = useMemo(() => new Set<string>(), []);
    const activeCheckedSet = codexCheckedSet ?? emptyCheckedSet;

    const [guideSection, setGuideSection] = useState<
      'menu' | 'walkthrough' | 'database'
    >(() => (isSplitPane ? 'walkthrough' : 'menu'));
    const [activeDbCategory, setActiveDbCategory] =
      useState<CodexDatabaseId>('weapons');
    const [selectedDbEntryId, setSelectedDbEntryId] = useState<string | null>(
      null
    );

    const [statusFilter, setStatusFilter] =
      useState<MissionStatusFilter>('all');
    const [searchQuery, setSearchQuery] = useState('');

    useEffect(() => {
      if (missionJumpNonce > 0) {
        setGuideSection('walkthrough');
      }
    }, [missionJumpNonce]);

    // Customizable Wiki Guide Options + Bookmarks + Notes (localStorage persisted)
    const [prefs, setPrefs] = useState<StrategyGuidePreferences>(() =>
      loadStrategyGuidePreferences()
    );
    const [bookmarks, setBookmarks] = useState<string[]>(() =>
      loadMissionBookmarks()
    );
    const [missionNotes, setMissionNotes] = useState<MissionNotesMap>(() =>
      loadMissionNotes()
    );
    const [revealedSpoilerIds, setRevealedSpoilerIds] = useState<string[]>([]);

    // Slide-out Sidebar & PDF Modal States
    const [sidebarOpen, setSidebarOpen] = useState(false);
    const [sidebarTab, setSidebarTab] = useState<SidebarTabId>('index');
    const [pdfModalOpen, setPdfModalOpen] = useState(false);

    // Live WikiGTAVI Briefings State
    const [wikiBriefByMission, setWikiBriefByMission] = useState<
      Record<string, WikigtaviBriefResponse>
    >({});
    const [wikiBriefLoadingId, setWikiBriefLoadingId] = useState<string | null>(
      null
    );
    const [wikiBriefError, setWikiBriefError] = useState<string | null>(null);

    const updatePrefs = useCallback(
      (patch: Partial<StrategyGuidePreferences>) => {
        setPrefs((prev) => {
          const next = { ...prev, ...patch };
          saveStrategyGuidePreferences(next);
          return next;
        });
      },
      []
    );

    const resetPrefs = useCallback(() => {
      const next = { ...DEFAULT_STRATEGY_GUIDE_PREFERENCES };
      setPrefs(next);
      saveStrategyGuidePreferences(next);
    }, []);

    const handleToggleBookmark = useCallback((missionId: string) => {
      setBookmarks((prev) => {
        const next = toggleMissionBookmark(prev, missionId);
        saveMissionBookmarks(next);
        return next;
      });
    }, []);

    const handleUpdateNote = useCallback((missionId: string, text: string) => {
      setMissionNotes((prev) => {
        const next = updateMissionFieldNote(prev, missionId, text);
        saveMissionNotes(next);
        return next;
      });
    }, []);

    const openSidebarTo = useCallback((tab: SidebarTabId) => {
      setSidebarTab(tab);
      setSidebarOpen(true);
    }, []);

    const fullCampaign = useMemo(
      () =>
        buildMissionTrackerState(
          missions,
          missionProgress,
          'all',
          'upto',
          'all'
        ),
      [missions, missionProgress]
    );

    const syncedState = useMemo(
      () =>
        buildMissionTrackerState(
          missions,
          missionProgress,
          activeChapter,
          chapterScope,
          statusFilter,
          searchQuery
        ),
      [
        missions,
        missionProgress,
        activeChapter,
        chapterScope,
        statusFilter,
        searchQuery,
      ]
    );

    const guideScopeEval = useMemo(
      () =>
        evaluateGta6Scope(searchQuery, {
          surface: 'guide-search',
          hasLocalDatasetMatch: syncedState.filtered.length > 0,
        }),
      [searchQuery, syncedState.filtered.length]
    );

    useEffect(() => {
      if (syncedState.allInChapter.length === 0) return;
      const existsInChapter = syncedState.allInChapter.some(
        (m) => m.spec.id === selectedMissionId
      );
      if (!existsInChapter) {
        onSelectMissionId(syncedState.allInChapter[0].spec.id);
      }
    }, [syncedState.allInChapter, selectedMissionId, onSelectMissionId]);

    const selectedMission = useMemo(() => {
      return (
        syncedState.allInChapter.find((m) => m.spec.id === selectedMissionId) ??
        syncedState.allInChapter[0] ??
        fullCampaign.allInChapter[0]
      );
    }, [
      syncedState.allInChapter,
      selectedMissionId,
      fullCampaign.allInChapter,
    ]);

    const currentIndex = useMemo(
      () =>
        syncedState.allInChapter.findIndex(
          (m) => m.spec.id === selectedMission?.spec.id
        ),
      [syncedState.allInChapter, selectedMission]
    );

    const prevMission =
      currentIndex > 0 ? syncedState.allInChapter[currentIndex - 1] : null;
    const nextMission =
      currentIndex >= 0 && currentIndex < syncedState.allInChapter.length - 1
        ? syncedState.allInChapter[currentIndex + 1]
        : null;

    const activeChapterMeta = useMemo(
      () =>
        activeChapter === 'all'
          ? null
          : STORY_CHAPTERS.find((c) => c.chapter === activeChapter) ?? null,
      [activeChapter]
    );

    const customizationCount = useMemo(
      () => countActiveGuideCustomizations(prefs),
      [prefs]
    );

    const codexTelemetry = useMemo(
      () => computeCodexTelemetry(codexEntries, activeCheckedSet),
      [codexEntries, activeCheckedSet]
    );

    const handlePullBriefForMission = useCallback(
      async (missionSpec: StoryMissionSpec) => {
        setWikiBriefLoadingId(missionSpec.id);
        setWikiBriefError(null);
        try {
          const brief = await pullWikigtaviBrief({
            query: `${missionSpec.title} ${missionSpec.district}`,
            kind: 'guide',
            region: missionSpec.regionLabel,
          });
          setWikiBriefByMission((prev) => ({
            ...prev,
            [missionSpec.id]: brief,
          }));
        } catch (err) {
          setWikiBriefError(
            err instanceof Error
              ? err.message
              : 'Unable to pull WikiGTAVI brief right now.'
          );
        } finally {
          setWikiBriefLoadingId((cur) =>
            cur === missionSpec.id ? null : cur
          );
        }
      },
      []
    );

    const handleBatchPullBriefs = useCallback(
      async (targets: StoryMissionSpec[]) => {
        for (const missionSpec of targets) {
          const brief = await pullWikigtaviBrief({
            query: `${missionSpec.title} ${missionSpec.district}`,
            kind: 'guide',
            region: missionSpec.regionLabel,
          });
          setWikiBriefByMission((prev) => ({
            ...prev,
            [missionSpec.id]: brief,
          }));
        }
      },
      []
    );

    // Dual-theme paper surface styles (100% WCAG AA contrast in both Day & Night)
    const canvasToneClass =
      prefs.paperSurface === 'archival'
        ? 'bg-[#F8F3EB] dark:bg-[#1B0D24] text-[#261A17] dark:text-[#FAF2FF]'
        : prefs.paperSurface === 'crisp-white'
          ? 'bg-[#FFFFFF] dark:bg-[#100619] text-[#170921] dark:text-[#FFFFFF]'
          : 'bg-[#FAF0F8] dark:bg-[#160921] text-[#3B0F4C] dark:text-[#FDF4FF]';

    const sheetSurfaceClass =
      prefs.paperSurface === 'archival'
        ? 'bg-[#FCF9F3] dark:bg-[#23102E] border border-[#C6B9AC] dark:border-[#F472B6]/26 shadow-sm'
        : prefs.paperSurface === 'crisp-white'
          ? 'bg-[#FFFFFF] dark:bg-[#190927] border border-[#D8C5DF] dark:border-[#F472B6]/34 shadow-sm'
          : 'vice-glass-panel';

    const subCardClass =
      prefs.paperSurface === 'archival'
        ? 'bg-[#F5EFE6] dark:bg-[#2D153B] border border-[#D5C9BC] dark:border-[#F472B6]/22'
        : prefs.paperSurface === 'crisp-white'
          ? 'bg-[#FAF6FC] dark:bg-[#220E35] border border-[#DFCDE6] dark:border-[#F472B6]/26'
          : 'vice-subsurface';

    const proseSizeClass =
      prefs.fontScale === 'compact'
        ? 'text-xs leading-relaxed'
        : prefs.fontScale === 'large'
          ? 'text-[16px] leading-[1.7]'
          : 'text-sm sm:text-[15px] leading-relaxed';

    const mutedToneClass =
      prefs.paperSurface === 'archival'
        ? 'text-[#574942] dark:text-[#E5D4F0]'
        : prefs.paperSurface === 'crisp-white'
          ? 'text-[#4C325B] dark:text-[#EDE2F7]'
          : 'text-[#5B216E] dark:text-[#E9D5FF]/85';

    const widthContainerClass =
      prefs.sideViewMode === 'focused' && prefs.columnWidth === 'archival-68ch'
        ? 'max-w-3xl mx-auto'
        : 'w-full';

    const [isDesktopLg, setIsDesktopLg] = useState<boolean>(() =>
      typeof window !== 'undefined' && typeof window.matchMedia === 'function'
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

    const isDockedSidebar = prefs.sidebarPinned && !isSplitPane && isDesktopLg;
    const chapterHeading = activeChapterMeta
      ? `${activeChapterMeta.shortLabel} Missions`
      : 'All Story Missions';

    const selectedWikiBrief = selectedMission
      ? wikiBriefByMission[selectedMission.spec.id]
      : undefined;
    const isSpoilerHidden =
      Boolean(selectedMission) &&
      prefs.spoilerSafeMode &&
      !selectedMission.isCompleted &&
      !revealedSpoilerIds.includes(selectedMission.spec.id);

    return (
      <section
        aria-label="GTA 6 Strategy Guide Walkthrough"
        data-testid="strategy-guide-workspace"
        data-sideview={prefs.sideViewMode}
        data-surface={prefs.paperSurface}
        className={`w-full h-full flex overflow-hidden ${canvasToneClass}`}
      >
        {/* Slide-Out (or Desktop-Pinned) Strategy Guide Sidebar */}
        <StrategyGuideSidebarDrawer
          open={sidebarOpen}
          pinned={prefs.sidebarPinned}
          isSplitPane={isSplitPane}
          activeTab={sidebarTab}
          onChangeTab={setSidebarTab}
          onClose={() => setSidebarOpen(false)}
          onTogglePin={() =>
            updatePrefs({ sidebarPinned: !prefs.sidebarPinned })
          }
          chapterTitle={chapterHeading}
          missionsShown={syncedState.filtered}
          allMissions={fullCampaign.allInChapter}
          selectedMissionId={selectedMission?.spec.id ?? ''}
          onSelectMission={(missionId) => {
            onSelectMissionId(missionId);
            setGuideSection('walkthrough');
          }}
          onToggleMissionComplete={onToggleMissionComplete}
          searchQuery={searchQuery}
          onChangeSearchQuery={setSearchQuery}
          statusFilter={statusFilter}
          onChangeStatusFilter={setStatusFilter}
          guideScopeEval={guideScopeEval}
          onSelectScopeSuggestion={onSelectScopeSuggestion}
          prefs={prefs}
          onUpdatePrefs={updatePrefs}
          onResetPrefs={resetPrefs}
          bookmarks={bookmarks}
          onToggleBookmark={handleToggleBookmark}
          missionNotes={missionNotes}
          wikigtaviStatus={wikigtaviStatus}
          onRefreshWikigtavi={onRefreshWikigtavi}
          codexCountsByCategory={codexTelemetry.countsByCategory}
          activeDatabaseCategory={activeDbCategory}
          onSelectDatabaseCategory={(cat) => {
            setActiveDbCategory(cat);
            setSelectedDbEntryId(null);
            setGuideSection('database');
          }}
          onOpenGuideMenu={() => setGuideSection('menu')}
        />

        {/* Primary Scrollable Guide Stage */}
        <div
          className={`flex-1 min-w-0 h-full overflow-y-auto atlas-scroll-smooth ${
            isSplitPane
              ? 'pt-3 pb-8 px-3.5 sm:px-4'
              : 'pt-[108px] md:pt-[84px] pb-12 px-4 sm:px-6 lg:px-8'
          }`}
        >
          <div
            className={`${isSplitPane || isDockedSidebar ? 'space-y-4' : 'max-w-[1320px] mx-auto space-y-5'}`}
          >
            {/* Clean Digital Guide Header */}
            <header
              className={`flex flex-col ${
                isSplitPane
                  ? 'gap-2.5 pb-3'
                  : 'lg:flex-row lg:items-center justify-between gap-3.5 pb-4'
              } border-b border-[#A21CAF]/18 dark:border-[#F472B6]/22`}
            >
              <div className="flex items-center gap-3.5 min-w-0">
                {!isSplitPane && (
                  <img
                    src="/assets/aistudio/1797095262457_d362723b.png"
                    alt=""
                    aria-hidden="true"
                    referrerPolicy="no-referrer"
                    className="w-11 h-11 rounded-xl object-contain shrink-0 hidden sm:block"
                  />
                )}
                <div className="space-y-0.5 min-w-0">
                  <h1
                    className={`font-display font-extrabold tracking-wide text-balance leading-tight ${
                      isSplitPane ? 'text-2xl' : 'text-2xl sm:text-3xl'
                    }`}
                  >
                    GTA 6 Digital Strategy Guide
                  </h1>
                  <div
                    data-testid="guide-wikigtavi-masthead-source"
                    className={`flex items-center gap-x-3 gap-y-1 flex-wrap text-xs ${mutedToneClass}`}
                  >
                    <span className="inline-flex items-center gap-2 font-mono-tabular whitespace-nowrap">
                      <span>
                        {fullCampaign.summary.completedMissions}/
                        {fullCampaign.summary.totalMissions} missions
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>
                        {codexTelemetry.totalEntries.toLocaleString()} database records
                      </span>
                    </span>
                    <span className="inline-flex items-center gap-2.5 whitespace-nowrap">
                      <a
                        href={WIKIGTAVI_GUIDES_URL}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 font-semibold text-[#9D174D] dark:text-[#FBCFE8] hover:underline whitespace-nowrap"
                      >
                        <span>www.wikigtavi.com</span>
                        <ExternalLink className="w-3 h-3 shrink-0" aria-hidden="true" />
                      </a>
                      {onRefreshWikigtavi && (
                        <button
                          type="button"
                          data-testid="guide-sync-wikigtavi-btn"
                          onClick={onRefreshWikigtavi}
                          aria-label="Sync WikiGTAVI source"
                          title={formatWikigtaviStatusBadge(wikigtaviStatus)}
                          className="inline-flex items-center gap-1 font-semibold hover:text-[#BE185D] dark:hover:text-white whitespace-nowrap cursor-pointer"
                        >
                          <RefreshCw className="w-3 h-3 shrink-0" aria-hidden="true" />
                          <span>Sync</span>
                        </button>
                      )}
                    </span>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                {!isDockedSidebar && (
                  <button
                    type="button"
                    data-testid="guide-sidebar-toggle-btn"
                    aria-expanded={sidebarOpen}
                    onClick={() => openSidebarTo('index')}
                    className="vice-dock-pill inline-flex items-center gap-1.5 min-h-9 px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <PanelLeftOpen className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>Index &amp; Options</span>
                  </button>
                )}

                <button
                  type="button"
                  data-testid="guide-export-pdf-btn"
                  onClick={() => setPdfModalOpen(true)}
                  className="vice-dock-pill inline-flex items-center gap-1.5 min-h-9 px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <FileDown className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>Export PDF</span>
                </button>

                <button
                  type="button"
                  data-testid="guide-return-to-map-btn"
                  onClick={onSwitchToMap}
                  className="vice-cta-primary inline-flex items-center gap-1.5 min-h-9 px-3.5 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-[transform,box-shadow] duration-200 hover:scale-[1.02] active:scale-[0.98]"
                >
                  <MapIcon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>{isSplitPane ? 'Full 3D Map' : 'Open 3D Map'}</span>
                </button>
              </div>
            </header>

            {/* Primary Digital Guide Book Sections: Guide Menu | Walkthroughs | 12 Databases */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div
                role="tablist"
                aria-label="Digital Strategy Guide sections"
                className="inline-flex items-center gap-1 p-1 vice-segmented-track rounded-xl overflow-x-auto max-w-full"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={guideSection === 'menu'}
                  data-testid="guide-section-menu"
                  onClick={() => setGuideSection('menu')}
                  className={`inline-flex items-center gap-1.5 min-h-8 px-2.5 sm:px-3 py-1 text-xs font-semibold rounded-lg whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                    guideSection === 'menu'
                      ? 'vice-cta-primary'
                      : 'text-[#5B216E] dark:text-[#E9D5FF] hover:text-[#3B0F4C] dark:hover:text-white'
                  }`}
                >
                  <LayoutGrid className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span className="sm:hidden">Menu</span>
                  <span className="hidden sm:inline">Guide Menu</span>
                </button>

                <button
                  type="button"
                  role="tab"
                  aria-selected={guideSection === 'walkthrough'}
                  data-testid="guide-section-walkthrough"
                  onClick={() => setGuideSection('walkthrough')}
                  className={`inline-flex items-center gap-1.5 min-h-8 px-2.5 sm:px-3 py-1 text-xs font-semibold rounded-lg whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                    guideSection === 'walkthrough'
                      ? 'vice-cta-primary'
                      : 'text-[#5B216E] dark:text-[#E9D5FF] hover:text-[#3B0F4C] dark:hover:text-white'
                  }`}
                >
                  <BookOpen className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span className="sm:hidden">Walkthroughs</span>
                  <span className="hidden sm:inline">
                    Walkthroughs ({fullCampaign.summary.totalMissions})
                  </span>
                </button>

                <button
                  type="button"
                  role="tab"
                  aria-selected={guideSection === 'database'}
                  data-testid="guide-section-database"
                  onClick={() => setGuideSection('database')}
                  className={`inline-flex items-center gap-1.5 min-h-8 px-2.5 sm:px-3 py-1 text-xs font-semibold rounded-lg whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                    guideSection === 'database'
                      ? 'vice-cta-primary'
                      : 'text-[#5B216E] dark:text-[#E9D5FF] hover:text-[#3B0F4C] dark:hover:text-white'
                  }`}
                >
                  <Database className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span className="sm:hidden">12 DBs</span>
                  <span className="hidden sm:inline">
                    12 Databases ({codexTelemetry.totalEntries.toLocaleString()})
                  </span>
                </button>
              </div>

              <div className="flex items-center gap-3 text-xs font-mono-tabular">
                <span className={mutedToneClass}>
                  Campaign{' '}
                  <strong
                    data-testid="strategy-guide-campaign-pct"
                    className="text-[#3B0F4C] dark:text-white"
                  >
                    {fullCampaign.summary.overallProgressPercent}%
                  </strong>
                </span>
                {!isSplitPane && onSwitchToSplit && guideSection !== 'menu' && (
                  <button
                    type="button"
                    data-testid="guide-open-split-btn"
                    onClick={onSwitchToSplit}
                    className="inline-flex items-center gap-1 font-sans font-semibold text-[#9D174D] dark:text-[#FBCFE8] hover:underline cursor-pointer whitespace-nowrap"
                  >
                    <Columns2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>Side View w/ Map</span>
                  </button>
                )}
              </div>
            </div>

            {guideSection === 'menu' && (
              <StrategyGuideMenuHub
                sheetSurfaceClass={sheetSurfaceClass}
                subCardClass={subCardClass}
                mutedToneClass={mutedToneClass}
                allMissions={fullCampaign.allInChapter}
                selectedMission={selectedMission}
                codexEntries={codexEntries}
                codexCheckedSet={activeCheckedSet}
                onOpenMission={(missionId) => {
                  onSelectMissionId(missionId);
                  setGuideSection('walkthrough');
                }}
                onOpenChapter={(chapter) => {
                  onChangeActiveChapter(chapter);
                  onChangeChapterScope('only');
                  setGuideSection('walkthrough');
                }}
                onOpenDatabase={(category, entryId) => {
                  setActiveDbCategory(category);
                  setSelectedDbEntryId(entryId ?? null);
                  setGuideSection('database');
                }}
                onSwitchToSplit={onSwitchToSplit}
                isSplitPane={isSplitPane}
              />
            )}

            {guideSection === 'database' && (
              <StrategyGuideDatabaseChapter
                sheetSurfaceClass={sheetSurfaceClass}
                subCardClass={subCardClass}
                mutedToneClass={mutedToneClass}
                entries={codexEntries}
                checkedSet={activeCheckedSet}
                activeCategory={activeDbCategory}
                onChangeActiveCategory={setActiveDbCategory}
                selectedEntryId={selectedDbEntryId}
                onSelectEntryId={setSelectedDbEntryId}
                onToggleChecked={(entry) => onToggleCodexEntry?.(entry)}
                onPinEntryOnMap={(entry) => onPinCodexEntryOnMap?.(entry)}
                onOpenMissionWalkthrough={(missionId) => {
                  onSelectMissionId(missionId);
                  setGuideSection('walkthrough');
                }}
                onBackToMenu={() => setGuideSection('menu')}
                onOpenFullCodex={onOpenFullCodex}
                isSplitPane={isSplitPane}
              />
            )}

            {guideSection === 'walkthrough' && (
              <>
                {/* Streamlined Single-Row Walkthrough Controls */}
                <div className="flex flex-wrap items-center justify-between gap-2.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      data-testid="guide-walkthrough-back-menu-btn"
                      onClick={() => setGuideSection('menu')}
                      className="vice-dock-pill inline-flex items-center gap-1.5 min-h-8 px-2.5 py-1 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <ArrowLeft className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span>Menu</span>
                    </button>

                    <div
                      role="group"
                      aria-label="Filter walkthrough by story chapter"
                      className={`flex items-center gap-1 p-1 vice-segmented-track rounded-xl ${
                        isSplitPane ? 'flex-wrap' : 'overflow-x-auto max-w-full'
                      }`}
                    >
                      {CHAPTER_FILTERS.map((val) => {
                        const isSelected = activeChapter === val;
                        return (
                          <button
                            key={String(val)}
                            type="button"
                            data-testid={`guide-chapter-btn-${val}`}
                            onClick={() => onChangeActiveChapter(val)}
                            aria-pressed={isSelected}
                            className={`min-h-7 px-2.5 py-1 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                              isSelected
                                ? 'vice-cta-primary'
                                : 'text-[#5B216E] dark:text-[#E9D5FF] hover:text-[#BE185D] dark:hover:text-white'
                            }`}
                          >
                            {val === 'all' ? 'All' : `Ch ${val as StoryChapterNumber}`}
                          </button>
                        );
                      })}
                    </div>

                    {activeChapter !== 'all' && (
                      <label className={`inline-flex items-center gap-1.5 text-xs cursor-pointer select-none whitespace-nowrap ${mutedToneClass}`}>
                        <input
                          type="checkbox"
                          checked={chapterScope === 'only'}
                          onChange={(e) =>
                            onChangeChapterScope(e.target.checked ? 'only' : 'upto')
                          }
                          className="accent-[#BE185D] dark:accent-[#F472B6] rounded"
                        />
                        <span>Ch {activeChapter} only</span>
                      </label>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {selectedMission && (
                      <button
                        type="button"
                        data-testid="guide-mission-bookmark-btn"
                        aria-pressed={bookmarks.includes(selectedMission.spec.id)}
                        onClick={() =>
                          handleToggleBookmark(selectedMission.spec.id)
                        }
                        className={`vice-dock-pill inline-flex items-center gap-1.5 min-h-8 px-2.5 py-1 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer ${
                          bookmarks.includes(selectedMission.spec.id)
                            ? 'text-[#BE185D] dark:text-[#F472B6]'
                            : ''
                        }`}
                      >
                        <Bookmark
                          className={`w-3.5 h-3.5 shrink-0 ${
                            bookmarks.includes(selectedMission.spec.id)
                              ? 'fill-current'
                              : ''
                          }`}
                          aria-hidden="true"
                        />
                        <span>
                          {bookmarks.includes(selectedMission.spec.id)
                            ? 'Saved'
                            : 'Save'}
                        </span>
                      </button>
                    )}

                    <button
                      type="button"
                      data-testid="guide-customize-options-btn"
                      onClick={() => openSidebarTo('options')}
                      className="vice-dock-pill inline-flex items-center gap-1.5 min-h-8 px-2.5 py-1 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <SlidersHorizontal
                        className="w-3.5 h-3.5 shrink-0"
                        aria-hidden="true"
                      />
                      <span>
                        Options
                        {customizationCount > 0 ? ` (${customizationCount})` : ''}
                      </span>
                    </button>

                    <div
                      role="group"
                      aria-label="Strategy Guide side view layout"
                      className="inline-flex items-center gap-0.5 p-1 vice-segmented-track rounded-xl overflow-x-auto max-w-full"
                    >
                      {GUIDE_SIDE_VIEW_PRESETS.map((preset) => {
                        const active = prefs.sideViewMode === preset.id;
                        return (
                          <button
                            key={preset.id}
                            type="button"
                            data-testid={`guide-sideview-btn-${preset.id}`}
                            aria-pressed={active}
                            onClick={() =>
                              updatePrefs({ sideViewMode: preset.id })
                            }
                            className={`min-h-7 px-2 py-1 text-xs font-semibold rounded-lg whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                              active
                                ? 'vice-cta-primary'
                                : 'text-[#5B216E] dark:text-[#E9D5FF] hover:text-[#3B0F4C] dark:hover:text-white'
                            }`}
                          >
                            {preset.shortLabel}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>

            {/* Main Side-View Reader Layout */}
            {selectedMission &&
              (() => {
                const missionPoster = resolveMissionPoster(selectedMission.spec);
                const noteValue = missionNotes[selectedMission.spec.id] ?? '';

                const wikiIntelCard = prefs.showWikiIntelPanel ? (
                  <div
                    data-testid="guide-wiki-margin-intel"
                    className={`${subCardClass} rounded-xl p-4 space-y-3`}
                  >
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <h3 className="text-xs font-bold inline-flex items-center gap-1.5">
                        <BookOpen
                          className="w-3.5 h-3.5 text-[#BE185D] dark:text-[#F472B6] shrink-0"
                          aria-hidden="true"
                        />
                        <span>WikiGTAVI Live Intel</span>
                      </h3>
                      <a
                        href={selectedMission.wikiUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-[11px] font-semibold text-[#9D174D] dark:text-[#FBCFE8] hover:underline inline-flex items-center gap-1"
                      >
                        <span>www.wikigtavi.com</span>
                        <ExternalLink className="w-3 h-3" aria-hidden="true" />
                      </a>
                    </div>

                    {selectedWikiBrief ? (
                      <div
                        data-testid="guide-wikigtavi-brief-card"
                        className="space-y-2.5"
                      >
                        <div className={`text-[11px] font-semibold ${mutedToneClass}`}>
                          {selectedWikiBrief.groundedFromWeb
                            ? 'Live Web Grounded Briefing'
                            : 'Open Reference Brief'}
                        </div>
                        <p className="text-xs leading-relaxed whitespace-pre-line">
                          {selectedWikiBrief.summary}
                        </p>
                        {selectedWikiBrief.sources.length > 0 && (
                          <div className="flex flex-wrap gap-x-3 gap-y-1 pt-1">
                            {selectedWikiBrief.sources.map((src) => (
                              <a
                                key={src.uri}
                                href={src.uri}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="text-[11px] font-semibold text-[#9D174D] dark:text-[#FBCFE8] hover:underline inline-flex items-center gap-1"
                              >
                                <span>{src.title}</span>
                                <ExternalLink
                                  className="w-2.5 h-2.5"
                                  aria-hidden="true"
                                />
                              </a>
                            ))}
                          </div>
                        )}
                      </div>
                    ) : (
                      <p className={`text-xs leading-relaxed ${mutedToneClass}`}>
                        Pull live community-indexed intel from www.wikigtavi.com for{' '}
                        {selectedMission.spec.district}.
                      </p>
                    )}

                    {wikiBriefError && (
                      <p
                        role="alert"
                        className="text-xs font-medium text-rose-700 dark:text-[#FFA3B0]"
                      >
                        {wikiBriefError}
                      </p>
                    )}

                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        data-testid="guide-pull-wikigtavi-brief-btn"
                        disabled={wikiBriefLoadingId === selectedMission.spec.id}
                        onClick={() =>
                          void handlePullBriefForMission(selectedMission.spec)
                        }
                        className="vice-cta-primary inline-flex items-center gap-1.5 min-h-9 px-3.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap disabled:opacity-60"
                      >
                        {wikiBriefLoadingId === selectedMission.spec.id ? (
                          <Loader2
                            className="w-3.5 h-3.5 animate-spin shrink-0"
                            aria-hidden="true"
                          />
                        ) : (
                          <Sparkles
                            className="w-3.5 h-3.5 shrink-0"
                            aria-hidden="true"
                          />
                        )}
                        <span>
                          {selectedWikiBrief
                            ? 'Refresh WikiGTAVI Intel'
                            : 'Pull WikiGTAVI Intel'}
                        </span>
                      </button>

                      <a
                        href={selectedMission.wikiUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        data-testid="guide-wikigtavi-link"
                        className="vice-dock-pill inline-flex items-center gap-1.5 min-h-9 px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap"
                      >
                        <span>Open on WikiGTAVI</span>
                        <ExternalLink className="w-3 h-3" aria-hidden="true" />
                      </a>
                    </div>
                  </div>
                ) : null;

                const telemetryCard = prefs.showTelemetry ? (
                  <div
                    data-testid="guide-side-telemetry-card"
                    className={`${subCardClass} rounded-xl p-4 space-y-2.5`}
                  >
                    <h3 className="text-xs font-bold inline-flex items-center gap-1.5">
                      <MapPin
                        className="w-3.5 h-3.5 text-[#BE185D] dark:text-[#F472B6] shrink-0"
                        aria-hidden="true"
                      />
                      <span>Sector &amp; Map Coordinates</span>
                    </h3>
                    <dl className="grid grid-cols-2 gap-x-3 gap-y-1.5 text-xs">
                      <div>
                        <dt className={`text-[11px] ${mutedToneClass}`}>County</dt>
                        <dd className="font-semibold truncate">
                          {selectedMission.spec.county}
                        </dd>
                      </div>
                      <div>
                        <dt className={`text-[11px] ${mutedToneClass}`}>District</dt>
                        <dd className="font-semibold truncate">
                          {selectedMission.spec.district}
                        </dd>
                      </div>
                      <div>
                        <dt className={`text-[11px] ${mutedToneClass}`}>GTADB Coords</dt>
                        <dd className="font-mono-tabular font-semibold">
                          {selectedMission.spec.worldPoint.x},{' '}
                          {selectedMission.spec.worldPoint.y}
                        </dd>
                      </div>
                      <div>
                        <dt className={`text-[11px] ${mutedToneClass}`}>Elevation</dt>
                        <dd className="font-mono-tabular font-semibold">
                          {typeof selectedMission.spec.groundElevationMeters ===
                          'number'
                            ? `${Math.round(selectedMission.spec.groundElevationMeters)} m`
                            : 'Surface'}
                        </dd>
                      </div>
                    </dl>
                  </div>
                ) : null;

                const fieldNotesCard = prefs.showFieldNotes ? (
                  <div
                    data-testid="guide-field-notes-card"
                    className={`${subCardClass} rounded-xl p-4 space-y-2`}
                  >
                    <label
                      htmlFor={`field-note-${selectedMission.spec.id}`}
                      className="text-xs font-bold inline-flex items-center gap-1.5"
                    >
                      <StickyNote
                        className="w-3.5 h-3.5 text-[#BE185D] dark:text-[#F472B6] shrink-0"
                        aria-hidden="true"
                      />
                      <span>Personal Field Notes</span>
                    </label>
                    <textarea
                      id={`field-note-${selectedMission.spec.id}`}
                      data-testid="guide-field-notes-input"
                      rows={3}
                      value={noteValue}
                      onChange={(e) =>
                        handleUpdateNote(selectedMission.spec.id, e.target.value)
                      }
                      placeholder="Add getaway alley notes, sniper angles, or vehicle choices (saved automatically & included in PDF)..."
                      className="vice-input w-full px-3 py-2 rounded-lg text-xs leading-relaxed resize-y"
                    />
                  </div>
                ) : null;

                const objectivesSection = prefs.showObjectives ? (
                  <div className="space-y-3">
                    <h3 className="font-display text-lg font-bold">
                      Step-by-Step Walkthrough
                    </h3>
                    <ol className="space-y-2.5">
                      {selectedMission.spec.objectives.map((obj, index) => {
                        const done =
                          selectedMission.completedObjectiveIds.includes(obj.id);
                        return (
                          <li key={obj.id}>
                            <button
                              type="button"
                              onClick={() =>
                                onToggleMissionObjective(
                                  selectedMission.spec,
                                  obj.id
                                )
                              }
                              aria-pressed={done}
                              className={`w-full text-left rounded-xl p-3.5 border transition-colors flex items-start gap-3 cursor-pointer ${
                                done
                                  ? 'bg-[#BE185D]/10 dark:bg-[#F472B6]/12 border-[#BE185D]/30 dark:border-[#F472B6]/40'
                                  : 'bg-white/55 dark:bg-[#240E38]/55 border-[#A21CAF]/16 dark:border-[#F472B6]/20 hover:border-[#BE185D]/40 dark:hover:border-[#F472B6]/45'
                              }`}
                            >
                              <span
                                className={`mt-0.5 w-5 h-5 rounded-md flex items-center justify-center border shrink-0 transition-colors ${
                                  done
                                    ? 'bg-[#BE185D] dark:bg-[#DB2777] border-[#BE185D] dark:border-[#DB2777] text-white'
                                    : 'border-[#A21CAF]/40 dark:border-[#F472B6]/45 text-xs font-mono-tabular'
                                }`}
                                aria-hidden="true"
                              >
                                {done ? (
                                  <Check className="w-3.5 h-3.5" />
                                ) : (
                                  index + 1
                                )}
                              </span>
                              <div className="space-y-1 min-w-0">
                                <div
                                  className={`${
                                    prefs.fontScale === 'large'
                                      ? 'text-[15px]'
                                      : 'text-sm'
                                  } font-semibold leading-snug ${
                                    done ? `line-through ${mutedToneClass}` : ''
                                  }`}
                                >
                                  {obj.label}
                                </div>
                                <p className={`text-xs leading-relaxed ${mutedToneClass}`}>
                                  {obj.detail}
                                </p>
                              </div>
                            </button>
                          </li>
                        );
                      })}
                    </ol>
                  </div>
                ) : null;

                const loadoutRewardSection = prefs.showLoadoutAndReward ? (
                  <div className="space-y-3">
                    <div className="space-y-1">
                      <h4 className="text-xs font-bold inline-flex items-center gap-1.5">
                        <Shield
                          className="w-3.5 h-3.5 text-[#BE185D] dark:text-[#F472B6]"
                          aria-hidden="true"
                        />
                        <span>Recommended Loadout &amp; Vehicle</span>
                      </h4>
                      <p className={`text-xs ${mutedToneClass}`}>
                        {selectedMission.spec.recommendedGear}
                      </p>
                    </div>

                    <div className="space-y-1">
                      <h4 className="text-xs font-bold inline-flex items-center gap-1.5">
                        <Trophy
                          className="w-3.5 h-3.5 text-[#BE185D] dark:text-[#F472B6]"
                          aria-hidden="true"
                        />
                        <span>Completion Reward</span>
                      </h4>
                      {isSpoilerHidden ? (
                        <button
                          type="button"
                          onClick={() =>
                            setRevealedSpoilerIds((prev) => [
                              ...prev,
                              selectedMission.spec.id,
                            ])
                          }
                          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#9D174D] dark:text-[#FBCFE8] hover:underline cursor-pointer"
                        >
                          <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Hidden by Spoiler-Safe Mode — Click to reveal</span>
                        </button>
                      ) : (
                        <p className={`text-xs ${mutedToneClass}`}>
                          {selectedMission.spec.reward}
                        </p>
                      )}
                    </div>
                  </div>
                ) : null;

                const tipsSection = prefs.showTacticalTips ? (
                  <div className="space-y-2">
                    <h4 className="text-xs font-bold inline-flex items-center gap-1.5">
                      <Compass
                        className="w-3.5 h-3.5 text-[#BE185D] dark:text-[#F472B6]"
                        aria-hidden="true"
                      />
                      <span>Tactical Walkthrough Tips</span>
                    </h4>
                    <ul
                      className={`space-y-1.5 text-xs leading-relaxed list-disc list-inside ${mutedToneClass}`}
                    >
                      {selectedMission.spec.tacticalTips.map((tip) => (
                        <li key={tip}>{tip}</li>
                      ))}
                    </ul>
                  </div>
                ) : null;

                const hasMarginRailContent =
                  Boolean(wikiIntelCard || telemetryCard || fieldNotesCard);

                return (
                  <div className={widthContainerClass}>
                    <div
                      className={
                        prefs.sideViewMode === 'split-wiki' &&
                        hasMarginRailContent &&
                        !isSplitPane
                          ? 'grid grid-cols-1 xl:grid-cols-[1fr_340px] gap-6 items-start'
                          : 'space-y-5'
                      }
                    >
                      {/* Main Walkthrough Sheet */}
                      <article
                        data-testid="strategy-guide-walkthrough-sheet"
                        className={`${sheetSurfaceClass} rounded-2xl overflow-hidden`}
                      >
                        {/* Mission Key-Art Poster Banner (Toggleable) */}
                        {prefs.showPosterBanner ? (
                          <div className="relative h-48 sm:h-60 w-full bg-[#160921] overflow-hidden">
                            <img
                              src={missionPoster.src}
                              alt={`${selectedMission.spec.title} — ${missionPoster.alt}`}
                              referrerPolicy="no-referrer"
                              className="w-full h-full object-cover"
                            />
                            <div
                              className="absolute inset-0 bg-gradient-to-t from-[#160921]/95 via-[#160921]/42 to-transparent pointer-events-none"
                              aria-hidden="true"
                            />
                            <div className="absolute bottom-5 left-6 right-6 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                              <div className="space-y-1 min-w-0 text-white">
                                <p className="text-xs font-semibold text-[#FBCFE8]">
                                  {selectedMission.spec.code}
                                  <span aria-hidden="true"> · </span>
                                  Chapter {selectedMission.spec.chapter}
                                  <span aria-hidden="true"> · </span>
                                  {selectedMission.spec.regionLabel}
                                  {selectedMission.spec.county ? (
                                    <>
                                      <span aria-hidden="true"> · </span>
                                      {selectedMission.spec.county}
                                    </>
                                  ) : null}
                                  <span aria-hidden="true"> · </span>
                                  {selectedMission.spec.district}
                                </p>
                                <h2 className="font-display text-3xl sm:text-4xl font-extrabold text-white text-balance leading-tight drop-shadow-sm">
                                  {selectedMission.spec.title}
                                </h2>
                                <p className="text-xs text-[#F5E1FF]/90 inline-flex items-center gap-3 flex-wrap">
                                  <span className="inline-flex items-center gap-1 font-mono-tabular">
                                    <Clock
                                      className="w-3.5 h-3.5"
                                      aria-hidden="true"
                                    />
                                    ~{selectedMission.spec.estimatedMinutes} min
                                  </span>
                                  {typeof selectedMission.spec
                                    .groundElevationMeters === 'number' && (
                                    <>
                                      <span aria-hidden="true">·</span>
                                      <span className="font-mono-tabular">
                                        Elev{' '}
                                        {Math.round(
                                          selectedMission.spec
                                            .groundElevationMeters
                                        )}{' '}
                                        m
                                      </span>
                                    </>
                                  )}
                                  <span aria-hidden="true">·</span>
                                  <span className="font-mono-tabular">
                                    {selectedMission.completedObjectivesCount} of{' '}
                                    {selectedMission.totalObjectivesCount}{' '}
                                    objectives ({selectedMission.progressPercent}
                                    %)
                                  </span>
                                </p>
                              </div>

                              <button
                                type="button"
                                data-testid="guide-toggle-complete-btn"
                                onClick={() =>
                                  onToggleMissionComplete(selectedMission.spec)
                                }
                                aria-pressed={selectedMission.isCompleted}
                                className={`min-h-10 px-4 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                                  selectedMission.isCompleted
                                    ? 'vice-cta-primary'
                                    : 'bg-[#160921]/85 text-white border border-white/30 hover:bg-[#2A1040]'
                                }`}
                              >
                                {selectedMission.isCompleted ? (
                                  <>
                                    <CheckCircle2
                                      className="w-4 h-4 shrink-0"
                                      aria-hidden="true"
                                    />
                                    <span>Completed (100%)</span>
                                  </>
                                ) : (
                                  <>
                                    <Circle
                                      className="w-4 h-4 shrink-0"
                                      aria-hidden="true"
                                    />
                                    <span>Mark Mission Complete</span>
                                  </>
                                )}
                              </button>
                            </div>
                          </div>
                        ) : (
                          <div className="px-6 pt-6 pb-4 border-b border-[#A21CAF]/16 dark:border-[#F472B6]/20 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                            <div className="space-y-1 min-w-0">
                              <p className="text-xs font-semibold text-[#BE185D] dark:text-[#F472B6]">
                                {selectedMission.spec.code} · Chapter{' '}
                                {selectedMission.spec.chapter} ·{' '}
                                {selectedMission.spec.regionLabel} ·{' '}
                                {selectedMission.spec.district}
                              </p>
                              <h2 className="font-display text-3xl font-extrabold text-balance leading-tight">
                                {selectedMission.spec.title}
                              </h2>
                            </div>
                            <button
                              type="button"
                              data-testid="guide-toggle-complete-btn"
                              onClick={() =>
                                onToggleMissionComplete(selectedMission.spec)
                              }
                              aria-pressed={selectedMission.isCompleted}
                              className="vice-cta-primary min-h-10 px-4 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
                            >
                              {selectedMission.isCompleted ? (
                                <>
                                  <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                                  <span>Completed (100%)</span>
                                </>
                              ) : (
                                <>
                                  <Circle className="w-4 h-4" aria-hidden="true" />
                                  <span>Mark Complete</span>
                                </>
                              )}
                            </button>
                          </div>
                        )}

                        <div className="p-5 sm:p-7 space-y-6">
                          {/* Progress Track */}
                          <div
                            className="w-full h-2 rounded-full bg-[#A21CAF]/12 dark:bg-white/10 overflow-hidden"
                            aria-hidden="true"
                          >
                            <div
                              className="h-full rounded-full vice-progress-fill transition-[width] duration-200"
                              style={{
                                width: `${selectedMission.progressPercent}%`,
                              }}
                            />
                          </div>

                          {/* Map & Walkthrough Action Strip */}
                          <div className="flex flex-wrap items-center gap-2">
                            <button
                              type="button"
                              data-testid="guide-locate-on-map-btn"
                              onClick={() =>
                                onLocateMissionOnMap(selectedMission.spec)
                              }
                              className="vice-dock-pill inline-flex items-center gap-2 min-h-9 px-3.5 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                            >
                              <MapPin className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                              <span>Show on 3D Map</span>
                            </button>

                            <button
                              type="button"
                              data-testid="guide-route-on-map-btn"
                              onClick={() =>
                                onRouteToMissionOnMap(selectedMission.spec)
                              }
                              className="vice-dock-pill inline-flex items-center gap-2 min-h-9 px-3.5 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                            >
                              <Navigation
                                className="w-3.5 h-3.5 shrink-0"
                                aria-hidden="true"
                              />
                              <span>Route Here on Map</span>
                            </button>

                            {prefs.showYoutubeWalkthrough && (
                              <a
                                href={selectedMission.youtubeUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                data-testid="guide-youtube-walkthrough-link"
                                className="vice-dock-pill inline-flex items-center gap-2 min-h-9 px-3.5 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0"
                              >
                                <PlayCircle
                                  className="w-3.5 h-3.5 shrink-0 text-[#B91C1C] dark:text-[#FCA5A5]"
                                  aria-hidden="true"
                                />
                                <span>YouTube Walkthrough</span>
                                <ExternalLink
                                  className="w-3 h-3 shrink-0"
                                  aria-hidden="true"
                                />
                              </a>
                            )}

                            {!prefs.showWikiIntelPanel && (
                              <a
                                href={selectedMission.wikiUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                data-testid="guide-wikigtavi-link"
                                className="vice-cta-primary inline-flex items-center gap-1.5 min-h-9 px-3.5 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0"
                              >
                                <BookOpen className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                                <span>Open on WikiGTAVI</span>
                                <ExternalLink className="w-3 h-3 shrink-0" aria-hidden="true" />
                              </a>
                            )}
                          </div>

                          {/* Mission Briefing */}
                          {prefs.showBriefing && (
                            <div className="space-y-1.5">
                              <h3 className="font-display text-lg font-bold">
                                Mission Briefing
                              </h3>
                              <p className={`${proseSizeClass} max-w-3xl`}>
                                {selectedMission.spec.summary}
                              </p>
                            </div>
                          )}

                          {/* Side-View Layout Specific Body */}
                          {prefs.sideViewMode === 'checklist' ? (
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-5 items-start">
                              <div>{objectivesSection}</div>
                              <div className="space-y-4">
                                {loadoutRewardSection}
                                {tipsSection}
                              </div>
                            </div>
                          ) : (
                            <>
                              {objectivesSection}
                              {(loadoutRewardSection || tipsSection) && (
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-4 border-t border-[#A21CAF]/15 dark:border-[#F472B6]/20">
                                  {loadoutRewardSection}
                                  {tipsSection}
                                </div>
                              )}
                            </>
                          )}

                          {/* Linked Leonida Codex Records */}
                          {(() => {
                            const linkedCodex = findLinkedCodexForMission(
                              selectedMission.spec,
                              codexEntries
                            );
                            const groups: Array<{
                              label: string;
                              items: CodexEntry[];
                            }> = [
                              { label: 'Cast', items: linkedCodex.characters },
                              { label: 'Arsenal', items: linkedCodex.weapons },
                              { label: 'Vehicles', items: linkedCodex.vehicles },
                              { label: 'Gangs', items: linkedCodex.gangs },
                              {
                                label: 'Fences & Fronts',
                                items: linkedCodex.fencesAndBusinesses,
                              },
                            ].filter((g) => g.items.length > 0);
                            if (groups.length === 0) return null;

                            return (
                              <div
                                data-testid="guide-linked-codex-section"
                                className={`${subCardClass} rounded-xl p-4 space-y-2.5`}
                              >
                                <div className="flex items-center justify-between gap-2">
                                  <h4 className="text-xs font-bold inline-flex items-center gap-1.5">
                                    <BookMarked
                                      className="w-3.5 h-3.5 text-[#BE185D] dark:text-[#F472B6] shrink-0"
                                      aria-hidden="true"
                                    />
                                    <span>Linked Database Records</span>
                                  </h4>
                                  {onOpenCodexEntry && (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        onOpenCodexEntry(groups[0].items[0])
                                      }
                                      className={`text-[11px] font-semibold hover:underline cursor-pointer ${mutedToneClass}`}
                                    >
                                      Open in Full Codex
                                    </button>
                                  )}
                                </div>

                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                  {groups.map((grp) => (
                                    <div
                                      key={grp.label}
                                      className="space-y-1 text-xs"
                                    >
                                      <div
                                        className={`text-[11px] font-semibold ${mutedToneClass}`}
                                      >
                                        {grp.label}
                                      </div>
                                      <div className="flex flex-wrap gap-1.5">
                                        {grp.items.map((item) => (
                                          <button
                                            key={item.id}
                                            type="button"
                                            data-testid={`guide-codex-link-${item.id}`}
                                            onClick={() => {
                                              setActiveDbCategory(
                                                item.category
                                              );
                                              setSelectedDbEntryId(item.id);
                                              setGuideSection('database');
                                            }}
                                            className="vice-dock-pill px-2.5 py-1 rounded-lg text-[11px] font-semibold cursor-pointer hover:text-[#BE185D] dark:hover:text-[#F472B6] truncate max-w-full"
                                          >
                                            {item.name}
                                          </button>
                                        ))}
                                      </div>
                                    </div>
                                  ))}
                                </div>
                              </div>
                            );
                          })()}

                          {/* Next / Previous Mission Footer */}
                          <div className="pt-4 border-t border-[#A21CAF]/15 dark:border-[#F472B6]/20 flex items-center justify-between gap-3">
                            {prevMission ? (
                              <button
                                type="button"
                                onClick={() =>
                                  onSelectMissionId(prevMission.spec.id)
                                }
                                className={`inline-flex items-center gap-1.5 text-xs font-semibold hover:text-[#BE185D] dark:hover:text-[#F472B6] transition-colors cursor-pointer ${mutedToneClass}`}
                              >
                                <ArrowLeft
                                  className="w-3.5 h-3.5"
                                  aria-hidden="true"
                                />
                                <span>
                                  {prevMission.spec.code}:{' '}
                                  {prevMission.spec.title}
                                </span>
                              </button>
                            ) : (
                              <span />
                            )}

                            {nextMission ? (
                              <button
                                type="button"
                                onClick={() =>
                                  onSelectMissionId(nextMission.spec.id)
                                }
                                className={`inline-flex items-center gap-1.5 text-xs font-semibold hover:text-[#BE185D] dark:hover:text-[#F472B6] transition-colors cursor-pointer ${mutedToneClass}`}
                              >
                                <span>
                                  {nextMission.spec.code}:{' '}
                                  {nextMission.spec.title}
                                </span>
                                <ArrowRight
                                  className="w-3.5 h-3.5"
                                  aria-hidden="true"
                                />
                              </button>
                            ) : (
                              <span />
                            )}
                          </div>
                        </div>
                      </article>

                      {/* Side Margin Wiki & Telemetry View (Sticky Right Column in Side-by-Side Wiki view, or Stacked below in Split Pane / Focused / Checklist) */}
                      {hasMarginRailContent && (
                        <aside
                          data-testid="guide-side-margin-rail"
                          aria-label="WikiGTAVI intel, sector telemetry, and personal notes"
                          className={`space-y-4 ${
                            prefs.sideViewMode === 'split-wiki' && !isSplitPane
                              ? 'xl:sticky xl:top-4'
                              : ''
                          }`}
                        >
                          {wikiIntelCard}
                          {telemetryCard}
                          {fieldNotesCard}
                        </aside>
                      )}
                    </div>
                  </div>
                );
              })()}
              </>
            )}
          </div>
        </div>

        {/* High-Quality PDF Export Studio Modal */}
        <StrategyGuidePdfModal
          open={pdfModalOpen}
          onClose={() => setPdfModalOpen(false)}
          missions={missions}
          progressMap={missionProgress}
          activeChapter={activeChapter}
          chapterScope={chapterScope}
          selectedMissionId={selectedMission?.spec.id ?? selectedMissionId}
          missionNotes={missionNotes}
          wikiBriefByMission={wikiBriefByMission}
          onBatchPullWikiBriefs={handleBatchPullBriefs}
        />
      </section>
    );
  }
);
