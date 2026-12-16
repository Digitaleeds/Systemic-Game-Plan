import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  Download,
  FileText,
  Loader2,
  Printer,
  Sparkles,
  X,
} from 'lucide-react';
import type { ChapterFilterScope, ChapterFilterValue } from '../types/map';
import type {
  MissionProgressMap,
  StoryMissionSpec,
} from '../utils/missionTrackerLogic';
import {
  DEFAULT_GUIDE_PDF_OPTIONS,
  type GuidePdfColorScheme,
  type GuidePdfOrientation,
  type GuidePdfPageSize,
  type GuidePdfScope,
  type StrategyGuidePdfOptions,
  buildGuidePdfDocumentModel,
  exportStrategyGuidePdf,
} from '../utils/strategyGuidePdf';
import type { MissionNotesMap } from '../utils/strategyGuidePreferences';
import type { WikigtaviBriefResponse } from '../utils/wikigtaviSource';

interface StrategyGuidePdfModalProps {
  open: boolean;
  onClose: () => void;
  missions: ReadonlyArray<StoryMissionSpec>;
  progressMap: MissionProgressMap;
  activeChapter: ChapterFilterValue;
  chapterScope: ChapterFilterScope;
  selectedMissionId: string;
  missionNotes: MissionNotesMap;
  wikiBriefByMission: Record<string, WikigtaviBriefResponse>;
  onBatchPullWikiBriefs?: (missionsToPull: StoryMissionSpec[]) => Promise<void>;
}

const SCOPE_OPTIONS: Array<{
  id: GuidePdfScope;
  label: string;
  sublabel: string;
}> = [
  { id: 'current', label: 'Current Mission', sublabel: 'Focused field sheet' },
  { id: 'chapter', label: 'Synced Chapters', sublabel: 'Matches chapter filter' },
  { id: 'campaign', label: 'Full Campaign', sublabel: 'All 15 Leonida missions' },
];

export const StrategyGuidePdfModal: React.FC<StrategyGuidePdfModalProps> =
  React.memo(
    ({
      open,
      onClose,
      missions,
      progressMap,
      activeChapter,
      chapterScope,
      selectedMissionId,
      missionNotes,
      wikiBriefByMission,
      onBatchPullWikiBriefs,
    }) => {
      const [options, setOptions] = useState<StrategyGuidePdfOptions>(
        DEFAULT_GUIDE_PDF_OPTIONS
      );
      const [isGenerating, setIsGenerating] = useState(false);
      const [isFetchingBriefs, setIsFetchingBriefs] = useState(false);
      const [exportResult, setExportResult] = useState<{
        filename: string;
        pageCount: number;
      } | null>(null);
      const [exportError, setExportError] = useState<string | null>(null);

      useEffect(() => {
        if (!open) return;
        const onKeyDown = (e: KeyboardEvent) => {
          if (e.key === 'Escape') onClose();
        };
        window.addEventListener('keydown', onKeyDown);
        return () => window.removeEventListener('keydown', onKeyDown);
      }, [open, onClose]);

      const previewModel = useMemo(
        () =>
          buildGuidePdfDocumentModel({
            missions,
            progressMap,
            activeChapter,
            chapterScope,
            selectedMissionId,
            options,
            notesByMission: missionNotes,
            wikiBriefByMission,
          }),
        [
          missions,
          progressMap,
          activeChapter,
          chapterScope,
          selectedMissionId,
          options,
          missionNotes,
          wikiBriefByMission,
        ]
      );

      if (!open) return null;

      const missingBriefMissions = previewModel.entries
        .filter((e) => !e.wikiBrief)
        .map((e) => e.mission.spec);

      const handleExportPdf = async () => {
        setIsGenerating(true);
        setExportError(null);
        setExportResult(null);
        try {
          const result = await exportStrategyGuidePdf(previewModel);
          setExportResult(result);
        } catch (err) {
          setExportError(
            err instanceof Error
              ? err.message
              : 'Unable to generate PDF document right now.'
          );
        } finally {
          setIsGenerating(false);
        }
      };

      const handlePullMissingIntel = async () => {
        if (!onBatchPullWikiBriefs || missingBriefMissions.length === 0) return;
        setIsFetchingBriefs(true);
        setExportError(null);
        try {
          await onBatchPullWikiBriefs(missingBriefMissions.slice(0, 5));
        } catch (err) {
          setExportError(
            err instanceof Error
              ? err.message
              : 'Unable to fetch additional WikiGTAVI intel.'
          );
        } finally {
          setIsFetchingBriefs(false);
        }
      };

      const isPrintLight = options.colorScheme === 'print-light';
      const leadEntry = previewModel.entries[0];

      return (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="guide-pdf-modal-title"
          data-testid="guide-pdf-export-modal"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#100419]/70"
        >
          <div className="vice-glass-panel rounded-2xl w-full max-w-5xl max-h-[90vh] flex flex-col overflow-hidden text-[#3B0F4C] dark:text-[#FDF4FF]">
            {/* Modal Header */}
            <div className="px-6 py-4 border-b border-[#A21CAF]/18 dark:border-[#F472B6]/22 flex items-center justify-between gap-4 shrink-0">
              <div className="min-w-0">
                <p className="text-xs font-semibold text-[#BE185D] dark:text-[#F472B6]">
                  Print-Ready Vector Document Studio
                </p>
                <h2
                  id="guide-pdf-modal-title"
                  className="font-display text-2xl font-extrabold text-[#3B0F4C] dark:text-[#FDF4FF] truncate"
                >
                  Export High-Quality Strategy Guide PDF
                </h2>
              </div>

              <button
                type="button"
                data-testid="guide-pdf-close-btn"
                onClick={onClose}
                aria-label="Close PDF export studio"
                className="w-9 h-9 rounded-xl border border-[#A21CAF]/22 dark:border-[#F472B6]/26 flex items-center justify-center text-[#5B216E] dark:text-[#E9D5FF] hover:bg-[#BE185D]/10 cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            {/* Body: Left Options + Right Live Sheet Preview */}
            <div className="flex-1 min-h-0 overflow-y-auto atlas-scroll-smooth grid grid-cols-1 lg:grid-cols-[380px_1fr] divide-y lg:divide-y-0 lg:divide-x divide-[#A21CAF]/18 dark:divide-[#F472B6]/22">
              {/* Left Configuration Column */}
              <div className="p-5 sm:p-6 space-y-5">
                {/* Scope */}
                <div className="space-y-2">
                  <h3 className="text-xs font-bold text-[#3B0F4C] dark:text-[#FDF4FF]">
                    Export Scope
                  </h3>
                  <div className="space-y-1.5">
                    {SCOPE_OPTIONS.map((item) => {
                      const active = options.scope === item.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          data-testid={`pdf-scope-${item.id}`}
                          aria-pressed={active}
                          onClick={() =>
                            setOptions((prev) => ({ ...prev, scope: item.id }))
                          }
                          className={`w-full text-left px-3 py-2.5 rounded-xl border transition-colors cursor-pointer ${
                            active
                              ? 'bg-[#BE185D]/12 dark:bg-[#F472B6]/16 border-[#BE185D]/45 dark:border-[#F472B6]/55'
                              : 'border-[#A21CAF]/16 dark:border-[#F472B6]/20 hover:bg-[#A21CAF]/6 dark:hover:bg-white/5'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-bold text-[#3B0F4C] dark:text-[#FDF4FF]">
                              {item.label}
                            </span>
                            <span className="text-[11px] text-[#6D2869] dark:text-[#E9D5FF]/80">
                              {item.sublabel}
                            </span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Page Format, Orientation & Palette */}
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <label
                      htmlFor="pdf-page-size"
                      className="block text-xs font-bold text-[#3B0F4C] dark:text-[#FDF4FF]"
                    >
                      Paper Size
                    </label>
                    <select
                      id="pdf-page-size"
                      data-testid="pdf-page-size-select"
                      value={options.pageSize}
                      onChange={(e) =>
                        setOptions((prev) => ({
                          ...prev,
                          pageSize: e.target.value as GuidePdfPageSize,
                        }))
                      }
                      className="vice-input w-full min-h-9 px-2.5 py-1.5 rounded-xl text-xs font-medium"
                    >
                      <option value="letter">US Letter (8.5 × 11 in)</option>
                      <option value="a4">A4 (210 × 297 mm)</option>
                    </select>
                  </div>

                  <div className="space-y-1.5">
                    <label
                      htmlFor="pdf-orientation"
                      className="block text-xs font-bold text-[#3B0F4C] dark:text-[#FDF4FF]"
                    >
                      Orientation
                    </label>
                    <select
                      id="pdf-orientation"
                      data-testid="pdf-orientation-select"
                      value={options.orientation}
                      onChange={(e) =>
                        setOptions((prev) => ({
                          ...prev,
                          orientation: e.target.value as GuidePdfOrientation,
                        }))
                      }
                      className="vice-input w-full min-h-9 px-2.5 py-1.5 rounded-xl text-xs font-medium"
                    >
                      <option value="portrait">Portrait</option>
                      <option value="landscape">Landscape</option>
                    </select>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <span className="block text-xs font-bold text-[#3B0F4C] dark:text-[#FDF4FF]">
                    PDF Color Edition
                  </span>
                  <div className="grid grid-cols-2 gap-1 p-1 vice-segmented-track rounded-lg">
                    {(
                      [
                        { id: 'print-light', label: 'Clean Print Light' },
                        { id: 'editorial-dark', label: 'Vice Night Dark' },
                      ] as const
                    ).map((scheme) => (
                      <button
                        key={scheme.id}
                        type="button"
                        data-testid={`pdf-scheme-${scheme.id}`}
                        aria-pressed={options.colorScheme === scheme.id}
                        onClick={() =>
                          setOptions((prev) => ({
                            ...prev,
                            colorScheme: scheme.id as GuidePdfColorScheme,
                          }))
                        }
                        className={`min-h-8 px-2 py-1 text-xs font-semibold rounded-md whitespace-nowrap cursor-pointer transition-colors ${
                          options.colorScheme === scheme.id
                            ? 'vice-cta-primary'
                            : 'text-[#5B216E] dark:text-[#E9D5FF]'
                        }`}
                      >
                        {scheme.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Included PDF Sections */}
                <div className="space-y-2">
                  <h3 className="text-xs font-bold text-[#3B0F4C] dark:text-[#FDF4FF]">
                    Document Sections &amp; Pagination
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-1.5">
                    {(
                      [
                        {
                          key: 'includeCoverSummary',
                          label: 'Cover Stats & Mission Index',
                        },
                        {
                          key: 'includePosters',
                          label: 'Embed Mission Key-Art Banners',
                        },
                        {
                          key: 'includeObjectives',
                          label: 'Step-by-Step Objective Checkboxes',
                        },
                        {
                          key: 'includeLoadoutRewards',
                          label: 'Recommended Loadout & Rewards',
                        },
                        {
                          key: 'includeTips',
                          label: 'Tactical Walkthrough Tips',
                        },
                        {
                          key: 'includeWikiIntel',
                          label: 'Grounded WikiGTAVI Intel Briefs',
                        },
                        {
                          key: 'includeCoordinates',
                          label: 'Coordinates, Elevation & Sector Data',
                        },
                        {
                          key: 'includeFieldNotes',
                          label: 'Personal Field Notes',
                        },
                        {
                          key: 'pageBreakPerMission',
                          label: 'Start Each Mission on New Page',
                        },
                      ] as const
                    ).map((row) => (
                      <label
                        key={row.key}
                        className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg border border-[#A21CAF]/14 dark:border-[#F472B6]/18 text-xs cursor-pointer hover:bg-[#A21CAF]/5 dark:hover:bg-white/5"
                      >
                        <span className="font-medium text-[#3B0F4C] dark:text-[#FDF4FF]">
                          {row.label}
                        </span>
                        <input
                          type="checkbox"
                          data-testid={`pdf-opt-${row.key}`}
                          checked={options[row.key]}
                          onChange={() =>
                            setOptions((prev) => ({
                              ...prev,
                              [row.key]: !prev[row.key],
                            }))
                          }
                          className="w-4 h-4 accent-[#BE185D] dark:accent-[#F472B6] rounded shrink-0 cursor-pointer"
                        />
                      </label>
                    ))}
                  </div>
                </div>
              </div>

              {/* Right Live Document Sheet Preview */}
              <div className="p-5 sm:p-6 bg-[#F3E5F2]/65 dark:bg-[#12061B]/65 flex flex-col gap-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="text-xs font-medium text-[#5B216E] dark:text-[#E9D5FF] font-mono-tabular">
                    {previewModel.summary.missionCount}{' '}
                    {previewModel.summary.missionCount === 1
                      ? 'mission'
                      : 'missions'}{' '}
                    · {previewModel.summary.totalObjectives} objectives ·{' '}
                    {previewModel.options.pageSize.toUpperCase()}{' '}
                    {previewModel.options.orientation}
                  </div>

                  {onBatchPullWikiBriefs &&
                    options.includeWikiIntel &&
                    missingBriefMissions.length > 0 && (
                      <button
                        type="button"
                        data-testid="pdf-fetch-wiki-briefs-btn"
                        disabled={isFetchingBriefs}
                        onClick={() => void handlePullMissingIntel()}
                        className="vice-dock-pill inline-flex items-center gap-1.5 min-h-8 px-3 py-1 rounded-lg text-[11px] font-semibold cursor-pointer whitespace-nowrap disabled:opacity-60"
                      >
                        {isFetchingBriefs ? (
                          <Loader2
                            className="w-3.5 h-3.5 animate-spin"
                            aria-hidden="true"
                          />
                        ) : (
                          <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                        )}
                        <span>
                          Enrich {Math.min(5, missingBriefMissions.length)} with WikiGTAVI
                        </span>
                      </button>
                    )}
                </div>

                {/* Archival Paper Preview Mock Sheet */}
                <div
                  data-testid="guide-pdf-sheet-preview"
                  className={`rounded-xl border shadow-sm p-6 space-y-5 transition-colors ${
                    isPrintLight
                      ? 'bg-white text-[#240B30] border-[#D8C2E0]'
                      : 'bg-[#160921] text-[#FDF4FF] border-[#6C2B80]'
                  }`}
                >
                  {/* Running PDF Top Margin */}
                  <div
                    className={`pb-2 border-b flex items-center justify-between text-[10px] font-semibold ${
                      isPrintLight
                        ? 'border-[#D8C2E0] text-[#5B2E6C]'
                        : 'border-[#6C2B80] text-[#D8B4DE]'
                    }`}
                  >
                    <span>GTA-VI PLANNER · LEONIDA STRATEGY GUIDE</span>
                    <span>www.wikigtavi.com</span>
                  </div>

                  {options.includeCoverSummary && (
                    <div className="space-y-3">
                      <div
                        className={`h-1 rounded-full ${
                          isPrintLight ? 'bg-[#9D174D]' : 'bg-[#DB2777]'
                        }`}
                      />
                      <div
                        className={`text-[11px] font-bold tracking-wide uppercase ${
                          isPrintLight ? 'text-[#9D174D]' : 'text-[#F472B6]'
                        }`}
                      >
                        {previewModel.scopeLabel}
                      </div>
                      <h3 className="font-display text-2xl font-extrabold leading-tight">
                        {previewModel.title}
                      </h3>
                      <div
                        className={`grid grid-cols-2 sm:grid-cols-4 gap-3 p-3 rounded-lg border text-xs ${
                          isPrintLight
                            ? 'bg-[#FAF5FB] border-[#D8C2E0]'
                            : 'bg-[#240F34] border-[#6C2B80]'
                        }`}
                      >
                        <div>
                          <div className="text-[10px] opacity-75">Missions</div>
                          <div className="font-bold font-mono-tabular">
                            {previewModel.summary.completedMissions}/
                            {previewModel.summary.missionCount}
                          </div>
                        </div>
                        <div>
                          <div className="text-[10px] opacity-75">Objectives</div>
                          <div className="font-bold font-mono-tabular">
                            {previewModel.summary.completedObjectives}/
                            {previewModel.summary.totalObjectives}
                          </div>
                        </div>
                        <div>
                          <div className="text-[10px] opacity-75">Progress</div>
                          <div className="font-bold font-mono-tabular">
                            {previewModel.summary.overallProgressPercent}%
                          </div>
                        </div>
                        <div>
                          <div className="text-[10px] opacity-75">Playtime</div>
                          <div className="font-bold font-mono-tabular">
                            ~{previewModel.summary.estimatedMinutes} min
                          </div>
                        </div>
                      </div>
                    </div>
                  )}

                  {leadEntry && (
                    <div
                      className={`pt-4 border-t space-y-3 ${
                        isPrintLight ? 'border-[#D8C2E0]' : 'border-[#6C2B80]'
                      }`}
                    >
                      {options.includePosters && (
                        <div className="h-28 w-full rounded-lg overflow-hidden border border-black/10">
                          <img
                            src={leadEntry.posterSrc}
                            alt={leadEntry.posterAlt}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover"
                          />
                        </div>
                      )}

                      <div className="flex items-baseline justify-between gap-2">
                        <div>
                          <div
                            className={`text-[11px] font-bold ${
                              isPrintLight ? 'text-[#9D174D]' : 'text-[#F472B6]'
                            }`}
                          >
                            {leadEntry.mission.spec.code} · Chapter{' '}
                            {leadEntry.mission.spec.chapter} ·{' '}
                            {leadEntry.mission.spec.district}
                          </div>
                          <h4 className="font-display text-lg font-bold">
                            {leadEntry.mission.spec.title}
                          </h4>
                        </div>
                        <span className="font-mono-tabular text-xs font-bold">
                          {leadEntry.mission.progressPercent}%
                        </span>
                      </div>

                      <p className="text-xs leading-relaxed opacity-85">
                        {leadEntry.mission.spec.summary}
                      </p>

                      {options.includeObjectives && (
                        <div className="space-y-1.5">
                          {leadEntry.mission.spec.objectives.map((obj, idx) => {
                            const done =
                              leadEntry.mission.completedObjectiveIds.includes(
                                obj.id
                              );
                            return (
                              <div
                                key={obj.id}
                                className={`flex items-start gap-2 px-2.5 py-1.5 rounded-md border text-[11px] ${
                                  isPrintLight
                                    ? 'bg-[#FAF5FB] border-[#D8C2E0]'
                                    : 'bg-[#240F34] border-[#6C2B80]'
                                }`}
                              >
                                <span
                                  className={`mt-0.5 w-3.5 h-3.5 rounded-xs border flex items-center justify-center shrink-0 ${
                                    done
                                      ? 'bg-[#0D9488] border-[#0D9488] text-white'
                                      : isPrintLight
                                        ? 'border-[#9D174D]'
                                        : 'border-[#F472B6]'
                                  }`}
                                >
                                  {done && (
                                    <Check
                                      className="w-2.5 h-2.5"
                                      aria-hidden="true"
                                    />
                                  )}
                                </span>
                                <span className="font-semibold">
                                  {idx + 1}. {obj.label}
                                </span>
                              </div>
                            );
                          })}
                        </div>
                      )}

                      {options.includeCoordinates && (
                        <div
                          className={`px-2.5 py-1.5 rounded-md border font-mono-tabular text-[10px] ${
                            isPrintLight
                              ? 'bg-[#FAF5FB] border-[#D8C2E0]'
                              : 'bg-[#240F34] border-[#6C2B80]'
                          }`}
                        >
                          COORDS: X={leadEntry.mission.spec.worldPoint.x} Y=
                          {leadEntry.mission.spec.worldPoint.y} · SECTOR:{' '}
                          {leadEntry.mission.spec.district}
                        </div>
                      )}

                      {previewModel.entries.length > 1 && (
                        <p className="text-[11px] italic opacity-75">
                          + {previewModel.entries.length - 1} more{' '}
                          {previewModel.entries.length - 1 === 1
                            ? 'mission sheet'
                            : 'mission sheets'}{' '}
                          included in full export.
                        </p>
                      )}
                    </div>
                  )}

                  <div
                    className={`pt-2 border-t flex items-center justify-between text-[10px] ${
                      isPrintLight
                        ? 'border-[#D8C2E0] text-[#5B2E6C]'
                        : 'border-[#6C2B80] text-[#D8B4DE]'
                    }`}
                  >
                    <span>
                      File: {previewModel.filename}
                    </span>
                    <span className="font-mono-tabular">Page 1</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Modal Footer */}
            <div className="px-6 py-3.5 border-t border-[#A21CAF]/18 dark:border-[#F472B6]/22 flex flex-wrap items-center justify-between gap-3 shrink-0">
              <div className="min-w-0 text-xs">
                {exportError ? (
                  <span
                    role="alert"
                    className="font-semibold text-rose-700 dark:text-[#FFA3B0]"
                  >
                    {exportError}
                  </span>
                ) : exportResult ? (
                  <span
                    role="status"
                    data-testid="guide-pdf-export-success"
                    className="font-semibold text-[#0F766E] dark:text-[#5EEAD4] inline-flex items-center gap-1.5"
                  >
                    <Check className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>
                      Exported {exportResult.filename} ({exportResult.pageCount}{' '}
                      {exportResult.pageCount === 1 ? 'page' : 'pages'})
                    </span>
                  </span>
                ) : (
                  <span className="text-[#6D2869] dark:text-[#E9D5FF]/85 inline-flex items-center gap-1.5">
                    <FileText className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>
                      Selectable vector text, checkboxes &amp; clickable WikiGTAVI links
                    </span>
                  </span>
                )}
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={onClose}
                  className="vice-dock-pill min-h-10 px-4 py-2 rounded-xl text-xs font-semibold cursor-pointer whitespace-nowrap"
                >
                  Cancel
                </button>

                <button
                  type="button"
                  data-testid="guide-pdf-download-btn"
                  disabled={isGenerating || previewModel.entries.length === 0}
                  onClick={() => void handleExportPdf()}
                  className="vice-cta-primary inline-flex items-center gap-2 min-h-10 px-5 py-2 rounded-xl text-xs font-semibold cursor-pointer whitespace-nowrap disabled:opacity-60"
                >
                  {isGenerating ? (
                    <Loader2
                      className="w-4 h-4 animate-spin shrink-0"
                      aria-hidden="true"
                    />
                  ) : (
                    <Download className="w-4 h-4 shrink-0" aria-hidden="true" />
                  )}
                  <span>
                    {isGenerating ? 'Building PDF...' : 'Download High-Quality PDF'}
                  </span>
                  <Printer className="w-3.5 h-3.5 shrink-0 opacity-85" aria-hidden="true" />
                </button>
              </div>
            </div>
          </div>
        </div>
      );
    }
  );
