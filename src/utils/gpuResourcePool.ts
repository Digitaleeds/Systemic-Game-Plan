export interface AdaptiveRenderInput {
  nativeDpr: number;
  isSoftwareGl: boolean;
  isInteracting: boolean;
  tiltDeg: number;
  powerSaver: boolean;
  isMapVisible: boolean;
  isTabHidden: boolean;
}

export interface AdaptiveRenderProfile {
  targetDpr: number;
  shadowsEnabled: boolean;
  shadowMapSize: 512 | 1024;
  maxAnisotropy: number;
  maxTileCache: number;
  maxTileMeshes: number;
  maxPooledSlots: number;
  shouldReleaseIdle: boolean;
}

export interface GpuTelemetrySnapshot {
  backend: 'webgl2' | 'software-webgl' | 'unavailable';
  dpr: number;
  shadowsEnabled: boolean;
  shadowMapSize: number;
  activeTileTextures: number;
  activeTileMeshes: number;
  pooledMeshSlots: number;
  illustratedTexResident: boolean;
  powerSaverMode: boolean;
  idleTrimCount: number;
  estimatedVramMb: number;
  fpsEstimate: number;
  sampledAt: string;
}

/**
 * Computes an adaptive WebGL render budget that prevents thermal/VRAM bottlenecks
 * during rapid pan/zoom gestures, 2D top-down views, or power-saver mode.
 */
export function computeAdaptiveRenderProfile(
  input: AdaptiveRenderInput
): AdaptiveRenderProfile {
  const safeDpr = Number.isFinite(input.nativeDpr) && input.nativeDpr > 0
    ? input.nativeDpr
    : 1;

  if (input.isSoftwareGl) {
    return {
      targetDpr: 1.0,
      shadowsEnabled: false,
      shadowMapSize: 512,
      maxAnisotropy: 1,
      maxTileCache: 72,
      maxTileMeshes: 72,
      maxPooledSlots: 16,
      shouldReleaseIdle: !input.isMapVisible || input.isTabHidden,
    };
  }

  if (input.powerSaver) {
    return {
      targetDpr: 1.0,
      shadowsEnabled: false,
      shadowMapSize: 512,
      maxAnisotropy: 2,
      maxTileCache: 96,
      maxTileMeshes: 96,
      maxPooledSlots: 20,
      shouldReleaseIdle: !input.isMapVisible || input.isTabHidden,
    };
  }

  // Step down DPR smoothly while dragging/gliding to keep frame pacing snappy,
  // then sharpen cleanly up to 1.75x when settled.
  const settledCap = Math.min(1.75, safeDpr);
  const targetDpr = input.isInteracting
    ? Math.min(1.25, safeDpr)
    : settledCap;

  // Overhead 2D view (tilt <= 2 deg) has no visible extruded shadows; skip shadow pass.
  const shadowsEnabled = input.tiltDeg > 2;

  return {
    targetDpr: Number(targetDpr.toFixed(2)),
    shadowsEnabled,
    shadowMapSize: 1024,
    maxAnisotropy: 4,
    maxTileCache: 160,
    maxTileMeshes: 168,
    maxPooledSlots: 32,
    shouldReleaseIdle: !input.isMapVisible || input.isTabHidden,
  };
}

export interface EvictableLruItem {
  key: string;
  lastUsed: number;
  isCurrentStyle: boolean;
}

/**
 * Selects cache entries to evict, prioritizing off-style entries before active LRU entries.
 */
export function selectEvictableCacheKeys<T extends EvictableLruItem>(
  items: T[],
  maxEntries: number
): string[] {
  if (items.length <= maxEntries) return [];
  const excess = items.length - maxEntries;
  const prioritized = [...items].sort((a, b) => {
    if (a.isCurrentStyle !== b.isCurrentStyle) {
      return a.isCurrentStyle ? 1 : -1;
    }
    return a.lastUsed - b.lastUsed;
  });
  return prioritized.slice(0, excess).map((item) => item.key);
}

/**
 * Computes conservative VRAM footprint estimate (MB) from resident GPU resources.
 */
export function estimateGpuVramMb(params: {
  tileTextures: number;
  tileMeshes: number;
  illustratedLoaded: boolean;
  shadowMapSize: number;
  shadowsEnabled: boolean;
  viewportWidth: number;
  viewportHeight: number;
  dpr: number;
}): number {
  const fbPixels =
    Math.max(1, params.viewportWidth * params.dpr) *
    Math.max(1, params.viewportHeight * params.dpr);
  const framebufferMb = (fbPixels * 8) / (1024 * 1024); // color + depth/MSAA approx
  const shadowMb = params.shadowsEnabled
    ? (params.shadowMapSize * params.shadowMapSize * 4) / (1024 * 1024)
    : 0;
  // Mipmapped 256x256 RGBA tile texture ~ 0.35 MB; 1716x2326 illustrated ~ 21 MB mipmapped
  const tilesMb = params.tileTextures * 0.35;
  const illustratedMb = params.illustratedLoaded ? 21 : 0;
  const meshMb = params.tileMeshes * 0.04;
  return Number(
    (framebufferMb + shadowMb + tilesMb + illustratedMb + meshMb).toFixed(1)
  );
}
