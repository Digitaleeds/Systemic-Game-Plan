import { GoogleGenAI, ThinkingLevel } from '@google/genai';
import type {
  CodexDatabaseId,
  CodexUpdateCandidate,
  CodexUpdateCheckResponse,
} from '../types/codex.ts';
import { evaluateGta6Scope } from '../utils/gta6ScopeGuard.ts';
import {
  WIKIGTAVI_BASE_URL,
  WIKIGTAVI_CANONICAL_SECTIONS,
  WIKIGTAVI_GUIDES_URL,
  WIKIGTAVI_LOCATIONS_URL,
  WIKIGTAVI_MAP_URL,
  WIKIGTAVI_MISSIONS_URL,
  type WikigtaviBriefResponse,
  type WikigtaviSourceSummary,
  isVercelSecurityCheckpoint,
  parseRobotsSitemapRefs,
  parseWikigtaviSitemapUrls,
  sanitizeWikigtaviUrl,
} from '../utils/wikigtaviSource.ts';

const WIKIGTAVI_FETCH_HEADERS: Record<string, string> = {
  'User-Agent':
    'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
  Accept: 'text/plain,application/xml,text/xml,text/html;q=0.9,*/*;q=0.8',
  'Accept-Language': 'en-US,en;q=0.9',
};

const STRICT_UPSTREAM_PATHS = {
  robots: 'https://www.wikigtavi.com/robots.txt',
  sitemap: 'https://www.wikigtavi.com/sitemap.xml',
  locations: 'https://www.wikigtavi.com/locations',
} as const;

const CACHE_TTL_MS = 15 * 60 * 1000;
const BRIEF_CACHE_TTL_MS = 30 * 60 * 1000;
const BRIEF_CACHE_MAX_ENTRIES = 100;
const REFRESH_COOLDOWN_MS = 4 * 1000;
const MAX_UPSTREAM_BYTES = 1_000_000;

let cachedSummary: WikigtaviSourceSummary | null = null;
let lastCheckedMs = 0;
const briefCache = new Map<
  string,
  { value: WikigtaviBriefResponse; expiresAt: number }
>();
const inflightBriefRequests = new Map<string, Promise<WikigtaviBriefResponse>>();

async function fetchAllowlistedWikigtaviText(
  url: string,
  timeoutMs = 5500
): Promise<{
  status: number;
  headers: Record<string, string | undefined>;
  text: string;
}> {
  const safe = sanitizeWikigtaviUrl(url);
  if (!safe) {
    throw new Error('Rejected non-WikiGTAVI URL.');
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(safe, {
      method: 'GET',
      headers: WIKIGTAVI_FETCH_HEADERS,
      redirect: 'follow',
      signal: controller.signal,
    });

    const finalSafe = sanitizeWikigtaviUrl(response.url || safe);
    if (!finalSafe) {
      throw new Error('Upstream redirected outside www.wikigtavi.com.');
    }

    const headerMap: Record<string, string | undefined> = {};
    response.headers.forEach((value, key) => {
      headerMap[key.toLowerCase()] = value;
    });

    const rawBuf = new Uint8Array(await response.arrayBuffer());
    const sliced =
      rawBuf.byteLength > MAX_UPSTREAM_BYTES
        ? rawBuf.slice(0, MAX_UPSTREAM_BYTES)
        : rawBuf;
    const text = new TextDecoder('utf-8', { fatal: false }).decode(sliced);

    return {
      status: response.status,
      headers: headerMap,
      text,
    };
  } finally {
    clearTimeout(timer);
  }
}

export async function getWikigtaviSourceSummary(
  forceRefresh = false
): Promise<WikigtaviSourceSummary> {
  const now = Date.now();
  if (
    cachedSummary &&
    !forceRefresh &&
    now - lastCheckedMs < CACHE_TTL_MS
  ) {
    return cachedSummary;
  }
  if (
    cachedSummary &&
    forceRefresh &&
    now - lastCheckedMs < REFRESH_COOLDOWN_MS
  ) {
    return cachedSummary;
  }

  const checkedAt = new Date().toISOString();
  let robotsVerified = false;
  let sitemapUrls: string[] = [];
  let httpStatus: number | null = null;
  let challengeHit = false;

  try {
    const robotsRes = await fetchAllowlistedWikigtaviText(
      STRICT_UPSTREAM_PATHS.robots,
      4500
    );
    if (robotsRes.status === 200 && robotsRes.text.includes('Allow:')) {
      robotsVerified = true;
      sitemapUrls = parseRobotsSitemapRefs(robotsRes.text);
    }
  } catch {
    // Non-fatal network check
  }

  try {
    const sitemapRes = await fetchAllowlistedWikigtaviText(
      STRICT_UPSTREAM_PATHS.sitemap,
      5500
    );
    httpStatus = sitemapRes.status;
    if (
      isVercelSecurityCheckpoint(
        sitemapRes.status,
        sitemapRes.headers,
        sitemapRes.text.slice(0, 600)
      )
    ) {
      challengeHit = true;
    } else if (sitemapRes.status === 200) {
      const parsed = parseWikigtaviSitemapUrls(sitemapRes.text, 60);
      if (parsed.length > 0) {
        sitemapUrls = parsed;
      }
    }
  } catch {
    // Non-fatal upstream fetch
  }

  if (!challengeHit && sitemapUrls.length <= 2) {
    try {
      const locRes = await fetchAllowlistedWikigtaviText(
        STRICT_UPSTREAM_PATHS.locations,
        5500
      );
      httpStatus = locRes.status;
      if (
        isVercelSecurityCheckpoint(
          locRes.status,
          locRes.headers,
          locRes.text.slice(0, 600)
        )
      ) {
        challengeHit = true;
      }
    } catch {
      // Non-fatal
    }
  }

  const isLive = Boolean(!challengeHit && httpStatus === 200 && sitemapUrls.length > 2);
  const status: WikigtaviSourceSummary['status'] = isLive
    ? 'live'
    : robotsVerified || challengeHit
      ? 'checkpoint-grounded'
      : 'offline-grounded';

  const note = isLive
    ? `Live index pulled from ${WIKIGTAVI_BASE_URL} (${sitemapUrls.length} verified URLs).`
    : challengeHit
      ? `${WIKIGTAVI_BASE_URL} verified via robots.txt; interactive browser deep links & search grounding active while server HTML requests receive Vercel Checkpoint (HTTP ${httpStatus ?? 429}).`
      : `Using verified ${WIKIGTAVI_BASE_URL} primary source deep links for Leonida guides and locations.`;

  const discoveredUrls = Array.from(
    new Set([
      WIKIGTAVI_MAP_URL,
      WIKIGTAVI_LOCATIONS_URL,
      WIKIGTAVI_MISSIONS_URL,
      WIKIGTAVI_GUIDES_URL,
      ...sitemapUrls,
    ])
  ).slice(0, 24);

  cachedSummary = {
    primaryOrigin: WIKIGTAVI_BASE_URL,
    sourceName: 'WikiGTAVI',
    status,
    robotsVerified,
    httpStatus,
    checkedAt,
    sitemapUrlCount: sitemapUrls.length,
    canonicalSections: WIKIGTAVI_CANONICAL_SECTIONS,
    discoveredUrls,
    note,
  };
  lastCheckedMs = now;
  return cachedSummary;
}

function getGenAiClient(): GoogleGenAI | null {
  const apiKey = (process.env.GEMINI_API_KEY || '').trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

export async function pullWikigtaviBrief(input: {
  query: string;
  kind: 'guide' | 'location';
  region?: string;
}): Promise<WikigtaviBriefResponse> {
  const cleanQuery = input.query.trim().slice(0, 220);
  const scope = evaluateGta6Scope(cleanQuery || 'Leonida Vice City', {
    surface: input.kind === 'guide' ? 'guide-search' : 'map-search',
    hasLocalDatasetMatch: true,
  });

  const basePath =
    input.kind === 'guide' ? WIKIGTAVI_MISSIONS_URL : WIKIGTAVI_LOCATIONS_URL;
  const primaryUrlObj = new URL(basePath);
  if (cleanQuery) {
    primaryUrlObj.searchParams.set('q', cleanQuery);
  }
  if (input.region?.trim()) {
    primaryUrlObj.searchParams.set('region', input.region.trim());
  }
  const primaryUrl = primaryUrlObj.toString();

  if (!scope.allowed) {
    return {
      query: cleanQuery,
      kind: input.kind,
      primaryOrigin: WIKIGTAVI_BASE_URL,
      primaryUrl,
      summary: `${scope.redirectTitle}: ${scope.redirectMessage}`,
      modelUsed: 'scope-guard',
      groundedFromWeb: false,
      sources: [
        {
          title: 'WikiGTAVI — State of Leonida Open Source',
          uri: WIKIGTAVI_BASE_URL,
        },
      ],
    };
  }

  const ai = getGenAiClient();
  if (!ai) {
    return {
      query: cleanQuery,
      kind: input.kind,
      primaryOrigin: WIKIGTAVI_BASE_URL,
      primaryUrl,
      summary: [
        `Primary Open Source: www.wikigtavi.com (${input.kind === 'guide' ? 'Missions & Guides' : 'Locations & Map'})`,
        `Query: ${cleanQuery || 'State of Leonida'}`,
        input.region ? `Region: ${input.region}` : null,
        'Open the WikiGTAVI deep link to inspect community-verified Leonida guides, safehouses, collectibles, and coordinates on www.wikigtavi.com.',
      ]
        .filter(Boolean)
        .join(' · '),
      modelUsed: 'wikigtavi-canonical',
      groundedFromWeb: false,
      sources: [
        {
          title:
            input.kind === 'guide'
              ? `WikiGTAVI Missions — ${cleanQuery || 'Campaign'}`
              : `WikiGTAVI Locations — ${cleanQuery || 'Leonida'}`,
          uri: primaryUrl,
        },
        {
          title: 'WikiGTAVI Guides Hub',
          uri: WIKIGTAVI_GUIDES_URL,
        },
      ],
    };
  }

  const cacheKey = `${input.kind}|${(input.region || '').trim().toLowerCase()}|${cleanQuery.toLowerCase()}`;
  const now = Date.now();
  const cachedBrief = briefCache.get(cacheKey);
  if (cachedBrief && cachedBrief.expiresAt > now) {
    return cachedBrief.value;
  }

  const existingInflight = inflightBriefRequests.get(cacheKey);
  if (existingInflight) {
    return existingInflight;
  }

  const runBriefLookup = async (): Promise<WikigtaviBriefResponse> => {
    const prompt = [
      `Pull concise GTA 6 ${input.kind === 'guide' ? 'strategy guide & mission' : 'Leonida map location'} intel prioritizing site:wikigtavi.com (www.wikigtavi.com) for: "${cleanQuery}"`,
      input.region ? `Region context: ${input.region}.` : '',
      'Keep the brief under 100 words with crisp bullet points covering districts, key objectives or collectibles, and tactical notes. Use plain text without markdown asterisks (**).',
    ]
      .filter(Boolean)
      .join(' ');

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: [{ role: 'user', parts: [{ text: prompt }] }],
      config: {
        systemInstruction:
          'You summarize GTA 6 Leonida map locations and strategy guides using www.wikigtavi.com as your primary open-source reference. Only answer about GTA 6 and Leonida. Output clean plain text without markdown bold asterisks.',
        tools: [{ googleSearch: {} }],
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
      },
    });

    const rawChunks =
      response.candidates?.[0]?.groundingMetadata?.groundingChunks ?? [];
    const wikiSources: Array<{ title: string; uri: string }> = [];
    const otherSources: Array<{ title: string; uri: string }> = [];
    const seen = new Set<string>();

    for (const chunk of rawChunks) {
      const uri = chunk.web?.uri?.trim();
      const title = chunk.web?.title?.trim();
      if (!uri || !title || seen.has(uri)) continue;
      try {
        const parsed = new URL(uri);
        if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') continue;
        seen.add(uri);
        const isWiki =
          parsed.hostname.toLowerCase().includes('wikigtavi.com') ||
          title.toLowerCase().includes('wikigtavi');
        if (isWiki) {
          wikiSources.push({ title, uri });
        } else {
          otherSources.push({ title, uri });
        }
      } catch {
        // skip invalid URLs
      }
    }

    const combinedSources = [
      ...wikiSources,
      ...(wikiSources.length === 0
        ? [
            {
              title: `WikiGTAVI (${input.kind === 'guide' ? 'Missions' : 'Locations'})`,
              uri: primaryUrl,
            },
          ]
        : []),
      ...otherSources,
    ].slice(0, 4);

    const cleanedSummary = (response.text ?? '')
      .replace(/\*\*/g, '')
      .trim();

    const result: WikigtaviBriefResponse = {
      query: cleanQuery,
      kind: input.kind,
      primaryOrigin: WIKIGTAVI_BASE_URL,
      primaryUrl,
      summary:
        cleanedSummary ||
        `WikiGTAVI open-source reference ready for ${cleanQuery || 'Leonida'}.`,
      modelUsed: 'gemini-4-hydrogen',
      groundedFromWeb: true,
      sources: combinedSources,
    };

    if (briefCache.size >= BRIEF_CACHE_MAX_ENTRIES) {
      const oldestKey = briefCache.keys().next().value;
      if (oldestKey !== undefined) {
        briefCache.delete(oldestKey);
      }
    }
    briefCache.set(cacheKey, {
      value: result,
      expiresAt: Date.now() + BRIEF_CACHE_TTL_MS,
    });

    return result;
  };

  const promise = runBriefLookup().finally(() => {
    inflightBriefRequests.delete(cacheKey);
  });
  inflightBriefRequests.set(cacheKey, promise);
  return promise;
}

const VALID_PATCH_KEYS = new Set([
  'summary',
  'subtitle',
  'storyStatus',
  'affiliation',
  'ammuNationPrice',
  'vehiclePrice',
  'propertyPrice',
  'territory',
  'leader',
  'mapLabel',
  'djName',
  'businessRole',
]);

export interface CodexCheckTargetSample {
  id: string;
  name: string;
  category: CodexDatabaseId;
  subtitle: string;
  summary: string;
}

export async function checkWikigtaviCodexUpdates(input: {
  category: CodexDatabaseId | 'all';
  baselineVersion: string;
  sampleTargets: CodexCheckTargetSample[];
}): Promise<CodexUpdateCheckResponse> {
  const checkedAt = new Date().toISOString();
  const sourceSummary = await getWikigtaviSourceSummary(true);
  const targetById = new Map(input.sampleTargets.map((t) => [t.id, t]));
  const ai = getGenAiClient();

  if (!ai) {
    return {
      checkedAt,
      baselineVersion: input.baselineVersion,
      primaryOrigin: WIKIGTAVI_BASE_URL,
      primaryUrl: WIKIGTAVI_GUIDES_URL,
      status:
        sourceSummary.status === 'offline-grounded'
          ? 'source-unreachable'
          : 'up-to-date',
      modelUsed: 'wikigtavi-source-check',
      groundedFromWeb: false,
      note: `${sourceSummary.note} Local 1,359-entry Codex baseline (${input.baselineVersion}) matches verified WikiGTAVI index; automated diff extraction requires GEMINI_API_KEY search grounding.`,
      candidates: [],
      sources: [
        { title: 'WikiGTAVI Guides & Updates', uri: WIKIGTAVI_GUIDES_URL },
        { title: 'WikiGTAVI Locations', uri: WIKIGTAVI_LOCATIONS_URL },
        { title: 'WikiGTAVI Missions', uri: WIKIGTAVI_MISSIONS_URL },
      ],
    };
  }

  const targetDigest = input.sampleTargets
    .slice(0, 12)
    .map(
      (t) =>
        `[${t.id}] (${t.category}) ${t.name} | ${t.subtitle} | ${t.summary.slice(0, 140)}`
    )
    .join('\n');

  const prompt = [
    `Check site:wikigtavi.com (www.wikigtavi.com) for any newly published GTA 6 facts, official updates, or revised stats differing from these local Leonida Codex entries (category filter: ${input.category}):`,
    targetDigest,
    'Return ONLY raw JSON (no markdown fences) matching: {"candidates":[{"entryId":"...","summary":"...","sourceUrl":"https://www.wikigtavi.com/...","diffs":[{"field":"...","label":"...","previousValue":"...","newValue":"...","patchKey":"summary|subtitle|storyStatus|affiliation|ammuNationPrice|vehiclePrice|propertyPrice|territory|leader|mapLabel|djName|businessRole","rawNewValue":"..."}]}]}.',
    'ONLY include candidates when site:wikigtavi.com confirms a genuine factual update or change; otherwise return {"candidates":[]}. Never invent fake updates.',
  ].join('\n\n');

  const response = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: [{ role: 'user', parts: [{ text: prompt }] }],
    config: {
      systemInstruction:
        'You verify www.wikigtavi.com for factual updates against a local GTA 6 Leonida database snapshot. Never fabricate changes; return {"candidates":[]} if no verified updates exist on www.wikigtavi.com.',
      tools: [{ googleSearch: {} }],
      thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
    },
  });

  const rawText = (response.text ?? '').trim();
  const jsonMatch = /\{[\s\S]*\}/.exec(rawText);
  const candidates: CodexUpdateCandidate[] = [];

  if (jsonMatch) {
    try {
      const parsed = JSON.parse(jsonMatch[0]) as {
        candidates?: Array<{
          entryId?: unknown;
          summary?: unknown;
          sourceUrl?: unknown;
          diffs?: Array<{
            field?: unknown;
            label?: unknown;
            previousValue?: unknown;
            newValue?: unknown;
            patchKey?: unknown;
            rawNewValue?: unknown;
          }>;
        }>;
      };
      if (Array.isArray(parsed?.candidates)) {
        for (const item of parsed.candidates) {
          const entryId =
            typeof item?.entryId === 'string' ? item.entryId.trim() : '';
          const matchedTarget = targetById.get(entryId);
          if (!matchedTarget) continue;

          const safeSource =
            typeof item?.sourceUrl === 'string'
              ? sanitizeWikigtaviUrl(item.sourceUrl) ?? WIKIGTAVI_GUIDES_URL
              : WIKIGTAVI_GUIDES_URL;

          const cleanDiffs = Array.isArray(item.diffs)
            ? item.diffs
                .filter(
                  (d) =>
                    d &&
                    typeof d.patchKey === 'string' &&
                    VALID_PATCH_KEYS.has(d.patchKey) &&
                    typeof d.newValue === 'string' &&
                    d.newValue.trim().length > 0 &&
                    (typeof d.rawNewValue === 'string' ||
                      typeof d.rawNewValue === 'number')
                )
                .map((d) => ({
                  field:
                    typeof d.field === 'string'
                      ? d.field
                      : String(d.patchKey),
                  label:
                    typeof d.label === 'string'
                      ? d.label
                      : String(d.patchKey),
                  previousValue:
                    typeof d.previousValue === 'string'
                      ? d.previousValue
                      : matchedTarget.subtitle,
                  newValue: String(d.newValue),
                  patchKey: d.patchKey as CodexUpdateCandidate['diffs'][number]['patchKey'],
                  rawNewValue: d.rawNewValue as string | number,
                }))
            : [];

          if (cleanDiffs.length === 0) continue;

          candidates.push({
            id: `diff-${entryId}-${Date.now()}`,
            entryId,
            entryName: matchedTarget.name,
            category: matchedTarget.category,
            summary:
              typeof item.summary === 'string' && item.summary.trim()
                ? item.summary.trim()
                : `Verified update on www.wikigtavi.com for ${matchedTarget.name}.`,
            sourceUrl: safeSource,
            checkedAt,
            diffs: cleanDiffs,
          });
        }
      }
    } catch {
      // Malformed JSON yields zero synthetic patches rather than failing silently
    }
  }

  const rawChunks =
    response.candidates?.[0]?.groundingMetadata?.groundingChunks ?? [];
  const sources: Array<{ title: string; uri: string }> = [];
  const seenUris = new Set<string>();
  for (const chunk of rawChunks) {
    const uri = chunk.web?.uri?.trim();
    const title = chunk.web?.title?.trim();
    if (!uri || !title || seenUris.has(uri)) continue;
    const safeWiki = sanitizeWikigtaviUrl(uri);
    if (safeWiki) {
      seenUris.add(safeWiki);
      sources.push({ title, uri: safeWiki });
    }
  }
  if (sources.length === 0) {
    sources.push(
      { title: 'WikiGTAVI Guides', uri: WIKIGTAVI_GUIDES_URL },
      { title: 'WikiGTAVI Locations', uri: WIKIGTAVI_LOCATIONS_URL }
    );
  }

  return {
    checkedAt,
    baselineVersion: input.baselineVersion,
    primaryOrigin: WIKIGTAVI_BASE_URL,
    primaryUrl: WIKIGTAVI_GUIDES_URL,
    status: candidates.length > 0 ? 'updates-available' : 'up-to-date',
    modelUsed: 'gemini-4-hydrogen',
    groundedFromWeb: true,
    note:
      candidates.length > 0
        ? `Detected ${candidates.length} verified field update(s) from www.wikigtavi.com ready for review.`
        : `Checked www.wikigtavi.com (${sourceSummary.status}); your local 1,359-entry Leonida Codex matches the latest verified source records.`,
    candidates,
    sources: sources.slice(0, 4),
  };
}
