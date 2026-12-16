import type { LegendOverrideMode } from '../types/map';

export type ViewPerspectiveMode = '2d' | '3d' | 'skyline';

export interface CameraPerspectivePreset {
  id: ViewPerspectiveMode;
  label: string;
  targetTilt: number;
  description: string;
}

export const MAX_CAMERA_TILT_DEG = 65;
export const DEFAULT_3D_TILT_DEG = 45;
export const SKYLINE_3D_TILT_DEG = 58;

export const CAMERA_PERSPECTIVE_PRESETS: readonly CameraPerspectivePreset[] = [
  {
    id: '2d',
    label: '2D View',
    targetTilt: 0,
    description: 'Flat overhead 2D cartographic map',
  },
  {
    id: '3d',
    label: '3D View',
    targetTilt: DEFAULT_3D_TILT_DEG,
    description: 'Tilted 3D terrain & building perspective',
  },
  {
    id: 'skyline',
    label: '3D Skyline',
    targetTilt: SKYLINE_3D_TILT_DEG,
    description: 'Downtown Vice City 3D building towers',
  },
];

export const TILT_QUICK_ANGLES: readonly number[] = [0, 25, 45, 60];

export const ROTATION_STEP_PRESETS: readonly {
  delta: number;
  label: string;
}[] = [
  { delta: -45, label: '-45°' },
  { delta: -15, label: '-15°' },
  { delta: 15, label: '+15°' },
  { delta: 45, label: '+45°' },
];

export function clampTiltDeg(tilt: number): number {
  if (!Number.isFinite(tilt)) return 0;
  return Math.round(Math.max(0, Math.min(MAX_CAMERA_TILT_DEG, tilt)));
}

export function normalizeHeadingDeg(heading: number): number {
  if (!Number.isFinite(heading)) return 0;
  const wrapped = ((Math.round(heading) % 360) + 360) % 360;
  return wrapped === 360 ? 0 : wrapped;
}

export function rotateHeadingBy(heading: number, deltaDeg: number): number {
  const safeHeading = Number.isFinite(heading) ? heading : 0;
  const safeDelta = Number.isFinite(deltaDeg) ? deltaDeg : 0;
  return normalizeHeadingDeg(safeHeading + safeDelta);
}

const CARDINAL_LABELS = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'] as const;

export function formatCardinalDirection(heading: number): string {
  const normalized = normalizeHeadingDeg(heading);
  const index = Math.round(normalized / 45) % 8;
  return CARDINAL_LABELS[index] ?? 'N';
}

export function resolveViewPerspectiveMode(tilt: number): ViewPerspectiveMode {
  const safeTilt = clampTiltDeg(tilt);
  if (safeTilt <= 2) return '2d';
  if (safeTilt >= 54) return 'skyline';
  return '3d';
}

export interface BuildingModelControlState {
  is3DBuildingsEnabled: boolean;
  isMutedByLegend: boolean;
  isHiddenByZoomOut: boolean;
  statusSummary: string;
}

export function resolveBuildingModelControlState(options: {
  show3DWireframes: boolean;
  effectiveBuildingsVisible: boolean;
  legendBuildingsOverride: LegendOverrideMode | undefined;
  zoom: number;
}): BuildingModelControlState {
  const {
    show3DWireframes,
    effectiveBuildingsVisible,
    legendBuildingsOverride,
    zoom,
  } = options;

  const isMutedByLegend = legendBuildingsOverride === 'off';
  const isHiddenByZoomOut =
    show3DWireframes &&
    !effectiveBuildingsVisible &&
    !isMutedByLegend &&
    zoom < 13.8;

  let statusSummary = 'Off';
  if (effectiveBuildingsVisible) {
    statusSummary =
      legendBuildingsOverride === 'on' && zoom < 13.8 ? 'Pinned On' : 'Active';
  } else if (isMutedByLegend) {
    statusSummary = 'Muted in Legend';
  } else if (isHiddenByZoomOut) {
    statusSummary = 'Zoom in (z13.8+) or click to pin';
  }

  return {
    is3DBuildingsEnabled: effectiveBuildingsVisible,
    isMutedByLegend,
    isHiddenByZoomOut,
    statusSummary,
  };
}

export function computeNextBuildingModelState(
  currentlyVisible: boolean,
  currentZoom: number
): {
  nextShow3DWireframes: boolean;
  nextBuildingsOverride: LegendOverrideMode | undefined;
} {
  if (!currentlyVisible) {
    const safeZoom = Number.isFinite(currentZoom) ? currentZoom : 14.6;
    return {
      nextShow3DWireframes: true,
      nextBuildingsOverride: safeZoom < 13.8 ? 'on' : undefined,
    };
  }
  return {
    nextShow3DWireframes: false,
    nextBuildingsOverride: undefined,
  };
}
