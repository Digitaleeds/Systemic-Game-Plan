import {
  LEONIDA_CODEX_DATABASES,
  LEONIDA_CODEX_PILLARS,
} from '../data/leonidaCodexCatalog.ts';
import type {
  CodexDatabaseId,
  CodexEntry,
  CodexPillarId,
} from '../types/codex.ts';
import type { ChapterFilterScope, ChapterFilterValue } from '../types/map.ts';
import type {
  EvaluatedMission,
  MissionProgressMap,
  StoryMissionSpec,
} from './missionTrackerLogic.ts';
import { buildMissionTrackerState } from './missionTrackerLogic.ts';
import { resolveMissionPoster } from './poiPosterResolver.ts';
import type { MissionNotesMap } from './strategyGuidePreferences.ts';
import {
  WIKIGTAVI_GUIDES_URL,
  type WikigtaviBriefResponse,
  sanitizeWikigtaviUrl,
} from './wikigtaviSource.ts';

export type GuidePdfScope = 'current' | 'chapter' | 'campaign';
export type GuidePdfPageSize = 'letter' | 'a4';
export type GuidePdfOrientation = 'portrait' | 'landscape';
export type GuidePdfColorScheme = 'print-light' | 'editorial-dark';

export interface StrategyGuidePdfOptions {
  scope: GuidePdfScope;
  pageSize: GuidePdfPageSize;
  orientation: GuidePdfOrientation;
  colorScheme: GuidePdfColorScheme;
  includeCoverSummary: boolean;
  includePosters: boolean;
  includeObjectives: boolean;
  includeLoadoutRewards: boolean;
  includeTips: boolean;
  includeWikiIntel: boolean;
  includeCoordinates: boolean;
  includeFieldNotes: boolean;
  pageBreakPerMission: boolean;
}

export const DEFAULT_GUIDE_PDF_OPTIONS: StrategyGuidePdfOptions = {
  scope: 'chapter',
  pageSize: 'letter',
  orientation: 'portrait',
  colorScheme: 'print-light',
  includeCoverSummary: true,
  includePosters: true,
  includeObjectives: true,
  includeLoadoutRewards: true,
  includeTips: true,
  includeWikiIntel: true,
  includeCoordinates: true,
  includeFieldNotes: true,
  pageBreakPerMission: false,
};

export interface GuidePdfMissionEntry {
  mission: EvaluatedMission;
  posterSrc: string;
  posterAlt: string;
  fieldNote: string | null;
  wikiBrief: WikigtaviBriefResponse | null;
  safeWikiUrl: string;
}

export interface GuidePdfDocumentModel {
  title: string;
  subtitle: string;
  generatedIso: string;
  generatedDisplay: string;
  filename: string;
  scopeLabel: string;
  sourceLabel: string;
  sourceUrl: string;
  options: StrategyGuidePdfOptions;
  summary: {
    missionCount: number;
    completedMissions: number;
    completedObjectives: number;
    totalObjectives: number;
    overallProgressPercent: number;
    estimatedMinutes: number;
    chapters: number[];
  };
  entries: GuidePdfMissionEntry[];
}

/**
 * Normalizes punctuation and strips unsupported non-WinAnsi characters so
 * vector PDF standard fonts render cleanly without mojibake glyphs.
 */
export function sanitizePdfText(raw: string): string {
  return raw
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[\u2013\u2014]/g, '-')
    .replace(/\u2026/g, '...')
    .replace(/\u00B7/g, ' | ')
    .replace(/\u2192/g, '->')
    .replace(/\u2022/g, '-')
    .replace(/[^\x20-\x7E\u00A0-\u00FF\n]/g, '')
    .replace(/[ \t]+/g, ' ')
    .trim();
}

export function buildGuidePdfFilename(
  scope: GuidePdfScope,
  activeChapter: ChapterFilterValue,
  selectedMission: EvaluatedMission | undefined
): string {
  if (scope === 'current' && selectedMission) {
    const slug = selectedMission.spec.title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '');
    return `GTA-VI-Strategy-Guide-${selectedMission.spec.code}-${slug}.pdf`;
  }
  if (scope === 'chapter' && activeChapter !== 'all') {
    return `GTA-VI-Strategy-Guide-Chapter-${activeChapter}.pdf`;
  }
  return 'GTA-VI-Leonida-Complete-Strategy-Guide.pdf';
}

export function buildGuidePdfDocumentModel(input: {
  missions: ReadonlyArray<StoryMissionSpec>;
  progressMap: MissionProgressMap;
  activeChapter: ChapterFilterValue;
  chapterScope: ChapterFilterScope;
  selectedMissionId: string;
  options: StrategyGuidePdfOptions;
  notesByMission?: MissionNotesMap;
  wikiBriefByMission?: Record<string, WikigtaviBriefResponse>;
  generatedAt?: Date;
}): GuidePdfDocumentModel {
  const fullState = buildMissionTrackerState(
    input.missions,
    input.progressMap,
    'all',
    'upto',
    'all'
  );
  const syncedState = buildMissionTrackerState(
    input.missions,
    input.progressMap,
    input.activeChapter,
    input.chapterScope,
    'all'
  );

  const selectedEvaluated =
    syncedState.allInChapter.find((m) => m.spec.id === input.selectedMissionId) ??
    fullState.allInChapter.find((m) => m.spec.id === input.selectedMissionId) ??
    syncedState.allInChapter[0] ??
    fullState.allInChapter[0];

  let targetList: EvaluatedMission[] = [];
  if (input.options.scope === 'current') {
    targetList = selectedEvaluated ? [selectedEvaluated] : [];
  } else if (input.options.scope === 'chapter') {
    targetList = syncedState.allInChapter;
  } else {
    targetList = fullState.allInChapter;
  }

  let completedMissions = 0;
  let completedObjectives = 0;
  let totalObjectives = 0;
  let estimatedMinutes = 0;
  const chapterSet = new Set<number>();

  for (const item of targetList) {
    if (item.isCompleted) completedMissions += 1;
    completedObjectives += item.completedObjectivesCount;
    totalObjectives += item.totalObjectivesCount;
    estimatedMinutes += item.spec.estimatedMinutes;
    chapterSet.add(item.spec.chapter);
  }

  const overallProgressPercent =
    totalObjectives === 0
      ? 0
      : Math.round((completedObjectives / totalObjectives) * 100);

  const entries: GuidePdfMissionEntry[] = targetList.map((mission) => {
    const poster = resolveMissionPoster(mission.spec);
    const noteRaw = input.notesByMission?.[mission.spec.id]?.trim() || '';
    const brief = input.wikiBriefByMission?.[mission.spec.id] ?? null;
    const safeWikiUrl =
      sanitizeWikigtaviUrl(mission.wikiUrl) ?? WIKIGTAVI_GUIDES_URL;

    return {
      mission,
      posterSrc: poster.src,
      posterAlt: poster.alt,
      fieldNote: noteRaw ? sanitizePdfText(noteRaw) : null,
      wikiBrief: brief,
      safeWikiUrl,
    };
  });

  const scopeLabel =
    input.options.scope === 'current' && selectedEvaluated
      ? `Single Mission (${selectedEvaluated.spec.code})`
      : input.options.scope === 'chapter'
        ? input.activeChapter === 'all'
          ? 'All Synced Chapters'
          : input.chapterScope === 'only'
            ? `Chapter ${input.activeChapter} Only`
            : `Chapters 1-${input.activeChapter}`
        : 'Complete Campaign Compendium (All 15 Missions)';

  const now = input.generatedAt ?? new Date();
  const generatedIso = now.toISOString();
  const generatedDisplay = generatedIso.slice(0, 10);

  return {
    title: 'GTA 6 Strategy Guide & Leonida Field Manual',
    subtitle:
      input.options.scope === 'current' && selectedEvaluated
        ? `${selectedEvaluated.spec.code} - ${selectedEvaluated.spec.title} (${selectedEvaluated.spec.regionLabel})`
        : 'Chapter Walkthroughs, Objectives, Loadouts & Tactical Map Reference',
    generatedIso,
    generatedDisplay,
    filename: buildGuidePdfFilename(
      input.options.scope,
      input.activeChapter,
      selectedEvaluated
    ),
    scopeLabel,
    sourceLabel: 'Primary Open Source: www.wikigtavi.com',
    sourceUrl: WIKIGTAVI_GUIDES_URL,
    options: { ...input.options },
    summary: {
      missionCount: targetList.length,
      completedMissions,
      completedObjectives,
      totalObjectives,
      overallProgressPercent,
      estimatedMinutes,
      chapters: Array.from(chapterSet).sort((a, b) => a - b),
    },
    entries,
  };
}

interface PdfPalette {
  bg: [number, number, number];
  surface: [number, number, number];
  surfaceAlt: [number, number, number];
  ink: [number, number, number];
  muted: [number, number, number];
  accent: [number, number, number];
  accentText: [number, number, number];
  border: [number, number, number];
  track: [number, number, number];
  complete: [number, number, number];
}

function getPdfPalette(scheme: GuidePdfColorScheme): PdfPalette {
  if (scheme === 'editorial-dark') {
    return {
      bg: [22, 9, 33],
      surface: [36, 15, 52],
      surfaceAlt: [48, 20, 68],
      ink: [253, 244, 255],
      muted: [216, 180, 222],
      accent: [219, 39, 119],
      accentText: [244, 114, 182],
      border: [108, 43, 128],
      track: [64, 28, 86],
      complete: [45, 212, 191],
    };
  }
  return {
    bg: [255, 255, 255],
    surface: [250, 245, 251],
    surfaceAlt: [244, 236, 247],
    ink: [36, 11, 48],
    muted: [91, 46, 108],
    accent: [157, 23, 77],
    accentText: [157, 23, 77],
    border: [216, 194, 224],
    track: [232, 216, 238],
    complete: [13, 148, 136],
  };
}

async function loadImageAsJpegDataUrl(
  src: string,
  timeoutMs = 2600
): Promise<{ dataUrl: string; width: number; height: number } | null> {
  if (typeof window === 'undefined' || !src) return null;
  try {
    return await new Promise((resolve) => {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      const timer = window.setTimeout(() => {
        resolve(null);
      }, timeoutMs);

      img.onload = () => {
        window.clearTimeout(timer);
        try {
          const targetWidth = Math.min(960, img.naturalWidth || 960);
          const ratio =
            img.naturalWidth > 0 ? img.naturalHeight / img.naturalWidth : 9 / 16;
          const targetHeight = Math.max(120, Math.round(targetWidth * ratio));
          const canvas = document.createElement('canvas');
          canvas.width = targetWidth;
          canvas.height = targetHeight;
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            resolve(null);
            return;
          }
          ctx.drawImage(img, 0, 0, targetWidth, targetHeight);
          resolve({
            dataUrl: canvas.toDataURL('image/jpeg', 0.86),
            width: targetWidth,
            height: targetHeight,
          });
        } catch {
          resolve(null);
        }
      };

      img.onerror = () => {
        window.clearTimeout(timer);
        resolve(null);
      };

      img.src = src;
    });
  } catch {
    return null;
  }
}

export async function exportStrategyGuidePdf(
  model: GuidePdfDocumentModel
): Promise<{ filename: string; pageCount: number }> {
  const { jsPDF } = await import('jspdf');
  const doc = new jsPDF({
    orientation: model.options.orientation,
    unit: 'mm',
    format: model.options.pageSize,
    compress: true,
  });

  const palette = getPdfPalette(model.options.colorScheme);
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const marginX = 15;
  const headerY = 12;
  const topStartY = 20;
  const bottomLimitY = pageHeight - 16;
  const contentWidth = pageWidth - marginX * 2;

  const paintPageBackdrop = () => {
    doc.setFillColor(...palette.bg);
    doc.rect(0, 0, pageWidth, pageHeight, 'F');
    doc.setDrawColor(...palette.border);
    doc.setLineWidth(0.25);
    doc.line(marginX, headerY + 2.5, pageWidth - marginX, headerY + 2.5);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    doc.setTextColor(...palette.muted);
    doc.text(
      'GTA-VI PLANNER  |  LEONIDA STRATEGY GUIDE',
      marginX,
      headerY
    );
    doc.setFont('helvetica', 'normal');
    doc.text('www.wikigtavi.com', pageWidth - marginX, headerY, {
      align: 'right',
    });
  };

  paintPageBackdrop();
  let cursorY = topStartY;

  const startNewPage = () => {
    doc.addPage(model.options.pageSize, model.options.orientation);
    paintPageBackdrop();
    cursorY = topStartY;
  };

  const ensureSpace = (neededMm: number) => {
    if (cursorY + neededMm > bottomLimitY) {
      startNewPage();
    }
  };

  // Optional Cover / Campaign Summary Header
  if (model.options.includeCoverSummary) {
    doc.setFillColor(...palette.accent);
    doc.roundedRect(marginX, cursorY, contentWidth, 1.4, 0.7, 0.7, 'F');
    cursorY += 5.5;

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(...palette.accentText);
    doc.text(sanitizePdfText(model.scopeLabel).toUpperCase(), marginX, cursorY);
    cursorY += 6.5;

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(20);
    doc.setTextColor(...palette.ink);
    const titleLines = doc.splitTextToSize(
      sanitizePdfText(model.title),
      contentWidth
    ) as string[];
    doc.text(titleLines, marginX, cursorY);
    cursorY += titleLines.length * 7.5 + 1;

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10);
    doc.setTextColor(...palette.muted);
    const subLines = doc.splitTextToSize(
      sanitizePdfText(model.subtitle),
      contentWidth
    ) as string[];
    doc.text(subLines, marginX, cursorY);
    cursorY += subLines.length * 4.8 + 4;

    // Summary Metrics Bar
    const boxH = 19;
    ensureSpace(boxH + 4);
    doc.setFillColor(...palette.surface);
    doc.setDrawColor(...palette.border);
    doc.setLineWidth(0.3);
    doc.roundedRect(marginX, cursorY, contentWidth, boxH, 2.2, 2.2, 'FD');

    const colW = contentWidth / 4;
    const stats = [
      { label: 'Missions', value: `${model.summary.completedMissions} / ${model.summary.missionCount}` },
      { label: 'Objectives', value: `${model.summary.completedObjectives} / ${model.summary.totalObjectives}` },
      { label: 'Completion', value: `${model.summary.overallProgressPercent}%` },
      { label: 'Est. Playtime', value: `~${model.summary.estimatedMinutes} min` },
    ];
    stats.forEach((stat, idx) => {
      const sx = marginX + colW * idx + 4;
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.5);
      doc.setTextColor(...palette.muted);
      doc.text(stat.label, sx, cursorY + 6.5);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(11);
      doc.setTextColor(...palette.ink);
      doc.text(stat.value, sx, cursorY + 13.5);
    });
    cursorY += boxH + 4;

    // Source Attribution Strip with Clickable Link
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(...palette.accentText);
    doc.textWithLink(
      `${sanitizePdfText(model.sourceLabel)}  (${model.generatedDisplay})`,
      marginX,
      cursorY,
      { url: model.sourceUrl }
    );
    cursorY += 6.5;

    // Quick Table of Contents when printing multiple missions
    if (model.entries.length > 1) {
      const tocRows = model.entries.length;
      const tocBoxHeight = Math.min(82, 10 + tocRows * 4.6);
      ensureSpace(tocBoxHeight + 6);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9.5);
      doc.setTextColor(...palette.ink);
      doc.text('Mission Index', marginX, cursorY);
      cursorY += 4.5;

      model.entries.forEach((entry) => {
        ensureSpace(5);
        const m = entry.mission;
        doc.setFont('courier', 'bold');
        doc.setFontSize(8.5);
        doc.setTextColor(...palette.accentText);
        doc.text(m.spec.code, marginX + 1, cursorY);

        doc.setFont('helvetica', 'normal');
        doc.setTextColor(...palette.ink);
        const rowTitle = sanitizePdfText(
          `${m.spec.title} - Ch ${m.spec.chapter} (${m.spec.district})`
        );
        doc.text(rowTitle, marginX + 14, cursorY);

        doc.setFont('courier', 'normal');
        doc.setTextColor(
          ...(m.isCompleted ? palette.complete : palette.muted)
        );
        doc.text(`${m.progressPercent}%`, pageWidth - marginX - 1, cursorY, {
          align: 'right',
        });
        cursorY += 4.6;
      });
      cursorY += 4;
    }
  }

  // Preload unique poster assets in parallel if requested
  const posterDataMap = new Map<
    string,
    { dataUrl: string; width: number; height: number }
  >();
  if (model.options.includePosters) {
    const uniqueSrcs = Array.from(
      new Set(model.entries.map((e) => e.posterSrc).filter(Boolean))
    );
    const loaded = await Promise.all(
      uniqueSrcs.map(async (src) => ({
        src,
        data: await loadImageAsJpegDataUrl(src),
      }))
    );
    loaded.forEach((item) => {
      if (item.data) {
        posterDataMap.set(item.src, item.data);
      }
    });
  }

  // Render Each Mission Sheet
  for (let i = 0; i < model.entries.length; i += 1) {
    const entry = model.entries[i];
    const m = entry.mission;

    if (i > 0) {
      if (model.options.pageBreakPerMission) {
        startNewPage();
      } else {
        ensureSpace(46);
        doc.setDrawColor(...palette.border);
        doc.setLineWidth(0.35);
        doc.line(marginX, cursorY, pageWidth - marginX, cursorY);
        cursorY += 6;
      }
    }

    // Optional Key-Art Poster Banner
    const posterAsset = model.options.includePosters
      ? posterDataMap.get(entry.posterSrc)
      : undefined;
    if (posterAsset) {
      const imgH = Math.min(38, contentWidth * (posterAsset.height / posterAsset.width));
      ensureSpace(imgH + 18);
      doc.addImage(
        posterAsset.dataUrl,
        'JPEG',
        marginX,
        cursorY,
        contentWidth,
        imgH,
        undefined,
        'FAST'
      );
      doc.setDrawColor(...palette.border);
      doc.setLineWidth(0.25);
      doc.rect(marginX, cursorY, contentWidth, imgH, 'S');
      cursorY += imgH + 4.5;
    }

    // Mission Header Block
    ensureSpace(22);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.setTextColor(...palette.accentText);
    const kicker = sanitizePdfText(
      `${m.spec.code}  |  Chapter ${m.spec.chapter}  |  ${m.spec.regionLabel}  |  ${m.spec.county}  |  ${m.spec.district}`
    );
    doc.text(kicker, marginX, cursorY);
    cursorY += 5.5;

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(15);
    doc.setTextColor(...palette.ink);
    doc.text(sanitizePdfText(m.spec.title), marginX, cursorY);

    doc.setFont('courier', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(...(m.isCompleted ? palette.complete : palette.accentText));
    doc.text(
      `${m.progressPercent}% (${m.completedObjectivesCount}/${m.totalObjectivesCount})`,
      pageWidth - marginX,
      cursorY,
      { align: 'right' }
    );
    cursorY += 3.5;

    // Progress Bar Vector Graphic
    doc.setFillColor(...palette.track);
    doc.roundedRect(marginX, cursorY, contentWidth, 1.8, 0.9, 0.9, 'F');
    if (m.progressPercent > 0) {
      doc.setFillColor(...(m.isCompleted ? palette.complete : palette.accent));
      doc.roundedRect(
        marginX,
        cursorY,
        Math.max(2, (contentWidth * m.progressPercent) / 100),
        1.8,
        0.9,
        0.9,
        'F'
      );
    }
    cursorY += 5;

    // Clickable WikiGTAVI Mission Link
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(...palette.accentText);
    doc.textWithLink(
      `WikiGTAVI Guide: ${entry.safeWikiUrl}`,
      marginX,
      cursorY,
      { url: entry.safeWikiUrl }
    );
    cursorY += 5.5;

    // Mission Briefing
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(...palette.ink);
    doc.text('Mission Briefing', marginX, cursorY);
    cursorY += 4.2;

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.2);
    doc.setTextColor(...palette.muted);
    const summaryLines = doc.splitTextToSize(
      sanitizePdfText(m.spec.summary),
      contentWidth
    ) as string[];
    ensureSpace(summaryLines.length * 4.3 + 4);
    doc.text(summaryLines, marginX, cursorY);
    cursorY += summaryLines.length * 4.3 + 4;

    // Step-by-Step Objectives
    if (model.options.includeObjectives) {
      ensureSpace(12);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9.5);
      doc.setTextColor(...palette.ink);
      doc.text('Step-by-Step Walkthrough', marginX, cursorY);
      cursorY += 4.5;

      m.spec.objectives.forEach((obj, objIdx) => {
        const isDone = m.completedObjectiveIds.includes(obj.id);
        const labelLines = doc.splitTextToSize(
          `${objIdx + 1}. ${sanitizePdfText(obj.label)}`,
          contentWidth - 10
        ) as string[];
        const detailLines = doc.splitTextToSize(
          sanitizePdfText(obj.detail),
          contentWidth - 10
        ) as string[];
        const blockH =
          labelLines.length * 4.1 + detailLines.length * 3.8 + 4.5;

        ensureSpace(blockH + 2);
        doc.setFillColor(...palette.surface);
        doc.setDrawColor(...palette.border);
        doc.setLineWidth(0.2);
        doc.roundedRect(marginX, cursorY, contentWidth, blockH, 1.5, 1.5, 'FD');

        // Vector Checkbox
        const cbX = marginX + 3;
        const cbY = cursorY + 2.8;
        doc.setDrawColor(...(isDone ? palette.complete : palette.accent));
        doc.setLineWidth(0.35);
        if (isDone) {
          doc.setFillColor(...palette.complete);
          doc.roundedRect(cbX, cbY, 3.6, 3.6, 0.6, 0.6, 'FD');
          doc.setDrawColor(255, 255, 255);
          doc.setLineWidth(0.45);
          doc.line(cbX + 0.8, cbY + 1.9, cbX + 1.5, cbY + 2.7);
          doc.line(cbX + 1.5, cbY + 2.7, cbX + 2.9, cbY + 1.0);
        } else {
          doc.roundedRect(cbX, cbY, 3.6, 3.6, 0.6, 0.6, 'S');
        }

        doc.setFont('helvetica', 'bold');
        doc.setFontSize(8.8);
        doc.setTextColor(...palette.ink);
        doc.text(labelLines, marginX + 8.5, cursorY + 5.2);

        const detailStartY = cursorY + 5.2 + labelLines.length * 4.1;
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(8.2);
        doc.setTextColor(...palette.muted);
        doc.text(detailLines, marginX + 8.5, detailStartY);

        cursorY += blockH + 2.2;
      });
      cursorY += 2;
    }

    // Loadout & Reward Grid
    if (model.options.includeLoadoutRewards) {
      const halfW = (contentWidth - 4) / 2;
      const gearLines = doc.splitTextToSize(
        sanitizePdfText(m.spec.recommendedGear),
        halfW - 6
      ) as string[];
      const rewardLines = doc.splitTextToSize(
        sanitizePdfText(m.spec.reward),
        halfW - 6
      ) as string[];
      const boxH = Math.max(gearLines.length, rewardLines.length) * 4 + 10;

      ensureSpace(boxH + 4);
      doc.setFillColor(...palette.surfaceAlt);
      doc.setDrawColor(...palette.border);
      doc.setLineWidth(0.2);
      doc.roundedRect(marginX, cursorY, halfW, boxH, 1.5, 1.5, 'FD');
      doc.roundedRect(marginX + halfW + 4, cursorY, halfW, boxH, 1.5, 1.5, 'FD');

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8);
      doc.setTextColor(...palette.accentText);
      doc.text('Recommended Loadout & Vehicle', marginX + 3, cursorY + 5);
      doc.text('Completion Reward', marginX + halfW + 7, cursorY + 5);

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.4);
      doc.setTextColor(...palette.ink);
      doc.text(gearLines, marginX + 3, cursorY + 9.5);
      doc.text(rewardLines, marginX + halfW + 7, cursorY + 9.5);

      cursorY += boxH + 4;
    }

    // Tactical Walkthrough Tips
    if (model.options.includeTips && m.spec.tacticalTips.length > 0) {
      ensureSpace(12);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9.2);
      doc.setTextColor(...palette.ink);
      doc.text('Tactical Walkthrough Tips', marginX, cursorY);
      cursorY += 4.2;

      m.spec.tacticalTips.forEach((tip) => {
        const tipLines = doc.splitTextToSize(
          `- ${sanitizePdfText(tip)}`,
          contentWidth - 2
        ) as string[];
        ensureSpace(tipLines.length * 4 + 2);
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(8.5);
        doc.setTextColor(...palette.muted);
        doc.text(tipLines, marginX + 2, cursorY);
        cursorY += tipLines.length * 4 + 1.2;
      });
      cursorY += 2.5;
    }

    // Coordinates & Terrain Specs
    if (model.options.includeCoordinates) {
      ensureSpace(12);
      doc.setFillColor(...palette.surface);
      doc.setDrawColor(...palette.border);
      doc.setLineWidth(0.2);
      doc.roundedRect(marginX, cursorY, contentWidth, 9.5, 1.2, 1.2, 'FD');
      doc.setFont('courier', 'normal');
      doc.setFontSize(8);
      doc.setTextColor(...palette.ink);
      const elevStr =
        typeof m.spec.groundElevationMeters === 'number'
          ? `${Math.round(m.spec.groundElevationMeters)}m`
          : 'N/A';
      doc.text(
        sanitizePdfText(
          `COORDS: X=${m.spec.worldPoint.x} Y=${m.spec.worldPoint.y}  |  ELEV: ${elevStr}  |  EST: ~${m.spec.estimatedMinutes}m  |  SECTOR: ${m.spec.district}`
        ),
        marginX + 3,
        cursorY + 6
      );
      cursorY += 13;
    }

    // Live WikiGTAVI Intel Block
    if (model.options.includeWikiIntel && entry.wikiBrief) {
      const briefLines = doc.splitTextToSize(
        sanitizePdfText(entry.wikiBrief.summary),
        contentWidth - 6
      ) as string[];
      const briefBoxH = briefLines.length * 3.9 + 11;
      ensureSpace(briefBoxH + 3);

      doc.setFillColor(...palette.surface);
      doc.setDrawColor(...palette.accent);
      doc.setLineWidth(0.3);
      doc.roundedRect(marginX, cursorY, contentWidth, briefBoxH, 1.5, 1.5, 'FD');

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8.2);
      doc.setTextColor(...palette.accentText);
      doc.text(
        `WikiGTAVI Intel (${entry.wikiBrief.groundedFromWeb ? 'Live Grounded' : 'Reference'})`,
        marginX + 3,
        cursorY + 5
      );

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.1);
      doc.setTextColor(...palette.ink);
      doc.text(briefLines, marginX + 3, cursorY + 9.5);
      cursorY += briefBoxH + 3.5;
    }

    // Personal Field Notes
    if (model.options.includeFieldNotes && entry.fieldNote) {
      const noteLines = doc.splitTextToSize(
        entry.fieldNote,
        contentWidth - 6
      ) as string[];
      const noteBoxH = noteLines.length * 4 + 10;
      ensureSpace(noteBoxH + 3);

      doc.setFillColor(...palette.surfaceAlt);
      doc.setDrawColor(...palette.border);
      doc.setLineWidth(0.25);
      doc.roundedRect(marginX, cursorY, contentWidth, noteBoxH, 1.5, 1.5, 'FD');

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8);
      doc.setTextColor(...palette.accentText);
      doc.text('Personal Field Notes', marginX + 3, cursorY + 5);

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.3);
      doc.setTextColor(...palette.ink);
      doc.text(noteLines, marginX + 3, cursorY + 9.5);
      cursorY += noteBoxH + 4;
    }
  }

  // Stamp running Page X of Y footers across every generated page
  const totalPages = doc.getNumberOfPages();
  for (let p = 1; p <= totalPages; p += 1) {
    doc.setPage(p);
    const footerLineY = pageHeight - 11.5;
    doc.setDrawColor(...palette.border);
    doc.setLineWidth(0.25);
    doc.line(marginX, footerLineY, pageWidth - marginX, footerLineY);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(...palette.muted);
    doc.text(
      `Generated ${model.generatedDisplay}  |  Open Source: www.wikigtavi.com`,
      marginX,
      pageHeight - 7
    );
    doc.setFont('courier', 'bold');
    doc.text(
      `Page ${p} of ${totalPages}`,
      pageWidth - marginX,
      pageHeight - 7,
      { align: 'right' }
    );
  }

  doc.save(model.filename);
  return { filename: model.filename, pageCount: totalPages };
}

export type CodexPdfScope = 'filtered' | 'checked' | 'summary-index';

export interface CodexPdfExportOptions {
  scope: CodexPdfScope;
  pageSize: GuidePdfPageSize;
  orientation: GuidePdfOrientation;
  colorScheme: GuidePdfColorScheme;
  maxDetailedEntries: number;
}

export const DEFAULT_CODEX_PDF_OPTIONS: CodexPdfExportOptions = {
  scope: 'filtered',
  pageSize: 'letter',
  orientation: 'portrait',
  colorScheme: 'print-light',
  maxDetailedEntries: 80,
};

export interface CodexPdfDocumentModel {
  title: string;
  subtitle: string;
  filename: string;
  generatedDisplay: string;
  scopeLabel: string;
  options: CodexPdfExportOptions;
  summary: {
    totalCatalogEntries: number;
    totalChecked: number;
    completionPercent: number;
    printedEntryCount: number;
  };
  categoryBreakdown: Array<{
    id: CodexDatabaseId;
    pillarLabel: string;
    label: string;
    total: number;
    checked: number;
  }>;
  entries: Array<{
    entry: CodexEntry;
    checked: boolean;
    safeWikiUrl: string;
  }>;
}

export function buildCodexPdfDocumentModel(input: {
  allEntries: ReadonlyArray<CodexEntry>;
  filteredEntries: ReadonlyArray<CodexEntry>;
  checkedSet: ReadonlySet<string>;
  activeCategory: CodexDatabaseId | 'all';
  activePillar: CodexPillarId | 'all';
  options: CodexPdfExportOptions;
  generatedAt?: Date;
}): CodexPdfDocumentModel {
  const generatedAt = input.generatedAt ?? new Date();
  const generatedDisplay = generatedAt.toISOString().slice(0, 10);

  const pillarLabelById = new Map(
    LEONIDA_CODEX_PILLARS.map((p) => [p.id, p.label])
  );
  const categoryBreakdown = LEONIDA_CODEX_DATABASES.map((db) => {
    const inCat = input.allEntries.filter((e) => e.category === db.id);
    const checkedCount = inCat.filter((e) => input.checkedSet.has(e.id)).length;
    return {
      id: db.id,
      pillarLabel: pillarLabelById.get(db.pillar) ?? db.pillar,
      label: db.label,
      total: inCat.length,
      checked: checkedCount,
    };
  });

  const totalCatalogEntries = input.allEntries.length;
  const totalChecked = input.allEntries.filter((e) =>
    input.checkedSet.has(e.id)
  ).length;
  const completionPercent =
    totalCatalogEntries > 0
      ? Math.round((totalChecked / totalCatalogEntries) * 100)
      : 0;

  let targetSource: ReadonlyArray<CodexEntry>;
  let scopeLabel: string;
  let filenameSlug: string;

  if (input.options.scope === 'checked') {
    targetSource = input.allEntries.filter((e) => input.checkedSet.has(e.id));
    scopeLabel = 'Owned & Completed Codex Checklist';
    filenameSlug = 'owned-checklist';
  } else if (input.options.scope === 'summary-index') {
    targetSource = input.allEntries.slice(0, 36);
    scopeLabel = 'Complete 12-Database Overview Index (1,359 Entries)';
    filenameSlug = '12db-overview-index';
  } else {
    targetSource = input.filteredEntries;
    const catMeta = LEONIDA_CODEX_DATABASES.find(
      (d) => d.id === input.activeCategory
    );
    scopeLabel = catMeta
      ? `${catMeta.label} Database (${targetSource.length} matching)`
      : `Leonida Codex Filtered View (${targetSource.length} matching)`;
    filenameSlug = catMeta ? catMeta.id : 'filtered-codex';
  }

  const capped = targetSource.slice(
    0,
    Math.max(12, input.options.maxDetailedEntries)
  );
  const entries = capped.map((entry) => ({
    entry,
    checked: input.checkedSet.has(entry.id),
    safeWikiUrl: sanitizeWikigtaviUrl(entry.wikigtaviUrl) ?? WIKIGTAVI_GUIDES_URL,
  }));

  return {
    title: 'GTA-VI Planner: Leonida Codex',
    subtitle: `${scopeLabel} · ${totalCatalogEntries.toLocaleString()} Bundled Entries`,
    filename: `GTA-VI-Leonida-Codex-${filenameSlug}.pdf`,
    generatedDisplay,
    scopeLabel,
    options: input.options,
    summary: {
      totalCatalogEntries,
      totalChecked,
      completionPercent,
      printedEntryCount: entries.length,
    },
    categoryBreakdown,
    entries,
  };
}

export async function exportCodexPdf(
  model: CodexPdfDocumentModel
): Promise<{ filename: string; pageCount: number }> {
  const { jsPDF } = await import('jspdf');
  const doc = new jsPDF({
    orientation: model.options.orientation,
    unit: 'mm',
    format: model.options.pageSize,
    compress: true,
  });

  const palette = getPdfPalette(model.options.colorScheme);
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const marginX = 15;
  const headerY = 12;
  const topStartY = 20;
  const bottomLimitY = pageHeight - 16;
  const contentWidth = pageWidth - marginX * 2;

  const paintBackdrop = () => {
    doc.setFillColor(...palette.bg);
    doc.rect(0, 0, pageWidth, pageHeight, 'F');
    doc.setDrawColor(...palette.border);
    doc.setLineWidth(0.25);
    doc.line(marginX, headerY + 2.5, pageWidth - marginX, headerY + 2.5);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    doc.setTextColor(...palette.muted);
    doc.text('GTA-VI PLANNER  |  LEONIDA CODEX', marginX, headerY);
    doc.setFont('helvetica', 'normal');
    doc.text('www.wikigtavi.com (Update Diff Source)', pageWidth - marginX, headerY, {
      align: 'right',
    });
  };

  paintBackdrop();
  let cursorY = topStartY;

  const startNewPage = () => {
    doc.addPage(model.options.pageSize, model.options.orientation);
    paintBackdrop();
    cursorY = topStartY;
  };

  const ensureSpace = (neededMm: number) => {
    if (cursorY + neededMm > bottomLimitY) {
      startNewPage();
    }
  };

  // Title + Metrics
  doc.setFillColor(...palette.accent);
  doc.roundedRect(marginX, cursorY, contentWidth, 1.4, 0.7, 0.7, 'F');
  cursorY += 5.5;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(...palette.accentText);
  doc.text(sanitizePdfText(model.scopeLabel).toUpperCase(), marginX, cursorY);
  cursorY += 6;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(18);
  doc.setTextColor(...palette.ink);
  doc.text(sanitizePdfText(model.title), marginX, cursorY);
  cursorY += 5.5;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(...palette.muted);
  doc.text(sanitizePdfText(model.subtitle), marginX, cursorY);
  cursorY += 6;

  const metricsH = 17;
  ensureSpace(metricsH + 4);
  doc.setFillColor(...palette.surface);
  doc.setDrawColor(...palette.border);
  doc.setLineWidth(0.28);
  doc.roundedRect(marginX, cursorY, contentWidth, metricsH, 2, 2, 'FD');

  const colW = contentWidth / 3;
  const kpis = [
    { label: 'Bundled Databases', value: '12 Categories (1,359)' },
    {
      label: 'Checklist Progress',
      value: `${model.summary.totalChecked} / ${model.summary.totalCatalogEntries} (${model.summary.completionPercent}%)`,
    },
    { label: 'Dossier Rows Included', value: String(model.summary.printedEntryCount) },
  ];
  kpis.forEach((kpi, idx) => {
    const kx = marginX + colW * idx + 4;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(...palette.muted);
    doc.text(kpi.label, kx, cursorY + 5.8);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.setTextColor(...palette.ink);
    doc.text(kpi.value, kx, cursorY + 12.2);
  });
  cursorY += metricsH + 6;

  // 12-Database Overview Matrix
  ensureSpace(14);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(...palette.ink);
  doc.text('Core 12-Database Breakdown', marginX, cursorY);
  cursorY += 4.5;

  model.categoryBreakdown.forEach((row) => {
    ensureSpace(5);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.2);
    doc.setTextColor(...palette.muted);
    doc.text(sanitizePdfText(row.pillarLabel), marginX, cursorY);

    doc.setFont('helvetica', 'bold');
    doc.setTextColor(...palette.ink);
    doc.text(sanitizePdfText(row.label), marginX + 36, cursorY);

    doc.setFont('courier', 'normal');
    doc.setTextColor(...palette.accentText);
    doc.text(
      `${row.checked} / ${row.total}`,
      pageWidth - marginX,
      cursorY,
      { align: 'right' }
    );
    cursorY += 4.6;
  });
  cursorY += 5;

  // Entry Cards
  for (const item of model.entries) {
    const e = item.entry;
    const summaryLines = doc.splitTextToSize(
      sanitizePdfText(e.summary),
      contentWidth - 10
    ) as string[];
    const hasStatRow = Boolean(e.vehicleStats || e.weaponStats);
    const cardH = summaryLines.length * 3.8 + (hasStatRow ? 18 : 13);

    ensureSpace(cardH + 3);
    doc.setFillColor(...palette.surface);
    doc.setDrawColor(...palette.border);
    doc.setLineWidth(0.22);
    doc.roundedRect(marginX, cursorY, contentWidth, cardH, 1.5, 1.5, 'FD');

    // Checkbox
    const cbX = marginX + 3;
    const cbY = cursorY + 3.2;
    doc.setDrawColor(...(item.checked ? palette.complete : palette.accent));
    doc.setLineWidth(0.32);
    if (item.checked) {
      doc.setFillColor(...palette.complete);
      doc.roundedRect(cbX, cbY, 3.4, 3.4, 0.5, 0.5, 'FD');
      doc.setDrawColor(255, 255, 255);
      doc.line(cbX + 0.7, cbY + 1.8, cbX + 1.4, cbY + 2.5);
      doc.line(cbX + 1.4, cbY + 2.5, cbX + 2.7, cbY + 0.9);
    } else {
      doc.roundedRect(cbX, cbY, 3.4, 3.4, 0.5, 0.5, 'S');
    }

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(...palette.ink);
    doc.text(sanitizePdfText(e.name), marginX + 8.5, cursorY + 5.6);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.8);
    doc.setTextColor(...palette.accentText);
    doc.text(
      sanitizePdfText(e.subtitle),
      marginX + 8.5,
      cursorY + 9.4
    );

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(...palette.muted);
    doc.text(summaryLines, marginX + 8.5, cursorY + 13.4);

    if (e.weaponStats) {
      doc.setFont('courier', 'bold');
      doc.setFontSize(7.4);
      doc.setTextColor(...palette.ink);
      doc.text(
        `DMG ${e.weaponStats.damage} | ROF ${e.weaponStats.fireRate} | RNG ${e.weaponStats.range} | ACC ${e.weaponStats.accuracy} | MOB ${e.weaponStats.mobility}`,
        marginX + 8.5,
        cursorY + cardH - 2.6
      );
    } else if (e.vehicleStats) {
      doc.setFont('courier', 'bold');
      doc.setFontSize(7.4);
      doc.setTextColor(...palette.ink);
      doc.text(
        `SPD ${e.vehicleStats.topSpeed} | ACC ${e.vehicleStats.acceleration} | BRK ${e.vehicleStats.braking} | HND ${e.vehicleStats.handling} | ARM ${e.vehicleStats.armor}`,
        marginX + 8.5,
        cursorY + cardH - 2.6
      );
    }

    cursorY += cardH + 2.8;
  }

  // Stamp Page X of Y
  const totalPages = doc.getNumberOfPages();
  for (let p = 1; p <= totalPages; p += 1) {
    doc.setPage(p);
    doc.setDrawColor(...palette.border);
    doc.setLineWidth(0.25);
    doc.line(marginX, pageHeight - 11.5, pageWidth - marginX, pageHeight - 11.5);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(...palette.muted);
    doc.text(
      `Leonida Codex  |  Generated ${model.generatedDisplay}  |  Updates: www.wikigtavi.com`,
      marginX,
      pageHeight - 7
    );
    doc.setFont('courier', 'bold');
    doc.text(
      `Page ${p} of ${totalPages}`,
      pageWidth - marginX,
      pageHeight - 7,
      { align: 'right' }
    );
  }

  doc.save(model.filename);
  return { filename: model.filename, pageCount: totalPages };
}
