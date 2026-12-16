import fs from 'node:fs/promises';
import path from 'node:path';

export interface CachedFileRecord {
  filePath: string;
  bytes: number;
  mtimeMs: number;
}

export interface CachePruneBudget {
  maxFiles: number;
  maxBytes: number;
}

export const DEFAULT_TILE_DISK_BUDGET: CachePruneBudget = {
  maxFiles: 220,
  maxBytes: 10 * 1024 * 1024, // 10 MB cap for transient disk tile cache
};

export const DEFAULT_PHOTO_DISK_BUDGET: CachePruneBudget = {
  maxFiles: 80,
  maxBytes: 6 * 1024 * 1024, // 6 MB cap for transient photo cache
};

/**
 * Pure LRU selector returning the oldest files to evict so both file count
 * and total byte footprint stay strictly inside `budget`.
 */
export function selectDiskCacheEvictions(
  files: CachedFileRecord[],
  budget: CachePruneBudget
): CachedFileRecord[] {
  if (files.length === 0) return [];
  let totalFiles = files.length;
  let totalBytes = files.reduce((sum, f) => sum + Math.max(0, f.bytes), 0);

  if (totalFiles <= budget.maxFiles && totalBytes <= budget.maxBytes) {
    return [];
  }

  const oldestFirst = [...files].sort((a, b) => a.mtimeMs - b.mtimeMs);
  const evict: CachedFileRecord[] = [];

  for (const item of oldestFirst) {
    if (totalFiles <= budget.maxFiles && totalBytes <= budget.maxBytes) {
      break;
    }
    evict.push(item);
    totalFiles -= 1;
    totalBytes -= Math.max(0, item.bytes);
  }

  return evict;
}

async function collectFilesRecursive(
  dirPath: string,
  out: CachedFileRecord[]
): Promise<void> {
  let entries;
  try {
    entries = await fs.readdir(dirPath, { withFileTypes: true });
  } catch {
    return;
  }
  for (const entry of entries) {
    const full = path.join(dirPath, entry.name);
    if (entry.isDirectory()) {
      await collectFilesRecursive(full, out);
    } else if (entry.isFile()) {
      const st = await fs.stat(full).catch(() => null);
      if (st) {
        out.push({
          filePath: full,
          bytes: st.size,
          mtimeMs: st.mtimeMs,
        });
      }
    }
  }
}

export async function enforceDiskCacheBudget(
  dirPath: string,
  budget: CachePruneBudget
): Promise<{ removedFiles: number; freedBytes: number }> {
  const files: CachedFileRecord[] = [];
  await collectFilesRecursive(dirPath, files);
  const toEvict = selectDiskCacheEvictions(files, budget);
  let removedFiles = 0;
  let freedBytes = 0;

  for (const item of toEvict) {
    try {
      await fs.unlink(item.filePath);
      removedFiles++;
      freedBytes += item.bytes;
    } catch {
      // ignore concurrent unlink
    }
  }

  return { removedFiles, freedBytes };
}
