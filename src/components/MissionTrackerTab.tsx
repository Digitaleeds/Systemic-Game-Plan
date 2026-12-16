import React, { useMemo, useState } from 'react';
import {
  BookOpen,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Circle,
  ExternalLink,
  MapPin,
  PlayCircle,
} from 'lucide-react';
import type {
  ChapterFilterScope,
  ChapterFilterValue,
  StoryChapterNumber,
} from '../types/map';
import { STORY_CHAPTERS } from '../utils/mapLogic';
import {
  GTA6_STORY_MISSIONS,
  type EvaluatedMission,
  type MissionProgressMap,
  type MissionStatusFilter,
  type StoryMissionSpec,
  buildMissionTrackerState,
} from '../utils/missionTrackerLogic';
import { WIKIGTAVI_MISSIONS_URL } from '../utils/wikigtaviSource';

interface MissionTrackerTabProps {
  activeChapter: ChapterFilterValue;
  onChangeActiveChapter: (chapter: ChapterFilterValue) => void;
  chapterScope: ChapterFilterScope;
  onChangeChapterScope: (scope: ChapterFilterScope) => void;
  missions?: StoryMissionSpec[];
  missionProgress: MissionProgressMap;
  onToggleMissionComplete: (mission: StoryMissionSpec) => void;
  onToggleMissionObjective: (
    mission: StoryMissionSpec,
    objectiveId: string
  ) => void;
  onOpenMissionInGuide: (missionId: string) => void;
  onLocateMissionOnMap: (mission: StoryMissionSpec) => void;
}

const CHAPTER_BUTTON_VALUES: ChapterFilterValue[] = ['all', 1, 2, 3, 4, 5];

export const MissionTrackerTab: React.FC<MissionTrackerTabProps> = React.memo(
  ({
    activeChapter,
    onChangeActiveChapter,
    chapterScope,
    onChangeChapterScope,
    missions = GTA6_STORY_MISSIONS,
    missionProgress,
    onToggleMissionComplete,
    onToggleMissionObjective,
    onOpenMissionInGuide,
    onLocateMissionOnMap,
  }) => {
    const [statusFilter, setStatusFilter] =
      useState<MissionStatusFilter>('all');
    const [expandedMissionId, setExpandedMissionId] = useState<string | null>(
      'ch1-highway-pawn-score'
    );

    const tracker = useMemo(
      () =>
        buildMissionTrackerState(
          missions,
          missionProgress,
          activeChapter,
          chapterScope,
          statusFilter
        ),
      [missions, missionProgress, activeChapter, chapterScope, statusFilter]
    );

    const activeChapterMeta = useMemo(
      () =>
        activeChapter === 'all'
          ? null
          : STORY_CHAPTERS.find((c) => c.chapter === activeChapter) ?? null,
      [activeChapter]
    );

    const visibleActive = useMemo(
      () => tracker.filtered.filter((m) => !m.isCompleted),
      [tracker.filtered]
    );
    const visibleCompleted = useMemo(
      () => tracker.filtered.filter((m) => m.isCompleted),
      [tracker.filtered]
    );

    const renderMissionCard = (item: EvaluatedMission) => {
      const isExpanded = expandedMissionId === item.spec.id;
      return (
        <article
          key={item.spec.id}
          data-testid={`mission-tracker-card-${item.spec.id}`}
          className="vice-subsurface rounded-xl p-3 space-y-2.5 transition-colors"
        >
          {/* Top Row: Completion Toggle + Title + Progress % */}
          <div className="flex items-start gap-2.5">
            <button
              type="button"
              onClick={() => onToggleMissionComplete(item.spec)}
              aria-label={
                item.isCompleted
                  ? `Mark ${item.spec.title} as active`
                  : `Mark ${item.spec.title} as completed`
              }
              aria-pressed={item.isCompleted}
              className="mt-0.5 w-6 h-6 rounded-full flex items-center justify-center shrink-0 text-[#BE185D] dark:text-[#F472B6] hover:bg-[#BE185D]/12 dark:hover:bg-[#F472B6]/15 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#BE185D] dark:focus-visible:outline-[#F472B6]"
            >
              {item.isCompleted ? (
                <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
              ) : (
                <Circle className="w-4 h-4 opacity-75" aria-hidden="true" />
              )}
            </button>

            <div className="min-w-0 flex-1">
              <div className="flex items-baseline justify-between gap-2">
                <h4
                  className={`text-xs font-bold leading-snug ${
                    item.isCompleted
                      ? 'text-[#6D2869] dark:text-[#E9D5FF]/75 line-through'
                      : 'text-[#3B0F4C] dark:text-[#FDF4FF]'
                  }`}
                >
                  {item.spec.title}
                </h4>
                <span
                  data-testid={`mission-progress-${item.spec.id}`}
                  className="font-mono-tabular text-[11px] font-semibold text-[#BE185D] dark:text-[#F472B6] shrink-0"
                >
                  {item.progressPercent}%
                </span>
              </div>

              <p className="mt-0.5 text-[11px] text-[#6D2869] dark:text-[#E9D5FF]/80">
                Ch {item.spec.chapter}
                <span aria-hidden="true"> · </span>
                {item.spec.district}
                {item.spec.county ? (
                  <>
                    <span aria-hidden="true"> · </span>
                    <span>{item.spec.county}</span>
                  </>
                ) : null}
                {typeof item.spec.groundElevationMeters === 'number' ? (
                  <>
                    <span aria-hidden="true"> · </span>
                    <span className="font-mono-tabular">
                      {Math.round(item.spec.groundElevationMeters)}m
                    </span>
                  </>
                ) : null}
                <span aria-hidden="true"> · </span>
                <span className="font-mono-tabular">
                  {item.completedObjectivesCount}/{item.totalObjectivesCount}
                </span>
              </p>
            </div>
          </div>

          {/* Slim Mission Progress Track */}
          <div
            className="w-full h-1.5 rounded-full bg-[#A21CAF]/12 dark:bg-white/10 overflow-hidden"
            aria-hidden="true"
          >
            <div
              className="h-full rounded-full vice-progress-fill transition-[width] duration-200"
              style={{ width: `${item.progressPercent}%` }}
            />
          </div>

          {/* Concise Walkthrough Summary */}
          <p className="text-[11px] leading-relaxed text-[#4A1259] dark:text-[#F5E1FF]/90">
            {item.spec.summary}
          </p>

          {/* Expandable Objective Steps */}
          <div>
            <button
              type="button"
              onClick={() =>
                setExpandedMissionId(isExpanded ? null : item.spec.id)
              }
              aria-expanded={isExpanded}
              className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#6D2869] dark:text-[#E9D5FF] hover:text-[#BE185D] dark:hover:text-[#F472B6] transition-colors cursor-pointer"
            >
              {isExpanded ? (
                <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
              ) : (
                <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
              )}
              <span>
                Objectives ({item.completedObjectivesCount}/
                {item.totalObjectivesCount})
              </span>
            </button>

            {isExpanded && (
              <ul className="mt-2 space-y-1.5 pl-1 border-t border-[#A21CAF]/12 dark:border-[#F472B6]/15 pt-2">
                {item.spec.objectives.map((obj) => {
                  const done = item.completedObjectiveIds.includes(obj.id);
                  return (
                    <li key={obj.id}>
                      <button
                        type="button"
                        onClick={() =>
                          onToggleMissionObjective(item.spec, obj.id)
                        }
                        aria-pressed={done}
                        className="w-full text-left flex items-start gap-2 py-0.5 text-[11px] leading-snug text-[#4A1259] dark:text-[#F5E1FF] hover:text-[#BE185D] dark:hover:text-[#F472B6] transition-colors cursor-pointer"
                      >
                        <span
                          className={`mt-0.5 w-3.5 h-3.5 rounded flex items-center justify-center border shrink-0 ${
                            done
                              ? 'bg-[#BE185D] dark:bg-[#DB2777] border-[#BE185D] dark:border-[#DB2777] text-white'
                              : 'border-[#A21CAF]/40 dark:border-[#F472B6]/45'
                          }`}
                          aria-hidden="true"
                        >
                          {done && <Check className="w-2.5 h-2.5" />}
                        </span>
                        <span className={done ? 'line-through opacity-75' : ''}>
                          {obj.label}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>

          {/* Quick-Links Row: WikiGTAVI · YouTube · Map · Guide */}
          <div className="pt-1.5 border-t border-[#A21CAF]/12 dark:border-[#F472B6]/15 flex items-center justify-between gap-1 flex-wrap">
            <div className="flex items-center gap-1 shrink-0">
              <a
                href={item.wikiUrl}
                target="_blank"
                rel="noopener noreferrer"
                data-testid={`mission-tracker-wiki-${item.spec.id}`}
                aria-label={`Open ${item.spec.title} on WikiGTAVI`}
                className="inline-flex items-center gap-1 min-h-8 px-2 py-1 rounded-md text-[11px] font-semibold text-[#9D174D] dark:text-[#FBCFE8] hover:bg-[#BE185D]/10 dark:hover:bg-[#F472B6]/14 transition-colors whitespace-nowrap shrink-0"
              >
                <span>WikiGTAVI</span>
                <ExternalLink className="w-2.5 h-2.5 shrink-0" aria-hidden="true" />
              </a>

              <a
                href={item.youtubeUrl}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={`Watch YouTube walkthrough for ${item.spec.title}`}
                className="inline-flex items-center gap-1 min-h-8 px-2 py-1 rounded-md text-[11px] font-semibold text-[#B91C1C] dark:text-[#FCA5A5] hover:bg-[#B91C1C]/10 dark:hover:bg-[#FCA5A5]/12 transition-colors whitespace-nowrap shrink-0"
              >
                <PlayCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>YouTube</span>
              </a>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={() => onLocateMissionOnMap(item.spec)}
                aria-label={`Locate ${item.spec.title} on 3D map`}
                className="inline-flex items-center gap-1 min-h-8 px-2 py-1 rounded-md text-[11px] font-semibold text-[#5B216E] dark:text-[#E9D5FF] hover:bg-[#A21CAF]/10 dark:hover:bg-[#F472B6]/15 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <MapPin className="w-3 h-3 shrink-0" aria-hidden="true" />
                <span>Map</span>
              </button>

              <button
                type="button"
                onClick={() => onOpenMissionInGuide(item.spec.id)}
                aria-label={`Open full walkthrough for ${item.spec.title}`}
                className="vice-cta-primary inline-flex items-center gap-1 min-h-8 px-2.5 py-1 rounded-md text-[11px] font-semibold whitespace-nowrap shrink-0 cursor-pointer"
              >
                <BookOpen className="w-3 h-3 shrink-0" aria-hidden="true" />
                <span>Guide</span>
              </button>
            </div>
          </div>
        </article>
      );
    };

    return (
      <div
        data-testid="right-mission-tracker-panel"
        className="w-full h-full flex flex-col overflow-hidden"
      >
        {/* Synced Chapter Filter & Progress Header */}
        <div className="px-3.5 py-3 border-b border-[#A21CAF]/14 dark:border-[#F472B6]/16 space-y-2.5 shrink-0">
          <div className="flex items-baseline justify-between gap-2">
            <div className="min-w-0">
              <h3 className="font-display text-base font-bold text-[#3B0F4C] dark:text-[#FDF4FF] leading-tight">
                Mission Tracker
              </h3>
              <p
                data-testid="mission-tracker-chapter-sync"
                className="text-[11px] text-[#6D2869] dark:text-[#E9D5FF]/80 truncate"
              >
                <a
                  href={WIKIGTAVI_MISSIONS_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-semibold text-[#9D174D] dark:text-[#FBCFE8] hover:underline"
                >
                  www.wikigtavi.com
                </a>
                <span aria-hidden="true"> · </span>
                {activeChapterMeta
                  ? `${activeChapterMeta.shortLabel}: ${activeChapterMeta.title}`
                  : 'All Chapters (1–5)'}
              </p>
            </div>
            <span
              data-testid="mission-tracker-overall-pct"
              className="font-mono-tabular text-lg font-extrabold text-[#BE185D] dark:text-[#F472B6] shrink-0"
            >
              {tracker.summary.overallProgressPercent}%
            </span>
          </div>

          {/* Overall Synced Progress Bar */}
          <div className="space-y-1">
            <div
              className="w-full h-2 rounded-full bg-[#A21CAF]/12 dark:bg-white/10 overflow-hidden"
              aria-hidden="true"
            >
              <div
                className="h-full rounded-full vice-progress-fill transition-[width] duration-200"
                style={{ width: `${tracker.summary.overallProgressPercent}%` }}
              />
            </div>
            <div className="flex items-center justify-between text-[11px] text-[#6D2869] dark:text-[#E9D5FF]/85 font-mono-tabular">
              <span>
                {tracker.summary.activeMissions} active
                <span aria-hidden="true"> · </span>
                {tracker.summary.completedMissions} completed
              </span>
              <span>
                {tracker.summary.completedObjectives}/
                {tracker.summary.totalObjectives} steps
              </span>
            </div>
          </div>

          {/* Inline Map-Synced Chapter Selector */}
          <div className="space-y-1.5">
            <div
              role="group"
              aria-label="Sync mission tracker with story chapter"
              className="grid grid-cols-6 gap-1 p-1 vice-segmented-track rounded-lg"
            >
              {CHAPTER_BUTTON_VALUES.map((val) => {
                const isSelected = activeChapter === val;
                return (
                  <button
                    key={String(val)}
                    type="button"
                    data-testid={`mission-tracker-chapter-${val}`}
                    onClick={() => onChangeActiveChapter(val)}
                    aria-pressed={isSelected}
                    className={`min-h-7 px-1 py-1 text-[11px] font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      isSelected
                        ? 'vice-cta-primary'
                        : 'text-[#5B216E] dark:text-[#E9D5FF] hover:text-[#BE185D] dark:hover:text-white'
                    }`}
                  >
                    {val === 'all' ? 'All' : `C${val as StoryChapterNumber}`}
                  </button>
                );
              })}
            </div>

            {activeChapter !== 'all' && (
              <label className="flex items-center gap-2 text-[11px] text-[#5B216E] dark:text-[#E9D5FF] cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={chapterScope === 'only'}
                  onChange={(e) =>
                    onChangeChapterScope(e.target.checked ? 'only' : 'upto')
                  }
                  className="accent-[#BE185D] dark:accent-[#F472B6] rounded"
                />
                <span>Show Chapter {activeChapter} missions only</span>
              </label>
            )}
          </div>

          {/* Active / Completed Status Filter + Full Guide Jump */}
          <div className="flex items-center gap-1.5">
            <div
              role="group"
              aria-label="Filter missions by completion status"
              className="flex-1 grid grid-cols-3 gap-0.5 p-0.5 vice-segmented-track rounded-lg"
            >
              {(
                [
                  { id: 'all', label: 'All' },
                  { id: 'active', label: 'Active' },
                  { id: 'completed', label: 'Done' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  data-testid={`mission-status-filter-${tab.id}`}
                  onClick={() => setStatusFilter(tab.id)}
                  aria-pressed={statusFilter === tab.id}
                  className={`min-h-7 px-1.5 py-1 text-[11px] font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    statusFilter === tab.id
                      ? 'bg-white dark:bg-[#4A1862] text-[#3B0F4C] dark:text-white shadow-xs'
                      : 'text-[#6D2869] dark:text-[#E9D5FF]/80 hover:text-[#3B0F4C] dark:hover:text-white'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              data-testid="mission-tracker-open-full-guide-btn"
              onClick={() =>
                onOpenMissionInGuide(
                  visibleActive[0]?.spec.id ??
                    tracker.allInChapter[0]?.spec.id ??
                    missions[0]?.id ??
                    GTA6_STORY_MISSIONS[0].id
                )
              }
              className="vice-dock-pill min-h-8 px-2.5 py-1 rounded-lg text-[11px] font-semibold inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <BookOpen className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Full Guide</span>
            </button>
          </div>
        </div>

        {/* Scrollable Active & Completed Mission Lists */}
        <div className="flex-1 min-h-0 overflow-y-auto atlas-scroll-smooth px-3.5 py-3 space-y-4">
          {tracker.filtered.length === 0 ? (
            <div className="vice-subsurface rounded-xl p-4 text-center space-y-2">
              <p className="text-xs font-semibold text-[#3B0F4C] dark:text-[#FDF4FF]">
                No missions in this view
              </p>
              <p className="text-[11px] text-[#6D2869] dark:text-[#E9D5FF]/80">
                Switch status filter or choose another chapter to view more
                story missions.
              </p>
              <button
                type="button"
                onClick={() => setStatusFilter('all')}
                className="vice-cta-primary px-3 py-1.5 rounded-lg text-[11px] font-semibold cursor-pointer"
              >
                Show all in chapter
              </button>
            </div>
          ) : (
            <>
              {visibleActive.length > 0 && (
                <section aria-label="Active missions" className="space-y-2">
                  <div className="flex items-center justify-between text-[11px] font-semibold text-[#6D2869] dark:text-[#E9D5FF]">
                    <span>Active Missions</span>
                    <span className="font-mono-tabular">
                      {visibleActive.length}
                    </span>
                  </div>
                  <div className="space-y-2">
                    {visibleActive.map(renderMissionCard)}
                  </div>
                </section>
              )}

              {visibleCompleted.length > 0 && (
                <section aria-label="Completed missions" className="space-y-2">
                  <div className="flex items-center justify-between text-[11px] font-semibold text-[#6D2869] dark:text-[#E9D5FF]">
                    <span>Completed Missions</span>
                    <span className="font-mono-tabular">
                      {visibleCompleted.length}
                    </span>
                  </div>
                  <div className="space-y-2">
                    {visibleCompleted.map(renderMissionCard)}
                  </div>
                </section>
              )}
            </>
          )}
        </div>
      </div>
    );
  }
);
