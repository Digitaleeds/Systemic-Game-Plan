import type { TutorialProgressState } from '../types/map';

export const TUTORIAL_PROGRESS_STORAGE_KEY =
  'gta-vi-planner-tutorial-progress-v1';
export const TUTORIAL_BATCH_SIZE = 3;
export const TUTORIAL_STEP_VIEW_DELAY_MS = 3000;

export type TutorialFeatureTargetId =
  | 'workspace-switcher'
  | 'menu-dock-trigger'
  | 'routes-panel-target'
  | 'spotlight-controls'
  | 'mission-tracker-target'
  | 'local-preset-card';

export interface TutorialFeatureStep {
  id: TutorialFeatureTargetId;
  title: string;
  description: string;
  hint: string;
  preferredPlacement: 'bottom' | 'right' | 'left' | 'top';
}

export const TUTORIAL_FEATURE_STEPS: readonly TutorialFeatureStep[] = [
  {
    id: 'workspace-switcher',
    title: 'Map, Split & Strategy Guide',
    description:
      'Switch anytime between the full 3D Leonida satellite map, resizable Split Screen, and the dedicated GTA 6 Strategy Guide walkthrough.',
    hint: 'Highlighted live in the top navigation bar.',
    preferredPlacement: 'bottom',
  },
  {
    id: 'menu-dock-trigger',
    title: 'Dockable Vice Action Menu',
    description:
      'Open Layers, Camera, Clean Focus, Snapshots, Hide UI, and Reset North from the floating Menu tab docked to your preferred edge.',
    hint: 'Click Menu anytime to fan out quick map tools.',
    preferredPlacement: 'top',
  },
  {
    id: 'routes-panel-target',
    title: 'Multi-Stop Routes & JSON Presets',
    description:
      'Build up to 8 Leonida road stops, reorder them with arrows, toggle Fastest or Scenic, and save, export, or import .json route lists.',
    hint: 'Opened live in the Routes drawer beside you.',
    preferredPlacement: 'right',
  },
  {
    id: 'spotlight-controls',
    title: 'Spotlight Magnifier & Legend',
    description:
      'Double-tap anywhere on Leonida to glide the hexagonal Spotlight lens over dense POIs, or use Legend and Zoom to Fit right here.',
    hint: 'Live map viewport tools stay unobtrusive while exploring.',
    preferredPlacement: 'bottom',
  },
  {
    id: 'mission-tracker-target',
    title: 'Mission Tracker & YouTube Guides',
    description:
      'Check off story mission objectives, monitor completion percentages, and open YouTube walkthroughs synced to your active Story Chapter.',
    hint: 'Opened live in the Mission Tracker drawer.',
    preferredPlacement: 'left',
  },
  {
    id: 'local-preset-card',
    title: 'Single Local Preset (No Sign-In)',
    description:
      'Your map settings, active multi-stop route, Story Chapter, camera view, and checklist auto-save into one local preset with zero account required.',
    hint: 'Manage or restore your single local preset here anytime.',
    preferredPlacement: 'right',
  },
];

export interface StorageLike {
  getItem: (key: string) => string | null;
  setItem: (key: string, value: string) => void;
  removeItem: (key: string) => void;
}

function getBrowserStorage(storage?: StorageLike): StorageLike | null {
  if (storage) return storage;
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

export function createEmptyTutorialProgress(): TutorialProgressState {
  return {
    completedStepIds: [],
    dismissedAll: false,
    lastUpdatedAt: new Date().toISOString(),
  };
}

export function sanitizeTutorialProgress(
  raw: unknown
): TutorialProgressState {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return createEmptyTutorialProgress();
  }
  const obj = raw as Record<string, unknown>;
  const validIds = new Set<string>(TUTORIAL_FEATURE_STEPS.map((s) => s.id));
  const completedStepIds = Array.isArray(obj.completedStepIds)
    ? Array.from(
        new Set(
          obj.completedStepIds.filter(
            (id): id is string => typeof id === 'string' && validIds.has(id)
          )
        )
      )
    : [];

  return {
    completedStepIds,
    dismissedAll:
      typeof obj.dismissedAll === 'boolean' ? obj.dismissedAll : false,
    lastUpdatedAt:
      typeof obj.lastUpdatedAt === 'string' && obj.lastUpdatedAt
        ? obj.lastUpdatedAt
        : new Date().toISOString(),
  };
}

export function loadTutorialProgress(
  storage?: StorageLike
): TutorialProgressState {
  const store = getBrowserStorage(storage);
  if (!store) return createEmptyTutorialProgress();
  try {
    const raw = store.getItem(TUTORIAL_PROGRESS_STORAGE_KEY);
    if (!raw) return createEmptyTutorialProgress();
    return sanitizeTutorialProgress(JSON.parse(raw));
  } catch {
    return createEmptyTutorialProgress();
  }
}

export function saveTutorialProgress(
  progress: TutorialProgressState,
  storage?: StorageLike
): TutorialProgressState {
  const clean = sanitizeTutorialProgress(progress);
  const store = getBrowserStorage(storage);
  if (store) {
    try {
      store.setItem(TUTORIAL_PROGRESS_STORAGE_KEY, JSON.stringify(clean));
    } catch {
      // Ignore storage quota errors
    }
  }
  return clean;
}

export function resetTutorialProgress(
  storage?: StorageLike
): TutorialProgressState {
  const fresh = createEmptyTutorialProgress();
  return saveTutorialProgress(fresh, storage);
}

/**
 * Selects the next 2–3 unlearned features for a startup batch.
 * Returns [] if all features are learned or the user finished/dismissed all.
 */
export function selectStartupTutorialBatch(
  progress: TutorialProgressState,
  batchSize = TUTORIAL_BATCH_SIZE
): TutorialFeatureStep[] {
  if (progress.dismissedAll) return [];
  const done = new Set(progress.completedStepIds);
  const unlearned = TUTORIAL_FEATURE_STEPS.filter((step) => !done.has(step.id));
  if (unlearned.length === 0) return [];
  const clampedBatchSize = Math.max(2, Math.min(3, batchSize));
  return unlearned.slice(0, clampedBatchSize);
}

/**
 * Returns remaining unlearned features after the current batch so
 * "Keep Learning" continues smoothly through the rest of the curriculum.
 */
export function selectRemainingTutorialSteps(
  progress: TutorialProgressState,
  currentBatch: TutorialFeatureStep[]
): TutorialFeatureStep[] {
  const excluded = new Set<string>([
    ...progress.completedStepIds,
    ...currentBatch.map((s) => s.id),
  ]);
  return TUTORIAL_FEATURE_STEPS.filter((step) => !excluded.has(step.id));
}

export function markTutorialStepsCompleted(
  progress: TutorialProgressState,
  stepIds: string[],
  now?: string
): TutorialProgressState {
  const validIds = new Set<string>(TUTORIAL_FEATURE_STEPS.map((s) => s.id));
  const merged = Array.from(
    new Set([
      ...progress.completedStepIds,
      ...stepIds.filter((id) => validIds.has(id)),
    ])
  );
  const allDone = merged.length >= TUTORIAL_FEATURE_STEPS.length;
  return {
    completedStepIds: merged,
    dismissedAll: allDone ? true : progress.dismissedAll,
    lastUpdatedAt: now || new Date().toISOString(),
  };
}

export function computeRemainingLockSeconds(
  stepEnteredAtMs: number,
  nowMs: number,
  delayMs = TUTORIAL_STEP_VIEW_DELAY_MS
): number {
  const elapsed = Math.max(0, nowMs - stepEnteredAtMs);
  if (elapsed >= delayMs) return 0;
  return Math.ceil((delayMs - elapsed) / 1000);
}

export interface RectBox {
  top: number;
  left: number;
  width: number;
  height: number;
}

export function computeSpotlightCardPosition(
  targetRect: RectBox | null,
  viewport: { width: number; height: number },
  cardSize: { width: number; height: number },
  preferredPlacement: TutorialFeatureStep['preferredPlacement'] = 'bottom'
): { top: number; left: number; placement: 'bottom' | 'right' | 'left' | 'top' | 'center' } {
  const margin = 12;
  const gap = 14;
  const maxLeft = Math.max(margin, viewport.width - cardSize.width - margin);
  const maxTop = Math.max(margin, viewport.height - cardSize.height - margin);

  if (!targetRect || targetRect.width <= 0 || targetRect.height <= 0) {
    return {
      top: Math.round(Math.max(margin, Math.min(maxTop, viewport.height - cardSize.height - 24))),
      left: Math.round(Math.max(margin, Math.min(maxLeft, (viewport.width - cardSize.width) / 2))),
      placement: 'center',
    };
  }

  const targetRight = targetRect.left + targetRect.width;
  const targetBottom = targetRect.top + targetRect.height;
  const centerX = targetRect.left + targetRect.width / 2 - cardSize.width / 2;
  const centerY = targetRect.top + targetRect.height / 2 - cardSize.height / 2;

  const fitsRight = targetRight + gap + cardSize.width + margin <= viewport.width;
  const fitsLeft = targetRect.left - gap - cardSize.width >= margin;
  const fitsBottom = targetBottom + gap + cardSize.height + margin <= viewport.height;
  const fitsTop = targetRect.top - gap - cardSize.height >= margin;

  const order: Array<'bottom' | 'right' | 'left' | 'top'> = [
    preferredPlacement,
    'right',
    'left',
    'bottom',
    'top',
  ];

  for (const candidate of order) {
    if (candidate === 'right' && fitsRight) {
      return {
        top: Math.round(Math.max(margin, Math.min(maxTop, Math.max(margin, targetRect.top)))),
        left: Math.round(targetRight + gap),
        placement: 'right',
      };
    }
    if (candidate === 'left' && fitsLeft) {
      return {
        top: Math.round(Math.max(margin, Math.min(maxTop, Math.max(margin, targetRect.top)))),
        left: Math.round(targetRect.left - gap - cardSize.width),
        placement: 'left',
      };
    }
    if (candidate === 'bottom' && fitsBottom) {
      return {
        top: Math.round(targetBottom + gap),
        left: Math.round(Math.max(margin, Math.min(maxLeft, centerX))),
        placement: 'bottom',
      };
    }
    if (candidate === 'top' && fitsTop) {
      return {
        top: Math.round(targetRect.top - gap - cardSize.height),
        left: Math.round(Math.max(margin, Math.min(maxLeft, centerX))),
        placement: 'top',
      };
    }
  }

  return {
    top: Math.round(Math.max(margin, Math.min(maxTop, centerY))),
    left: Math.round(Math.max(margin, Math.min(maxLeft, centerX))),
    placement: 'center',
  };
}
