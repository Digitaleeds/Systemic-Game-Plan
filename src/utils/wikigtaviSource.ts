import type { LeonidaRegionId, StoryChapterNumber } from '../types/map.ts';

export const WIKIGTAVI_HOST = 'www.wikigtavi.com';
export const WIKIGTAVI_BASE_URL = 'https://www.wikigtavi.com';
export const WIKIGTAVI_MAP_URL = 'https://www.wikigtavi.com/map';
export const WIKIGTAVI_LOCATIONS_URL = 'https://www.wikigtavi.com/locations';
export const WIKIGTAVI_MISSIONS_URL = 'https://www.wikigtavi.com/missions';
export const WIKIGTAVI_GUIDES_URL = 'https://www.wikigtavi.com/guides';
export const WIKIGTAVI_PRIMARY_SOURCE_LABEL = 'WikiGTAVI (www.wikigtavi.com)';

export type WikigtaviUpstreamStatus =
  | 'live'
  | 'checkpoint-grounded'
  | 'offline-grounded';

export interface WikigtaviCanonicalSection {
  id: 'map' | 'locations' | 'missions' | 'guides';
  label: string;
  url: string;
  description: string;
}

export interface WikigtaviSourceSummary {
  primaryOrigin: string;
  sourceName: string;
  status: WikigtaviUpstreamStatus;
  robotsVerified: boolean;
  httpStatus: number | null;
  checkedAt: string;
  sitemapUrlCount: number;
  canonicalSections: WikigtaviCanonicalSection[];
  discoveredUrls: string[];
  note: string;
}

export interface WikigtaviBriefResponse {
  query: string;
  kind: 'guide' | 'location';
  primaryOrigin: string;
  primaryUrl: string;
  summary: string;
  modelUsed: string;
  groundedFromWeb: boolean;
  sources: Array<{ title: string; uri: string }>;
}

export const WIKIGTAVI_CANONICAL_SECTIONS: WikigtaviCanonicalSection[] = [
  {
    id: 'map',
    label: 'WikiGTAVI Interactive Map',
    url: WIKIGTAVI_MAP_URL,
    description: 'State of Leonida interactive map coordinates, sectors, and markers.',
  },
  {
    id: 'locations',
    label: 'Leonida Locations Index',
    url: WIKIGTAVI_LOCATIONS_URL,
    description: 'Regions, counties, districts, landmarks, safehouses, and collectibles.',
  },
  {
    id: 'missions',
    label: 'GTA 6 Story Missions',
    url: WIKIGTAVI_MISSIONS_URL,
    description: 'Chapter-by-chapter story mission list, objectives, and unlocks.',
  },
  {
    id: 'guides',
    label: 'Strategy Guides & Collectibles',
    url: WIKIGTAVI_GUIDES_URL,
    description: 'Open-source walkthrough guides, robberies, vehicles, and 100% checklists.',
  },
];

const ALLOWED_WIKIGTAVI_HOSTS = new Set(['www.wikigtavi.com', 'wikigtavi.com']);

const REGION_QUERY_LABELS: Record<LeonidaRegionId, string> = {
  'vice-city': 'Vice City',
  'vice-beach': 'Vice Beach',
  'leonida-keys': 'Leonida Keys',
  grassrivers: 'Grassrivers',
  'port-gellhorn': 'Port Gellhorn',
  ambrosia: 'Ambrosia',
  'mount-kalaga': 'Mount Kalaga National Park',
};

/**
 * Strictly validates and normalizes any URL to HTTPS on www.wikigtavi.com.
 * Blocks non-HTTP(S) schemes (javascript:, data:) and external hosts.
 */
export function sanitizeWikigtaviUrl(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;

  let candidate: string;
  if (/^https?:\/\//i.test(trimmed)) {
    candidate = trimmed;
  } else if (trimmed.startsWith('/')) {
    candidate = `${WIKIGTAVI_BASE_URL}${trimmed}`;
  } else if (/^(www\.)?wikigtavi\.com(\/|$|\?|#)/i.test(trimmed)) {
    candidate = `https://${trimmed}`;
  } else {
    return null;
  }

  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return null;
    }
    const host = parsed.hostname.toLowerCase();
    if (!ALLOWED_WIKIGTAVI_HOSTS.has(host)) {
      return null;
    }
    parsed.protocol = 'https:';
    parsed.hostname = WIKIGTAVI_HOST;
    return parsed.toString();
  } catch {
    return null;
  }
}

/**
 * Builds a clean www.wikigtavi.com/locations URL scoped to a Leonida POI & region.
 */
export function buildWikigtaviLocationUrl(options: {
  label: string;
  regionId?: LeonidaRegionId | null;
  district?: string;
  categoryLabel?: string;
  useMapRoute?: boolean;
}): string {
  const base = options.useMapRoute ? WIKIGTAVI_MAP_URL : WIKIGTAVI_LOCATIONS_URL;
  const url = new URL(base);
  const cleanLabel = options.label.replace(/\s+#\d+.*$/, '').trim();
  if (cleanLabel) {
    url.searchParams.set('q', cleanLabel);
  }
  if (options.regionId && REGION_QUERY_LABELS[options.regionId]) {
    url.searchParams.set('region', REGION_QUERY_LABELS[options.regionId]);
  }
  if (options.district?.trim()) {
    url.searchParams.set('district', options.district.trim());
  }
  if (options.categoryLabel?.trim()) {
    url.searchParams.set('category', options.categoryLabel.trim());
  }
  return url.toString();
}

/**
 * Builds a clean www.wikigtavi.com/locations URL for a Leonida region or sector.
 */
export function buildWikigtaviRegionUrl(
  regionId?: LeonidaRegionId | null
): string {
  if (!regionId || !REGION_QUERY_LABELS[regionId]) {
    return WIKIGTAVI_LOCATIONS_URL;
  }
  const url = new URL(WIKIGTAVI_LOCATIONS_URL);
  url.searchParams.set('region', REGION_QUERY_LABELS[regionId]);
  return url.toString();
}

/**
 * Builds a clean www.wikigtavi.com/missions URL for a story mission walkthrough.
 */
export function buildWikigtaviMissionUrl(mission: {
  title: string;
  chapter: StoryChapterNumber;
  regionId?: LeonidaRegionId;
  district?: string;
}): string {
  const url = new URL(WIKIGTAVI_MISSIONS_URL);
  if (mission.title.trim()) {
    url.searchParams.set('q', mission.title.trim());
  }
  url.searchParams.set('chapter', String(mission.chapter));
  if (mission.regionId && REGION_QUERY_LABELS[mission.regionId]) {
    url.searchParams.set('region', REGION_QUERY_LABELS[mission.regionId]);
  }
  if (mission.district?.trim()) {
    url.searchParams.set('district', mission.district.trim());
  }
  return url.toString();
}

/**
 * Extracts and strictly validates www.wikigtavi.com <loc> URLs from sitemap XML.
 */
export function parseWikigtaviSitemapUrls(xml: string, limit = 60): string[] {
  if (!xml || typeof xml !== 'string') return [];
  const results: string[] = [];
  const seen = new Set<string>();
  const locRegex = /<loc>\s*([^<\s]+)\s*<\/loc>/gi;
  let match: RegExpExecArray | null = locRegex.exec(xml);
  while (match !== null) {
    const safe = sanitizeWikigtaviUrl(match[1]);
    if (safe && !seen.has(safe)) {
      seen.add(safe);
      results.push(safe);
      if (results.length >= limit) break;
    }
    match = locRegex.exec(xml);
  }
  return results;
}

/**
 * Detects Vercel Security Checkpoint / bot mitigation challenges on upstream responses.
 */
export function isVercelSecurityCheckpoint(
  status: number,
  headers: Record<string, string | undefined>,
  bodySnippet = ''
): boolean {
  const mitigated = (
    headers['x-vercel-mitigated'] ??
    headers['X-Vercel-Mitigated'] ??
    ''
  ).toLowerCase();
  if (mitigated.includes('challenge') || mitigated.includes('deny')) {
    return true;
  }
  if (status === 429 || status === 403) {
    const lower = bodySnippet.toLowerCase();
    if (
      lower.includes('vercel security checkpoint') ||
      lower.includes('failed to verify your browser') ||
      status === 429
    ) {
      return true;
    }
  }
  return false;
}

/**
 * Extracts safe plain-text sitemap references from WikiGTAVI robots.txt.
 */
export function parseRobotsSitemapRefs(robotsText: string): string[] {
  if (!robotsText) return [];
  const refs: string[] = [];
  const seen = new Set<string>();
  for (const line of robotsText.split(/\r?\n/)) {
    const m = /^sitemap:\s*(.+)$/i.exec(line.trim());
    if (!m) continue;
    const safe = sanitizeWikigtaviUrl(m[1]);
    if (safe && !seen.has(safe)) {
      seen.add(safe);
      refs.push(safe);
    }
  }
  return refs;
}

export function formatWikigtaviStatusBadge(
  summary: Pick<WikigtaviSourceSummary, 'status' | 'robotsVerified'> | null
): string {
  if (!summary) return 'WikiGTAVI · Open Source';
  if (summary.status === 'live') return 'WikiGTAVI · Live Sync';
  if (summary.robotsVerified) return 'WikiGTAVI · Grounded';
  return 'WikiGTAVI · Open Source';
}
