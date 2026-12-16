import type { SavedPlaceSnapshot } from '../types/map';

const DB_NAME = 'ifruit-maps-saved-places-db';
const DB_VERSION = 1;
const STORE_NAME = 'snapshots';
const LOCAL_INDEX_KEY = 'ifruit-maps-saved-places-index-v1';

type SnapshotMetaIndex = Omit<SavedPlaceSnapshot, 'imageDataUrl'>;

function openSnapshotsDb(): Promise<IDBDatabase | null> {
  if (typeof window === 'undefined' || !('indexedDB' in window)) {
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    try {
      const req = window.indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME, { keyPath: 'id' });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

function readLocalMetaIndex(): SnapshotMetaIndex[] {
  try {
    const raw = window.localStorage.getItem(LOCAL_INDEX_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as SnapshotMetaIndex[]) : [];
  } catch {
    return [];
  }
}

function writeLocalMetaIndex(items: SavedPlaceSnapshot[]): void {
  try {
    const compact: SnapshotMetaIndex[] = items.map(
      ({ imageDataUrl: _full, ...rest }) => rest
    );
    window.localStorage.setItem(LOCAL_INDEX_KEY, JSON.stringify(compact));
  } catch {
    // Fallback: keep last 8 thumbnails if localStorage quota is tight
    try {
      const trimmed: SnapshotMetaIndex[] = items
        .slice(0, 8)
        .map(({ imageDataUrl: _full, ...rest }) => rest);
      window.localStorage.setItem(LOCAL_INDEX_KEY, JSON.stringify(trimmed));
    } catch {
      // ignore
    }
  }
}

export async function listSavedPlaces(): Promise<SavedPlaceSnapshot[]> {
  const db = await openSnapshotsDb();
  if (!db) {
    return readLocalMetaIndex().map((meta) => ({
      ...meta,
      imageDataUrl: meta.thumbnailDataUrl,
    }));
  }

  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.getAll();
      req.onsuccess = () => {
        const rows = (req.result as SavedPlaceSnapshot[] | undefined) ?? [];
        rows.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
        resolve(rows);
      };
      req.onerror = () => {
        resolve(
          readLocalMetaIndex().map((meta) => ({
            ...meta,
            imageDataUrl: meta.thumbnailDataUrl,
          }))
        );
      };
    } catch {
      resolve([]);
    }
  });
}

export async function savePlaceSnapshot(
  snapshot: SavedPlaceSnapshot
): Promise<SavedPlaceSnapshot[]> {
  const db = await openSnapshotsDb();
  if (db) {
    await new Promise<void>((resolve) => {
      try {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        tx.objectStore(STORE_NAME).put(snapshot);
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
      } catch {
        resolve();
      }
    });
  }

  const all = await listSavedPlaces();
  const deduped = all.some((item) => item.id === snapshot.id)
    ? all
    : [snapshot, ...all];
  writeLocalMetaIndex(deduped);
  return deduped;
}

export async function updateSavedPlaceMeta(
  id: string,
  patch: { title?: string; note?: string }
): Promise<SavedPlaceSnapshot[]> {
  const all = await listSavedPlaces();
  const target = all.find((item) => item.id === id);
  if (!target) return all;

  const updated: SavedPlaceSnapshot = {
    ...target,
    title: patch.title !== undefined ? patch.title.trim() || target.title : target.title,
    note: patch.note !== undefined ? patch.note.trim() : target.note,
  };
  return savePlaceSnapshot(updated);
}

export async function deleteSavedPlace(
  id: string
): Promise<SavedPlaceSnapshot[]> {
  const db = await openSnapshotsDb();
  if (db) {
    await new Promise<void>((resolve) => {
      try {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        tx.objectStore(STORE_NAME).delete(id);
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
      } catch {
        resolve();
      }
    });
  }

  const remaining = (await listSavedPlaces()).filter((item) => item.id !== id);
  writeLocalMetaIndex(remaining);
  return remaining;
}
