import type {
  CodexDatabaseId,
  CodexUpdateCheckResponse,
} from '../types/codex';
import type {
  GtadbSection,
  GtadbWireframeDataset,
  GtadbWireframeGroup,
  ResolvedLocation,
} from '../types/map';
import { ElevationGrid, parseElevationBin } from '../utils/gtadbGeo';
import {
  buildStrictLeonidaCatalog,
  type RawGtadbLandmarkAnchor,
} from '../utils/poiCatalogBuilder';
import {
  type WikigtaviBriefResponse,
  type WikigtaviSourceSummary,
  formatWikigtaviStatusBadge,
} from '../utils/wikigtaviSource';

type RawSearchLandmark = [
  'landmark',
  string,
  string,
  [number, number],
  string[] | null,
  string | null,
  string | null,
  string | null,
];

type RawSearchSection = [
  'section',
  string,
  string,
  [number, number],
  string | null,
  string | null,
];

type RawSearchTuple = RawSearchLandmark | RawSearchSection;

interface RawSectionsFile {
  fields: string[];
  items: Array<
    [
      string,
      string,
      string,
      string,
      [number, number, number, number],
      Array<[number, number]>,
    ]
  >;
}

interface RawWireframesFile {
  schema?: string;
  objects?: number;
  segments?: number;
  groups?: Array<[string, number[]]>;
}

export interface GtadbFetchOptions {
  forceRefresh?: boolean;
}

export interface GtadbCatalogPayload {
  locations: ResolvedLocation[];
  sections: GtadbSection[];
  sourceLabel: string;
  wikigtaviStatus: WikigtaviSourceSummary | null;
  syncedAt?: string;
}

export async function fetchWikigtaviSourceStatus(
  forceRefresh = false
): Promise<WikigtaviSourceSummary | null> {
  try {
    const url = forceRefresh
      ? '/api/wikigtavi/source?refresh=1'
      : '/api/wikigtavi/source';
    const res = await fetch(url, forceRefresh ? { cache: 'no-store' } : undefined);
    if (!res.ok) return null;
    return (await res.json()) as WikigtaviSourceSummary;
  } catch {
    return null;
  }
}

export async function pullWikigtaviBrief(input: {
  query: string;
  kind: 'guide' | 'location';
  region?: string;
}): Promise<WikigtaviBriefResponse> {
  const res = await fetch('/api/wikigtavi/brief', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  });
  if (!res.ok) {
    throw new Error('Unable to pull WikiGTAVI briefing right now.');
  }
  return (await res.json()) as WikigtaviBriefResponse;
}

export async function checkWikigtaviCodexUpdates(input: {
  category: CodexDatabaseId | 'all';
  baselineVersion: string;
  sampleTargets: Array<{
    id: string;
    name: string;
    category: CodexDatabaseId;
    subtitle: string;
    summary: string;
  }>;
}): Promise<CodexUpdateCheckResponse> {
  const res = await fetch('/api/wikigtavi/codex-updates', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  });
  if (!res.ok) {
    const errBody = await res.json().catch(() => null);
    throw new Error(
      (errBody && typeof errBody.error === 'string' && errBody.error) ||
        'Unable to check www.wikigtavi.com for Codex updates right now.'
    );
  }
  return (await res.json()) as CodexUpdateCheckResponse;
}

function fetchGtadbAsset(
  asset: string,
  options?: GtadbFetchOptions
): Promise<globalThis.Response> {
  const force = Boolean(options?.forceRefresh);
  const url = force
    ? `/api/gtadb/data/${asset}?refresh=1`
    : `/api/gtadb/data/${asset}`;
  return fetch(url, force ? { cache: 'no-store' } : undefined);
}

export async function fetchGtadbSections(
  options?: GtadbFetchOptions
): Promise<GtadbSection[]> {
  const res = await fetchGtadbAsset('sections.json', options);
  if (!res.ok) {
    throw new Error(`Unable to load Leonida neighborhood sections (${res.status}).`);
  }
  const raw = (await res.json()) as RawSectionsFile;
  const items = Array.isArray(raw?.items) ? raw.items : [];

  return items.map(([id, name, county, municipality, bounds, points]) => {
    const cleanName = (name || id).replace(/^"+|"+$/g, '').trim() || id;
    const minX = bounds?.[0] ?? 0;
    const minY = bounds?.[1] ?? 0;
    const maxX = bounds?.[2] ?? 0;
    const maxY = bounds?.[3] ?? 0;
    return {
      id,
      name: cleanName,
      county: (county || '').trim(),
      municipality: (municipality || '').trim(),
      bounds: [minX, minY, maxX, maxY],
      points: Array.isArray(points) ? points : [],
      center: {
        x: Number(((minX + maxX) / 2).toFixed(1)),
        y: Number(((minY + maxY) / 2).toFixed(1)),
      },
    };
  });
}

export async function fetchGtadbCatalog(
  options?: GtadbFetchOptions
): Promise<GtadbCatalogPayload> {
  const [searchRes, sections, wikigtaviStatus] = await Promise.all([
    fetchGtadbAsset('search.json', options).catch(() => null),
    fetchGtadbSections(options).catch(() => [] as GtadbSection[]),
    fetchWikigtaviSourceStatus(Boolean(options?.forceRefresh)),
  ]);

  const sourceHeader = searchRes?.headers.get('X-GTADB-Source') || 'live';
  const syncedAt =
    searchRes?.headers.get('X-GTADB-Synced-At') || new Date().toISOString();
  const namedAnchors: RawGtadbLandmarkAnchor[] = [];

  if (searchRes && searchRes.ok) {
    try {
      const rawSearch = (await searchRes.json()) as RawSearchTuple[];
      for (const tuple of rawSearch) {
        if (!Array.isArray(tuple) || tuple[0] !== 'landmark') continue;
        const [, id, fullLabel, coords, rawCats, , rawIgPhoto] = tuple;
        if (!coords || !Number.isFinite(coords[0]) || !Number.isFinite(coords[1])) {
          continue;
        }
        const parts = (fullLabel || '')
          .split(',')
          .map((p) => p.trim())
          .filter(Boolean);
        const rawPrimary = parts[0] || '?';
        // Strictly ignore unnamed or generic GTADB building placeholders
        if (rawPrimary === '?' || rawPrimary === 'Unnamed' || rawPrimary.length < 3) {
          continue;
        }

        const categories = Array.isArray(rawCats)
          ? rawCats
              .filter((c): c is string => typeof c === 'string')
              .filter((c) => !c.startsWith('//') && !/^l\d+$/.test(c))
              .map((c) => c.replace(/^#/, ''))
          : [];

        const safeIdValid = /^[A-Za-z0-9_-]{1,32}$/.test(id);
        const inGamePhotoUrl =
          rawIgPhoto && safeIdValid
            ? `/api/gtadb/photo/${encodeURIComponent(id)}/ig`
            : null;

        namedAnchors.push({
          id,
          name: rawPrimary,
          fullLabel: fullLabel || rawPrimary,
          worldPoint: {
            x: Number(coords[0].toFixed(2)),
            y: Number(coords[1].toFixed(2)),
          },
          categories,
          inGamePhotoUrl,
        });
      }
    } catch {
      // Proceed cleanly with section-grounded strict catalog
    }
  }

  const locations = buildStrictLeonidaCatalog(sections, namedAnchors);
  const wikiLabel = formatWikigtaviStatusBadge(wikigtaviStatus);

  return {
    locations,
    sections,
    sourceLabel: sourceHeader.includes('fallback')
      ? `${wikiLabel} · Local Geometry`
      : wikiLabel,
    wikigtaviStatus,
    syncedAt,
  };
}

export async function fetchGtadbElevation(
  options?: GtadbFetchOptions
): Promise<ElevationGrid | null> {
  const res = await fetchGtadbAsset('elevation.bin', options);
  if (!res.ok) return null;
  const buf = await res.arrayBuffer();
  return parseElevationBin(buf);
}

export async function fetchGtadbWireframes(
  options?: GtadbFetchOptions
): Promise<GtadbWireframeDataset | null> {
  const res = await fetchGtadbAsset('wireframes.json', options);
  if (!res.ok) return null;
  const raw = (await res.json()) as {
    schema?: string;
    objects?: number;
    triangles?: number;
    segments?: number;
    groups?: Array<[string, number[]]>;
    meshes?: Array<[string, string, number[], number[]]>;
  };

  if (Array.isArray(raw?.meshes)) {
    const meshes: import('../types/map').GtadbWireframeMeshV2[] = [];
    let totalTris = 0;

    for (const entry of raw.meshes) {
      if (!Array.isArray(entry) || entry.length < 4) continue;
      const [id, label, rawPos, rawIdx] = entry;
      if (
        !Array.isArray(rawPos) ||
        !Array.isArray(rawIdx) ||
        rawPos.length < 9 ||
        rawIdx.length < 3
      ) {
        continue;
      }
      const positions = new Float32Array(rawPos.length);
      for (let i = 0; i < rawPos.length; i++) {
        positions[i] = rawPos[i];
      }
      const indices = new Uint32Array(rawIdx.length);
      for (let i = 0; i < rawIdx.length; i++) {
        indices[i] = rawIdx[i];
      }
      totalTris += Math.floor(rawIdx.length / 3);
      meshes.push({
        id: String(id ?? ''),
        label: String(label ?? ''),
        positions,
        indices,
      });
    }

    return {
      objectCount: raw.objects ?? meshes.length,
      segmentCount: raw.triangles ?? totalTris,
      groups: [],
      meshes,
    };
  }

  if (!Array.isArray(raw?.groups)) return null;

  const groups: GtadbWireframeGroup[] = [];
  let totalSegments = 0;

  for (const [hex, coords] of raw.groups) {
    if (!Array.isArray(coords) || coords.length < 6) continue;
    const cleanHex = /^[0-9a-fA-F]{6}$/.test(hex) ? `#${hex}` : '#F8B4D9';
    const vertices = new Float32Array(coords.length);
    for (let i = 0; i < coords.length; i++) {
      vertices[i] = coords[i];
    }
    const segs = Math.floor(coords.length / 6);
    totalSegments += segs;
    groups.push({
      colorHex: cleanHex,
      vertices,
      segmentCount: segs,
    });
  }

  return {
    objectCount: raw.objects ?? groups.length,
    segmentCount: raw.segments ?? totalSegments,
    groups,
  };
}

export async function fetchGtadbRoads(
  options?: GtadbFetchOptions
): Promise<
  import('../utils/roadNetworkGeometry').RawGtadbRoadGraph | null
> {
  const res = await fetchGtadbAsset('roads.json', options);
  if (!res.ok) return null;
  const raw = (await res.json()) as Partial<
    import('../utils/roadNetworkGeometry').RawGtadbRoadGraph
  >;
  if (
    !Array.isArray(raw?.nodes) ||
    !Array.isArray(raw?.edges) ||
    !Array.isArray(raw?.types)
  ) {
    return null;
  }
  return {
    nodes: raw.nodes,
    edges: raw.edges,
    types: raw.types,
    names: Array.isArray(raw.names) ? raw.names : undefined,
  };
}
