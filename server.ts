import fs from 'node:fs/promises';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import express from 'express';
import type { Request, Response } from 'express';
import {
  appendChatExchangeForUser,
  clearChatHistoryForUser,
  getChatHistoryForUser,
  getPlannerStateForUser,
  upsertPlannerStateForUser,
} from './src/db/plannerRepo.ts';
import { getOrCreateUser } from './src/db/users.ts';
import {
  type AuthRequest,
  optionalAuth,
  requireAuth,
} from './src/middleware/auth.ts';
import {
  generateGta6TacticalReply,
  type TacticalChatModelMode,
} from './src/server/gta6GeminiService.ts';
import {
  checkWikigtaviCodexUpdates,
  getWikigtaviSourceSummary,
  pullWikigtaviBrief,
} from './src/server/wikigtaviService.ts';
import {
  DEFAULT_PHOTO_DISK_BUDGET,
  DEFAULT_TILE_DISK_BUDGET,
  enforceDiskCacheBudget,
} from './src/server/serverCachePolicy.ts';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const IS_PROD = process.env.NODE_ENV === 'production';

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '512kb' }));

  // --- Live GTADB Proxy Routes (Strict Allowlist + Disk/Memory Cache Fallback) ---

  const GTADB_CACHE_DIR = path.resolve(__dirname, '.data', 'gtadb-cache');
  const GTADB_HEADERS: Record<string, string> = {
    Referer: 'https://leonida.gtadb.org/',
    Origin: 'https://leonida.gtadb.org',
    'User-Agent':
      'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
  };

  const ALLOWED_GTADB_DATA: Record<
    string,
    { contentType: string; maxBytes: number; ttlMs: number }
  > = {
    'search.json': {
      contentType: 'application/json; charset=utf-8',
      maxBytes: 4 * 1024 * 1024,
      ttlMs: 30 * 60 * 1000,
    },
    'sections.json': {
      contentType: 'application/json; charset=utf-8',
      maxBytes: 4 * 1024 * 1024,
      ttlMs: 60 * 60 * 1000,
    },
    'wireframes.json': {
      contentType: 'application/json; charset=utf-8',
      maxBytes: 12 * 1024 * 1024,
      ttlMs: 60 * 60 * 1000,
    },
    'roads.json': {
      contentType: 'application/json; charset=utf-8',
      maxBytes: 16 * 1024 * 1024,
      ttlMs: 60 * 60 * 1000,
    },
    'elevation.bin': {
      contentType: 'application/octet-stream',
      maxBytes: 12 * 1024 * 1024,
      ttlMs: 24 * 60 * 60 * 1000,
    },
  };

  const ALLOWED_TILE_SETS: Record<
    string,
    Record<number, [[number, number], [number, number]]>
  > = {
    day: {
      0: [
        [0, 0],
        [2, 3],
      ],
      1: [
        [1, 1],
        [5, 6],
      ],
      2: [
        [2, 2],
        [10, 12],
      ],
      3: [
        [4, 4],
        [20, 25],
      ],
      4: [
        [8, 8],
        [41, 51],
      ],
      5: [
        [17, 17],
        [83, 103],
      ],
      6: [
        [34, 34],
        [167, 206],
      ],
    },
    'yanis,18': {
      0: [
        [0, 0],
        [3, 3],
      ],
      1: [
        [1, 1],
        [6, 6],
      ],
      2: [
        [2, 2],
        [12, 12],
      ],
      3: [
        [5, 5],
        [25, 24],
      ],
      4: [
        [10, 10],
        [51, 49],
      ],
      5: [
        [21, 21],
        [103, 99],
      ],
    },
    'dupzor,51': {
      0: [
        [0, 0],
        [2, 2],
      ],
      1: [
        [0, 1],
        [4, 5],
      ],
      2: [
        [0, 2],
        [9, 11],
      ],
      3: [
        [0, 4],
        [19, 23],
      ],
      4: [
        [0, 8],
        [38, 47],
      ],
      5: [
        [0, 17],
        [77, 94],
      ],
    },
  };

  interface MemCacheEntry {
    buf: Buffer;
    contentType: string;
    fetchedAt: number;
  }

  const dataMemCache = new Map<string, MemCacheEntry>();
  const dataRefreshCooldowns = new Map<string, number>();
  const DATA_REFRESH_COOLDOWN_MS = 15_000;
  const tileMemCache = new Map<string, MemCacheEntry>();
  const MAX_TILE_MEM_ENTRIES = 240;
  let diskTileWritesSincePrune = 0;
  let diskPhotoWritesSincePrune = 0;

  function setTileMemCache(key: string, entry: MemCacheEntry): void {
    if (tileMemCache.has(key)) {
      tileMemCache.delete(key);
    } else if (tileMemCache.size >= MAX_TILE_MEM_ENTRIES) {
      const oldestKey = tileMemCache.keys().next().value;
      if (oldestKey) tileMemCache.delete(oldestKey);
    }
    tileMemCache.set(key, entry);
  }

  async function fetchUpstreamBuffer(
    url: string,
    maxBytes: number,
    timeoutMs = 15000
  ): Promise<{ buf: Buffer; contentType: string }> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const upstream = await fetch(url, {
        headers: GTADB_HEADERS,
        signal: controller.signal,
      });
      if (!upstream.ok) {
        throw new Error(`Upstream HTTP ${upstream.status}`);
      }
      const arr = await upstream.arrayBuffer();
      if (arr.byteLength > maxBytes) {
        throw new Error('Upstream payload exceeded size limit');
      }
      return {
        buf: Buffer.from(arr),
        contentType:
          upstream.headers.get('content-type') || 'application/octet-stream',
      };
    } finally {
      clearTimeout(timer);
    }
  }

  function resolveSafeCachePath(subPath: string): string {
    const resolved = path.resolve(GTADB_CACHE_DIR, subPath);
    if (!resolved.startsWith(GTADB_CACHE_DIR + path.sep)) {
      throw new Error('Invalid cache path');
    }
    return resolved;
  }

  app.get('/api/gtadb/data/:asset', async (req: Request, res: Response) => {
    const asset = String(req.params.asset || '');
    const spec = Object.prototype.hasOwnProperty.call(ALLOWED_GTADB_DATA, asset)
      ? ALLOWED_GTADB_DATA[asset]
      : undefined;
    if (!spec) {
      res.status(400).json({ error: 'Unsupported GTADB dataset requested.' });
      return;
    }

    const now = Date.now();
    const wantsRefresh =
      req.query.refresh === '1' || req.query.refresh === 'true';
    const lastCooldownAt = dataRefreshCooldowns.get(asset) ?? 0;
    const bypassCache =
      wantsRefresh && now - lastCooldownAt >= DATA_REFRESH_COOLDOWN_MS;

    const memHit = dataMemCache.get(asset);
    if (!bypassCache && memHit && now - memHit.fetchedAt < spec.ttlMs) {
      res.setHeader('Content-Type', spec.contentType);
      res.setHeader(
        'Cache-Control',
        wantsRefresh ? 'no-store' : 'public, max-age=1800'
      );
      res.setHeader('X-GTADB-Source', 'memory-cache');
      res.setHeader(
        'X-GTADB-Synced-At',
        new Date(memHit.fetchedAt).toISOString()
      );
      res.send(memHit.buf);
      return;
    }

    const diskPath = resolveSafeCachePath(path.join('data', asset));

    // Check fresh disk cache before hitting upstream
    if (!bypassCache) {
      try {
        const stat = await fs.stat(diskPath);
        if (now - stat.mtimeMs < spec.ttlMs) {
          const buf = await fs.readFile(diskPath);
          dataMemCache.set(asset, {
            buf,
            contentType: spec.contentType,
            fetchedAt: stat.mtimeMs,
          });
          res.setHeader('Content-Type', spec.contentType);
          res.setHeader(
            'Cache-Control',
            wantsRefresh ? 'no-store' : 'public, max-age=1800'
          );
          res.setHeader('X-GTADB-Source', 'disk-cache');
          res.setHeader(
            'X-GTADB-Synced-At',
            new Date(stat.mtimeMs).toISOString()
          );
          res.send(buf);
          return;
        }
      } catch {
        // Cache miss on disk
      }
    }

    // Fetch live from leonida.gtadb.org/data/:asset
    if (wantsRefresh) {
      dataRefreshCooldowns.set(asset, now);
    }
    try {
      const upstreamUrl = `https://leonida.gtadb.org/data/${asset}`;
      const { buf } = await fetchUpstreamBuffer(upstreamUrl, spec.maxBytes, 20000);
      dataMemCache.set(asset, {
        buf,
        contentType: spec.contentType,
        fetchedAt: now,
      });
      void fs
        .mkdir(path.dirname(diskPath), { recursive: true })
        .then(() => fs.writeFile(diskPath, buf))
        .catch(() => {});

      res.setHeader('Content-Type', spec.contentType);
      res.setHeader(
        'Cache-Control',
        wantsRefresh ? 'no-store' : 'public, max-age=1800'
      );
      res.setHeader('X-GTADB-Source', 'live');
      res.setHeader('X-GTADB-Synced-At', new Date(now).toISOString());
      res.send(buf);
    } catch {
      // Graceful stale fallback (memory first, then disk)
      if (memHit) {
        res.setHeader('Content-Type', spec.contentType);
        res.setHeader('X-GTADB-Source', 'stale-memory-fallback');
        res.setHeader(
          'X-GTADB-Synced-At',
          new Date(memHit.fetchedAt).toISOString()
        );
        res.send(memHit.buf);
        return;
      }
      try {
        const stat = await fs.stat(diskPath).catch(() => null);
        const staleBuf = await fs.readFile(diskPath);
        const syncedMs = stat?.mtimeMs ?? now;
        dataMemCache.set(asset, {
          buf: staleBuf,
          contentType: spec.contentType,
          fetchedAt: now - spec.ttlMs + 60_000,
        });
        res.setHeader('Content-Type', spec.contentType);
        res.setHeader('X-GTADB-Source', 'stale-disk-fallback');
        res.setHeader('X-GTADB-Synced-At', new Date(syncedMs).toISOString());
        res.send(staleBuf);
      } catch {
        res.status(502).json({
          error: `Unable to fetch GTADB dataset (${asset}) and no local cache is available yet.`,
        });
      }
    }
  });

  app.get(
    '/api/gtadb/tiles/:tileSet/:z/:y/:x',
    async (req: Request, res: Response) => {
      const tileSet = String(req.params.tileSet || '');
      const ranges = Object.prototype.hasOwnProperty.call(
        ALLOWED_TILE_SETS,
        tileSet
      )
        ? ALLOWED_TILE_SETS[tileSet]
        : undefined;
      if (!ranges) {
        res.status(400).json({ error: 'Invalid tile style.' });
        return;
      }

      const z = Number.parseInt(String(req.params.z || ''), 10);
      const y = Number.parseInt(String(req.params.y || ''), 10);
      const x = Number.parseInt(String(req.params.x || ''), 10);

      if (
        !Number.isInteger(z) ||
        !Number.isInteger(y) ||
        !Number.isInteger(x) ||
        z < 0 ||
        z > 6 ||
        x < 0 ||
        y < 0 ||
        x > 256 ||
        y > 256
      ) {
        res.status(400).json({ error: 'Invalid tile coordinates.' });
        return;
      }

      const range = ranges[z];
      if (
        !range ||
        x < range[0][0] ||
        x > range[1][0] ||
        y < range[0][1] ||
        y > range[1][1]
      ) {
        res.status(204).end();
        return;
      }

      const safeSetSlug = tileSet.replace(',', '_');
      const key = `${safeSetSlug}/${z}/${y}_${x}`;
      const memHit = tileMemCache.get(key);
      if (memHit) {
        res.setHeader('Content-Type', 'image/jpeg');
        res.setHeader('Cache-Control', 'public, max-age=86400');
        res.send(memHit.buf);
        return;
      }

      const diskPath = resolveSafeCachePath(
        path.join('tiles', safeSetSlug, String(z), `${y}_${x}.jpg`)
      );
      try {
        const diskBuf = await fs.readFile(diskPath);
        setTileMemCache(key, {
          buf: diskBuf,
          contentType: 'image/jpeg',
          fetchedAt: Date.now(),
        });
        res.setHeader('Content-Type', 'image/jpeg');
        res.setHeader('Cache-Control', 'public, max-age=86400');
        res.send(diskBuf);
        return;
      } catch {
        // Not cached on disk yet
      }

      try {
        const upstreamUrl = `https://maps.gtadb.org/tiles/6/${tileSet}/${z}/${z},${y},${x}.jpg`;
        const { buf } = await fetchUpstreamBuffer(upstreamUrl, 2 * 1024 * 1024, 10000);
        setTileMemCache(key, {
          buf,
          contentType: 'image/jpeg',
          fetchedAt: Date.now(),
        });
        void fs
          .mkdir(path.dirname(diskPath), { recursive: true })
          .then(() => fs.writeFile(diskPath, buf))
          .then(() => {
            diskTileWritesSincePrune++;
            if (diskTileWritesSincePrune >= 24) {
              diskTileWritesSincePrune = 0;
              return enforceDiskCacheBudget(
                path.join(GTADB_CACHE_DIR, 'tiles'),
                DEFAULT_TILE_DISK_BUDGET
              );
            }
            return undefined;
          })
          .catch(() => {});

        res.setHeader('Content-Type', 'image/jpeg');
        res.setHeader('Cache-Control', 'public, max-age=86400');
        res.send(buf);
      } catch {
        res.status(204).end();
      }
    }
  );

  app.get('/api/gtadb/photo/:id/:kind', async (req: Request, res: Response) => {
    const id = String(req.params.id || '');
    const kind = String(req.params.kind || '');
    if (!/^[A-Za-z0-9_-]{1,32}$/.test(id) || kind !== 'ig') {
      res.status(400).json({ error: 'Invalid landmark photo request.' });
      return;
    }

    const diskPath = resolveSafeCachePath(
      path.join('photos', `${id}_${kind}.jpg`)
    );
    try {
      const diskBuf = await fs.readFile(diskPath);
      res.setHeader('Content-Type', 'image/jpeg');
      res.setHeader('Cache-Control', 'public, max-age=86400');
      res.send(diskBuf);
      return;
    } catch {
      // Fetch live
    }

    try {
      const upstreamUrl = `https://map.gtadb.org/photos/6/${id},${kind}.jpg`;
      const { buf } = await fetchUpstreamBuffer(upstreamUrl, 4 * 1024 * 1024, 10000);
      void fs
        .mkdir(path.dirname(diskPath), { recursive: true })
        .then(() => fs.writeFile(diskPath, buf))
        .then(() => {
          diskPhotoWritesSincePrune++;
          if (diskPhotoWritesSincePrune >= 12) {
            diskPhotoWritesSincePrune = 0;
            return enforceDiskCacheBudget(
              path.join(GTADB_CACHE_DIR, 'photos'),
              DEFAULT_PHOTO_DISK_BUDGET
            );
          }
          return undefined;
        })
        .catch(() => {});

      res.setHeader('Content-Type', 'image/jpeg');
      res.setHeader('Cache-Control', 'public, max-age=86400');
      res.send(buf);
    } catch {
      res.status(404).end();
    }
  });

  // --- Safe Cache Inspection & Free-Up Endpoints ---
  async function measureDirRecursive(
    dirPath: string
  ): Promise<{ files: number; bytes: number }> {
    let files = 0;
    let bytes = 0;
    try {
      const entries = await fs.readdir(dirPath, { withFileTypes: true });
      for (const entry of entries) {
        const full = path.join(dirPath, entry.name);
        if (entry.isDirectory()) {
          const sub = await measureDirRecursive(full);
          files += sub.files;
          bytes += sub.bytes;
        } else if (entry.isFile()) {
          const st = await fs.stat(full).catch(() => null);
          if (st) {
            files++;
            bytes += st.size;
          }
        }
      }
    } catch {
      // Directory doesn't exist yet
    }
    return { files, bytes };
  }

  async function purgeDirContents(
    dirPath: string
  ): Promise<{ removedFiles: number; freedBytes: number }> {
    const stats = await measureDirRecursive(dirPath);
    try {
      await fs.rm(dirPath, { recursive: true, force: true });
    } catch {
      // ignore missing directory
    }
    return { removedFiles: stats.files, freedBytes: stats.bytes };
  }

  app.get('/api/cache/stats', async (_req: Request, res: Response) => {
    const [tiles, photos, data] = await Promise.all([
      measureDirRecursive(path.join(GTADB_CACHE_DIR, 'tiles')),
      measureDirRecursive(path.join(GTADB_CACHE_DIR, 'photos')),
      measureDirRecursive(path.join(GTADB_CACHE_DIR, 'data')),
    ]);

    let serverMemoryBytes = 0;
    for (const entry of tileMemCache.values()) {
      serverMemoryBytes += entry.buf.byteLength;
    }
    for (const entry of dataMemCache.values()) {
      serverMemoryBytes += entry.buf.byteLength;
    }

    res.json({
      serverTileFiles: tiles.files,
      serverPhotoFiles: photos.files,
      serverDataFiles: data.files,
      serverTileBytes: tiles.bytes,
      serverPhotoBytes: photos.bytes,
      serverDataBytes: data.bytes,
      serverMemoryBytes,
    });
  });

  app.post('/api/cache/clear', async (_req: Request, res: Response) => {
    let memBytes = 0;
    let clearedMemoryEntries = 0;

    for (const entry of tileMemCache.values()) {
      memBytes += entry.buf.byteLength;
      clearedMemoryEntries++;
    }
    tileMemCache.clear();

    for (const entry of dataMemCache.values()) {
      memBytes += entry.buf.byteLength;
      clearedMemoryEntries++;
    }
    dataMemCache.clear();

    // Remove transient tile & photo disk caches (re-fetched on demand) while preserving core map datasets in data/
    const [tilesPurged, photosPurged] = await Promise.all([
      purgeDirContents(path.join(GTADB_CACHE_DIR, 'tiles')),
      purgeDirContents(path.join(GTADB_CACHE_DIR, 'photos')),
    ]);

    // Also remove any stray unrecognized files inside GTADB_CACHE_DIR or data/ that are not core map datasets
    let strayRemoved = 0;
    let strayBytes = 0;
    try {
      const dataDir = path.join(GTADB_CACHE_DIR, 'data');
      const dataEntries = await fs.readdir(dataDir, { withFileTypes: true });
      for (const entry of dataEntries) {
        if (!Object.prototype.hasOwnProperty.call(ALLOWED_GTADB_DATA, entry.name)) {
          const full = path.join(dataDir, entry.name);
          const st = await fs.stat(full).catch(() => null);
          if (st) strayBytes += st.size;
          await fs.rm(full, { recursive: true, force: true }).catch(() => {});
          strayRemoved++;
        }
      }
    } catch {
      // ignore if data dir doesn't exist
    }

    res.json({
      freedBytes:
        memBytes +
        tilesPurged.freedBytes +
        photosPurged.freedBytes +
        strayBytes,
      removedFiles:
        tilesPurged.removedFiles + photosPurged.removedFiles + strayRemoved,
      clearedMemoryEntries,
    });
  });

  // --- Authenticated Cloud SQL Planner Persistence ---

  app.get(
    '/api/planner/state',
    requireAuth,
    async (req: AuthRequest, res: Response) => {
      try {
        const uid = req.user?.uid;
        const email = req.user?.email || `${uid}@firebase.local`;
        if (!uid) {
          res.status(401).json({ error: 'Unauthorized: Missing user identity' });
          return;
        }
        const userRecord = await getOrCreateUser(
          uid,
          email,
          typeof req.user?.name === 'string' ? req.user.name : null
        );
        const state = await getPlannerStateForUser(userRecord.id);
        res.json({
          user: {
            uid: userRecord.uid,
            email: userRecord.email,
            role: userRecord.role,
          },
          state,
        });
      } catch (error) {
        console.error('Failed to fetch planner state:', error);
        res.status(500).json({
          error:
            error instanceof Error
              ? error.message
              : 'Unable to load saved planner state.',
        });
      }
    }
  );

  app.put(
    '/api/planner/state',
    requireAuth,
    async (req: AuthRequest, res: Response) => {
      try {
        const uid = req.user?.uid;
        const email = req.user?.email || `${uid}@firebase.local`;
        if (!uid) {
          res.status(401).json({ error: 'Unauthorized: Missing user identity' });
          return;
        }

        const body = req.body as Record<string, unknown> | undefined;
        const checklistProgressJson =
          typeof body?.checklistProgressJson === 'string'
            ? body.checklistProgressJson
            : '';
        const missionProgressJson =
          typeof body?.missionProgressJson === 'string'
            ? body.missionProgressJson
            : '';
        const preferencesJson =
          typeof body?.preferencesJson === 'string' ? body.preferencesJson : '';
        const customWaypointsJson =
          typeof body?.customWaypointsJson === 'string'
            ? body.customWaypointsJson
            : '[]';

        if (
          !checklistProgressJson ||
          !missionProgressJson ||
          !preferencesJson
        ) {
          res.status(400).json({ error: 'Invalid planner state payload.' });
          return;
        }

        const userRecord = await getOrCreateUser(
          uid,
          email,
          typeof req.user?.name === 'string' ? req.user.name : null
        );
        const saved = await upsertPlannerStateForUser(userRecord.id, {
          checklistProgressJson,
          missionProgressJson,
          preferencesJson,
          customWaypointsJson,
        });
        res.json({ ok: true, updatedAt: saved.updatedAt });
      } catch (error) {
        console.error('Failed to persist planner state:', error);
        res.status(500).json({
          error:
            error instanceof Error
              ? error.message
              : 'Unable to save planner progress right now.',
        });
      }
    }
  );

  // --- GTA-VI Planner Tactical Gemini Assistant (Strictly Scoped + Search Grounding) ---

  app.get(
    '/api/chat/history',
    requireAuth,
    async (req: AuthRequest, res: Response) => {
      try {
        const uid = req.user?.uid;
        const email = req.user?.email || `${uid}@firebase.local`;
        if (!uid) {
          res.status(401).json({ error: 'Unauthorized: Missing user identity' });
          return;
        }
        const userRecord = await getOrCreateUser(
          uid,
          email,
          typeof req.user?.name === 'string' ? req.user.name : null
        );
        const history = await getChatHistoryForUser(userRecord.id);
        res.json(history);
      } catch (error) {
        console.error('Failed to load chat history:', error);
        res.status(500).json({
          error:
            error instanceof Error
              ? error.message
              : 'Unable to load assistant history.',
        });
      }
    }
  );

  app.delete(
    '/api/chat/history',
    requireAuth,
    async (req: AuthRequest, res: Response) => {
      try {
        const uid = req.user?.uid;
        const email = req.user?.email || `${uid}@firebase.local`;
        if (!uid) {
          res.status(401).json({ error: 'Unauthorized: Missing user identity' });
          return;
        }
        const userRecord = await getOrCreateUser(
          uid,
          email,
          typeof req.user?.name === 'string' ? req.user.name : null
        );
        await clearChatHistoryForUser(userRecord.id);
        res.json({ ok: true });
      } catch (error) {
        console.error('Failed to clear chat history:', error);
        res.status(500).json({
          error:
            error instanceof Error
              ? error.message
              : 'Unable to clear assistant history.',
        });
      }
    }
  );

  app.post(
    '/api/chat',
    optionalAuth,
    async (req: AuthRequest, res: Response) => {
      try {
        const body = req.body as Record<string, unknown> | undefined;
        const message =
          typeof body?.message === 'string' ? body.message.trim() : '';
        if (!message) {
          res.status(400).json({ error: 'Message text is required.' });
          return;
        }
        if (message.length > 4000) {
          res
            .status(400)
            .json({ error: 'Message is too long (max 4,000 characters).' });
          return;
        }

        const rawMode = body?.modelMode;
        const modelMode: TacticalChatModelMode =
          rawMode === 'flash-lite' ? 'flash-lite' : 'hydrogen';
        const useSearchGrounding = body?.useSearchGrounding !== false;

        const rawHistory = Array.isArray(body?.history) ? body.history : [];
        const history = rawHistory
          .filter(
            (item): item is { role: 'user' | 'model'; text: string } =>
              Boolean(
                item &&
                  typeof item === 'object' &&
                  ((item as { role?: unknown }).role === 'user' ||
                    (item as { role?: unknown }).role === 'model') &&
                  typeof (item as { text?: unknown }).text === 'string'
              )
          )
          .slice(-14);

        const appContext =
          body?.appContext && typeof body.appContext === 'object'
            ? (body.appContext as Record<string, unknown>)
            : undefined;

        const reply = await generateGta6TacticalReply({
          message,
          history,
          modelMode,
          useSearchGrounding,
          appContext: appContext
            ? {
                workspaceMode:
                  appContext.workspaceMode === 'split' ||
                  appContext.workspaceMode === 'guide' ||
                  appContext.workspaceMode === 'codex'
                    ? appContext.workspaceMode
                    : 'map',
                activeChapter:
                  typeof appContext.activeChapter === 'number' ||
                  typeof appContext.activeChapter === 'string'
                    ? appContext.activeChapter
                    : 'all',
                selectedLocationLabel:
                  typeof appContext.selectedLocationLabel === 'string'
                    ? appContext.selectedLocationLabel
                    : null,
                selectedDistrict:
                  typeof appContext.selectedDistrict === 'string'
                    ? appContext.selectedDistrict
                    : null,
                activeMissionTitle:
                  typeof appContext.activeMissionTitle === 'string'
                    ? appContext.activeMissionTitle
                    : null,
              }
            : undefined,
        });

        let persisted = false;
        if (req.user?.uid) {
          try {
            const email = req.user.email || `${req.user.uid}@firebase.local`;
            const userRecord = await getOrCreateUser(
              req.user.uid,
              email,
              typeof req.user.name === 'string' ? req.user.name : null
            );
            await appendChatExchangeForUser({
              userId: userRecord.id,
              modelMode,
              userText: message,
              modelText: reply.text,
              sources: reply.sources,
              redirectedOffTopic: reply.redirectedOffTopic,
            });
            persisted = true;
          } catch (persistErr) {
            console.error('Non-fatal chat persistence error:', persistErr);
          }
        }

        res.json({
          ...reply,
          persisted,
        });
      } catch (error) {
        console.error('Tactical assistant error:', error);
        res.status(500).json({
          error:
            error instanceof Error
              ? error.message
              : 'Unable to generate tactical briefing right now.',
        });
      }
    }
  );

  // --- WikiGTAVI (www.wikigtavi.com) Primary Open-Source Sync & Grounded Briefs ---

  app.get('/api/wikigtavi/source', async (req: Request, res: Response) => {
    try {
      const forceRefresh = req.query.refresh === '1';
      const summary = await getWikigtaviSourceSummary(forceRefresh);
      res.setHeader('Cache-Control', 'public, max-age=120');
      res.json(summary);
    } catch (error) {
      res.status(500).json({
        error:
          error instanceof Error
            ? error.message
            : 'Unable to query WikiGTAVI open-source status.',
      });
    }
  });

  app.post('/api/wikigtavi/brief', async (req: Request, res: Response) => {
    try {
      const body = req.body as Record<string, unknown> | undefined;
      const query =
        typeof body?.query === 'string' ? body.query.trim() : '';
      if (query.length > 240) {
        res.status(400).json({ error: 'Query is too long (max 240 characters).' });
        return;
      }
      const kind: 'guide' | 'location' =
        body?.kind === 'location' ? 'location' : 'guide';
      const region =
        typeof body?.region === 'string' ? body.region.trim().slice(0, 80) : undefined;

      const brief = await pullWikigtaviBrief({ query, kind, region });
      res.json(brief);
    } catch (error) {
      res.status(500).json({
        error:
          error instanceof Error
            ? error.message
            : 'Unable to pull WikiGTAVI briefing right now.',
      });
    }
  });

  app.post(
    '/api/wikigtavi/codex-updates',
    async (req: Request, res: Response) => {
      try {
        const body = req.body as Record<string, unknown> | undefined;
        const rawCategory =
          typeof body?.category === 'string' ? body.category.trim() : 'all';
        const allowedCategories = new Set([
          'all',
          'characters',
          'locations',
          'gangs',
          'wildlife',
          'weapons',
          'equipment',
          'vehicles',
          'properties',
          'missions',
          'activities',
          'businesses',
          'radio',
        ]);
        const category = (
          allowedCategories.has(rawCategory) ? rawCategory : 'all'
        ) as Parameters<typeof checkWikigtaviCodexUpdates>[0]['category'];

        const baselineVersion =
          typeof body?.baselineVersion === 'string'
            ? body.baselineVersion.slice(0, 64)
            : '2026.12.12';
        const rawSamples = Array.isArray(body?.sampleTargets)
          ? body.sampleTargets
          : [];
        const sampleTargets = rawSamples
          .filter(
            (s): s is Record<string, unknown> =>
              Boolean(s && typeof s === 'object')
          )
          .slice(0, 15)
          .map((s) => ({
            id: String(s.id ?? '').slice(0, 80),
            name: String(s.name ?? '').slice(0, 120),
            category: (allowedCategories.has(String(s.category ?? '')) &&
            s.category !== 'all'
              ? String(s.category)
              : 'characters') as Exclude<typeof category, 'all'>,
            subtitle: String(s.subtitle ?? '').slice(0, 160),
            summary: String(s.summary ?? '').slice(0, 260),
          }))
          .filter((s) => s.id && s.name);

        const result = await checkWikigtaviCodexUpdates({
          category,
          baselineVersion,
          sampleTargets,
        });
        res.json(result);
      } catch (error) {
        res.status(500).json({
          error:
            error instanceof Error
              ? error.message
              : 'Unable to check www.wikigtavi.com updates right now.',
        });
      }
    }
  );

  // --- Frontend Serving (Vite Dev Middleware or Static Prod Build) ---

  const httpServer = http.createServer(app);

  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const hmrDisabled = process.env.DISABLE_HMR === 'true';
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        allowedHosts: true,
        ws: { server: httpServer },
        hmr: hmrDisabled ? false : { server: httpServer },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`GTA-VI Planner server listening on http://0.0.0.0:${PORT}`);
  });
}

void startServer();
