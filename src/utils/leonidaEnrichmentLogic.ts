import {
  LEONIDA_REGIONS,
  type LeonidaRegionMeta,
} from '../data/leonidaLayers';
import type {
  GtadbSection,
  GtadbWorldPoint,
  LeonidaRegionId,
  ResolvedLocation,
  StoryChapterNumber,
} from '../types/map';
import {
  evaluateGta6Scope,
  type Gta6ScopeEvaluation,
} from './gta6ScopeGuard';
import {
  type ElevationGrid,
  findSectionAtPoint,
  legacyMapPointToGtadbWorld,
  sampleElevationMeters,
} from './gtadbGeo';
import { resolvePoiChapter } from './mapLogic';
import {
  GTA6_STORY_MISSIONS,
  type StoryMissionSpec,
} from './missionTrackerLogic';
import { resolveLinkedMissionForPoi } from './poiPosterResolver';
import {
  getShipwreckSiteSpec,
  type ShipwreckSiteSpec,
} from './waterBathymetry';
import { buildWikigtaviLocationUrl } from './wikigtaviSource';

export const LEONIDA_ENRICHMENT_SOURCE_LABEL =
  'Primary Open Source: www.wikigtavi.com · 3D Terrain Geometry: GTADB';

export type LeonidaRegionFilter = LeonidaRegionId | 'all';

export interface NearbyLeonidaAnchor {
  id: string;
  label: string;
  categoryLabel: string;
  distanceMeters: number;
  location: ResolvedLocation;
}

export interface LeonidaEnrichedPoiResult {
  id: string;
  location: ResolvedLocation;
  regionMeta: LeonidaRegionMeta;
  county: string;
  municipality: string;
  sectionName: string;
  chapter: StoryChapterNumber;
  elevationMeters: number | null;
  worldPoint: GtadbWorldPoint;
  counterpartNote: string;
  shipwreckSpec: ShipwreckSiteSpec | null;
  linkedMission: StoryMissionSpec | null;
  wikiUrl: string;
  nearbyAnchors: NearbyLeonidaAnchor[];
  matchScore: number;
}

export interface LeonidaSectorDossier {
  regionMeta: LeonidaRegionMeta;
  poiCount: number;
  sectionCount: number;
  topSections: GtadbSection[];
  flagshipPois: ResolvedLocation[];
  elevationRangeMeters: { min: number; max: number } | null;
}

export interface LeonidaLookupResponse {
  query: string;
  regionFilter: LeonidaRegionFilter;
  allowed: boolean;
  scopeEvaluation: Gta6ScopeEvaluation;
  results: LeonidaEnrichedPoiResult[];
  matchingSections: GtadbSection[];
  sectorDossier: LeonidaSectorDossier | null;
  sourceStatus: 'gtadb-local';
  attributionLabel: string;
}

const REGION_META_BY_ID = new Map<LeonidaRegionId, LeonidaRegionMeta>(
  LEONIDA_REGIONS.map((r) => [r.id, r])
);

const ALLOWED_REGION_IDS = new Set<LeonidaRegionId>(
  LEONIDA_REGIONS.map((r) => r.id)
);

function getWorldPoint(loc: ResolvedLocation): GtadbWorldPoint {
  return loc.worldPoint ?? legacyMapPointToGtadbWorld(loc.mapPoint);
}

export function resolveRegionMetaForPoi(
  loc: ResolvedLocation
): LeonidaRegionMeta {
  return (
    REGION_META_BY_ID.get(loc.seed.regionId) ?? LEONIDA_REGIONS[0]
  );
}

export function inferRegionFromSection(
  section: GtadbSection
): LeonidaRegionMeta {
  const hay = `${section.name} ${section.municipality} ${section.county}`.toLowerCase();
  if (hay.includes('beach') || hay.includes('wash') || hay.includes('ocean beach')) {
    return REGION_META_BY_ID.get('vice-beach') ?? LEONIDA_REGIONS[1];
  }
  if (hay.includes('kelly') || hay.includes('gellhorn')) {
    if (hay.includes('ambrosia') || hay.includes('lake leonida')) {
      return REGION_META_BY_ID.get('ambrosia') ?? LEONIDA_REGIONS[3];
    }
    return REGION_META_BY_ID.get('port-gellhorn') ?? LEONIDA_REGIONS[2];
  }
  if (hay.includes('ambrosia') || hay.includes('leonida')) {
    return REGION_META_BY_ID.get('ambrosia') ?? LEONIDA_REGIONS[3];
  }
  if (hay.includes('grass') || hay.includes('pelican') || hay.includes('marsh')) {
    return REGION_META_BY_ID.get('grassrivers') ?? LEONIDA_REGIONS[4];
  }
  if (hay.includes('key') || hay.includes('mariana')) {
    return REGION_META_BY_ID.get('leonida-keys') ?? LEONIDA_REGIONS[5];
  }
  if (hay.includes('kalaga') || hay.includes('lummox') || hay.includes('pine')) {
    return REGION_META_BY_ID.get('mount-kalaga') ?? LEONIDA_REGIONS[6];
  }
  return REGION_META_BY_ID.get('vice-city') ?? LEONIDA_REGIONS[0];
}

function scoreLocationMatch(
  loc: ResolvedLocation,
  queryLower: string,
  section: GtadbSection | null,
  regionMeta: LeonidaRegionMeta
): number {
  if (!queryLower) {
    return (loc.prominence ?? 3.5) * 10 + (loc.seed.poiGroupId === 'missions' ? 8 : 0);
  }

  const label = loc.seed.gameLabel.toLowerCase();
  const district = loc.seed.gameDistrict.toLowerCase();
  const region = regionMeta.name.toLowerCase();
  const county = (loc.county ?? section?.county ?? regionMeta.county).toLowerCase();
  const subLabel = (loc.seed.subCategoryLabel ?? loc.seed.categoryHint ?? '').toLowerCase();
  const note = loc.seed.gameNote.toLowerCase();
  const trivia = (loc.seed.trivia?.explanation ?? '').toLowerCase();

  let score = 0;
  if (label === queryLower) score += 140;
  else if (label.startsWith(queryLower)) score += 95;
  else if (label.includes(queryLower)) score += 68;

  if (district === queryLower) score += 60;
  else if (district.includes(queryLower)) score += 38;

  if (region.includes(queryLower)) score += 32;
  if (county.includes(queryLower)) score += 26;
  if (subLabel.includes(queryLower)) score += 24;
  if (section && section.name.toLowerCase().includes(queryLower)) score += 22;
  if (note.includes(queryLower)) score += 16;
  if (trivia.includes(queryLower)) score += 12;

  // Token-level partial boost for multi-word Leonida queries
  const tokens = queryLower.split(/\s+/).filter((t) => t.length >= 2);
  if (tokens.length > 1) {
    const haystack = `${label} ${district} ${region} ${county} ${subLabel} ${note}`;
    const matchedTokens = tokens.filter((t) => haystack.includes(t)).length;
    if (matchedTokens === tokens.length) {
      score += 42;
    } else if (matchedTokens > 0) {
      score += matchedTokens * 10;
    }
  }

  if (score === 0) return 0;
  return score + (loc.prominence ?? 3.5) * 2;
}

export function buildLeonidaSectorDossier(
  regionId: LeonidaRegionId,
  locations: ReadonlyArray<ResolvedLocation>,
  sections: ReadonlyArray<GtadbSection>,
  elevationGrid: ElevationGrid | null
): LeonidaSectorDossier {
  const regionMeta = REGION_META_BY_ID.get(regionId) ?? LEONIDA_REGIONS[0];
  const regionLocations = locations.filter((l) => l.seed.regionId === regionId);
  const regionSections = sections.filter(
    (s) =>
      s.county.toLowerCase() === regionMeta.county.toLowerCase() ||
      inferRegionFromSection(s).id === regionId
  );

  const flagshipPois = [...regionLocations]
    .sort((a, b) => (b.prominence ?? 0) - (a.prominence ?? 0))
    .slice(0, 6);

  let minElev = Infinity;
  let maxElev = -Infinity;
  let elevSamples = 0;

  for (const loc of regionLocations) {
    const wp = getWorldPoint(loc);
    const sampled =
      loc.groundElevation ??
      (elevationGrid ? sampleElevationMeters(elevationGrid, wp.x, wp.y) : null);
    if (sampled !== null && Number.isFinite(sampled)) {
      if (sampled < minElev) minElev = sampled;
      if (sampled > maxElev) maxElev = sampled;
      elevSamples++;
    }
  }

  return {
    regionMeta,
    poiCount: regionLocations.length,
    sectionCount: regionSections.length,
    topSections: regionSections.slice(0, 8),
    flagshipPois,
    elevationRangeMeters:
      elevSamples > 0
        ? {
            min: Number(minElev.toFixed(1)),
            max: Number(maxElev.toFixed(1)),
          }
        : null,
  };
}

export function lookupLeonidaPoisAndSectors(options: {
  query: string;
  regionFilter?: LeonidaRegionFilter;
  locations: ReadonlyArray<ResolvedLocation>;
  sections: ReadonlyArray<GtadbSection>;
  elevationGrid?: ElevationGrid | null;
  missions?: ReadonlyArray<StoryMissionSpec>;
  limit?: number;
}): LeonidaLookupResponse {
  const {
    query,
    regionFilter = 'all',
    locations,
    sections,
    elevationGrid = null,
    missions = GTA6_STORY_MISSIONS,
    limit = 12,
  } = options;

  const trimmed = query.trim();
  const queryLower = trimmed.toLowerCase();

  const scopedLocations = locations.filter((loc) => {
    if (!ALLOWED_REGION_IDS.has(loc.seed.regionId)) return false;
    if (regionFilter !== 'all' && loc.seed.regionId !== regionFilter) {
      return false;
    }
    return true;
  });

  const matchingSections = sections
    .filter((sec) => {
      if (regionFilter !== 'all' && inferRegionFromSection(sec).id !== regionFilter) {
        return false;
      }
      if (!queryLower) return true;
      return (
        sec.name.toLowerCase().includes(queryLower) ||
        sec.municipality.toLowerCase().includes(queryLower) ||
        sec.county.toLowerCase().includes(queryLower)
      );
    })
    .slice(0, 8);

  const scoredPrelim: Array<{
    loc: ResolvedLocation;
    score: number;
    section: GtadbSection | null;
    regionMeta: LeonidaRegionMeta;
  }> = [];

  const mutableSections = Array.isArray(sections) ? [...sections] : [];
  for (const loc of scopedLocations) {
    const wp = getWorldPoint(loc);
    const section =
      mutableSections.length > 0
        ? findSectionAtPoint(mutableSections, wp.x, wp.y)
        : null;
    const regionMeta = resolveRegionMetaForPoi(loc);
    const score = scoreLocationMatch(loc, queryLower, section, regionMeta);
    if (!queryLower || score > 0) {
      scoredPrelim.push({ loc, score, section, regionMeta });
    }
  }

  const hasLocalDatasetMatch =
    scoredPrelim.length > 0 || matchingSections.length > 0;

  const scopeEvaluation = evaluateGta6Scope(trimmed, {
    surface: 'map-search',
    hasLocalDatasetMatch,
  });

  if (!scopeEvaluation.allowed) {
    return {
      query: trimmed,
      regionFilter,
      allowed: false,
      scopeEvaluation,
      results: [],
      matchingSections: [],
      sectorDossier:
        regionFilter !== 'all'
          ? buildLeonidaSectorDossier(
              regionFilter,
              locations,
              sections,
              elevationGrid
            )
          : null,
      sourceStatus: 'gtadb-local',
      attributionLabel: LEONIDA_ENRICHMENT_SOURCE_LABEL,
    };
  }

  scoredPrelim.sort((a, b) => b.score - a.score);
  const top = scoredPrelim.slice(0, Math.max(1, limit));

  const results: LeonidaEnrichedPoiResult[] = top.map(
    ({ loc, score, section, regionMeta }) => {
      const wp = getWorldPoint(loc);
      const elev =
        loc.groundElevation ??
        (elevationGrid ? sampleElevationMeters(elevationGrid, wp.x, wp.y) : null);
      const shipwreckSpec = getShipwreckSiteSpec(loc);
      const linkedMission = resolveLinkedMissionForPoi(loc, missions);

      const nearbyAnchors: NearbyLeonidaAnchor[] = scopedLocations
        .filter((other) => other.seed.id !== loc.seed.id)
        .map((other) => {
          const owp = getWorldPoint(other);
          return {
            id: other.seed.id,
            label: other.seed.gameLabel,
            categoryLabel:
              other.seed.subCategoryLabel ??
              other.seed.categoryHint ??
              other.seed.layerId,
            distanceMeters: Math.round(Math.hypot(owp.x - wp.x, owp.y - wp.y)),
            location: other,
          };
        })
        .sort((a, b) => a.distanceMeters - b.distanceMeters)
        .slice(0, 3);

      const counterpartNote =
        loc.seed.trivia?.explanation ||
        shipwreckSpec?.note ||
        loc.seed.gameNote ||
        regionMeta.description;

      const wikiUrl =
        loc.wikiSourceUrl ??
        loc.websiteUri ??
        buildWikigtaviLocationUrl({
          label: loc.seed.gameLabel,
          regionId: loc.seed.regionId,
          district: section?.name ?? loc.seed.gameDistrict,
          categoryLabel: loc.seed.subCategoryLabel ?? loc.seed.categoryHint,
        });

      return {
        id: loc.seed.id,
        location: loc,
        regionMeta,
        county: loc.county ?? section?.county ?? regionMeta.county,
        municipality:
          loc.municipality ?? section?.municipality ?? loc.seed.gameDistrict,
        sectionName: section?.name ?? loc.seed.gameDistrict,
        chapter: resolvePoiChapter(loc),
        elevationMeters:
          elev !== null && Number.isFinite(elev) ? Number(elev.toFixed(1)) : null,
        worldPoint: wp,
        counterpartNote,
        shipwreckSpec,
        linkedMission,
        wikiUrl,
        nearbyAnchors,
        matchScore: Number(score.toFixed(1)),
      };
    }
  );

  const activeRegionForDossier: LeonidaRegionId | null =
    regionFilter !== 'all'
      ? regionFilter
      : results[0]?.regionMeta.id ?? null;

  const sectorDossier = activeRegionForDossier
    ? buildLeonidaSectorDossier(
        activeRegionForDossier,
        locations,
        sections,
        elevationGrid
      )
    : null;

  return {
    query: trimmed,
    regionFilter,
    allowed: true,
    scopeEvaluation,
    results,
    matchingSections,
    sectorDossier,
    sourceStatus: 'gtadb-local',
    attributionLabel: LEONIDA_ENRICHMENT_SOURCE_LABEL,
  };
}
