export type GuideSideViewMode = 'split-wiki' | 'focused' | 'checklist';
export type GuidePaperSurface = 'theme' | 'archival' | 'crisp-white';
export type GuideFontScale = 'compact' | 'standard' | 'large';
export type GuideColumnWidth = 'archival-68ch' | 'wide';
export type SidebarTabId = 'index' | 'databases' | 'options' | 'notes';

export interface StrategyGuidePreferences {
  sideViewMode: GuideSideViewMode;
  sidebarPinned: boolean;
  paperSurface: GuidePaperSurface;
  fontScale: GuideFontScale;
  columnWidth: GuideColumnWidth;
  showPosterBanner: boolean;
  showBriefing: boolean;
  showObjectives: boolean;
  showLoadoutAndReward: boolean;
  showTacticalTips: boolean;
  showWikiIntelPanel: boolean;
  showTelemetry: boolean;
  showFieldNotes: boolean;
  showYoutubeWalkthrough: boolean;
  spoilerSafeMode: boolean;
}

export type GuideBooleanOptionKey =
  | 'showPosterBanner'
  | 'showBriefing'
  | 'showObjectives'
  | 'showLoadoutAndReward'
  | 'showTacticalTips'
  | 'showWikiIntelPanel'
  | 'showTelemetry'
  | 'showFieldNotes'
  | 'showYoutubeWalkthrough'
  | 'spoilerSafeMode';

export const GUIDE_PREFERENCES_STORAGE_KEY =
  'gta-vi-planner-strategy-guide-prefs-v2';
export const GUIDE_BOOKMARKS_STORAGE_KEY =
  'gta-vi-planner-strategy-guide-bookmarks-v1';
export const GUIDE_NOTES_STORAGE_KEY =
  'gta-vi-planner-strategy-guide-notes-v1';

export const DEFAULT_STRATEGY_GUIDE_PREFERENCES: StrategyGuidePreferences = {
  sideViewMode: 'split-wiki',
  sidebarPinned: false,
  paperSurface: 'theme',
  fontScale: 'standard',
  columnWidth: 'archival-68ch',
  showPosterBanner: true,
  showBriefing: true,
  showObjectives: true,
  showLoadoutAndReward: true,
  showTacticalTips: true,
  showWikiIntelPanel: true,
  showTelemetry: true,
  showFieldNotes: true,
  showYoutubeWalkthrough: true,
  spoilerSafeMode: false,
};

export interface GuideOptionMeta {
  key: GuideBooleanOptionKey;
  label: string;
  description: string;
  group: 'sections' | 'wiki';
}

export const GUIDE_CUSTOMIZABLE_OPTIONS: GuideOptionMeta[] = [
  {
    key: 'showPosterBanner',
    label: 'Key-Art Poster Header',
    description: 'Display high-contrast mission artwork banner above briefings.',
    group: 'sections',
  },
  {
    key: 'showBriefing',
    label: 'Mission Briefing Summary',
    description: 'Editorial overview paragraph and mission context.',
    group: 'sections',
  },
  {
    key: 'showObjectives',
    label: 'Interactive Objectives',
    description: 'Numbered step-by-step walkthrough checkboxes.',
    group: 'sections',
  },
  {
    key: 'showLoadoutAndReward',
    label: 'Loadout & Rewards',
    description: 'Recommended gear, vehicles, cash, and unlocks.',
    group: 'sections',
  },
  {
    key: 'showTacticalTips',
    label: 'Tactical Tips',
    description: 'Pro strategies, stealth shortcuts, and pursuit escapes.',
    group: 'sections',
  },
  {
    key: 'showWikiIntelPanel',
    label: 'WikiGTAVI Side Margin Panel',
    description: 'Live www.wikigtavi.com briefings, links, and grounded citations.',
    group: 'wiki',
  },
  {
    key: 'showTelemetry',
    label: 'Map Coordinates & Elevation',
    description: 'GTADB world coordinates, county, district, and terrain height.',
    group: 'wiki',
  },
  {
    key: 'showFieldNotes',
    label: 'Personal Field Notes',
    description: 'Save custom tactical reminders per mission (included in PDF).',
    group: 'wiki',
  },
  {
    key: 'showYoutubeWalkthrough',
    label: 'Video Walkthrough Link',
    description: 'Direct YouTube mission guide lookup button.',
    group: 'wiki',
  },
  {
    key: 'spoilerSafeMode',
    label: 'Spoiler-Safe Rewards',
    description: 'Mask uncompleted mission rewards & late-chapter reveals until clicked.',
    group: 'wiki',
  },
];

export const GUIDE_SIDE_VIEW_PRESETS: Array<{
  id: GuideSideViewMode;
  label: string;
  shortLabel: string;
  description: string;
}> = [
  {
    id: 'split-wiki',
    label: 'Side-by-Side Wiki',
    shortLabel: 'Side Wiki',
    description: 'Walkthrough reader paired with a live WikiGTAVI & telemetry margin rail.',
  },
  {
    id: 'focused',
    label: 'Focused Editorial',
    shortLabel: 'Focused',
    description: 'Clean single-column reading canvas optimized for long walkthroughs.',
  },
  {
    id: 'checklist',
    label: 'Field Checklist',
    shortLabel: 'Checklist',
    description: 'Compact side-by-side objectives and loadout matrix for live play.',
  },
];

export function sanitizeStrategyGuidePreferences(
  raw: unknown
): StrategyGuidePreferences {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { ...DEFAULT_STRATEGY_GUIDE_PREFERENCES };
  }
  const obj = raw as Record<string, unknown>;
  const sideViewMode: GuideSideViewMode =
    obj.sideViewMode === 'split-wiki' ||
    obj.sideViewMode === 'focused' ||
    obj.sideViewMode === 'checklist'
      ? obj.sideViewMode
      : DEFAULT_STRATEGY_GUIDE_PREFERENCES.sideViewMode;

  const paperSurface: GuidePaperSurface =
    obj.paperSurface === 'theme' ||
    obj.paperSurface === 'archival' ||
    obj.paperSurface === 'crisp-white'
      ? obj.paperSurface
      : DEFAULT_STRATEGY_GUIDE_PREFERENCES.paperSurface;

  const fontScale: GuideFontScale =
    obj.fontScale === 'compact' ||
    obj.fontScale === 'standard' ||
    obj.fontScale === 'large'
      ? obj.fontScale
      : DEFAULT_STRATEGY_GUIDE_PREFERENCES.fontScale;

  const columnWidth: GuideColumnWidth =
    obj.columnWidth === 'archival-68ch' || obj.columnWidth === 'wide'
      ? obj.columnWidth
      : DEFAULT_STRATEGY_GUIDE_PREFERENCES.columnWidth;

  const bool = (
    key: keyof StrategyGuidePreferences,
    fallback: boolean
  ): boolean => (typeof obj[key] === 'boolean' ? (obj[key] as boolean) : fallback);

  return {
    sideViewMode,
    sidebarPinned: bool(
      'sidebarPinned',
      DEFAULT_STRATEGY_GUIDE_PREFERENCES.sidebarPinned
    ),
    paperSurface,
    fontScale,
    columnWidth,
    showPosterBanner: bool(
      'showPosterBanner',
      DEFAULT_STRATEGY_GUIDE_PREFERENCES.showPosterBanner
    ),
    showBriefing: bool(
      'showBriefing',
      DEFAULT_STRATEGY_GUIDE_PREFERENCES.showBriefing
    ),
    showObjectives: bool(
      'showObjectives',
      DEFAULT_STRATEGY_GUIDE_PREFERENCES.showObjectives
    ),
    showLoadoutAndReward: bool(
      'showLoadoutAndReward',
      DEFAULT_STRATEGY_GUIDE_PREFERENCES.showLoadoutAndReward
    ),
    showTacticalTips: bool(
      'showTacticalTips',
      DEFAULT_STRATEGY_GUIDE_PREFERENCES.showTacticalTips
    ),
    showWikiIntelPanel: bool(
      'showWikiIntelPanel',
      DEFAULT_STRATEGY_GUIDE_PREFERENCES.showWikiIntelPanel
    ),
    showTelemetry: bool(
      'showTelemetry',
      DEFAULT_STRATEGY_GUIDE_PREFERENCES.showTelemetry
    ),
    showFieldNotes: bool(
      'showFieldNotes',
      DEFAULT_STRATEGY_GUIDE_PREFERENCES.showFieldNotes
    ),
    showYoutubeWalkthrough: bool(
      'showYoutubeWalkthrough',
      DEFAULT_STRATEGY_GUIDE_PREFERENCES.showYoutubeWalkthrough
    ),
    spoilerSafeMode: bool(
      'spoilerSafeMode',
      DEFAULT_STRATEGY_GUIDE_PREFERENCES.spoilerSafeMode
    ),
  };
}

export function loadStrategyGuidePreferences(): StrategyGuidePreferences {
  if (typeof window === 'undefined') {
    return { ...DEFAULT_STRATEGY_GUIDE_PREFERENCES };
  }
  try {
    const raw = window.localStorage.getItem(GUIDE_PREFERENCES_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_STRATEGY_GUIDE_PREFERENCES };
    return sanitizeStrategyGuidePreferences(JSON.parse(raw));
  } catch {
    return { ...DEFAULT_STRATEGY_GUIDE_PREFERENCES };
  }
}

export function saveStrategyGuidePreferences(
  prefs: StrategyGuidePreferences
): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(
      GUIDE_PREFERENCES_STORAGE_KEY,
      JSON.stringify(prefs)
    );
  } catch {
    // Ignore storage quota errors
  }
}

export function sanitizeMissionBookmarks(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  const unique: string[] = [];
  for (const item of raw) {
    if (typeof item === 'string' && item.trim() && !unique.includes(item)) {
      unique.push(item);
    }
  }
  return unique.slice(0, 64);
}

export function toggleMissionBookmark(
  bookmarks: ReadonlyArray<string>,
  missionId: string
): string[] {
  if (!missionId.trim()) return [...bookmarks];
  return bookmarks.includes(missionId)
    ? bookmarks.filter((id) => id !== missionId)
    : [...bookmarks, missionId];
}

export function loadMissionBookmarks(): string[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(GUIDE_BOOKMARKS_STORAGE_KEY);
    if (!raw) return [];
    return sanitizeMissionBookmarks(JSON.parse(raw));
  } catch {
    return [];
  }
}

export function saveMissionBookmarks(bookmarks: ReadonlyArray<string>): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(
      GUIDE_BOOKMARKS_STORAGE_KEY,
      JSON.stringify(sanitizeMissionBookmarks(bookmarks))
    );
  } catch {
    // Ignore storage quota errors
  }
}

export type MissionNotesMap = Record<string, string>;

export function sanitizeMissionNotes(raw: unknown): MissionNotesMap {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const result: MissionNotesMap = {};
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    if (typeof v === 'string' && v.trim().length > 0 && k.trim().length > 0) {
      result[k] = v.slice(0, 1500);
    }
  }
  return result;
}

export function updateMissionFieldNote(
  notes: MissionNotesMap,
  missionId: string,
  text: string
): MissionNotesMap {
  const next = { ...notes };
  const trimmed = text.slice(0, 1500);
  if (trimmed.trim().length === 0) {
    delete next[missionId];
  } else {
    next[missionId] = trimmed;
  }
  return next;
}

export function loadMissionNotes(): MissionNotesMap {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(GUIDE_NOTES_STORAGE_KEY);
    if (!raw) return {};
    return sanitizeMissionNotes(JSON.parse(raw));
  } catch {
    return {};
  }
}

export function saveMissionNotes(notes: MissionNotesMap): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(
      GUIDE_NOTES_STORAGE_KEY,
      JSON.stringify(sanitizeMissionNotes(notes))
    );
  } catch {
    // Ignore storage quota errors
  }
}

export function countActiveGuideCustomizations(
  prefs: StrategyGuidePreferences
): number {
  let diffs = 0;
  (
    Object.keys(DEFAULT_STRATEGY_GUIDE_PREFERENCES) as Array<
      keyof StrategyGuidePreferences
    >
  ).forEach((key) => {
    if (prefs[key] !== DEFAULT_STRATEGY_GUIDE_PREFERENCES[key]) {
      diffs += 1;
    }
  });
  return diffs;
}
