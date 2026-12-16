import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  ChevronRight,
  Columns2,
  Compass,
  Search,
  X,
} from 'lucide-react';
import {
  LEONIDA_CODEX_DATABASES,
  LEONIDA_CODEX_PILLARS,
} from '../data/leonidaCodexCatalog';
import type { CodexDatabaseId, CodexEntry } from '../types/codex';
import type { StoryChapterNumber } from '../types/map';
import {
  CODEX_MENU_SCOPE_HINTS,
  getCodexCategoryIcon,
} from '../utils/codexDisplayHelpers';
import { computeCodexTelemetry } from '../utils/leonidaCodexStore';
import { STORY_CHAPTERS } from '../utils/mapLogic';
import type { EvaluatedMission } from '../utils/missionTrackerLogic';

interface StrategyGuideMenuHubProps {
  sheetSurfaceClass: string;
  subCardClass: string;
  mutedToneClass: string;
  allMissions: EvaluatedMission[];
  selectedMission: EvaluatedMission | undefined;
  codexEntries: ReadonlyArray<CodexEntry>;
  codexCheckedSet: ReadonlySet<string>;
  onOpenMission: (missionId: string) => void;
  onOpenChapter: (chapter: StoryChapterNumber) => void;
  onOpenDatabase: (category: CodexDatabaseId, entryId?: string) => void;
  onSwitchToSplit?: () => void;
  isSplitPane: boolean;
}

const QUICK_JUMP_TOPICS: Array<{
  label: string;
  category: CodexDatabaseId;
}> = [
  { label: 'Protagonists & Cast', category: 'characters' },
  { label: 'Ammu-Nation Arsenal', category: 'weapons' },
  { label: '5-Stat Garage', category: 'vehicles' },
  { label: 'Fences & Fronts', category: 'businesses' },
  { label: 'Radio Tracklists', category: 'radio' },
];

export const StrategyGuideMenuHub: React.FC<StrategyGuideMenuHubProps> =
  React.memo(
    ({
      sheetSurfaceClass,
      subCardClass,
      mutedToneClass,
      allMissions,
      selectedMission,
      codexEntries,
      codexCheckedSet,
      onOpenMission,
      onOpenChapter,
      onOpenDatabase,
      onSwitchToSplit,
      isSplitPane,
    }) => {
      const [menuQuery, setMenuQuery] = useState('');

      const codexTelemetry = useMemo(
        () => computeCodexTelemetry(codexEntries, codexCheckedSet),
        [codexEntries, codexCheckedSet]
      );

      const completedMissionsCount = useMemo(
        () => allMissions.filter((m) => m.isCompleted).length,
        [allMissions]
      );
      const campaignPercent =
        allMissions.length > 0
          ? Math.round((completedMissionsCount / allMissions.length) * 100)
          : 0;

      const chapterRows = useMemo(
        () =>
          STORY_CHAPTERS.map((ch) => {
            const chapterMissions = allMissions.filter(
              (m) => m.spec.chapter === ch.chapter
            );
            const doneCount = chapterMissions.filter(
              (m) => m.isCompleted
            ).length;
            const pct =
              chapterMissions.length > 0
                ? Math.round((doneCount / chapterMissions.length) * 100)
                : 0;
            return {
              ...ch,
              totalCount: chapterMissions.length,
              doneCount,
              percent: pct,
              firstMissionId: chapterMissions[0]?.spec.id ?? null,
            };
          }),
        [allMissions]
      );

      const trimmedQuery = menuQuery.trim().toLowerCase();

      const instantResults = useMemo(() => {
        if (!trimmedQuery) return null;
        const missionHits = allMissions
          .filter((m) => {
            const hay =
              `${m.spec.code} ${m.spec.title} ${m.spec.district} ${m.spec.regionLabel} ${m.spec.summary}`.toLowerCase();
            return hay.includes(trimmedQuery);
          })
          .slice(0, 6);

        const codexHits = codexEntries
          .filter((entry) => {
            const hay =
              `${entry.name} ${entry.subtitle} ${entry.district} ${entry.regionLabel} ${entry.category} ${entry.summary}`.toLowerCase();
            return hay.includes(trimmedQuery);
          })
          .slice(0, 10);

        return { missionHits, codexHits };
      }, [trimmedQuery, allMissions, codexEntries]);

      const resumeMission =
        selectedMission ??
        allMissions.find((m) => !m.isCompleted) ??
        allMissions[0];

      return (
        <div
          data-testid="strategy-guide-menu-hub"
          className="space-y-8"
        >
          {/* Editorial Digital Guide Cover Card */}
          <section
            aria-label="Strategy Guide overview and resume"
            className={`${sheetSurfaceClass} rounded-2xl p-5 sm:p-7`}
          >
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
              <div className="flex items-start gap-4 sm:gap-5 min-w-0">
                <img
                  src="/assets/aistudio/1797095262457_d362723b.png"
                  alt="GTA-VI Planner app emblem"
                  referrerPolicy="no-referrer"
                  className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl object-contain shrink-0 drop-shadow-[0_10px_22px_rgba(190,24,93,0.28)]"
                />
                <div className="space-y-1.5 min-w-0">
                  <p className="text-xs font-semibold text-[#BE185D] dark:text-[#F472B6]">
                    State of Leonida · Interactive Digital Edition
                  </p>
                  <h2 className="font-display text-2xl sm:text-3xl font-extrabold tracking-wide text-balance leading-tight">
                    Your Complete GTA 6 Companion Menu
                  </h2>
                  <p className={`text-sm max-w-2xl leading-relaxed ${mutedToneClass}`}>
                    Pick a story chapter or open any of the 12 Leonida databases below — everything is organized like a digital field guide so you can jump straight to what you need.
                  </p>

                  <div className="pt-2 flex flex-wrap items-center gap-2.5 max-w-full">
                    {resumeMission && (
                      <button
                        type="button"
                        data-testid="guide-menu-resume-btn"
                        onClick={() => onOpenMission(resumeMission.spec.id)}
                        className="vice-cta-primary inline-flex items-center gap-2 min-h-10 max-w-full min-w-0 px-3.5 sm:px-4 py-2 rounded-xl text-xs font-semibold cursor-pointer"
                      >
                        <BookOpen className="w-4 h-4 shrink-0" aria-hidden="true" />
                        <span className="truncate">
                          Continue: {resumeMission.spec.code} · {resumeMission.spec.title}
                        </span>
                        <ArrowRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      </button>
                    )}

                    {!isSplitPane && onSwitchToSplit && (
                      <button
                        type="button"
                        data-testid="guide-menu-split-btn"
                        onClick={onSwitchToSplit}
                        className="vice-dock-pill inline-flex items-center gap-1.5 min-h-10 px-3.5 py-2 rounded-xl text-xs font-semibold cursor-pointer whitespace-nowrap"
                      >
                        <Columns2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        <span>Read Beside 3D Map</span>
                      </button>
                    )}
                  </div>
                </div>
              </div>

              {/* Quiet Editorial Completion Summary */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-3.5 lg:w-64 shrink-0 pt-4 lg:pt-0 lg:pl-6 border-t lg:border-t-0 lg:border-l border-[#A21CAF]/15 dark:border-[#F472B6]/20">
                <div className="space-y-1.5">
                  <div className="flex items-baseline justify-between gap-2 text-xs">
                    <span className={`font-medium ${mutedToneClass}`}>
                      Story Campaign
                    </span>
                    <span className="font-mono-tabular font-bold">
                      {completedMissionsCount}/{allMissions.length} · {campaignPercent}%
                    </span>
                  </div>
                  <div
                    className="h-1.5 rounded-full bg-[#A21CAF]/12 dark:bg-white/10 overflow-hidden"
                    aria-hidden="true"
                  >
                    <div
                      className="h-full rounded-full vice-progress-fill"
                      style={{ width: `${Math.max(4, campaignPercent)}%` }}
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-baseline justify-between gap-2 text-xs">
                    <span className={`font-medium ${mutedToneClass}`}>
                      Leonida Databases
                    </span>
                    <span className="font-mono-tabular font-bold">
                      {codexTelemetry.checkedEntries.toLocaleString()}/
                      {codexTelemetry.totalEntries.toLocaleString()}
                    </span>
                  </div>
                  <div
                    className="h-1.5 rounded-full bg-[#A21CAF]/12 dark:bg-white/10 overflow-hidden"
                    aria-hidden="true"
                  >
                    <div
                      className="h-full rounded-full vice-progress-fill"
                      style={{
                        width: `${Math.max(4, codexTelemetry.completionPercent)}%`,
                      }}
                    />
                  </div>
                </div>
              </div>
            </div>
          </section>

          {/* Instant Universal Guide Lookup */}
          <section aria-label="Quick guide lookup" className="space-y-3">
            <div className="relative">
              <Search
                className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-[#6D2869] dark:text-[#E9D5FF]/70 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="search"
                data-testid="guide-menu-search-input"
                value={menuQuery}
                onChange={(e) => setMenuQuery(e.target.value)}
                placeholder="Jump directly to any mission, weapon, vehicle, character, gang, fence, or radio station..."
                aria-label="Jump directly to any strategy guide entry"
                className="vice-input w-full min-h-11 pl-10 pr-10 py-2.5 rounded-xl text-sm"
              />
              {menuQuery && (
                <button
                  type="button"
                  onClick={() => setMenuQuery('')}
                  aria-label="Clear quick guide lookup"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 w-7 h-7 rounded-full flex items-center justify-center hover:bg-[#A21CAF]/10 dark:hover:bg-white/10 cursor-pointer"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              )}
            </div>

            {!instantResults ? (
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs">
                <span className={`font-medium ${mutedToneClass}`}>
                  Quick jump:
                </span>
                {QUICK_JUMP_TOPICS.map((topic) => (
                  <button
                    key={topic.category}
                    type="button"
                    onClick={() => onOpenDatabase(topic.category)}
                    className="font-semibold text-[#9D174D] dark:text-[#FBCFE8] hover:underline cursor-pointer whitespace-nowrap"
                  >
                    {topic.label}
                  </button>
                ))}
              </div>
            ) : (
              <div
                data-testid="guide-menu-search-results"
                className={`${sheetSurfaceClass} rounded-2xl p-4 sm:p-5 space-y-4`}
              >
                {instantResults.missionHits.length === 0 &&
                instantResults.codexHits.length === 0 ? (
                  <p className={`text-xs py-2 ${mutedToneClass}`}>
                    No story missions or Leonida database entries matched &ldquo;{menuQuery.trim()}&rdquo;.
                  </p>
                ) : (
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                    {instantResults.missionHits.length > 0 && (
                      <div className="space-y-2">
                        <h3 className="text-xs font-bold text-[#BE185D] dark:text-[#F472B6]">
                          Story Walkthroughs ({instantResults.missionHits.length})
                        </h3>
                        <div className="divide-y divide-[#A21CAF]/12 dark:divide-[#F472B6]/14">
                          {instantResults.missionHits.map((m) => (
                            <button
                              key={m.spec.id}
                              type="button"
                              onClick={() => onOpenMission(m.spec.id)}
                              className="w-full py-2.5 flex items-center justify-between gap-3 text-left hover:text-[#BE185D] dark:hover:text-[#F472B6] transition-colors cursor-pointer"
                            >
                              <div className="min-w-0">
                                <div className="text-xs font-bold truncate">
                                  {m.spec.code} · {m.spec.title}
                                </div>
                                <div className={`text-[11px] truncate ${mutedToneClass}`}>
                                  Chapter {m.spec.chapter} · {m.spec.district}
                                </div>
                              </div>
                              <ChevronRight
                                className="w-4 h-4 shrink-0 opacity-65"
                                aria-hidden="true"
                              />
                            </button>
                          ))}
                        </div>
                      </div>
                    )}

                    {instantResults.codexHits.length > 0 && (
                      <div className="space-y-2">
                        <h3 className="text-xs font-bold text-[#BE185D] dark:text-[#F472B6]">
                          Leonida Database Entries ({instantResults.codexHits.length})
                        </h3>
                        <div className="divide-y divide-[#A21CAF]/12 dark:divide-[#F472B6]/14">
                          {instantResults.codexHits.map((entry) => (
                            <button
                              key={entry.id}
                              type="button"
                              onClick={() =>
                                onOpenDatabase(entry.category, entry.id)
                              }
                              className="w-full py-2.5 flex items-center justify-between gap-3 text-left hover:text-[#BE185D] dark:hover:text-[#F472B6] transition-colors cursor-pointer"
                            >
                              <div className="min-w-0">
                                <div className="text-xs font-bold truncate">
                                  {entry.name}
                                </div>
                                <div className={`text-[11px] truncate capitalize ${mutedToneClass}`}>
                                  {entry.category} · {entry.regionLabel} · {entry.subtitle}
                                </div>
                              </div>
                              <ChevronRight
                                className="w-4 h-4 shrink-0 opacity-65"
                                aria-hidden="true"
                              />
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}
          </section>

          {/* Part I: Story Campaign Chapters (1-5) */}
          <section aria-label="Story Campaign chapters" className="space-y-3">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <div>
                <h2 className="font-display text-xl sm:text-2xl font-extrabold tracking-wide">
                  Part I · Story Campaign Walkthroughs
                </h2>
                <p className={`text-xs ${mutedToneClass}`}>
                  Select a chapter to open step-by-step objectives, loadouts, tactical tips, and linked records.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
              {chapterRows.map((ch) => (
                <button
                  key={ch.chapter}
                  type="button"
                  data-testid={`guide-menu-chapter-${ch.chapter}`}
                  onClick={() => onOpenChapter(ch.chapter)}
                  className={`${sheetSurfaceClass} rounded-2xl p-4 text-left flex flex-col justify-between gap-3 hover:border-[#BE185D]/50 dark:hover:border-[#F472B6]/55 transition-[transform,border-color] duration-150 hover:-translate-y-0.5 cursor-pointer`}
                >
                  <div className="space-y-1">
                    <div className="flex items-center justify-between gap-2 text-[11px] font-semibold text-[#BE185D] dark:text-[#F472B6]">
                      <span>{ch.shortLabel}</span>
                      <span className="font-mono-tabular">
                        {ch.doneCount}/{ch.totalCount}
                      </span>
                    </div>
                    <h3 className="font-display text-lg font-bold leading-snug">
                      {ch.title}
                    </h3>
                    <p className={`text-[11px] line-clamp-2 ${mutedToneClass}`}>
                      {ch.subtitle}
                    </p>
                  </div>

                  <div className="space-y-2 pt-1">
                    <div
                      className="h-1 rounded-full bg-[#A21CAF]/12 dark:bg-white/10 overflow-hidden"
                      aria-hidden="true"
                    >
                      <div
                        className="h-full rounded-full vice-progress-fill"
                        style={{ width: `${Math.max(4, ch.percent)}%` }}
                      />
                    </div>
                    <div className="flex items-center justify-between text-xs font-semibold text-[#9D174D] dark:text-[#FBCFE8]">
                      <span>Open Chapter</span>
                      <Compass className="w-3.5 h-3.5" aria-hidden="true" />
                    </div>
                  </div>
                </button>
              ))}
            </div>
          </section>

          {/* Part II: Complete 12-Database Directory (Organized Calmly by 3 Pillars) */}
          <section aria-label="12 Leonida Databases menu" className="space-y-3">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <div>
                <h2 className="font-display text-xl sm:text-2xl font-extrabold tracking-wide">
                  Part II · Complete Leonida Reference Menu
                </h2>
                <p className={`text-xs ${mutedToneClass}`}>
                  All {codexTelemetry.totalEntries.toLocaleString()} database records organized into 3 clean sections — open any category to inspect stats, locations, prices, and checklists.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
              {LEONIDA_CODEX_PILLARS.map((pillar) => {
                const pillarCounts = codexTelemetry.countsByPillar[pillar.id];
                const dbs = LEONIDA_CODEX_DATABASES.filter(
                  (db) => db.pillar === pillar.id
                );
                return (
                  <div
                    key={pillar.id}
                    data-testid={`guide-menu-pillar-${pillar.id}`}
                    className={`${sheetSurfaceClass} rounded-2xl p-4 sm:p-5 flex flex-col justify-between gap-3`}
                  >
                    <div className="space-y-1 pb-2 border-b border-[#A21CAF]/15 dark:border-[#F472B6]/20">
                      <div className="flex items-baseline justify-between gap-2">
                        <h3 className="font-display text-lg font-extrabold tracking-wide">
                          {pillar.label}
                        </h3>
                        <span className="font-mono-tabular text-xs font-bold text-[#BE185D] dark:text-[#F472B6]">
                          {(pillarCounts?.total ?? 0).toLocaleString()} entries
                        </span>
                      </div>
                      <p className={`text-xs ${mutedToneClass}`}>
                        {pillar.subtitle}
                      </p>
                    </div>

                    <div className="divide-y divide-[#A21CAF]/10 dark:divide-[#F472B6]/12">
                      {dbs.map((db) => {
                        const Icon = getCodexCategoryIcon(db.id);
                        const counts = codexTelemetry.countsByCategory[db.id];
                        return (
                          <button
                            key={db.id}
                            type="button"
                            data-testid={`guide-menu-db-${db.id}`}
                            onClick={() => onOpenDatabase(db.id)}
                            className="w-full py-2.5 px-1.5 -mx-1.5 rounded-xl flex items-center justify-between gap-3 text-left hover:bg-[#A21CAF]/8 dark:hover:bg-white/6 transition-colors cursor-pointer group"
                          >
                            <div className="flex items-center gap-3 min-w-0">
                              <span
                                className={`${subCardClass} w-8 h-8 rounded-lg flex items-center justify-center shrink-0 text-[#BE185D] dark:text-[#F472B6]`}
                              >
                                <Icon className="w-4 h-4" aria-hidden="true" />
                              </span>
                              <div className="min-w-0">
                                <div className="text-sm font-bold leading-snug group-hover:text-[#BE185D] dark:group-hover:text-[#F472B6] transition-colors">
                                  {db.label}
                                </div>
                                <div className={`text-[11px] truncate ${mutedToneClass}`}>
                                  {CODEX_MENU_SCOPE_HINTS[db.id]}
                                </div>
                              </div>
                            </div>

                            <div className="flex items-center gap-2 shrink-0">
                              <span className="font-mono-tabular text-xs font-semibold">
                                {counts
                                  ? `${counts.checked}/${counts.total}`
                                  : db.targetCount}
                              </span>
                              <ChevronRight
                                className={`w-4 h-4 opacity-55 group-hover:opacity-100 group-hover:translate-x-0.5 transition-all ${mutedToneClass}`}
                                aria-hidden="true"
                              />
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        </div>
      );
    }
  );
