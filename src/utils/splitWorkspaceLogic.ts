export type AppWorkspaceMode = 'map' | 'split' | 'guide' | 'codex';

export type SplitPaneOrder = 'guide-left' | 'map-left';

export interface SplitRatioPreset {
  id: 'focus-map' | 'balanced' | 'focus-guide';
  label: string;
  ratio: number;
}

export const SPLIT_RATIO_PRESETS: SplitRatioPreset[] = [
  { id: 'focus-map', label: '40 / 60', ratio: 0.4 },
  { id: 'balanced', label: '50 / 50', ratio: 0.5 },
  { id: 'focus-guide', label: '60 / 40', ratio: 0.6 },
];

export const MIN_SPLIT_RATIO = 0.28;
export const MAX_SPLIT_RATIO = 0.72;
export const DEFAULT_SPLIT_RATIO = 0.48;

export function clampSplitRatio(ratio: number): number {
  if (!Number.isFinite(ratio)) return DEFAULT_SPLIT_RATIO;
  return Math.max(MIN_SPLIT_RATIO, Math.min(MAX_SPLIT_RATIO, ratio));
}

export function stepSplitRatioByKey(
  currentRatio: number,
  key: string,
  paneOrder: SplitPaneOrder
): number | null {
  const step = 0.04;
  const dir = paneOrder === 'guide-left' ? 1 : -1;
  if (key === 'ArrowRight') {
    return clampSplitRatio(currentRatio + step * dir);
  }
  if (key === 'ArrowLeft') {
    return clampSplitRatio(currentRatio - step * dir);
  }
  if (key === 'Home') {
    return MIN_SPLIT_RATIO;
  }
  if (key === 'End') {
    return MAX_SPLIT_RATIO;
  }
  return null;
}

export function resolveWorkspaceVisibility(mode: AppWorkspaceMode): {
  showGuidePane: boolean;
  showMapPane: boolean;
  showCodexPane: boolean;
  isSplit: boolean;
} {
  return {
    showGuidePane: mode === 'guide' || mode === 'split',
    showMapPane: mode === 'map' || mode === 'split',
    showCodexPane: mode === 'codex',
    isSplit: mode === 'split',
  };
}

export function computeSplitBasisPercentages(
  guideRatio: number,
  paneOrder: SplitPaneOrder
): {
  guidePercent: number;
  mapPercent: number;
  leftPercent: number;
  rightPercent: number;
} {
  const clamped = clampSplitRatio(guideRatio);
  const guidePercent = Math.round(clamped * 1000) / 10;
  const mapPercent = Math.round((1 - clamped) * 1000) / 10;
  return paneOrder === 'guide-left'
    ? {
        guidePercent,
        mapPercent,
        leftPercent: guidePercent,
        rightPercent: mapPercent,
      }
    : {
        guidePercent,
        mapPercent,
        leftPercent: mapPercent,
        rightPercent: guidePercent,
      };
}
