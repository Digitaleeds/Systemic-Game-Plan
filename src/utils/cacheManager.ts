export interface CacheStatsSnapshot {
  serverTileFiles: number;
  serverPhotoFiles: number;
  serverDataFiles: number;
  serverTileBytes: number;
  serverPhotoBytes: number;
  serverDataBytes: number;
  serverMemoryBytes: number;
  browserCacheEntries: number;
  staleLocalKeys: number;
  totalReclaimableBytes: number;
}

export interface ClearCacheResult {
  freedBytes: number;
  removedServerFiles: number;
  clearedMemoryEntries: number;
  clearedBrowserCacheBuckets: number;
  clearedStaleLocalKeys: number;
  clearedGpuTiles: number;
  clearedGpuMeshes: number;
}

/**
 * Active localStorage keys strictly required by the Leonida map, guides, checklist,
 * saved places, Google profile, and recalibration preferences.
 * Any other obsolete `ifruit-maps-*` keys are treated as purposeless stale cache.
 */
export const ESSENTIAL_LOCAL_STORAGE_KEYS = new Set<string>([
  'ifruit-maps-checklist-v1',
  'ifruit-maps-popout-dock-mode-v1',
  'ifruit-maps-wheel-corner-v1',
  'ifruit-maps-terrain-filters-v2',
  'ifruit-maps-terrain-filters-v3',
  'ifruit-maps-gtadb-tile-style-v1',
  'ifruit-maps-gtadb-tile-style-v2',
  'ifruit-maps-marker-mode-v1',
  'ifruit-maps-chapter-filter-v1',
  'ifruit-maps-chapter-scope-v1',
  'ifruit-maps-hide-found-v1',
  'ifruit-maps-hidden-pois-v1',
  'ifruit-maps-focus-clarity-v1',
  'ifruit-maps-poi-youtube-v1',
  'ifruit-maps-startup-tutorial-v1',
  'ifruit-maps-show-minimap-v1',
  'ifruit-maps-subcategories-v1',
  'ifruit-maps-recalibration-v1',
  'ifruit-maps-google-profile-v1',
  'ifruit-maps-profile-records-v1',
  'ifruit-maps-custom-waypoints-v1',
  'ifruit-maps-theme-v1',
  'ifruit-maps-theme',
  'ifruit-maps-saved-places-fallback-v1',
  'gta-vi-planner-split-ratio-v1',
  'gta-vi-planner-split-order-v1',
  'gta-vi-planner-mission-tracker-v1',
  'gta-vi-planner-local-preset-v1',
  'gta6_leonida_codex_checklist_v1',
  'gta6_leonida_codex_patches_v1',
]);

export function formatBytesCompact(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 KB';
  if (bytes < 1024) return `${Math.round(bytes)} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(kb >= 100 ? 0 : 1)} KB`;
  const mb = kb / 1024;
  return `${mb.toFixed(mb >= 10 ? 1 : 2)} MB`;
}

export function findStaleLocalStorageKeys(storage?: Storage): string[] {
  const store =
    storage ?? (typeof window !== 'undefined' ? window.localStorage : null);
  if (!store) return [];
  const stale: string[] = [];
  try {
    for (let i = 0; i < store.length; i++) {
      const key = store.key(i);
      if (!key) continue;
      if (
        (key.startsWith('ifruit-maps-') ||
          key.startsWith('gtadb-') ||
          key.startsWith('leonida-cache-')) &&
        !ESSENTIAL_LOCAL_STORAGE_KEYS.has(key)
      ) {
        stale.push(key);
      }
    }
  } catch {
    // ignore storage access restrictions
  }
  return stale;
}

export async function fetchCacheStats(): Promise<CacheStatsSnapshot> {
  const staleLocalKeys = findStaleLocalStorageKeys().length;
  let browserCacheEntries = 0;

  if (typeof window !== 'undefined' && 'caches' in window) {
    try {
      const names = await window.caches.keys();
      for (const name of names) {
        const cache = await window.caches.open(name);
        const reqs = await cache.keys();
        browserCacheEntries += reqs.length;
      }
    } catch {
      // ignore Cache API errors
    }
  }

  try {
    const res = await fetch('/api/cache/stats');
    if (res.ok) {
      const data = (await res.json()) as Partial<CacheStatsSnapshot>;
      const serverTileBytes = Number(data.serverTileBytes) || 0;
      const serverPhotoBytes = Number(data.serverPhotoBytes) || 0;
      const serverDataBytes = Number(data.serverDataBytes) || 0;
      const serverMemoryBytes = Number(data.serverMemoryBytes) || 0;
      return {
        serverTileFiles: Number(data.serverTileFiles) || 0,
        serverPhotoFiles: Number(data.serverPhotoFiles) || 0,
        serverDataFiles: Number(data.serverDataFiles) || 0,
        serverTileBytes,
        serverPhotoBytes,
        serverDataBytes,
        serverMemoryBytes,
        browserCacheEntries,
        staleLocalKeys,
        totalReclaimableBytes:
          serverTileBytes + serverPhotoBytes + serverMemoryBytes,
      };
    }
  } catch {
    // fallback to browser-only metrics
  }

  return {
    serverTileFiles: 0,
    serverPhotoFiles: 0,
    serverDataFiles: 0,
    serverTileBytes: 0,
    serverPhotoBytes: 0,
    serverDataBytes: 0,
    serverMemoryBytes: 0,
    browserCacheEntries,
    staleLocalKeys,
    totalReclaimableBytes: 0,
  };
}

export async function clearNonEssentialCaches(options?: {
  onClearGpuCaches?: () => { tiles: number; meshes: number };
}): Promise<ClearCacheResult> {
  let clearedGpuTiles = 0;
  let clearedGpuMeshes = 0;
  if (options?.onClearGpuCaches) {
    try {
      const gpuRes = options.onClearGpuCaches();
      clearedGpuTiles = gpuRes.tiles;
      clearedGpuMeshes = gpuRes.meshes;
    } catch {
      // ignore GPU flush errors
    }
  }

  let clearedBrowserCacheBuckets = 0;
  if (typeof window !== 'undefined' && 'caches' in window) {
    try {
      const names = await window.caches.keys();
      for (const name of names) {
        if (await window.caches.delete(name)) {
          clearedBrowserCacheBuckets++;
        }
      }
    } catch {
      // ignore Cache API errors
    }
  }

  let clearedStaleLocalKeys = 0;
  let localBytes = 0;
  try {
    if (typeof window !== 'undefined') {
      const stale = findStaleLocalStorageKeys(window.localStorage);
      for (const key of stale) {
        const val = window.localStorage.getItem(key) ?? '';
        localBytes += (key.length + val.length) * 2;
        window.localStorage.removeItem(key);
        clearedStaleLocalKeys++;
      }
    }
  } catch {
    // ignore storage errors
  }

  let serverFreedBytes = 0;
  let removedServerFiles = 0;
  let clearedMemoryEntries = 0;

  try {
    const res = await fetch('/api/cache/clear', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ scope: 'non-essential' }),
    });
    if (res.ok) {
      const data = (await res.json()) as {
        freedBytes?: number;
        removedFiles?: number;
        clearedMemoryEntries?: number;
      };
      serverFreedBytes = Number(data.freedBytes) || 0;
      removedServerFiles = Number(data.removedFiles) || 0;
      clearedMemoryEntries = Number(data.clearedMemoryEntries) || 0;
    }
  } catch {
    // ignore network failure
  }

  return {
    freedBytes: serverFreedBytes + localBytes,
    removedServerFiles,
    clearedMemoryEntries,
    clearedBrowserCacheBuckets,
    clearedStaleLocalKeys,
    clearedGpuTiles,
    clearedGpuMeshes,
  };
}
