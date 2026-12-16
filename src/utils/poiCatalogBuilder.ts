import {
  POI_GROUP_BY_ID,
  POI_SUBCATEGORIES,
  type PoiBiome,
  type PoiSubCategoryDef,
} from '../data/poiCatalogSpec';
import type {
  GtadbSection,
  GtadbWorldPoint,
  ResolvedLocation,
  StoryChapterNumber,
} from '../types/map';
import {
  findSectionAtPoint,
  GTADB_REGION_JUMPS,
  gtadbWorldToLegacyMapPoint,
  inferRegionFromGtadb,
  pointInPolygon,
} from './gtadbGeo';
import { GTA6_STORY_MISSIONS } from './missionTrackerLogic';
import { LEONIDA_SHIPWRECK_SITES } from './waterBathymetry';
import { buildWikigtaviLocationUrl } from './wikigtaviSource';

export interface RawGtadbLandmarkAnchor {
  id: string;
  name: string;
  fullLabel: string;
  worldPoint: GtadbWorldPoint;
  categories: string[];
  inGamePhotoUrl: string | null;
}

interface CoreNamedSeed {
  title: string;
  note: string;
  activities: string[];
  chapter: StoryChapterNumber;
  worldHint?: GtadbWorldPoint;
  linkedMissionId?: string;
}

const STORY_MISSION_SEEDS: CoreNamedSeed[] = [
  ...GTA6_STORY_MISSIONS.map((m) => ({
    title: m.title,
    note: m.summary,
    activities: m.objectives.map((o) => o.label),
    chapter: m.chapter,
    worldHint: m.worldPoint,
    linkedMissionId: m.id,
  })),
  {
    title: 'Crosstown Armored Sweep',
    note: 'Box in a Gruppe Sechs bullion convoy crossing the Vice Bay Causeway.',
    activities: ['Block causeway span', 'Transfer gold bars to escape boat'],
    chapter: 3 as StoryChapterNumber,
    worldHint: { x: 420, y: 260 },
    linkedMissionId: 'ch3-starfish-causeway-job',
  },
  {
    title: 'Vice International Tarmac',
    note: 'Intercept a chartered jet rolling down Runway 27 at Vice Intl Airport.',
    activities: ['Cut perimeter fence', 'Board cargo ramp at takeoff speed'],
    chapter: 3 as StoryChapterNumber,
    worldHint: { x: -1620, y: -640 },
    linkedMissionId: 'ch3-metro-rail-switch',
  },
  {
    title: 'Sawgrass Drop Zone',
    note: 'Recover parachuted weapon crates before rival crews scour Pelican Valley.',
    activities: ['Track smoke flares', 'Defend airboat extraction dock'],
    chapter: 4 as StoryChapterNumber,
    worldHint: { x: -3890, y: -3950 },
    linkedMissionId: 'ch4-grassrivers-airboat-hunt',
  },
  {
    title: 'Lummox Lookout Relay',
    note: 'Tap into the Mount Kalaga firewatch relay tower to track federal sweeps.',
    activities: ['Climb firewatch tower', 'Decrypt satellite transponder'],
    chapter: 5 as StoryChapterNumber,
    worldHint: { x: -2920, y: 6620 },
    linkedMissionId: 'ch5-kalaga-observatory-infil',
  },
  {
    title: 'Federal Reserve Vice Score',
    note: 'Multi-approach vault heist beneath the Downtown Vice City financial core.',
    activities: ['Cut subterranean fiber', 'Drill primary vault & escape by harbor'],
    chapter: 5 as StoryChapterNumber,
    worldHint: { x: -490, y: 120 },
    linkedMissionId: 'ch5-vice-finale-score',
  },
];

const MISSION_ITEM_PREFIXES = [
  'Encrypted Burner Phone',
  'Security Keycard',
  'Thermal Vault Drill',
  'Getaway Plate Kit',
  'Signal Jammer Crate',
  'Dockyard Manifest',
  'Blueprint Roll',
  'Harbor Dive Gear',
  'Armored Vest Case',
  'Police Scanner Rig',
  'Smuggler Transponder',
  'Forgery Ledger',
];

const RANDOM_EVENT_PREFIXES = [
  'Armored Truck Ambush',
  'Gator Wrangling Standoff',
  'Beachfront Street Brawl',
  'Rogue Tow Truck Chase',
  'High-Speed Patrol Pursuit',
  'Swamp Contraband Drop',
  'Yacht Slip Mugging',
  'Pawn Shop Stickup',
  'Highway Cargo Spill',
  'Midnight Street Drifter',
  'Marina Smuggler Handoff',
  'Stranded Motorist Trap',
];

const RACE_PREFIXES = [
  'Ocean Drive Midnight Sprint',
  'Venetian Causeway Circuit',
  'Port Gellhorn Dockyard Drift',
  'Leonida Keys Bridge Run',
  'Grassrivers Airboat Slalom',
  'Mount Kalaga Ridge Rally',
  'Ambrosia Highway Cannonball',
  'Vice Beach Boardwalk GP',
  'Crosstown Expressway Time Trial',
  'Starfish Island Jet-Ski Cup',
  'Vice Metro Underground Sprint',
  'Lake Leonida Perimeter Dash',
];

const EASTER_EGG_PREFIXES = [
  'Vice 1986 Chainsaw Apartment',
  'Grassrivers Skunk Ape Tracks',
  'Sunken Neon Flamingo Reef',
  'Mount Kalaga Ghost Beacon',
  'Key Lento Pirate Signal',
  'Tommy’s Retro Hawaiian Shirt',
  'Abandoned Airboat Cult Shrine',
  'Vice Beach UFO Light Column',
  'Crashed Smuggler Plane Hull',
  'Midnight Radio 88.3 Relay',
  'Alligator Alley Lost Vault',
  'Starfish Island Time Capsule',
];

/** Deterministic fast PRNG (Mulberry32) so every POI has identical coordinates across reloads. */
function createSeededRng(seedStr: string): () => number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < seedStr.length; i++) {
    h ^= seedStr.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  let a = h >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Fallback land clusters if GTADB sections.json has not loaded yet */
const FALLBACK_LAND_CENTERS: Array<{
  name: string;
  biome: PoiBiome;
  x: number;
  y: number;
  rx: number;
  ry: number;
}> = [
  { name: 'Downtown Vice City', biome: 'downtown', x: -550, y: -60, rx: 950, ry: 850 },
  { name: 'Vice Beach', biome: 'beach', x: 1620, y: 820, rx: 460, ry: 1500 },
  { name: 'Little Cuba', biome: 'urban', x: -1850, y: 150, rx: 950, ry: 850 },
  { name: 'Wynwood Arts', biome: 'urban', x: -320, y: 1280, rx: 920, ry: 780 },
  { name: 'Port Gellhorn', biome: 'industrial', x: -6780, y: 3760, rx: 1250, ry: 950 },
  { name: 'Ambrosia', biome: 'industrial', x: -2820, y: 3980, rx: 1150, ry: 820 },
  { name: 'Kelly Suburbs', biome: 'suburban', x: -4950, y: 2450, rx: 1450, ry: 980 },
  { name: 'Vice North Suburbs', biome: 'suburban', x: -650, y: 2650, rx: 1350, ry: 850 },
  { name: 'Grassrivers Marsh', biome: 'wilderness', x: -4250, y: -3950, rx: 1450, ry: 1100 },
  { name: 'Mount Kalaga', biome: 'wilderness', x: -3320, y: 6250, rx: 1750, ry: 1100 },
  { name: 'Leonida Keys', biome: 'water-coastal', x: -2640, y: -5820, rx: 1600, ry: 650 },
  { name: 'Vice Expressway', biome: 'highway', x: -2450, y: 1350, rx: 2200, ry: 1600 },
];

/** Authentic coastal & offshore reef anchors for Underwater Discovery & Shipwrecks */
const OFFSHORE_WATER_ANCHORS: Array<{
  name: string;
  x: number;
  y: number;
  rx: number;
  ry: number;
}> = [
  { name: 'Vice Beach Reef', x: 2420, y: 850, rx: 320, ry: 1900 },
  { name: 'Biscayne Outer Shelf', x: 1850, y: -2450, rx: 720, ry: 1150 },
  { name: 'Key Lento Shoals', x: -2150, y: -6780, rx: 1950, ry: 480 },
  { name: 'Gator Keys Channel', x: -4720, y: -5640, rx: 950, ry: 680 },
  { name: 'Watson Bay Approaches', x: -8320, y: 2950, rx: 520, ry: 1250 },
  { name: 'Lake Leonida Deep Basin', x: -3280, y: 2420, rx: 680, ry: 520 },
];

const COASTAL_EDGE_ANCHORS: Array<{
  name: string;
  x: number;
  y: number;
  rx: number;
  ry: number;
}> = [
  { name: 'Ocean Beach Shoreline', x: 1920, y: 740, rx: 180, ry: 1450 },
  { name: 'Vice Bayfront', x: 520, y: -280, rx: 340, ry: 920 },
  { name: 'Port Gellhorn Harbor', x: -7420, y: 3460, rx: 460, ry: 620 },
  { name: 'Leonida Keys Pier', x: -2680, y: -6040, rx: 1450, ry: 340 },
  { name: 'Grassrivers Mangrove Edge', x: -4920, y: -4280, rx: 560, ry: 680 },
  { name: 'Lake Leonida Shore', x: -2940, y: 3120, rx: 760, ry: 420 },
];

function classifySectionBiome(sec: GtadbSection): PoiBiome {
  const hay = `${sec.name} ${sec.municipality} ${sec.county}`.toLowerCase();
  if (
    hay.includes('beach') ||
    hay.includes('ocean') ||
    hay.includes('starfish') ||
    hay.includes('key') ||
    hay.includes('bay')
  ) {
    return 'beach';
  }
  if (
    hay.includes('downtown') ||
    hay.includes('brickell') ||
    hay.includes('midtown') ||
    hay.includes('vice point')
  ) {
    return 'downtown';
  }
  if (
    hay.includes('port') ||
    hay.includes('ambrosia') ||
    hay.includes('industrial') ||
    hay.includes('airport') ||
    hay.includes('dock') ||
    hay.includes('refinery')
  ) {
    return 'industrial';
  }
  if (
    hay.includes('grassrivers') ||
    hay.includes('kalaga') ||
    hay.includes('lummox') ||
    hay.includes('swamp') ||
    hay.includes('forest') ||
    hay.includes('park') ||
    hay.includes('marsh')
  ) {
    return 'wilderness';
  }
  if (
    hay.includes('heights') ||
    hay.includes('gardens') ||
    hay.includes('estates') ||
    hay.includes('hills') ||
    hay.includes('springs') ||
    hay.includes('kelly')
  ) {
    return 'suburban';
  }
  return 'urban';
}

function samplePointInsideSection(
  sec: GtadbSection,
  rng: () => number
): GtadbWorldPoint {
  const [minX, minY, maxX, maxY] = sec.bounds;
  const spanX = Math.max(10, maxX - minX);
  const spanY = Math.max(10, maxY - minY);
  if (sec.points.length >= 3) {
    for (let attempt = 0; attempt < 24; attempt++) {
      // Slight inset margin (6%) so points stay cleanly inside neighborhood boundaries
      const rx = minX + (0.06 + rng() * 0.88) * spanX;
      const ry = minY + (0.06 + rng() * 0.88) * spanY;
      if (pointInPolygon(rx, ry, sec.points)) {
        return { x: Number(rx.toFixed(1)), y: Number(ry.toFixed(1)) };
      }
    }
  }
  // Safe deterministic jitter near polygon centroid
  const jitterX = (rng() - 0.5) * Math.min(260, spanX * 0.35);
  const jitterY = (rng() - 0.5) * Math.min(260, spanY * 0.35);
  return {
    x: Number((sec.center.x + jitterX).toFixed(1)),
    y: Number((sec.center.y + jitterY).toFixed(1)),
  };
}

function buildSectionPools(sections: GtadbSection[]): Record<PoiBiome, GtadbSection[]> {
  const allValid = sections.filter(
    (s) =>
      Number.isFinite(s.center.x) &&
      Number.isFinite(s.center.y) &&
      s.bounds[2] - s.bounds[0] > 40 &&
      s.bounds[3] - s.bounds[1] > 40
  );

  const pools: Record<PoiBiome, GtadbSection[]> = {
    urban: [],
    downtown: [],
    beach: [],
    suburban: [],
    industrial: [],
    wilderness: [],
    highway: [],
    'water-coastal': [],
    'water-offshore': [],
    'any-land': allValid,
  };

  for (const sec of allValid) {
    const b = classifySectionBiome(sec);
    pools[b].push(sec);
    if (b === 'downtown' || b === 'beach') {
      pools.urban.push(sec);
    }
    if (b === 'urban' || b === 'suburban' || b === 'industrial') {
      pools.highway.push(sec);
    }
    if (b === 'beach') {
      pools['water-coastal'].push(sec);
    }
  }

  // Ensure every land biome pool has at least fallback sections if scarce
  for (const key of [
    'urban',
    'downtown',
    'beach',
    'suburban',
    'industrial',
    'wilderness',
    'highway',
  ] as PoiBiome[]) {
    if (pools[key].length === 0) {
      pools[key] = allValid;
    }
  }

  return pools;
}

function sampleWorldPointForBiome(
  biome: PoiBiome,
  pools: Record<PoiBiome, GtadbSection[]>,
  sections: GtadbSection[],
  rng: () => number
): { worldPoint: GtadbWorldPoint; section: GtadbSection | null; fallbackDistrict: string } {
  if (biome === 'water-offshore') {
    const band =
      OFFSHORE_WATER_ANCHORS[Math.floor(rng() * OFFSHORE_WATER_ANCHORS.length)];
    for (let i = 0; i < 10; i++) {
      const wx = band.x + (rng() - 0.5) * 2 * band.rx;
      const wy = band.y + (rng() - 0.5) * 2 * band.ry;
      // Keep offshore discoveries & shipwrecks strictly outside land neighborhood polygons
      if (!findSectionAtPoint(sections, wx, wy)) {
        return {
          worldPoint: { x: Number(wx.toFixed(1)), y: Number(wy.toFixed(1)) },
          section: null,
          fallbackDistrict: band.name,
        };
      }
    }
    return {
      worldPoint: {
        x: Number((band.x + (rng() - 0.5) * band.rx).toFixed(1)),
        y: Number((band.y + (rng() - 0.5) * band.ry).toFixed(1)),
      },
      section: null,
      fallbackDistrict: band.name,
    };
  }

  if (biome === 'water-coastal') {
    const band =
      COASTAL_EDGE_ANCHORS[Math.floor(rng() * COASTAL_EDGE_ANCHORS.length)];
    const wx = band.x + (rng() - 0.5) * 2 * band.rx;
    const wy = band.y + (rng() - 0.5) * 2 * band.ry;
    const sec = findSectionAtPoint(sections, wx, wy);
    return {
      worldPoint: { x: Number(wx.toFixed(1)), y: Number(wy.toFixed(1)) },
      section: sec,
      fallbackDistrict: sec?.name ?? band.name,
    };
  }

  const pool = pools[biome];
  if (pool && pool.length > 0) {
    const sec = pool[Math.floor(rng() * pool.length)];
    const pt = samplePointInsideSection(sec, rng);
    return {
      worldPoint: pt,
      section: sec,
      fallbackDistrict: sec.name,
    };
  }

  // Fallback before sections.json resolves: deterministic Leonida region clusters
  const matchingFallbacks = FALLBACK_LAND_CENTERS.filter(
    (c) => biome === 'any-land' || c.biome === biome
  );
  const chosenPool =
    matchingFallbacks.length > 0 ? matchingFallbacks : FALLBACK_LAND_CENTERS;
  const cluster = chosenPool[Math.floor(rng() * chosenPool.length)];
  const angle = rng() * Math.PI * 2;
  const dist = Math.sqrt(rng());
  return {
    worldPoint: {
      x: Number((cluster.x + Math.cos(angle) * cluster.rx * dist).toFixed(1)),
      y: Number((cluster.y + Math.sin(angle) * cluster.ry * dist).toFixed(1)),
    },
    section: null,
    fallbackDistrict: cluster.name,
  };
}

function matchRealAnchorsForSubCategory(
  sub: PoiSubCategoryDef,
  rawAnchors: RawGtadbLandmarkAnchor[],
  usedAnchorIds: Set<string>
): RawGtadbLandmarkAnchor[] {
  if (!sub.matchKeywords || sub.matchKeywords.length === 0 || rawAnchors.length === 0) {
    return [];
  }
  const matched: RawGtadbLandmarkAnchor[] = [];
  for (const anchor of rawAnchors) {
    if (matched.length >= sub.count) break;
    if (usedAnchorIds.has(anchor.id)) continue;
    const hay = `${anchor.name} ${anchor.fullLabel} ${anchor.categories.join(' ')}`.toLowerCase();
    if (sub.matchKeywords.some((kw) => hay.includes(kw))) {
      matched.push(anchor);
      usedAnchorIds.add(anchor.id);
    }
  }
  return matched;
}

function buildCoreGameplayEntry(
  sub: PoiSubCategoryDef,
  index: number,
  worldPoint: GtadbWorldPoint,
  districtLabel: string
): {
  title: string;
  note: string;
  activities?: string[];
  chapter?: StoryChapterNumber;
  worldPoint: GtadbWorldPoint;
  linkedMissionId?: string;
} {
  if (sub.id === 'story-mission') {
    if (index < STORY_MISSION_SEEDS.length) {
      const s = STORY_MISSION_SEEDS[index];
      return {
        title: s.title,
        note: s.note,
        activities: s.activities,
        chapter: s.chapter,
        worldPoint: s.worldHint ?? worldPoint,
        linkedMissionId: s.linkedMissionId,
      };
    }
    const chapter = ((index % 5) + 1) as StoryChapterNumber;
    return {
      title: `${districtLabel} Operation #${index + 1}`,
      note: `Chapter ${chapter} story mission set in ${districtLabel}.`,
      activities: ['Meet mission contact', 'Complete primary Leonida objective'],
      chapter,
      worldPoint,
    };
  }

  if (sub.id === 'mission-item') {
    const prefix = MISSION_ITEM_PREFIXES[index % MISSION_ITEM_PREFIXES.length];
    return {
      title: `${prefix} · ${districtLabel}`,
      note: `Mission-related item cache located in ${districtLabel}.`,
      activities: ['Collect mission prep item', 'Deliver to active heist board'],
      worldPoint,
    };
  }

  if (sub.id === 'random-event') {
    const prefix = RANDOM_EVENT_PREFIXES[index % RANDOM_EVENT_PREFIXES.length];
    return {
      title: `${prefix} (${districtLabel})`,
      note: `Emergent Leonida freeroam encounter triggered around ${districtLabel}.`,
      activities: ['Intervene or loot reward', 'Escape local patrol response'],
      worldPoint,
    };
  }

  if (sub.id === 'race') {
    const prefix = RACE_PREFIXES[index % RACE_PREFIXES.length];
    return {
      title: index < RACE_PREFIXES.length ? prefix : `${prefix} II (${districtLabel})`,
      note: `Timed Leonida street, rally, or coastal race starting in ${districtLabel}.`,
      activities: ['Enter starting grid', 'Beat gold lap record'],
      worldPoint,
    };
  }

  if (sub.id === 'easter-egg') {
    const prefix = EASTER_EGG_PREFIXES[index % EASTER_EGG_PREFIXES.length];
    return {
      title: index < EASTER_EGG_PREFIXES.length ? prefix : `${prefix} Clue (${districtLabel})`,
      note: `Secret Leonida easter egg & world mystery discovered near ${districtLabel}.`,
      activities: ['Inspect environmental clue', 'Document hidden lore reference'],
      worldPoint,
    };
  }

  return {
    title: `${sub.label} #${index + 1}`,
    note: sub.noteTemplate,
    worldPoint,
  };
}

/**
 * Builds the strict State of Leonida POI catalog containing ONLY:
 * 1. Core Gameplay POIs (Story Missions, Mission Items, Random Events, Races, Easter Eggs)
 * 2. Every exact category & item count from the 4 uploaded reference images.
 * Zero generic/unnamed GTADB buildings are ever included.
 */
export function buildStrictLeonidaCatalog(
  sections: GtadbSection[],
  rawAnchors: RawGtadbLandmarkAnchor[] = []
): ResolvedLocation[] {
  const sectionPools = buildSectionPools(sections);
  const usedAnchorIds = new Set<string>();
  const locations: ResolvedLocation[] = [];

  for (const sub of POI_SUBCATEGORIES) {
    const rng = createSeededRng(`leonida-strict-v1:${sub.id}`);
    const groupDef = POI_GROUP_BY_ID[sub.groupId];
    const matchedAnchors = matchRealAnchorsForSubCategory(
      sub,
      rawAnchors,
      usedAnchorIds
    );

    for (let i = 0; i < sub.count; i++) {
      const anchor = i < matchedAnchors.length ? matchedAnchors[i] : null;

      let worldPoint: GtadbWorldPoint;
      let sec: GtadbSection | null = null;
      let districtLabel: string;

      if (anchor) {
        worldPoint = anchor.worldPoint;
        sec = findSectionAtPoint(sections, worldPoint.x, worldPoint.y);
        districtLabel = sec?.name || anchor.fullLabel.split(',')[1]?.trim() || 'Vice City';
      } else {
        const sampled = sampleWorldPointForBiome(
          sub.biome,
          sectionPools,
          sections,
          rng
        );
        worldPoint = sampled.worldPoint;
        sec = sampled.section;
        districtLabel = sampled.fallbackDistrict;
      }

      let displayName: string;
      let gameNote: string;
      let activities: string[] | undefined;
      let chapter: StoryChapterNumber | undefined;
      let linkedMissionId: string | undefined;

      const shipwreckSpec =
        sub.id === 'shipwreck' ? LEONIDA_SHIPWRECK_SITES[i] : undefined;

      if (shipwreckSpec) {
        worldPoint = shipwreckSpec.worldPoint;
        sec = null;
        districtLabel = shipwreckSpec.district;
        displayName = shipwreckSpec.title;
        gameNote = shipwreckSpec.note;
        activities = shipwreckSpec.activities;
      } else if (sub.groupId === 'missions') {
        const built = buildCoreGameplayEntry(sub, i, worldPoint, districtLabel);
        worldPoint = built.worldPoint;
        sec = findSectionAtPoint(sections, worldPoint.x, worldPoint.y) ?? sec;
        if (sec) districtLabel = sec.name;
        displayName = built.title;
        gameNote = built.note;
        activities = built.activities;
        chapter = built.chapter;
        linkedMissionId = built.linkedMissionId;
      } else if (anchor) {
        displayName = anchor.name;
        gameNote = `${sub.label} · ${sub.noteTemplate}`;
      } else {
        const numLabel = sub.count > 1 ? ` #${i + 1}` : '';
        displayName =
          sub.groupId === 'cards' || sub.groupId === 'ahol'
            ? `${sub.label}${numLabel}`
            : `${sub.label}${numLabel} · ${districtLabel}`;
        gameNote = `${sub.noteTemplate} Located in ${districtLabel}.`;
      }

      const { regionId, regionName } = inferRegionFromGtadb(
        `${displayName} ${districtLabel}`,
        worldPoint,
        sec
      );

      // Keep Mission Hints / Story Missions smoothly grounded within Leonida region jumps if sections empty
      if (sections.length === 0 && !Number.isFinite(worldPoint.x)) {
        const fallbackJump = GTADB_REGION_JUMPS[i % GTADB_REGION_JUMPS.length];
        worldPoint = fallbackJump.worldCenter;
      }

      const mapPoint = gtadbWorldToLegacyMapPoint(worldPoint);
      const id = `cat-${sub.id}-${i + 1}`;
      const categoryHint =
        shipwreckSpec?.depthHint || `${sub.categoryHint} · ${regionName}`;
      const wikiUrl = buildWikigtaviLocationUrl({
        label: displayName,
        regionId,
        district: districtLabel,
        categoryLabel: sub.label,
      });

      locations.push({
        seed: {
          id,
          layerId: sub.layerId,
          poiGroupId: sub.groupId,
          subCategoryId: sub.id,
          subCategoryLabel: sub.label,
          regionId,
          regionName,
          gameDistrict: districtLabel,
          gameLabel: displayName,
          gameNote,
          categoryHint,
          sourceTag: anchor ? 'GTADB Live' : 'WikiGTAVI',
          chapter,
          linkedMissionId,
          mapPoint,
          worldPoint,
          activities,
          focusTilt: 48,
          focusHeading: 338,
          focusZoom: 16.4,
          focusRange: 620,
        },
        placeId: anchor ? `gtadb-${anchor.id}` : id,
        gtadbId: anchor?.id,
        gtadbCategories: [groupDef.label, sub.label],
        county: sec?.county || undefined,
        municipality: sec?.municipality || undefined,
        mapPoint,
        worldPoint,
        inGamePhotoUrl: anchor?.inGamePhotoUrl ?? null,
        prominence: sub.prominence + (anchor?.inGamePhotoUrl ? 0.3 : 0),
        rating: null,
        userRatingCount: null,
        photoUrl: anchor?.inGamePhotoUrl ?? null,
        websiteUri: wikiUrl,
        wikiSourceUrl: wikiUrl,
        placesResolved: true,
      });
    }
  }

  // Sort high-priority Core Gameplay POIs first, then locations, then collectibles
  locations.sort((a, b) => (b.prominence ?? 0) - (a.prominence ?? 0));
  return locations;
}
