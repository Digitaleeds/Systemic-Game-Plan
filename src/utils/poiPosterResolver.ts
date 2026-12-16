import type { LeonidaRegionId, ResolvedLocation } from '../types/map';
import { resolvePoiChapter } from './mapLogic';
import {
  GTA6_STORY_MISSIONS,
  type StoryMissionSpec,
} from './missionTrackerLogic';

export type PosterArchetypeId =
  | 'vice-neon-heist'
  | 'leonida-keys-reef'
  | 'port-gellhorn-docks'
  | 'grassrivers-airboat'
  | 'ambrosia-convoy'
  | 'mount-kalaga-ridge';

export interface MissionPosterAsset {
  id: PosterArchetypeId;
  src: string;
  alt: string;
  caption: string;
  accentHex: string;
}

export const POI_POSTER_CATALOG: Record<PosterArchetypeId, MissionPosterAsset> =
  {
    'vice-neon-heist': {
      id: 'vice-neon-heist',
      src: '/src/assets/images/poster_vice_neon_heist_1795940802718.jpg',
      alt: 'Vice City twilight boulevard and downtown skyline key-art poster',
      caption: 'Vice City & Ocean Beach Key Art',
      accentHex: '#EC4899',
    },
    'leonida-keys-reef': {
      id: 'leonida-keys-reef',
      src: '/src/assets/images/poster_leonida_keys_reef_1795940804631.jpg',
      alt: 'Leonida Keys turquoise reef, sunken shipwreck, and smuggling speedboat poster',
      caption: 'Leonida Keys & Coastal Reef Key Art',
      accentHex: '#14B8A6',
    },
    'port-gellhorn-docks': {
      id: 'port-gellhorn-docks',
      src: '/src/assets/images/poster_port_gellhorn_docks_1795940805575.jpg',
      alt: 'Port Gellhorn freight terminal gantry cranes and neon harbor motel poster',
      caption: 'Port Gellhorn Harbor & Docks Key Art',
      accentHex: '#F59E0B',
    },
    'grassrivers-airboat': {
      id: 'grassrivers-airboat',
      src: '/src/assets/images/poster_grassrivers_airboat_1795940806620.jpg',
      alt: 'Grassrivers cypress wetlands twilight airboat run poster',
      caption: 'Grassrivers Wetlands Key Art',
      accentHex: '#10B981',
    },
    'ambrosia-convoy': {
      id: 'ambrosia-convoy',
      src: '/src/assets/images/poster_ambrosia_convoy_1795940807297.jpg',
      alt: 'Ambrosia industrial refinery and Lake Leonida levee convoy poster',
      caption: 'Ambrosia Industrial Heartland Key Art',
      accentHex: '#D946EF',
    },
    'mount-kalaga-ridge': {
      id: 'mount-kalaga-ridge',
      src: '/src/assets/images/poster_mount_kalaga_ridge_1795940809539.jpg',
      alt: 'Mount Kalaga pine highlands, clifftop estate, and relay tower poster',
      caption: 'Mount Kalaga Highlands Key Art',
      accentHex: '#A855F7',
    },
  };

function posterForRegion(regionId: LeonidaRegionId): MissionPosterAsset {
  switch (regionId) {
    case 'leonida-keys':
      return POI_POSTER_CATALOG['leonida-keys-reef'];
    case 'port-gellhorn':
      return POI_POSTER_CATALOG['port-gellhorn-docks'];
    case 'grassrivers':
      return POI_POSTER_CATALOG['grassrivers-airboat'];
    case 'ambrosia':
      return POI_POSTER_CATALOG['ambrosia-convoy'];
    case 'mount-kalaga':
      return POI_POSTER_CATALOG['mount-kalaga-ridge'];
    case 'vice-city':
    case 'vice-beach':
    default:
      return POI_POSTER_CATALOG['vice-neon-heist'];
  }
}

/**
 * Resolves a Story Mission to its matching high-resolution GTA 6 Key-Art Poster.
 */
export function resolveMissionPoster(
  mission: StoryMissionSpec
): MissionPosterAsset {
  if (mission.id === 'ch5-vice-finale-score') {
    return POI_POSTER_CATALOG['vice-neon-heist'];
  }
  return posterForRegion(mission.regionId);
}

/**
 * Deterministically resolves any clicked map POI to a high-quality mission/biome poster
 * matching its shipwreck/coastal, harbor, wetlands, industrial, highlands, or Vice City identity.
 */
export function resolvePoiPoster(
  location: ResolvedLocation
): MissionPosterAsset {
  const sub = (location.seed.subCategoryId ?? '').toLowerCase();
  const layer = location.seed.layerId;
  const text = [
    location.seed.gameLabel,
    location.seed.gameDistrict,
    location.seed.regionName,
    location.seed.gameNote,
    ...(location.gtadbCategories ?? []),
  ]
    .join(' ')
    .toLowerCase();

  // Priority 1: Shipwrecks, marine salvage, reef & Keys coast
  if (
    sub === 'shipwreck' ||
    /shipwreck|wreck|reef|shoal|key\b|keys\b|marina|lighthouse|dive/.test(text)
  ) {
    return POI_POSTER_CATALOG['leonida-keys-reef'];
  }

  // Priority 2: Explicit region match for distinct biomes
  if (location.seed.regionId === 'mount-kalaga' || /kalaga|mountain|ridge|canyon|observatory|estate/.test(text)) {
    return POI_POSTER_CATALOG['mount-kalaga-ridge'];
  }
  if (location.seed.regionId === 'grassrivers' || /grassrivers|swamp|wetland|marsh|airboat|cypress|alligator/.test(text)) {
    return POI_POSTER_CATALOG['grassrivers-airboat'];
  }
  if (location.seed.regionId === 'ambrosia' || /ambrosia|refinery|sugar mill|levee|lake leonida|quarry/.test(text)) {
    return POI_POSTER_CATALOG['ambrosia-convoy'];
  }
  if (
    location.seed.regionId === 'port-gellhorn' ||
    /gellhorn|container|freight|cargo|pawn|motel|harbor|dock|port\b/.test(text)
  ) {
    return POI_POSTER_CATALOG['port-gellhorn-docks'];
  }
  if (location.seed.regionId === 'leonida-keys' || layer === 'beach') {
    return POI_POSTER_CATALOG['leonida-keys-reef'];
  }

  // Priority 3: Layer-based flavor when inside generic regions
  if (layer === 'wilderness') {
    return POI_POSTER_CATALOG['grassrivers-airboat'];
  }
  if (layer === 'transit') {
    return POI_POSTER_CATALOG['port-gellhorn-docks'];
  }

  // Priority 4: Chapter fallback for Vice City / Vice Beach / landmarks / missions
  const chapter = resolvePoiChapter(location);
  if (chapter === 5) return POI_POSTER_CATALOG['mount-kalaga-ridge'];
  if (chapter === 4) return POI_POSTER_CATALOG['ambrosia-convoy'];
  if (chapter === 2) return POI_POSTER_CATALOG['port-gellhorn-docks'];
  return POI_POSTER_CATALOG['vice-neon-heist'];
}

/**
 * Finds the most relevant GTA 6 Story Mission for a clicked map POI so the inspector
 * can link straight to its walkthrough in the Strategy Guide.
 */
export function resolveLinkedMissionForPoi(
  location: ResolvedLocation,
  missions: ReadonlyArray<StoryMissionSpec> = GTA6_STORY_MISSIONS
): StoryMissionSpec {
  if (location.seed.linkedMissionId) {
    const linked = missions.find((m) => m.id === location.seed.linkedMissionId);
    if (linked) return linked;
  }

  if (location.seed.id.startsWith('mission-')) {
    const rawId = location.seed.id.slice('mission-'.length);
    const exact = missions.find((m) => m.id === rawId);
    if (exact) return exact;
  }

  const poiChapter = resolvePoiChapter(location);
  const sameRegionAndChapter = missions.find(
    (m) => m.regionId === location.seed.regionId && m.chapter === poiChapter
  );
  if (sameRegionAndChapter) return sameRegionAndChapter;

  const sameRegion = missions.find(
    (m) => m.regionId === location.seed.regionId
  );
  if (sameRegion) return sameRegion;

  const sameChapter = missions.find((m) => m.chapter === poiChapter);
  return sameChapter ?? missions[0];
}
