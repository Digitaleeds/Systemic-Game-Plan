import type {
  CodexDatabaseId,
  CodexDatabaseMeta,
  CodexEntry,
  CodexPillarMeta,
  RadioTrackItem,
} from '../types/codex.ts';
import type { GtadbWorldPoint, LeonidaRegionId } from '../types/map.ts';
import { GTA6_STORY_MISSIONS } from '../utils/missionTrackerLogic.ts';
import { buildWikigtaviLocationUrl } from '../utils/wikigtaviSource.ts';

export const LEONIDA_CODEX_BASELINE_VERSION = '2026.12.12-full-12db';

export const LEONIDA_CODEX_PILLARS: CodexPillarMeta[] = [
  {
    id: 'people-world',
    label: 'People & World',
    subtitle: 'Characters, regions, crews, and Leonida fauna',
    databases: ['characters', 'locations', 'gangs', 'wildlife'],
  },
  {
    id: 'arsenal',
    label: 'Arsenal',
    subtitle: 'Firearms, tactical gear, vehicles, and safehouses',
    databases: ['weapons', 'equipment', 'vehicles', 'properties'],
  },
  {
    id: 'life-culture',
    label: 'Life & Culture',
    subtitle: 'Missions, pastimes, storefronts, fences, and radio',
    databases: ['missions', 'activities', 'businesses', 'radio'],
  },
];

export const LEONIDA_CODEX_DATABASES: CodexDatabaseMeta[] = [
  {
    id: 'characters',
    pillar: 'people-world',
    label: 'Characters',
    targetCount: 69,
    description:
      'Protagonists (Lucia Caminos, Jason Duval), supporting cast, voice actors, affiliations, and story status.',
    keyFieldsLabel: 'Voice Actors · Affiliations · Story Status',
  },
  {
    id: 'locations',
    pillar: 'people-world',
    label: 'Locations',
    targetCount: 49,
    description:
      'Regions and sectors across the State of Leonida (Vice City, Leonida Keys, Grassrivers, Port Gellhorn, Ambrosia, Mount Kalaga).',
    keyFieldsLabel: 'Regions · Counties · Coordinates',
  },
  {
    id: 'gangs',
    pillar: 'people-world',
    label: 'Gangs',
    targetCount: 11,
    description:
      'Street crews, syndicates, territories, and faction leaders (e.g., Kingfishers, Dodos Rising).',
    keyFieldsLabel: 'Leaders · Territories · Rivals',
  },
  {
    id: 'wildlife',
    pillar: 'people-world',
    label: 'Wildlife',
    targetCount: 56,
    description:
      'Native fauna across land, air, and water (e.g., alligators, flamingos, marine life).',
    keyFieldsLabel: 'Habitat · Temperament · Rarity',
  },
  {
    id: 'weapons',
    pillar: 'arsenal',
    label: 'Weapons',
    targetCount: 205,
    description:
      'Firearms, melee, and throwables with Ammu-Nation prices, carry limits, and 5-stat telemetry.',
    keyFieldsLabel: 'Ammu-Nation Price · Carry Limit · 5-Stat Bars',
  },
  {
    id: 'equipment',
    pillar: 'arsenal',
    label: 'Equipment',
    targetCount: 25,
    description:
      'Tactical gear, dive gear, survival tools, and robbery gadgets.',
    keyFieldsLabel: 'Gear Type · Carry Slots · Unlock Chapter',
  },
  {
    id: 'vehicles',
    pillar: 'arsenal',
    label: 'Vehicles',
    targetCount: 345,
    description:
      'Base models and custom vehicles organized by class, manufacturer, spawn locations, and 5-stat garage cards.',
    keyFieldsLabel: 'Manufacturer · Spawns · 5-Stat Garage Card',
  },
  {
    id: 'properties',
    pillar: 'arsenal',
    label: 'Properties',
    targetCount: 21,
    description:
      'Safehouses, apartments, garages, docks, and purchasable real estate.',
    keyFieldsLabel: 'Price · Garage Slots · Map Pin',
  },
  {
    id: 'missions',
    pillar: 'life-culture',
    label: 'Missions',
    targetCount: 140,
    description:
      'Story missions (Prologue + Chapters 1-5) plus 37+ side missions, map labels, missable tags, and walkthroughs.',
    keyFieldsLabel: 'Prologue & Ch 1-5 · Side Ops · Missable Tags',
  },
  {
    id: 'activities',
    pillar: 'life-culture',
    label: 'Activities',
    targetCount: 36,
    description:
      'Minigames, bar games (pool), water sports, and open-world pastimes.',
    keyFieldsLabel: 'Minigames · Sports · Rewards',
  },
  {
    id: 'businesses',
    pillar: 'life-culture',
    label: 'Businesses',
    targetCount: 377,
    description:
      'Commercial storefronts, brands, fences (5 goods fences, 2 car fences), and front operations.',
    keyFieldsLabel: '5 Goods Fences · 2 Car Fences · Fronts',
  },
  {
    id: 'radio',
    pillar: 'life-culture',
    label: 'Radio',
    targetCount: 25,
    description:
      'Radio stations, DJs, genres, and full licensed tracklists.',
    keyFieldsLabel: 'DJs · Genres · Tracklists',
  },
];

interface RegionAnchorSpec {
  id: LeonidaRegionId;
  label: string;
  county: string;
  climate: string;
  districts: string[];
  center: GtadbWorldPoint;
}

const REGION_SPECS: RegionAnchorSpec[] = [
  {
    id: 'vice-city',
    label: 'Vice City',
    county: 'Vice-Dale County',
    climate: 'Humid coastal metropolis',
    districts: [
      'Downtown Vice City',
      'Little Cuba',
      'Wynwood Arts District',
      'Vice Harbor',
      'Starfish Island',
      'Vice Intl Airport',
      'Catalina Heights',
    ],
    center: { x: -480, y: 140 },
  },
  {
    id: 'vice-beach',
    label: 'Vice Beach',
    county: 'Vice-Dale County',
    climate: 'Sunlit Atlantic barrier strip',
    districts: [
      'Ocean Beach Art Deco Strip',
      'Vice Sands Boardwalk',
      'South Pier Marina',
      'Coral Strip Promenade',
      'North Beach Resorts',
    ],
    center: { x: 1090, y: 120 },
  },
  {
    id: 'leonida-keys',
    label: 'Leonida Keys',
    county: 'Mariana County',
    climate: 'Tropical archipelago & coral reefs',
    districts: [
      'Key Lento Causeway',
      'Coral Shoal Channel',
      'Bahia Flats Marina',
      'Southernmost Strip',
      'Pelican Key Harbor',
    ],
    center: { x: -2420, y: -5740 },
  },
  {
    id: 'grassrivers',
    label: 'Grassrivers',
    county: 'Mariana County',
    climate: 'Subtropical sawgrass wetlands',
    districts: [
      'Pelican Valley',
      'Tamiami Airboat Basin',
      'Mangrove Slough',
      'Alligator Alley Mile 14',
      'Cypress Hammock',
    ],
    center: { x: -3780, y: -3840 },
  },
  {
    id: 'port-gellhorn',
    label: 'Port Gellhorn',
    county: 'Kelly County',
    climate: 'Industrial Gulf port & coastal scrub',
    districts: [
      'Gellhorn Freight Terminal',
      'Gellhorn Strip & Pawn Row',
      'Gulf Causeway Refinery',
      'Westside Rail Yard',
      'Redneck Riviera Pier',
    ],
    center: { x: -5360, y: -1460 },
  },
  {
    id: 'ambrosia',
    label: 'Ambrosia',
    county: 'Kelly County',
    climate: 'Inland sugar cane plains & lake levee',
    districts: [
      'Ambrosia Industrial Basin',
      'Allied Crystal Sugar Mill',
      'Lake Leonida Rim Road',
      'Cane Fields South',
      'Citrus Packing Depot',
    ],
    center: { x: -3120, y: 1980 },
  },
  {
    id: 'mount-kalaga',
    label: 'Mount Kalaga National Park',
    county: 'Lummox County',
    climate: 'Highland pine canopy & mist ridges',
    districts: [
      'Kalaga Ridge Relay',
      'Northern Valley Estates',
      'Lummox Timber Trail',
      'Whispering Pines Ranger Post',
      'Kalaga Gorge Lookout',
    ],
    center: { x: -2940, y: 6580 },
  },
];

function wikiUrl(
  category: CodexDatabaseId,
  name: string,
  regionId: LeonidaRegionId,
  district: string
): string {
  const base = buildWikigtaviLocationUrl({
    label: name,
    regionId,
    district,
    categoryLabel: category,
  });
  return base;
}

function jitterPoint(center: GtadbWorldPoint, idx: number, spread = 520): GtadbWorldPoint {
  const angle = (idx * 137.508 * Math.PI) / 180;
  const radius = spread * (0.28 + ((idx * 19) % 72) / 100);
  return {
    x: Number((center.x + Math.cos(angle) * radius).toFixed(1)),
    y: Number((center.y + Math.sin(angle) * radius).toFixed(1)),
  };
}

function buildCharactersDatabase(): CodexEntry[] {
  const curated: Array<{
    id: string;
    name: string;
    subtitle: string;
    regionId: LeonidaRegionId;
    district: string;
    role: string;
    voiceActor: string;
    affiliation: string;
    storyStatus: string;
    playable: boolean;
    summary: string;
  }> = [
    {
      id: 'char-lucia-caminos',
      name: 'Lucia Caminos',
      subtitle: 'Dual Protagonist · Former Liberty City Fighter',
      regionId: 'leonida-keys',
      district: 'Key Lento Causeway',
      role: 'Lead Protagonist',
      voiceActor: 'TBA (Official Cast Undisclosed)',
      affiliation: 'Duval & Caminos Crew',
      storyStatus: 'Active · Paroled from Leonida Penitentiary',
      playable: true,
      summary:
        'Born with grit taught by her father in Liberty City, Lucia fought to protect her family and landed in Leonida Penitentiary. Out on early conditional release, she relies on sharp planning and high-stakes execution with Jason to secure a better life.',
    },
    {
      id: 'char-jason-duval',
      name: 'Jason Duval',
      subtitle: 'Dual Protagonist · Ex-Army Keys Runner',
      regionId: 'leonida-keys',
      district: 'Coral Shoal Channel',
      role: 'Lead Protagonist',
      voiceActor: 'TBA (Official Cast Undisclosed)',
      affiliation: 'Duval & Caminos Crew / Brian Heder',
      storyStatus: 'Active · Operating out of Leonida Keys',
      playable: true,
      summary:
        'Shaped by a rocky youth and a brief stint in the Army, Jason settled in the Leonida Keys running errands for local smugglers. Meeting Lucia pulls him from small-time marina drops into Leonida-wide vault jobs.',
    },
    {
      id: 'char-cal-hampton',
      name: 'Cal Hampton',
      subtitle: 'Jason Associate · Coastal Scanner & Tech Fixer',
      regionId: 'leonida-keys',
      district: 'Bahia Flats Marina',
      role: 'Supporting Cast',
      voiceActor: 'TBA (Official Cast)',
      affiliation: 'Brian Heder Network',
      storyStatus: 'Allied · Active in Keys',
      playable: false,
      summary:
        'Jason’s longtime confidant who prefers monitoring Coast Guard frequencies from his houseboat over high-speed gunfights, feeding early telemetry for Keys operations.',
    },
    {
      id: 'char-boobie-ike',
      name: 'Boobie Ike',
      subtitle: 'Vice City Real Estate & Nightlife Mogul',
      regionId: 'vice-city',
      district: 'Downtown Vice City',
      role: 'Supporting Cast',
      voiceActor: 'TBA (Official Cast)',
      affiliation: 'Only Raw Records / Vice Real Estate',
      storyStatus: 'Allied · High-Tier Broker',
      playable: false,
      summary:
        'A Vice City legend who turned street credibility into clubs, real estate holdings, and studio ventures. Partners with Dre’Quan Priest and hires reliable heavy hitters.',
    },
    {
      id: 'char-drequan-priest',
      name: "Dre'Quan Priest",
      subtitle: 'Founder · Only Raw Records',
      regionId: 'vice-city',
      district: 'Wynwood Arts District',
      role: 'Supporting Cast',
      voiceActor: 'TBA (Official Cast)',
      affiliation: 'Only Raw Records / Real Dimez',
      storyStatus: 'Allied · Studio Active',
      playable: false,
      summary:
        'More focused on music bookings and viral club hits than street turf wars, Dre’Quan manages acts out of Wynwood while leveraging Boobie’s backing.',
    },
    {
      id: 'char-raul-bautista',
      name: 'Raul Bautista',
      subtitle: 'Veteran Bank Robber & Heist Specialist',
      regionId: 'vice-city',
      district: 'Vice Harbor',
      role: 'Heist Mentor',
      voiceActor: 'TBA (Official Cast)',
      affiliation: 'Independent Crew',
      storyStatus: 'Active · High Risk',
      playable: false,
      summary:
        'Seasoned, charismatic vault tactician constantly hunting bold operators willing to raise the stakes on Vice Bay armored & bank scores.',
    },
    {
      id: 'char-brian-heder',
      name: 'Brian Heder',
      subtitle: 'Veteran Keys Boatyard Smuggler',
      regionId: 'leonida-keys',
      district: 'Pelican Key Harbor',
      role: 'Faction Employer',
      voiceActor: 'TBA (Official Cast)',
      affiliation: 'Heder Boatworks',
      storyStatus: 'Active · Employer',
      playable: false,
      summary:
        'Golden-era drug runner who operates out of a Keys boatyard alongside his third wife Lori, letting Jason live rent-free in exchange for collections and dock runs.',
    },
    {
      id: 'char-bae-luxe',
      name: 'Bae-Luxe',
      subtitle: 'Half of Viral Rap Duo Real Dimez',
      regionId: 'vice-beach',
      district: 'Ocean Beach Art Deco Strip',
      role: 'Supporting Cast',
      voiceActor: 'TBA (Official Cast)',
      affiliation: 'Real Dimez / Only Raw Records',
      storyStatus: 'Active · Viral Promoter',
      playable: false,
      summary:
        'Alongside Roxy, turned gritty Vice Beach street hustle into viral clips and spicy tracks signed under Dre’Quan’s label.',
    },
    {
      id: 'char-roxy',
      name: 'Roxy',
      subtitle: 'Half of Viral Rap Duo Real Dimez',
      regionId: 'vice-beach',
      district: 'Vice Sands Boardwalk',
      role: 'Supporting Cast',
      voiceActor: 'TBA (Official Cast)',
      affiliation: 'Real Dimez / Only Raw Records',
      storyStatus: 'Active · Viral Promoter',
      playable: false,
      summary:
        'Co-lead of Real Dimez who coordinates nightlife promos, rooftop events, and lucrative side hustles across Vice Beach.',
    },
    {
      id: 'char-lori-heder',
      name: 'Lori Heder',
      subtitle: 'Co-Manager · Heder Boatworks & Collections',
      regionId: 'leonida-keys',
      district: 'Pelican Key Harbor',
      role: 'Supporting Cast',
      voiceActor: 'TBA (Official Cast)',
      affiliation: 'Heder Boatworks',
      storyStatus: 'Active · Keys Contact',
      playable: false,
      summary:
        'Runs daily accounting and berth ledgers at Brian’s Keys marina while steering lucrative salvage jobs toward Jason.',
    },
    {
      id: 'char-lucia-father',
      name: 'Mateo Caminos',
      subtitle: 'Lucia’s Father · Former Gym Trainer',
      regionId: 'vice-city',
      district: 'Little Cuba',
      role: 'Story Backstory / Contact',
      voiceActor: 'TBA (Supporting Voice)',
      affiliation: 'Caminos Family',
      storyStatus: 'Mentioned / Family Contact',
      playable: false,
      summary:
        'Taught Lucia how to fight practically as soon as she could walk back in Liberty City, shaping her resilience under pressure.',
    },
    {
      id: 'char-officer-vance',
      name: 'Sgt. Derek Vance',
      subtitle: 'Vice-Dale Highway Patrol Taskforce',
      regionId: 'port-gellhorn',
      district: 'Gellhorn Strip & Pawn Row',
      role: 'Law Enforcement Antagonist',
      voiceActor: 'TBA (Supporting Voice)',
      affiliation: 'Port Gellhorn PD / Taskforce',
      storyStatus: 'Hostile · Active',
      playable: false,
      summary:
        'Lead highway interdiction officer tracking armored transport ambushes along the Gulf corridor and Gellhorn freight lines.',
    },
  ];

  const firstNames = [
    'Marco', 'Elena', 'Trey', 'Nadia', 'Diego', 'Hector', 'Darius', 'Camila',
    'Travis', 'Marisol', 'Shane', 'Tessa', 'Ruben', 'Kendra', 'Victor', 'Gina',
    'Otis', 'Yolanda', 'Caleb', 'Valeria', 'Kieran', 'Sonia', 'Devin', 'Brianna',
    'Carlos', 'Mitch', 'Nora', 'Jalen', 'Lester',
  ];
  const lastNames = [
    'Delgado', 'Parrish', 'Mendoza', 'Vega', 'Calloway', 'Serrano', 'Holliday',
    'Morales', 'Boone', 'Castillo', 'Fontana', 'Navarro', 'Benson', 'Cruz',
    'Ramos', 'Holloway', 'Quintana', 'Stanton', 'Mercer',
  ];
  const roles = [
    'Arms Broker',
    'Marina Dispatcher',
    'Airboat Scout',
    'Chop-Shop Foreman',
    'Club Promoter',
    'Parole Officer',
    'Bail Bondsman',
    'Sugar Mill Supervisor',
    'Ranger Naturalist',
    'Customs Broker',
    'Strangers & Freaks Contact',
    'Syndicate Lieutenant',
  ];
  const affiliations = [
    'Kingfishers',
    'Dodos Rising',
    'Vice Harbor Dock Union',
    'Gellhorn Outlaws',
    'Ambrosia Mill Guild',
    'Independent Fixer',
    'Vice-Dale Patrol',
    'Kalaga Rangers',
  ];
  const statuses = [
    'Allied · Unlocked Ch 1',
    'Active · Neutral Contact',
    'Hostile · Rival Crew',
    'Side Mission Giver',
    'Allied · Fence Access',
  ];

  const entries: CodexEntry[] = curated.map((c, idx) => {
    const reg = REGION_SPECS.find((r) => r.id === c.regionId) ?? REGION_SPECS[0];
    return {
      id: c.id,
      pillar: 'people-world',
      category: 'characters',
      name: c.name,
      subtitle: c.subtitle,
      regionId: reg.id,
      regionLabel: reg.label,
      district: c.district,
      worldPoint: jitterPoint(reg.center, idx + 1, 460),
      summary: c.summary,
      tags: [c.role, c.affiliation],
      wikigtaviUrl: wikiUrl('characters', c.name, reg.id, c.district),
      baselineVersion: LEONIDA_CODEX_BASELINE_VERSION,
      role: c.role,
      voiceActor: c.voiceActor,
      affiliation: c.affiliation,
      storyStatus: c.storyStatus,
      playable: c.playable,
    };
  });

  const remaining = 69 - entries.length;
  for (let i = 0; i < remaining; i++) {
    const reg = REGION_SPECS[(i + 2) % REGION_SPECS.length];
    const district = reg.districts[i % reg.districts.length];
    const fn = firstNames[i % firstNames.length];
    const ln = lastNames[(i * 3 + 5) % lastNames.length];
    const fullName = `${fn} ${ln}`;
    const role = roles[i % roles.length];
    const affiliation = affiliations[(i * 2) % affiliations.length];
    const storyStatus = statuses[i % statuses.length];

    entries.push({
      id: `char-leonida-${String(i + 13).padStart(2, '0')}`,
      pillar: 'people-world',
      category: 'characters',
      name: fullName,
      subtitle: `${role} · ${reg.label}`,
      regionId: reg.id,
      regionLabel: reg.label,
      district,
      worldPoint: jitterPoint(reg.center, i + 20, 620),
      summary: `${fullName} operates in ${district} (${reg.label}) as a ${role.toLowerCase()} connected to ${affiliation}, providing local leads, fence access, or regional conflict encounters.`,
      tags: [role, affiliation],
      wikigtaviUrl: wikiUrl('characters', fullName, reg.id, district),
      baselineVersion: LEONIDA_CODEX_BASELINE_VERSION,
      role,
      voiceActor: 'Community Wiki Roster (Pending Credit)',
      affiliation,
      storyStatus,
      playable: false,
    });
  }

  return entries;
}

function buildLocationsDatabase(): CodexEntry[] {
  const entries: CodexEntry[] = [];

  // 7 top-level State of Leonida Regions
  for (let r = 0; r < REGION_SPECS.length; r++) {
    const reg = REGION_SPECS[r];
    entries.push({
      id: `loc-region-${reg.id}`,
      pillar: 'people-world',
      category: 'locations',
      name: reg.label,
      subtitle: `Primary Leonida Region · ${reg.county}`,
      regionId: reg.id,
      regionLabel: reg.label,
      district: reg.districts[0],
      worldPoint: reg.center,
      summary: `${reg.label} sits in ${reg.county} featuring ${reg.climate.toLowerCase()}, anchored by ${reg.districts.slice(0, 3).join(', ')}.`,
      tags: ['Region', reg.county],
      wikigtaviUrl: wikiUrl('locations', reg.label, reg.id, reg.districts[0]),
      baselineVersion: LEONIDA_CODEX_BASELINE_VERSION,
      county: reg.county,
      sectorType: 'Major Region',
      climate: reg.climate,
    });
  }

  // 35 core named districts (7 regions x 5 districts = 35, total 42)
  const extraLandmarks: Array<{
    name: string;
    regionId: LeonidaRegionId;
    district: string;
    sectorType: string;
    summary: string;
  }> = [
    {
      name: 'Ocean View Art Deco Strip',
      regionId: 'vice-beach',
      district: 'Ocean Beach Art Deco Strip',
      sectorType: 'Coastal Promenade',
      summary: 'Iconic pastel hotel boulevard overlooking Vice Beach surf, street clubs, and tourist traffic.',
    },
    {
      name: 'Vice Harbor Container Pier',
      regionId: 'vice-city',
      district: 'Vice Harbor',
      sectorType: 'Industrial Port',
      summary: 'Deep-water freight berths, crane gantry corridors, and clandestine late-night cargo transfers.',
    },
    {
      name: 'Key Lento Drawbridge Span',
      regionId: 'leonida-keys',
      district: 'Key Lento Causeway',
      sectorType: 'Causeway Transit',
      summary: 'Two-lane coastal span linking starter Keys motels toward the southern islands and reef channels.',
    },
    {
      name: 'Alligator Alley Airboat Launch',
      regionId: 'grassrivers',
      district: 'Alligator Alley Mile 14',
      sectorType: 'Wetlands Access',
      summary: 'Wooden dock landing used by swamp smugglers and wildlife scouts launching into Grassrivers channels.',
    },
    {
      name: 'Gellhorn Drydock Basin',
      regionId: 'port-gellhorn',
      district: 'Gellhorn Freight Terminal',
      sectorType: 'Maritime Yard',
      summary: 'Heavy Gulf Coast ship repair yard flanked by rail sidings and pawn shop strips.',
    },
    {
      name: 'Allied Crystal Refinery Yard',
      regionId: 'ambrosia',
      district: 'Allied Crystal Sugar Mill',
      sectorType: 'Agri-Industrial',
      summary: 'Massive cane-processing complex dominating the Ambrosia skyline and Lake Leonida levee.',
    },
    {
      name: 'Kalaga Firewatch Peak',
      regionId: 'mount-kalaga',
      district: 'Kalaga Gorge Lookout',
      sectorType: 'Mountain Vista',
      summary: 'Elevated ranger lookout above misty pine ridges with northern valley sightlines.',
    },
  ];

  for (let r = 0; r < REGION_SPECS.length; r++) {
    const reg = REGION_SPECS[r];
    for (let d = 0; d < 5; d++) {
      const distName = reg.districts[d % reg.districts.length];
      const finalName =
        d < reg.districts.length ? distName : `${reg.label} Sector ${d + 1}`;
      entries.push({
        id: `loc-dist-${reg.id}-${d + 1}`,
        pillar: 'people-world',
        category: 'locations',
        name: finalName,
        subtitle: `District · ${reg.label}`,
        regionId: reg.id,
        regionLabel: reg.label,
        district: finalName,
        worldPoint: jitterPoint(reg.center, r * 11 + d + 3, 560),
        summary: `Explore ${finalName} in ${reg.label} (${reg.county}) for mission staging, storefronts, vehicle spawns, and collectible sweeps.`,
        tags: ['District', reg.label],
        wikigtaviUrl: wikiUrl('locations', finalName, reg.id, finalName),
        baselineVersion: LEONIDA_CODEX_BASELINE_VERSION,
        county: reg.county,
        sectorType: 'Named District',
        climate: reg.climate,
      });
    }
  }

  extraLandmarks.forEach((lm, idx) => {
    const reg = REGION_SPECS.find((r) => r.id === lm.regionId) ?? REGION_SPECS[0];
    entries.push({
      id: `loc-landmark-${idx + 1}`,
      pillar: 'people-world',
      category: 'locations',
      name: lm.name,
      subtitle: `${lm.sectorType} · ${reg.label}`,
      regionId: reg.id,
      regionLabel: reg.label,
      district: lm.district,
      worldPoint: jitterPoint(reg.center, idx + 45, 420),
      summary: lm.summary,
      tags: [lm.sectorType, reg.label],
      wikigtaviUrl: wikiUrl('locations', lm.name, reg.id, lm.district),
      baselineVersion: LEONIDA_CODEX_BASELINE_VERSION,
      county: reg.county,
      sectorType: lm.sectorType,
      climate: reg.climate,
    });
  });

  return entries.slice(0, 49);
}

function buildGangsDatabase(): CodexEntry[] {
  const gangsData: Array<{
    id: string;
    name: string;
    regionId: LeonidaRegionId;
    district: string;
    leader: string;
    territory: string;
    rivals: string;
    threatLevel: string;
    summary: string;
  }> = [
    {
      id: 'gang-kingfishers',
      name: 'Kingfishers',
      regionId: 'leonida-keys',
      district: 'Coral Shoal Channel',
      leader: 'Captain Sal "Hook" Navarro',
      territory: 'Leonida Keys · Reef Marinas & Causeways',
      rivals: 'Dodos Rising, Coast Guard Patrol',
      threatLevel: 'Medium · Maritime Smugglers',
      summary:
        'Agile Keys speedboat & salvage syndicate controlling night-time reef drops, contraband skiffs, and bait-shop docks along Mariana County.',
    },
    {
      id: 'gang-dodos-rising',
      name: 'Dodos Rising',
      regionId: 'grassrivers',
      district: 'Pelican Valley',
      leader: 'Garrett "Big Fan" Boone',
      territory: 'Grassrivers Basin · Airboat Channels',
      rivals: 'Kingfishers, Allied Crystal Security',
      threatLevel: 'High · Wetland Cartel',
      summary:
        'Heavily armed Grassrivers airboat crew moving bush-plane cargo and wetlands stashes through cypress sloughs and abandoned fish camps.',
    },
    {
      id: 'gang-calle-ocho',
      name: 'Calle Ocho Soliders',
      regionId: 'vice-city',
      district: 'Little Cuba',
      leader: 'Mateo "El Reloj" Serrano',
      territory: 'Little Cuba · Cafes & Back Alleys',
      rivals: 'Harbor Crane Crew, Wynwood Syndicate',
      threatLevel: 'High · Street Network',
      summary:
        'Longstanding Little Cuba neighborhood crew regulating protection rackets, underground domino parlors, and vintage muscle car meets.',
    },
    {
      id: 'gang-harbor-crane',
      name: 'Vice Harbor Longshore Syndicate',
      regionId: 'vice-city',
      district: 'Vice Harbor',
      leader: 'Victor "Crane" Kozlov',
      territory: 'Vice Harbor Freight Piers & Warehouses',
      rivals: 'Calle Ocho Soldiers, Federal Customs',
      threatLevel: 'Extreme · Armored Import Crew',
      summary:
        'Eastern-European dockside syndicate specializing in container diversions, Kozlov rifle imports, and high-tonnage armored hijacks.',
    },
    {
      id: 'gang-gellhorn-iron-hogs',
      name: 'Gellhorn Iron Hogs MC',
      regionId: 'port-gellhorn',
      district: 'Gellhorn Strip & Pawn Row',
      leader: 'Cole "Axle" Parrish',
      territory: 'Port Gellhorn · Highway 27 & Rail Yards',
      rivals: 'Ambrosia Cane Crew, Kelly County PD',
      threatLevel: 'High · Outlaw Biker Club',
      summary:
        'Dusty Gulf Coast motorcycle club running scrap chop-shops, pawn fences, and highway freight interceptions across Kelly County.',
    },
    {
      id: 'gang-sugar-barons',
      name: 'Ambrosia Mill Enforcers',
      regionId: 'ambrosia',
      district: 'Allied Crystal Sugar Mill',
      leader: 'Rudy Holloway',
      territory: 'Ambrosia Refinery & Lake Levee',
      rivals: 'Dodos Rising, Gellhorn Iron Hogs',
      threatLevel: 'Medium-High · Industrial Security',
      summary:
        'Co-opted refinery security force guarding illicit tanker trucks and secret cane-barge shipments along Lake Leonida.',
    },
    {
      id: 'gang-neon-velvet',
      name: 'Neon Velvet Collective',
      regionId: 'vice-beach',
      district: 'Ocean Beach Art Deco Strip',
      leader: 'Julian "Silk" Fontana',
      territory: 'Vice Beach Clubs & Rooftop Lounges',
      rivals: 'Boobie Ike Associates',
      threatLevel: 'Medium · Nightlife Syndicate',
      summary:
        'High-end club promotion cartel controlling VIP bottle service, crypto laundering, and exotic supercar valet rings on Vice Beach.',
    },
    {
      id: 'gang-wynwood-taggers',
      name: 'Wynwood Ink & Vandal Crew',
      regionId: 'vice-city',
      district: 'Wynwood Arts District',
      leader: 'Tessa "Stencil" Morales',
      territory: 'Wynwood Galleries & Loft Rooftops',
      rivals: 'Neon Velvet Collective',
      threatLevel: 'Low-Medium · Urban Couriers',
      summary:
        'Bike-courier and street-art collective running underground skate parks, stolen art fences, and rooftop drone surveillance.',
    },
    {
      id: 'gang-kalaga-sovereign',
      name: 'Kalaga Ridge Militia',
      regionId: 'mount-kalaga',
      district: 'Kalaga Ridge Relay',
      leader: 'Harlan Stanton',
      territory: 'Mount Kalaga · Logging Roads & Bunkers',
      rivals: 'State Rangers, Federal Taskforce',
      threatLevel: 'Extreme · Survivalist Paramilitary',
      summary:
        'Off-grid highland compound crew protecting ridge radio relays, buried armories, and illegal timber clearings in Lummox County.',
    },
    {
      id: 'gang-coral-sharks',
      name: 'Starfish Island Concierge Ring',
      regionId: 'vice-city',
      district: 'Starfish Island',
      leader: 'Dante "Marina" Cruz',
      territory: 'Starfish Causeway & Private Yacht Slips',
      rivals: 'Vice Harbor Longshore Syndicate',
      threatLevel: 'Medium · White-Collar Fencing',
      summary:
        'Discreet luxury boat and jewelry fence operating behind manicured island estate gates for ultra-wealthy buyers.',
    },
    {
      id: 'gang-cypress-poachers',
      name: 'Cypress Basin Poachers',
      regionId: 'grassrivers',
      district: 'Cypress Hammock',
      leader: 'Toby "Gator" Mercer',
      territory: 'Outer Grassrivers & Mud Flats',
      rivals: 'Kalaga Rangers, Dodos Rising',
      threatLevel: 'Low-Medium · Backwoods Crew',
      summary:
        'Swamp scavengers trading exotic wildlife pelts, sunken moonshine stills, and stripped swamp buggies.',
    },
  ];

  return gangsData.map((g, idx) => {
    const reg = REGION_SPECS.find((r) => r.id === g.regionId) ?? REGION_SPECS[0];
    return {
      id: g.id,
      pillar: 'people-world',
      category: 'gangs',
      name: g.name,
      subtitle: `${g.leader} · ${g.territory}`,
      regionId: reg.id,
      regionLabel: reg.label,
      district: g.district,
      worldPoint: jitterPoint(reg.center, idx + 3, 380),
      summary: g.summary,
      tags: [g.threatLevel, reg.label],
      wikigtaviUrl: wikiUrl('gangs', g.name, reg.id, g.district),
      baselineVersion: LEONIDA_CODEX_BASELINE_VERSION,
      leader: g.leader,
      territory: g.territory,
      rivals: g.rivals,
      threatLevel: g.threatLevel,
    };
  });
}

function buildWildlifeDatabase(): CodexEntry[] {
  const specs: Array<{
    name: string;
    habitat: 'Land' | 'Air' | 'Water';
    regionId: LeonidaRegionId;
    temperament: string;
    rarity: 'Common' | 'Uncommon' | 'Rare' | 'Apex';
    summary: string;
  }> = [
    { name: 'Leonida American Alligator', habitat: 'Water', regionId: 'grassrivers', temperament: 'Territorial / Aggressive', rarity: 'Common', summary: 'Iconic apex reptile patrolling Grassrivers sawgrass channels, golf-course ponds, and muddy boat ramps.' },
    { name: 'Roseate Flamingo', habitat: 'Air', regionId: 'leonida-keys', temperament: 'Skittish', rarity: 'Uncommon', summary: 'Bright coral wading flock nesting along shallow tidal flats in the Keys and Vice Harbor estuaries.' },
    { name: 'West Indian Manatee', habitat: 'Water', regionId: 'leonida-keys', temperament: 'Docile', rarity: 'Uncommon', summary: 'Slow-moving coastal herbivore grazing warm seagrass beds near Keys marinas.' },
    { name: 'Leonida Panther', habitat: 'Land', regionId: 'mount-kalaga', temperament: 'Stalker / Apex', rarity: 'Apex', summary: 'Elusive highland big cat prowling Mount Kalaga mist ridges and northern cypress thickets at dusk.' },
    { name: 'Bull Shark', habitat: 'Water', regionId: 'vice-beach', temperament: 'Aggressive', rarity: 'Uncommon', summary: 'Coastal shark patrolling Vice Beach outer sandbars, sunken wrecks, and Keys channels.' },
    { name: 'Key Deer', habitat: 'Land', regionId: 'leonida-keys', temperament: 'Timid', rarity: 'Rare', summary: 'Compact island deer browsing pine scrub across Key Lento and outer coral cays.' },
    { name: 'American Crocodile', habitat: 'Water', regionId: 'leonida-keys', temperament: 'Territorial', rarity: 'Rare', summary: 'Saltwater mangrove predator distinguished by its narrow snout along southern Keys lagoons.' },
    { name: 'Great Blue Heron', habitat: 'Air', regionId: 'grassrivers', temperament: 'Alert', rarity: 'Common', summary: 'Tall wading bird stalking frogs and baitfish along Grassrivers canal edges.' },
    { name: 'Osprey Fish Hawk', habitat: 'Air', regionId: 'port-gellhorn', temperament: 'Predatory', rarity: 'Common', summary: 'Coastal raptor nesting atop harbor light poles and diving for surface mullet.' },
    { name: 'Bottlenose Dolphin', habitat: 'Water', regionId: 'vice-beach', temperament: 'Playful / Friendly', rarity: 'Common', summary: 'Pod swimmers riding wakes beside speedboats along Vice Beach and Starfish Causeway.' },
    { name: 'Green Sea Turtle', habitat: 'Water', regionId: 'leonida-keys', temperament: 'Peaceful', rarity: 'Uncommon', summary: 'Gliding over coral reefs and nesting at night on quiet Keys beaches.' },
    { name: 'Burmese Sawgrass Python', habitat: 'Land', regionId: 'grassrivers', temperament: 'Ambush Predator', rarity: 'Uncommon', summary: 'Massive invasive constrictor lurking inside overgrown sugar fields and cypress hammocks.' },
    { name: 'Wild Boar', habitat: 'Land', regionId: 'ambrosia', temperament: 'Defensive Charge', rarity: 'Common', summary: 'Thick-bristled feral hog rooting through Ambrosia cane rows and Kelly County scrub.' },
    { name: 'Black Bear', habitat: 'Land', regionId: 'mount-kalaga', temperament: 'Defensive', rarity: 'Rare', summary: 'Foraging highland bruin spotted around Mount Kalaga campsites and trash bins.' },
    { name: 'Brown Pelican', habitat: 'Air', regionId: 'vice-beach', temperament: 'Docile', rarity: 'Common', summary: 'Skims ocean swells in formation before plunge-diving near marina piers.' },
    { name: 'Goliath Grouper', habitat: 'Water', regionId: 'leonida-keys', temperament: 'Territorial', rarity: 'Rare', summary: 'Massive reef dweller hovering beneath sunken ship hulls in Coral Shoal Channel.' },
    { name: 'White-Tailed Buck', habitat: 'Land', regionId: 'mount-kalaga', temperament: 'Skittish', rarity: 'Common', summary: 'Antlered forest deer grazing clearings along Lummox Timber Trail.' },
    { name: 'Raccoon', habitat: 'Land', regionId: 'vice-city', temperament: 'Scavenger', rarity: 'Common', summary: 'Nocturnal urban bandit rummaging behind Little Cuba eateries and motel dumpsters.' },
    { name: 'Southern Hammerhead', habitat: 'Water', regionId: 'vice-beach', temperament: 'Cautious Apex', rarity: 'Apex', summary: 'Deep-channel pelagic shark cruising past offshore dive drops.' },
    { name: 'Manta Ray', habitat: 'Water', regionId: 'leonida-keys', temperament: 'Graceful', rarity: 'Uncommon', summary: 'Wide-winged ray gliding cleanly over turquoise Keys reef shelves.' },
  ];

  const extraNames: Array<{ name: string; habitat: 'Land' | 'Air' | 'Water'; rarity: 'Common' | 'Uncommon' | 'Rare' }> = [
    { name: 'Coral Reef Barracuda', habitat: 'Water', rarity: 'Common' },
    { name: 'Snapping Turtle', habitat: 'Water', rarity: 'Common' },
    { name: 'Snowy Egret', habitat: 'Air', rarity: 'Common' },
    { name: 'Bald Eagle', habitat: 'Air', rarity: 'Rare' },
    { name: 'Turkey Vulture', habitat: 'Air', rarity: 'Common' },
    { name: 'Sandhill Crane', habitat: 'Air', rarity: 'Uncommon' },
    { name: 'Red-Tailed Hawk', habitat: 'Air', rarity: 'Common' },
    { name: 'Laughing Gull', habitat: 'Air', rarity: 'Common' },
    { name: 'White Ibis', habitat: 'Air', rarity: 'Common' },
    { name: 'Wood Stork', habitat: 'Air', rarity: 'Uncommon' },
    { name: 'Nine-Banded Armadillo', habitat: 'Land', rarity: 'Common' },
    { name: 'Virginia Opossum', habitat: 'Land', rarity: 'Common' },
    { name: 'Leonida Bobcat', habitat: 'Land', rarity: 'Rare' },
    { name: 'Marsh Rabbit', habitat: 'Land', rarity: 'Common' },
    { name: 'Grey Fox', habitat: 'Land', rarity: 'Uncommon' },
    { name: 'Eastern Coyote', habitat: 'Land', rarity: 'Common' },
    { name: 'Green Iguana', habitat: 'Land', rarity: 'Common' },
    { name: 'Water Moccasin', habitat: 'Land', rarity: 'Uncommon' },
    { name: 'Tarpon Silver King', habitat: 'Water', rarity: 'Uncommon' },
    { name: 'Red Snapper School', habitat: 'Water', rarity: 'Common' },
    { name: 'Spotted Eagle Ray', habitat: 'Water', rarity: 'Uncommon' },
    { name: 'Spiny Lobster', habitat: 'Water', rarity: 'Common' },
    { name: 'Atlantic Sailfish', habitat: 'Water', rarity: 'Rare' },
    { name: 'Blue Crab Cluster', habitat: 'Water', rarity: 'Common' },
    { name: 'Moray Reef Eel', habitat: 'Water', rarity: 'Uncommon' },
    { name: 'Loggerhead Turtle', habitat: 'Water', rarity: 'Uncommon' },
    { name: 'Moon Jellyfish Bloom', habitat: 'Water', rarity: 'Common' },
    { name: 'Cane Toad', habitat: 'Land', rarity: 'Common' },
    { name: 'Feral Yard Rooster', habitat: 'Land', rarity: 'Common' },
    { name: 'Peacock Bass', habitat: 'Water', rarity: 'Common' },
    { name: 'Tiger Heron', habitat: 'Air', rarity: 'Rare' },
    { name: 'Peregrine Falcon', habitat: 'Air', rarity: 'Rare' },
    { name: 'Swamp Mink', habitat: 'Land', rarity: 'Rare' },
    { name: 'Coral Nurse Shark', habitat: 'Water', rarity: 'Common' },
    { name: 'Kingfisher Diver', habitat: 'Air', rarity: 'Uncommon' },
    { name: 'Monarch Coastal Flock', habitat: 'Air', rarity: 'Common' },
  ];

  const entries: CodexEntry[] = [];
  specs.forEach((s, idx) => {
    const reg = REGION_SPECS.find((r) => r.id === s.regionId) ?? REGION_SPECS[0];
    entries.push({
      id: `wild-${idx + 1}`,
      pillar: 'people-world',
      category: 'wildlife',
      name: s.name,
      subtitle: `${s.habitat} Fauna · ${s.rarity} · ${reg.label}`,
      regionId: reg.id,
      regionLabel: reg.label,
      district: reg.districts[idx % reg.districts.length],
      worldPoint: jitterPoint(reg.center, idx + 7, 540),
      summary: s.summary,
      tags: [s.habitat, s.rarity, reg.label],
      wikigtaviUrl: wikiUrl('wildlife', s.name, reg.id, reg.districts[0]),
      baselineVersion: LEONIDA_CODEX_BASELINE_VERSION,
      habitat: s.habitat,
      temperament: s.temperament,
      rarity: s.rarity,
    });
  });

  extraNames.slice(0, 56 - entries.length).forEach((s, idx) => {
    const reg = REGION_SPECS[(idx + 1) % REGION_SPECS.length];
    const dist = reg.districts[idx % reg.districts.length];
    entries.push({
      id: `wild-${entries.length + 1}`,
      pillar: 'people-world',
      category: 'wildlife',
      name: s.name,
      subtitle: `${s.habitat} Fauna · ${s.rarity} · ${reg.label}`,
      regionId: reg.id,
      regionLabel: reg.label,
      district: dist,
      worldPoint: jitterPoint(reg.center, idx + 31, 610),
      summary: `Native ${s.habitat.toLowerCase()} species observed around ${dist} in ${reg.label}. Logged in wildlife photo & ecology checklists.`,
      tags: [s.habitat, s.rarity],
      wikigtaviUrl: wikiUrl('wildlife', s.name, reg.id, dist),
      baselineVersion: LEONIDA_CODEX_BASELINE_VERSION,
      habitat: s.habitat,
      temperament: s.habitat === 'Water' ? 'Evasive / Territorial' : 'Wild',
      rarity: s.rarity,
    });
  });

  return entries.slice(0, 56);
}

function buildWeaponsDatabase(): CodexEntry[] {
  const curated: Array<{
    name: string;
    weaponClass: string;
    price: number;
    carryLimit: string;
    stats: [number, number, number, number, number];
    summary: string;
  }> = [
    {
      name: 'Duke Arms 556',
      weaponClass: 'Assault Rifle',
      price: 6850,
      carryLimit: '240 rounds (8 mags)',
      stats: [74, 78, 76, 82, 68],
      summary:
        'Modular 5.56mm Leonida patrol carbine sold at Ammu-Nation. Excels at mid-range armored vehicle takedowns with low recoil and optics rail support.',
    },
    {
      name: 'Kozlov KZ-59',
      weaponClass: 'Assault Rifle',
      price: 5400,
      carryLimit: '240 rounds (8 mags)',
      stats: [81, 66, 72, 69, 64],
      summary:
        'Heavy-hitting 7.62mm stamped-receiver rifle favored by Vice Harbor crane crews and syndicate heavy squads. High stopping power through light cover.',
    },
    {
      name: 'Vom Feuer 9mm Service Pistol',
      weaponClass: 'Pistol',
      price: 850,
      carryLimit: '180 rounds',
      stats: [42, 64, 48, 74, 92],
      summary:
        'Compact semi-automatic starter handgun ideal for concealed carry during Keys errands and silent suppressed eliminations.',
    },
    {
      name: 'Hawk & Little M45 Tactical',
      weaponClass: 'Pistol',
      price: 1650,
      carryLimit: '140 rounds',
      stats: [56, 58, 52, 78, 88],
      summary:
        'Heavy-caliber sidearm with flashlight mount and crisp iron sights.',
    },
    {
      name: 'Shrewsbury Pump Action 12G',
      weaponClass: 'Shotgun',
      price: 2250,
      carryLimit: '64 shells',
      stats: [88, 32, 28, 54, 72],
      summary:
        'Reliable close-quarters breach shotgun suited for motel room raids and armored van door entries.',
    },
    {
      name: 'Dusk Micro SMG',
      weaponClass: 'SMG',
      price: 2650,
      carryLimit: '300 rounds',
      stats: [46, 89, 36, 58, 94],
      summary:
        'One-handed rapid-fire submachine gun deployable while piloting boats, bikes, and muscle coupes.',
    },
    {
      name: 'Coil Precision Marksman Rifle',
      weaponClass: 'Sniper Rifle',
      price: 9800,
      carryLimit: '60 rounds',
      stats: [92, 28, 96, 94, 48],
      summary:
        'Long-range suppressed bolt/semi-auto hybrid built for Kalaga ridge surveillance and watchtower clearance.',
    },
    {
      name: 'Marine Brass Dive Knife',
      weaponClass: 'Melee',
      price: 320,
      carryLimit: '1 blade',
      stats: [45, 72, 12, 95, 98],
      summary:
        'Corrosion-proof blade usable underwater around Coral Shoal shipwrecks and reef patrols.',
    },
  ];

  const classes: Array<{
    cls: string;
    prefixes: string[];
    models: string[];
    basePrice: number;
    carry: string;
    baseStats: [number, number, number, number, number];
  }> = [
    {
      cls: 'Pistol',
      prefixes: ['Duke Arms', 'Vom Feuer', 'Hawk & Little', 'Coil', 'Dusk', 'Kessler'],
      models: ['Compact 9', 'Interceptor .40', 'Deuce .45', 'Executive Pistol', 'Snub .38', 'Longslide 10mm'],
      basePrice: 900,
      carry: '160 rounds',
      baseStats: [48, 62, 46, 75, 90],
    },
    {
      cls: 'SMG',
      prefixes: ['Vom Feuer', 'Dusk', 'Shrewsbury', 'Kessler', 'Duke Arms'],
      models: ['PDW-9', 'MP-45 Tactical', 'Sub-Carbine', 'Skorp-32', 'Vector Pro'],
      basePrice: 2800,
      carry: '280 rounds',
      baseStats: [52, 86, 44, 66, 86],
    },
    {
      cls: 'Assault Rifle',
      prefixes: ['Duke Arms', 'Kozlov', 'Vom Feuer', 'Hawk & Little', 'Kessler'],
      models: ['CQB Carbine', 'AK-74M Leonida', 'Bullpup 556', 'Special Carbine Mk II', 'Heavy Rifle .308'],
      basePrice: 5800,
      carry: '240 rounds',
      baseStats: [76, 74, 74, 78, 68],
    },
    {
      cls: 'Shotgun',
      prefixes: ['Shrewsbury', 'Vom Feuer', 'Duke Arms', 'Brawler'],
      models: ['Sweeper 12G', 'Combat Auto-12', 'Sawed-Off Coach', 'Riot Breacher', 'Bullpup Shell'],
      basePrice: 2900,
      carry: '72 shells',
      baseStats: [86, 44, 30, 56, 70],
    },
    {
      cls: 'Sniper Rifle',
      prefixes: ['Coil', 'Vom Feuer', 'Duke Arms', 'Kessler'],
      models: ['Longbow .338', 'Heavy Anti-Materiel .50', 'Scout DMR', 'Timber Bolt .308'],
      basePrice: 9200,
      carry: '50 rounds',
      baseStats: [94, 24, 95, 94, 45],
    },
    {
      cls: 'Heavy',
      prefixes: ['Vom Feuer', 'Coil', 'Shrewsbury'],
      models: ['Compact Grenade Tube', 'AT-40 Launcher', 'Homing Air-Defense Rig', 'Belt-Fed LMG'],
      basePrice: 14500,
      carry: '8 rockets / 400 rounds',
      baseStats: [97, 36, 78, 62, 34],
    },
    {
      cls: 'Melee',
      prefixes: ['Keys', 'Gellhorn', 'Vice', 'Kalaga'],
      models: ['Machete', 'Aluminum Bat', 'Crowbar', 'Tire Iron', 'Tactical Baton', 'Golf Driver'],
      basePrice: 240,
      carry: '1 slot',
      baseStats: [48, 66, 10, 90, 96],
    },
    {
      cls: 'Throwables',
      prefixes: ['Ammu-Nation', 'Tactical', 'Military', 'Salvage'],
      models: ['Frag Grenade', 'Sticky Satchel', 'Tear Gas Canister', 'Molotov Bottle', 'EMP Micro-Disc'],
      basePrice: 450,
      carry: '12 units',
      baseStats: [88, 40, 38, 70, 92],
    },
  ];

  const finishVariants = [
    'Standard',
    'Suppressed',
    'Extended Mag',
    'Vice Custom',
    'Law Enforcement',
    'Polymer Compact',
  ];

  const entries: CodexEntry[] = curated.map((w, idx) => {
    const reg = REGION_SPECS[idx % REGION_SPECS.length];
    return {
      id: `wpn-${idx + 1}`,
      pillar: 'arsenal',
      category: 'weapons',
      name: w.name,
      subtitle: `${w.weaponClass} · Ammu-Nation $${w.price.toLocaleString()}`,
      regionId: reg.id,
      regionLabel: reg.label,
      district: 'Ammu-Nation Counter',
      worldPoint: jitterPoint(reg.center, idx + 4, 300),
      summary: w.summary,
      tags: [w.weaponClass, 'Ammu-Nation'],
      wikigtaviUrl: wikiUrl('weapons', w.name, reg.id, 'Ammu-Nation'),
      baselineVersion: LEONIDA_CODEX_BASELINE_VERSION,
      weaponClass: w.weaponClass,
      ammuNationPrice: w.price,
      carryLimit: w.carryLimit,
      weaponStats: {
        damage: w.stats[0],
        fireRate: w.stats[1],
        range: w.stats[2],
        accuracy: w.stats[3],
        mobility: w.stats[4],
      },
    };
  });

  let seq = entries.length;
  const seenWeaponNames = new Set(entries.map((e) => e.name));
  outerWeapons: for (let vIdx = 0; vIdx < finishVariants.length; vIdx++) {
    const variant = finishVariants[vIdx];
    for (let cIdx = 0; cIdx < classes.length; cIdx++) {
      const c = classes[cIdx];
      for (let pIdx = 0; pIdx < c.prefixes.length; pIdx++) {
        const prefix = c.prefixes[pIdx];
        for (let mIdx = 0; mIdx < c.models.length; mIdx++) {
          if (entries.length >= 205) break outerWeapons;
          const model = c.models[mIdx];
          const name = `${prefix} ${model} (${variant})`;
          if (seenWeaponNames.has(name)) continue;
          seenWeaponNames.add(name);
          seq++;
          const reg = REGION_SPECS[seq % REGION_SPECS.length];
          const price = Math.round(c.basePrice * (0.85 + ((seq % 7) * 0.12)));
          const clamp = (n: number) => Math.max(8, Math.min(99, n));

          entries.push({
            id: `wpn-${seq}`,
            pillar: 'arsenal',
            category: 'weapons',
            name,
            subtitle: `${c.cls} · Ammu-Nation $${price.toLocaleString()}`,
            regionId: reg.id,
            regionLabel: reg.label,
            district: `${reg.label} Ammu-Nation`,
            worldPoint: jitterPoint(reg.center, seq, 420),
            summary: `${variant} configuration of the ${prefix} ${model}. Stocked across ${reg.label} gun counters with ${c.carry} carry cap.`,
            tags: [c.cls, variant],
            wikigtaviUrl: wikiUrl('weapons', name, reg.id, 'Ammu-Nation'),
            baselineVersion: LEONIDA_CODEX_BASELINE_VERSION,
            weaponClass: c.cls,
            ammuNationPrice: price,
            carryLimit: c.carry,
            weaponStats: {
              damage: clamp(c.baseStats[0] + ((seq % 9) - 4)),
              fireRate: clamp(c.baseStats[1] + ((seq % 7) - 3)),
              range: clamp(c.baseStats[2] + ((seq % 11) - 5)),
              accuracy: clamp(c.baseStats[3] + ((seq % 9) - 4)),
              mobility: clamp(c.baseStats[4] + ((seq % 7) - 3)),
            },
          });
        }
      }
    }
  }

  return entries.slice(0, 205);
}

function buildEquipmentDatabase(): CodexEntry[] {
  const gearList: Array<{
    name: string;
    gearType: string;
    cost: number;
    slots: number;
    unlock: string;
    summary: string;
  }> = [
    { name: 'Standard Ballistic Vest', gearType: 'Armor', cost: 500, slots: 1, unlock: 'Prologue', summary: 'Concealable Kevlar liner sold at every Ammu-Nation counter.' },
    { name: 'Super Heavy Plate Carrier', gearType: 'Armor', cost: 2500, slots: 1, unlock: 'Chapter 2', summary: 'Full ceramic plate tactical vest mitigating shotgun & 7.62mm rifle fire.' },
    { name: 'Coral Shoal Scuba Rig', gearType: 'Dive Gear', cost: 3400, slots: 2, unlock: 'Chapter 1', summary: 'Twin-tank underwater rebreather & fin kit for sunken wreck salvage.' },
    { name: 'Thermal Lance Vault Drill', gearType: 'Robbery Gadget', cost: 6200, slots: 1, unlock: 'Chapter 3', summary: 'High-heat vault lock cutter required for Starfish & Vice Bay bank jobs.' },
    { name: 'Short-Range Wi-Fi Cloner', gearType: 'Robbery Gadget', cost: 1850, slots: 1, unlock: 'Chapter 2', summary: 'Handheld keycard & burner phone cloning transceiver used in motel surveillance ops.' },
    { name: 'Quad-Lens Night Vision Optics', gearType: 'Optics', cost: 4800, slots: 1, unlock: 'Chapter 4', summary: 'Helmet-mounted green phosphor optics for moonless Grassrivers and Kalaga raids.' },
    { name: 'Thermal Recon Monocular', gearType: 'Optics', cost: 5400, slots: 1, unlock: 'Chapter 4', summary: 'Detects heat signatures through cypress foliage and fog banks.' },
    { name: 'Vice Metro Signal Spoofer', gearType: 'Robbery Gadget', cost: 3100, slots: 1, unlock: 'Chapter 3', summary: 'Bypass unit plugging directly into elevated rail switch boxes.' },
    { name: 'Heavy Bolt Cutters', gearType: 'Breach Tool', cost: 380, slots: 1, unlock: 'Chapter 1', summary: 'Cuts chain-link marina gates and padlocked boatyard sheds quietly.' },
    { name: 'EMP Jammer Pack', gearType: 'Robbery Gadget', cost: 7500, slots: 2, unlock: 'Chapter 5', summary: 'Temporarily disables police cruisers, patrol choppers, and alarm relays within 35 meters.' },
    { name: 'Field Trauma Medkit', gearType: 'Survival', cost: 650, slots: 3, unlock: 'Prologue', summary: 'Restores full health bar rapidly when crouching in cover.' },
    { name: 'Parachute Reserve Rig', gearType: 'Aerial Gear', cost: 1200, slots: 1, unlock: 'Chapter 2', summary: 'Steerable high-altitude canopy with reserve chute for rooftop extractions.' },
    { name: 'Keycard RFID Decryptor', gearType: 'Robbery Gadget', cost: 4100, slots: 1, unlock: 'Chapter 3', summary: 'Cracks penthouse elevator and casino vault keypads without alerting desk security.' },
    { name: 'Waterproof Evidence Duffel', gearType: 'Carry Rig', cost: 950, slots: 4, unlock: 'Chapter 1', summary: 'Sealed nylon loot bag protecting cash bundles and ledgers during swim escapes.' },
    { name: 'Coast Guard Scanner Rig', gearType: 'Intel Gear', cost: 1450, slots: 1, unlock: 'Chapter 1', summary: 'Cal Hampton tuned frequency scanner broadcasting patrol sweep timers.' },
    { name: 'Glass Suction & Cutter Kit', gearType: 'Robbery Gadget', cost: 1600, slots: 1, unlock: 'Chapter 2', summary: 'Silent display-case extraction tool for jewelry & boutique hits.' },
    { name: 'Smoke Screen Grenade Belt', gearType: 'Tactical', cost: 1900, slots: 4, unlock: 'Chapter 2', summary: 'Deploys thick white visual cover during causeway pursuits.' },
    { name: 'Portable Blowtorch', gearType: 'Breach Tool', cost: 800, slots: 1, unlock: 'Chapter 1', summary: 'Severs rusted padlock chains on shipping containers and dock grates.' },
    { name: 'Snakebite Antivenom Vial', gearType: 'Survival', cost: 350, slots: 2, unlock: 'Chapter 1', summary: 'Cures Grassrivers venomous bite penalties during backcountry hunts.' },
    { name: 'Gator Attractant & Bait Spray', gearType: 'Survival', cost: 420, slots: 2, unlock: 'Chapter 2', summary: 'Used to lure swamp fauna for wildlife tracking or distraction.' },
    { name: 'Submersible Drone Beacon', gearType: 'Dive Gear', cost: 4900, slots: 1, unlock: 'Chapter 4', summary: 'Sonar ping emitter highlighting seafloor wreckage and drop crates.' },
    { name: 'Rappelling Anchor Harness', gearType: 'Tactical', cost: 2800, slots: 1, unlock: 'Chapter 3', summary: 'Enables fast vertical descent down Downtown & Vice Beach high-rises.' },
    { name: 'License Plate Flipper Kit', gearType: 'Vehicle Mod', cost: 3600, slots: 1, unlock: 'Chapter 2', summary: 'Swaps getaway coupe plates mid-cooldown to shed eyewitness descriptions.' },
    { name: 'Infrared Camera Loop Jammer', gearType: 'Robbery Gadget', cost: 4400, slots: 1, unlock: 'Chapter 3', summary: 'Freezes CCTV feeds in casinos, banks, and Port Gellhorn terminals.' },
    { name: 'Kalaga Cold-Mist Poncho', gearType: 'Survival', cost: 720, slots: 1, unlock: 'Chapter 5', summary: 'Breaks thermal silhouette against Mount Kalaga ridge searchlights.' },
  ];

  return gearList.map((g, idx) => {
    const reg = REGION_SPECS[idx % REGION_SPECS.length];
    return {
      id: `eqp-${idx + 1}`,
      pillar: 'arsenal',
      category: 'equipment',
      name: g.name,
      subtitle: `${g.gearType} · Unlocks ${g.unlock} · $${g.cost.toLocaleString()}`,
      regionId: reg.id,
      regionLabel: reg.label,
      district: reg.districts[0],
      worldPoint: jitterPoint(reg.center, idx + 2, 340),
      summary: g.summary,
      tags: [g.gearType, g.unlock],
      wikigtaviUrl: wikiUrl('equipment', g.name, reg.id, reg.districts[0]),
      baselineVersion: LEONIDA_CODEX_BASELINE_VERSION,
      gearType: g.gearType,
      unlockChapter: g.unlock,
      carrySlots: g.slots,
      equipmentCost: g.cost,
    };
  });
}

function buildVehiclesDatabase(): CodexEntry[] {
  const manufacturers = [
    'Bravado', 'Declasse', 'Vapid', 'Grotti', 'Pegassi', 'Dinka', 'Pfister',
    'Karin', 'Albany', 'Imponte', 'Annis', 'Benefactor', 'Dewbauchee', 'Ubermacht',
    'Shitzu', 'Nagasaki', 'Western', 'Buckingham', 'Maibatsu', 'Cheval',
  ];
  const classTemplates: Array<{
    cls: string;
    basePrice: number;
    stats: [number, number, number, number, number];
    models: string[];
  }> = [
    {
      cls: 'Super',
      basePrice: 1450000,
      stats: [95, 92, 84, 88, 52],
      models: ['Cheetah Classic', 'Turismo Leonida', 'Infernus Vice', 'Zentorno Apex', 'Krieger RS', 'Emerus Carbon', 'T20 Spyder'],
    },
    {
      cls: 'Sports',
      basePrice: 285000,
      stats: [86, 84, 80, 86, 56],
      models: ['Banshee Sunset', 'Comet Retro', 'Jester Widebody', 'Elegy Street', 'Coquette D10', '9F Cabrio', 'Pariah GT', 'Stinger Drop'],
    },
    {
      cls: 'Muscle',
      basePrice: 68000,
      stats: [80, 82, 64, 68, 72],
      models: ['Gauntlet Keys', 'Sabre Turbo', 'Dominator GT', 'Dukes Roadster', 'Tulip Coupe', 'Ruiner 2000', 'Vigero ZX', 'Buccaneer Low'],
    },
    {
      cls: 'Sedan & Coupe',
      basePrice: 42000,
      stats: [70, 68, 70, 74, 68],
      models: ['Schafter V12', 'Tailgater S', 'Sultan Sedan', 'Oracle XS', 'Washington Patrol', 'Admiral Classic', 'Fugitive Executive'],
    },
    {
      cls: 'SUV & Truck',
      basePrice: 74000,
      stats: [66, 64, 62, 66, 86],
      models: ['Caracara 4x4', 'Granger 3600', 'Baller ST', 'Sandking XL', 'Cavalcade Platinum', 'Kamacho Trail', 'Bison Heavy'],
    },
    {
      cls: 'Off-Road & Airboat',
      basePrice: 54000,
      stats: [68, 74, 58, 78, 76],
      models: ['Sawgrass Airboat', 'Bifta Dune', 'Trophy Marsh', 'Blazer Reef', 'Rancher Mud', 'Outlaw Buggy'],
    },
    {
      cls: 'Motorcycles',
      basePrice: 38000,
      stats: [88, 90, 72, 84, 28],
      models: ['PCJ-600 Vice', 'Bati 801RR', 'Zombie Bobber', 'Hakuchou Drag', 'Sanchez Trail', 'Daemon Iron Hog'],
    },
    {
      cls: 'Boats & Yachts',
      basePrice: 220000,
      stats: [78, 76, 54, 72, 74],
      models: ['Squalo Keys', 'Jetmax Smuggler', 'Seashark Jet', 'Marquis Cruiser', 'Dinghy Salvage', 'Longfin Interceptor'],
    },
    {
      cls: 'Helicopters & Planes',
      basePrice: 1850000,
      stats: [90, 82, 66, 80, 66],
      models: ['Maverick Coast Guard', 'Buzzard Recon', 'Dodo Seaplane', 'Cuban 800 Cargo', 'SuperVolito Carbon', 'Sparrow Keys'],
    },
    {
      cls: 'Commercial & Service',
      basePrice: 95000,
      stats: [54, 48, 56, 58, 94],
      models: ['Gruppe Sechs Stockade', 'Mule Freight Box', 'Towtruck Haul', 'Vice Metro Bus', 'Refinery Tanker', 'Harbor Forklift'],
    },
  ];

  const trims = ['Base Model', 'Custom Tuned', 'Vice Edition', 'Track Spec', 'Armor Prep'];
  const entries: CodexEntry[] = [];
  let seq = 0;

  // Generate exact 345 unique base + custom vehicle entries
  outer: for (let pass = 0; pass < 8; pass++) {
    for (let cIdx = 0; cIdx < classTemplates.length; cIdx++) {
      const ct = classTemplates[cIdx];
      for (let mIdx = 0; mIdx < ct.models.length; mIdx++) {
        if (entries.length >= 345) break outer;
        seq++;
        const mfg = manufacturers[(seq + mIdx * 2) % manufacturers.length];
        const trim = trims[(pass + mIdx) % trims.length];
        const isCustom = pass > 0;
        const modelName = ct.models[mIdx];
        const displayName =
          pass === 0
            ? `${mfg} ${modelName}`
            : `${mfg} ${modelName} · ${trim}`;
        const reg = REGION_SPECS[seq % REGION_SPECS.length];
        const dist = reg.districts[seq % reg.districts.length];
        const secondReg = REGION_SPECS[(seq + 3) % REGION_SPECS.length];
        const price = Math.round(ct.basePrice * (isCustom ? 1.18 + (pass % 3) * 0.08 : 1));
        const clamp = (n: number) => Math.max(15, Math.min(99, n));

        entries.push({
          id: `veh-${String(seq).padStart(3, '0')}`,
          pillar: 'arsenal',
          category: 'vehicles',
          name: displayName,
          subtitle: `${mfg} · ${ct.cls} · ${isCustom ? 'Custom Variant' : 'Base Model'}`,
          regionId: reg.id,
          regionLabel: reg.label,
          district: dist,
          worldPoint: jitterPoint(reg.center, seq * 3, 580),
          summary: `${displayName} (${ct.cls}) spawns around ${dist} (${reg.label}) and ${secondReg.districts[0]} (${secondReg.label}).`,
          tags: [ct.cls, mfg, isCustom ? 'Custom' : 'Base'],
          wikigtaviUrl: wikiUrl('vehicles', displayName, reg.id, dist),
          baselineVersion: LEONIDA_CODEX_BASELINE_VERSION,
          vehicleClass: ct.cls,
          manufacturer: mfg,
          isCustomVariant: isCustom,
          vehiclePrice: price,
          spawnLocations: [`${dist} (${reg.label})`, `${secondReg.districts[0]} (${secondReg.label})`],
          vehicleStats: {
            topSpeed: clamp(ct.stats[0] + (isCustom ? 4 : 0) + ((seq % 7) - 3)),
            acceleration: clamp(ct.stats[1] + (isCustom ? 5 : 0) + ((seq % 5) - 2)),
            braking: clamp(ct.stats[2] + (isCustom ? 4 : 0) + ((seq % 5) - 2)),
            handling: clamp(ct.stats[3] + (isCustom ? 3 : 0) + ((seq % 5) - 2)),
            armor: clamp(ct.stats[4] + (trim === 'Armor Prep' ? 14 : 0) + ((seq % 7) - 3)),
          },
        });
      }
    }
  }

  return entries.slice(0, 345);
}

function buildPropertiesDatabase(): CodexEntry[] {
  const properties: Array<{
    name: string;
    type: string;
    regionId: LeonidaRegionId;
    district: string;
    price: number;
    garage: number;
    income: number;
    summary: string;
  }> = [
    { name: 'Key Lento Starter Motel Room', type: 'Safehouse', regionId: 'leonida-keys', district: 'Key Lento Causeway', price: 0, garage: 2, income: 0, summary: 'Lucia & Jason’s initial Keys motel safehouse unlocked in Chapter 1.' },
    { name: 'Heder Marina Slip Berth #4', type: 'Boat Slip & Stash', regionId: 'leonida-keys', district: 'Pelican Key Harbor', price: 32000, garage: 2, income: 600, summary: 'Covered Keys boat dock with salvage dive locker and skiff mooring.' },
    { name: 'Little Cuba Courtyard Duplex', type: 'Safehouse', regionId: 'vice-city', district: 'Little Cuba', price: 85000, garage: 4, income: 0, summary: 'Two-story stucco safehouse tucked behind Calle Ocho alleys with enclosed 4-car bay.' },
    { name: 'Ocean Beach Art Deco Suite', type: 'High-End Apartment', regionId: 'vice-beach', district: 'Ocean Beach Art Deco Strip', price: 245000, garage: 6, income: 0, summary: 'Oceanfront penthouse suite with heist planning table and underground 6-car garage.' },
    { name: 'Wynwood Loft & 10-Car Studio Garage', type: 'Garage & Loft', regionId: 'vice-city', district: 'Wynwood Arts District', price: 310000, garage: 10, income: 1200, summary: 'Converted warehouse loft offering 10 vehicle bays and quick rooftop escape access.' },
    { name: 'Starfish Island Waterfront Villa', type: 'Luxury Estate', regionId: 'vice-city', district: 'Starfish Island', price: 2400000, garage: 12, income: 4800, summary: 'Private gated island mansion featuring private yacht slip, helipad, and 12-bay subterranean vault garage.' },
    { name: 'Downtown Vice City Financial Penthouse', type: 'Penthouse', regionId: 'vice-city', district: 'Downtown Vice City', price: 980000, garage: 10, income: 2500, summary: 'High-altitude sky suite overlooking Vice Bay Causeway with heli-pad rooftop access.' },
    { name: 'Vice Harbor Bonded Freight Warehouse', type: 'Commercial Depot', regionId: 'vice-city', district: 'Vice Harbor', price: 420000, garage: 8, income: 3400, summary: 'Secure container lockup for storing fenced cargo trucks and armored prep vans.' },
    { name: 'Port Gellhorn Strip Motel Annex', type: 'Safehouse', regionId: 'port-gellhorn', district: 'Gellhorn Strip & Pawn Row', price: 54000, garage: 3, income: 0, summary: 'Discreet Gulf Coast crash pad near pawn fences and Highway 27.' },
    { name: 'Gellhorn Rail Yard Chop Garage', type: 'Garage & Bay', regionId: 'port-gellhorn', district: 'Westside Rail Yard', price: 175000, garage: 8, income: 1850, summary: 'Heavy hydraulic lift facility ideal for stripping stolen luxury sedans.' },
    { name: 'Grassrivers Stilt Fish Camp', type: 'Safehouse & Dock', regionId: 'grassrivers', district: 'Pelican Valley', price: 48000, garage: 2, income: 450, summary: 'Elevated cypress lodge with twin airboat ramp and thermal hunting cache.' },
    { name: 'Tamiami Airboat Shed', type: 'Boat & Swamp Depot', regionId: 'grassrivers', district: 'Tamiami Airboat Basin', price: 95000, garage: 4, income: 900, summary: 'Hidden marsh storage facility for covert Grassrivers smuggling runs.' },
    { name: 'Ambrosia Cane Overseer Farmhouse', type: 'Safehouse', regionId: 'ambrosia', district: 'Cane Fields South', price: 78000, garage: 4, income: 800, summary: 'Quiet rural farmhouse bordering the sugar refinery roads and Lake Leonida.' },
    { name: 'Lake Leonida Levee Boathouse', type: 'Dock Safehouse', regionId: 'ambrosia', district: 'Lake Leonida Rim Road', price: 115000, garage: 4, income: 1100, summary: 'Two-story lakeside cabin with quick escape watercraft dock.' },
    { name: 'Mount Kalaga Ranger Cabin', type: 'Safehouse', regionId: 'mount-kalaga', district: 'Whispering Pines Ranger Post', price: 130000, garage: 4, income: 0, summary: 'Isolated pinewoods retreat for cooling off high-tier federal heat.' },
    { name: 'Lummox Private Airstrip Hangar', type: 'Hangar & Strip', regionId: 'mount-kalaga', district: 'Lummox Timber Trail', price: 690000, garage: 6, income: 3200, summary: 'Gravel mountain runway with concealed hangar for seaplanes and helicopters.' },
    { name: 'Vice Intl Executive Hangar #7', type: 'Airport Hangar', regionId: 'vice-city', district: 'Vice Intl Airport', price: 1250000, garage: 8, income: 4200, summary: 'Tarmac-access corporate hangar for private jets and aerial heist staging.' },
    { name: 'South Pier Marina Yacht Slip', type: 'Marina Berth', regionId: 'vice-beach', district: 'South Pier Marina', price: 460000, garage: 3, income: 2100, summary: 'Deep-draft yacht mooring right off the Vice Beach boardwalk.' },
    { name: 'Coral Shoal Dive Shack', type: 'Safehouse', regionId: 'leonida-keys', district: 'Coral Shoal Channel', price: 62000, garage: 2, income: 550, summary: 'Beachfront shack storing salvage tanks and spear gear.' },
    { name: 'Catalina Heights Modernist House', type: 'Residential Estate', regionId: 'vice-city', district: 'Catalina Heights', price: 540000, garage: 6, income: 0, summary: 'Glass-walled suburban residence overlooking the Vice City skyline.' },
    { name: 'Northern Valley Ridge Compound', type: 'Tactical Compound', regionId: 'mount-kalaga', district: 'Northern Valley Estates', price: 1650000, garage: 10, income: 3900, summary: 'Fortified Chapter 5 estate claimable late-game with helipad and armored bays.' },
  ];

  return properties.map((p, idx) => {
    const reg = REGION_SPECS.find((r) => r.id === p.regionId) ?? REGION_SPECS[0];
    return {
      id: `prop-${idx + 1}`,
      pillar: 'arsenal',
      category: 'properties',
      name: p.name,
      subtitle: `${p.type} · $${p.price.toLocaleString()} · ${p.garage} Garage Slots`,
      regionId: reg.id,
      regionLabel: reg.label,
      district: p.district,
      worldPoint: jitterPoint(reg.center, idx + 9, 440),
      summary: p.summary,
      tags: [p.type, `${p.garage} Bays`, reg.label],
      wikigtaviUrl: wikiUrl('properties', p.name, reg.id, p.district),
      baselineVersion: LEONIDA_CODEX_BASELINE_VERSION,
      propertyType: p.type,
      propertyPrice: p.price,
      garageSlots: p.garage,
      dailyIncome: p.income,
    };
  });
}

function buildMissionsDatabase(): CodexEntry[] {
  const entries: CodexEntry[] = [];

  // 1. All 15 interactive Story Missions (anchored by linkedStoryMissionId so Strategy Guide syncs 1:1)
  GTA6_STORY_MISSIONS.forEach((m) => {
    entries.push({
      id: m.id,
      pillar: 'life-culture',
      category: 'missions',
      name: m.title,
      subtitle: `${m.code} · Chapter ${m.chapter} · ${m.district}`,
      regionId: m.regionId,
      regionLabel: m.regionLabel,
      district: m.district,
      worldPoint: m.worldPoint,
      summary: m.summary,
      tags: [`Chapter ${m.chapter}`, 'Story Mission', m.regionLabel],
      wikigtaviUrl: wikiUrl('missions', m.title, m.regionId, m.district),
      baselineVersion: LEONIDA_CODEX_BASELINE_VERSION,
      missionKind: 'Story',
      chapterLabel: `Chapter ${m.chapter}`,
      mapLabel: m.code,
      missable: false,
      walkthroughSteps: m.objectives.map((o) => `${o.label}: ${o.detail}`),
      linkedStoryMissionId: m.id,
    });
  });

  // 2. Prologue + Remaining Chapters 1-5 Story Missions (4 Prologue + 79 Story expansions = 83, total 98 Story)
  const prologueOps = [
    {
      name: 'First Night at Port Gellhorn',
      district: 'Gellhorn Strip & Pawn Row',
      regionId: 'port-gellhorn' as LeonidaRegionId,
      mapLabel: 'P-01',
      missable: false,
      summary: 'Prologue opening heist setup in Port Gellhorn that introduces Lucia and the escalating regional heat.',
    },
    {
      name: 'Leonida Penitentiary Yard',
      district: 'Gellhorn Freight Terminal',
      regionId: 'port-gellhorn' as LeonidaRegionId,
      mapLabel: 'P-02',
      missable: false,
      summary: 'Prologue prison intake & parole review sequence establishing Lucia’s release terms and ankle monitor zone.',
    },
    {
      name: 'Keys Runner Orientation',
      district: 'Pelican Key Harbor',
      regionId: 'leonida-keys' as LeonidaRegionId,
      mapLabel: 'P-03',
      missable: false,
      summary: 'Jason runs initial marina drop deliveries for Brian Heder along the Leonida Keys reef line.',
    },
    {
      name: 'Two Hearts, One Score',
      district: 'Key Lento Causeway',
      regionId: 'leonida-keys' as LeonidaRegionId,
      mapLabel: 'P-04',
      missable: false,
      summary: 'Jason and Lucia synchronize their first joint diner & pawn sweep bridging Prologue into Chapter 1.',
    },
  ];

  prologueOps.forEach((p, idx) => {
    const reg = REGION_SPECS.find((r) => r.id === p.regionId) ?? REGION_SPECS[0];
    entries.push({
      id: `mis-pro-${idx + 1}`,
      pillar: 'life-culture',
      category: 'missions',
      name: p.name,
      subtitle: `${p.mapLabel} · Prologue · ${p.district}`,
      regionId: reg.id,
      regionLabel: reg.label,
      district: p.district,
      worldPoint: jitterPoint(reg.center, idx + 2, 320),
      summary: p.summary,
      tags: ['Prologue', 'Story Mission'],
      wikigtaviUrl: wikiUrl('missions', p.name, reg.id, p.district),
      baselineVersion: LEONIDA_CODEX_BASELINE_VERSION,
      missionKind: 'Story',
      chapterLabel: 'Prologue',
      mapLabel: p.mapLabel,
      missable: p.missable,
      walkthroughSteps: [
        `Stage at ${p.district} before patrol shift rotation.`,
        'Follow dual-protagonist swap prompts to control perimeter sightlines.',
        'Clear exit route cleanly to unlock Chapter 1 safehouse.',
      ],
    });
  });

  const storyTitles = [
    'Coral Channel Drop', 'Mariner Fuel Run', 'Pawn Row Pressure', 'Causeway Toll Sweep',
    'Little Cuba Dominoes', 'Wynwood Stencil Run', 'Harbor Crane Override', 'Ocean Beach Flash',
    'Starfish Valet Swap', 'Vice Metro Relay', 'Bayfront Chopper Trail', 'Cane Mill Blackout',
    'Sawgrass Dead Drop', 'Lake Levee Extraction', 'Kalaga Logging Convoy', 'Pine Ridge Blackbox',
    'Customs Manifest Switch', 'South Pier Speedboat', 'Only Raw Studio Siege', 'Boardwalk Cash Grab',
    'Gellhorn Rail Bypass', 'Sugar Mill Tanker', 'Pelican Valley Ambush', 'Marina Drydock Heist',
  ];

  // Expand to 98 Story Missions total (15 interactive + 4 Prologue + 79 Chapter 1-5 story stages)
  for (let i = 0; i < 79; i++) {
    const ch = ((i % 5) + 1) as 1 | 2 | 3 | 4 | 5;
    const reg = REGION_SPECS[(i + ch) % REGION_SPECS.length];
    const dist = reg.districts[i % reg.districts.length];
    const baseTitle = storyTitles[i % storyTitles.length];
    const stageNum = Math.floor(i / storyTitles.length) + 1;
    const title = stageNum > 1 ? `${baseTitle} (Part ${stageNum})` : baseTitle;
    const code = `M-${String(i + 16).padStart(2, '0')}`;
    const linked = GTA6_STORY_MISSIONS.find((m) => m.chapter === ch) ?? GTA6_STORY_MISSIONS[0];

    entries.push({
      id: `mis-story-${String(i + 16).padStart(3, '0')}`,
      pillar: 'life-culture',
      category: 'missions',
      name: title,
      subtitle: `${code} · Chapter ${ch} · ${dist}`,
      regionId: reg.id,
      regionLabel: reg.label,
      district: dist,
      worldPoint: jitterPoint(reg.center, i + 18, 520),
      summary: `Chapter ${ch} story operation staged in ${dist} (${reg.label}) advancing crew leverage across Leonida.`,
      tags: [`Chapter ${ch}`, 'Story Mission'],
      wikigtaviUrl: wikiUrl('missions', title, reg.id, dist),
      baselineVersion: LEONIDA_CODEX_BASELINE_VERSION,
      missionKind: 'Story',
      chapterLabel: `Chapter ${ch}`,
      mapLabel: code,
      missable: i % 11 === 0,
      walkthroughSteps: [
        `Approach the ${code} marker in ${dist} with armored prep equipped.`,
        'Coordinate cover and suppress alarms before rival backup converges.',
        'Deliver secured assets to the designated district safehouse.',
      ],
      linkedStoryMissionId: linked.id,
    });
  }

  // 3. Add 42 Side Missions (exceeds 37+ side missions requirement, bringing total to exact 140)
  const sideLeads = [
    'Strangers & Freaks: Keys Flamingo Hunter',
    'Strangers & Freaks: Vice Beach Influencer Sting',
    'Strangers & Freaks: Grassrivers Gator Whisperer',
    'Strangers & Freaks: Wynwood Forgery Collector',
    'Strangers & Freaks: Gellhorn Bail Jumper',
    'Strangers & Freaks: Mount Kalaga Cryptid Trail',
    'Goods Fence Contract: Coral Reef Watch Crate',
    'Car Fence Contract: Starfish Supercar Boost',
    'Kingfisher Bounty: Skiff Hijack Sweep',
    'Dodos Rising Sabotage: Airboat Fuel Cache',
    'Only Raw Records: VIP Promo Escort',
    'Ammu-Nation Range Challenge: Rifle Marksman',
    'Heder Marina: Midnight Salvage Ledger',
    'Little Cuba: Vintage Muscle Pink-Slip',
  ];

  for (let s = 0; s < 42; s++) {
    const reg = REGION_SPECS[(s + 2) % REGION_SPECS.length];
    const dist = reg.districts[s % reg.districts.length];
    const base = sideLeads[s % sideLeads.length];
    const suffix = s >= sideLeads.length ? ` #${Math.floor(s / sideLeads.length) + 1}` : '';
    const title = `${base}${suffix}`;
    const code = `S-${String(s + 1).padStart(2, '0')}`;
    const isMissable = s % 4 === 0;
    const linked = GTA6_STORY_MISSIONS[s % GTA6_STORY_MISSIONS.length];

    entries.push({
      id: `mis-side-${String(s + 1).padStart(2, '0')}`,
      pillar: 'life-culture',
      category: 'missions',
      name: title,
      subtitle: `${code} · Side Mission · ${dist}${isMissable ? ' · Missable' : ''}`,
      regionId: reg.id,
      regionLabel: reg.label,
      district: dist,
      worldPoint: jitterPoint(reg.center, s + 60, 560),
      summary: `Optional ${isMissable ? 'chapter-sensitive (missable) ' : ''}side mission triggered in ${dist} (${reg.label}) offering bonus cash, fence unlocks, or character affinity.`,
      tags: ['Side Mission', ...(isMissable ? ['Missable'] : []), reg.label],
      wikigtaviUrl: wikiUrl('missions', title, reg.id, dist),
      baselineVersion: LEONIDA_CODEX_BASELINE_VERSION,
      missionKind: 'Side',
      chapterLabel: `Side Op (Ch ${(s % 5) + 1}+)`,
      mapLabel: code,
      missable: isMissable,
      walkthroughSteps: [
        `Locate the '?' icon near ${dist} during clear daylight or specified window.`,
        'Complete primary side objective without alerting nearby district patrol.',
        'Claim bonus cash payout and Strangers & Freaks progress credit.',
      ],
      linkedStoryMissionId: linked.id,
    });
  }

  return entries.slice(0, 140);
}

function buildActivitiesDatabase(): CodexEntry[] {
  const specs: Array<{
    name: string;
    type: string;
    regionId: LeonidaRegionId;
    players: string;
    reward: string;
    summary: string;
  }> = [
    { name: 'Leonida Keys Dive Bar Pool (8-Ball)', type: 'Bar Game', regionId: 'leonida-keys', players: '1-2 Players', reward: '$250 - $1,500 Wager', summary: 'Full physics bar billiards tables inside Keys tiki dives and Port Gellhorn taverns.' },
    { name: 'Port Gellhorn Tavern Darts', type: 'Bar Game', regionId: 'port-gellhorn', players: '1-2 Players', reward: '$200 Wager · Precision Skill', summary: 'Classic 301 pub darts tournament along Gellhorn Strip bars.' },
    { name: 'Grassrivers Airboat Slalom', type: 'Water Sport', regionId: 'grassrivers', players: 'Solo / Time Trial', reward: '$2,400 Purse', summary: 'Navigate tight mangrove turns and cypress jumps at high throttle.' },
    { name: 'Vice Beach Jet-Ski Circuit', type: 'Water Sport', regionId: 'vice-beach', players: '1-8 Racers', reward: '$3,200 Purse', summary: 'Wave-jumping Seashark race looping past South Pier and Ocean Beach buoys.' },
    { name: 'Vice-Dale Championship Golf', type: 'Sport', regionId: 'vice-city', players: '1-4 Players', reward: 'Stat Boost & Trophy', summary: '9-hole coastal course with wind drift mechanics and VIP club stakes.' },
    { name: 'Ocean Beach Pro Tennis', type: 'Sport', regionId: 'vice-beach', players: '1-2 Players', reward: 'Stamina & Agility Boost', summary: 'Art Deco palm court matches against local beach pros.' },
    { name: 'Coral Shoal Free-Dive Salvage', type: 'Marine Pastime', regionId: 'leonida-keys', players: 'Solo', reward: 'Sunken Loot Chests', summary: 'Explore shallow reef ship hulls for waterproof crates and rare shells.' },
    { name: 'Deep-Sea Offshore Sport Fishing', type: 'Outdoor Sport', regionId: 'leonida-keys', players: 'Solo', reward: '$900 Trophy Catch', summary: 'Charter boat angling for tarpon, sailfish, and giant reef grouper.' },
    { name: 'Mount Kalaga Downhill Trail Ride', type: 'Land Sport', regionId: 'mount-kalaga', players: 'Solo / Time Trial', reward: '$1,800 · Bike Handling', summary: 'Steep pinewoods switchback sprint down Kalaga Gorge trails.' },
    { name: 'Vice Harbor Street Drag Night', type: 'Street Race', regionId: 'vice-city', players: 'Solo / Crew', reward: '$5,500 + Mod Discount', summary: 'Quarter-mile muscle & supercar sprint down dockside asphalt.' },
    { name: 'Wynwood Arcade High-Score Cabin', type: 'Minigame', regionId: 'vice-city', players: '1-2 Players', reward: 'Arcade Trophies', summary: 'Retro neon arcade cabinets inside Wynwood lounges and beachfront piers.' },
    { name: 'Ambrosia Cane-Field Rallycross', type: 'Off-Road Sport', regionId: 'ambrosia', players: '1-6 Racers', reward: '$4,200 Purse', summary: 'Dusty dirt-track heats wrapping Lake Leonida levee roads.' },
  ];

  const suffixes = ['Open Heat', 'Pro Circuit', 'Neighborhood League'];
  const entries: CodexEntry[] = [];
  for (let i = 0; i < 36; i++) {
    const base = specs[i % specs.length];
    const pass = Math.floor(i / specs.length);
    const name = pass === 0 ? base.name : `${base.name} · ${suffixes[pass % suffixes.length]}`;
    const reg = REGION_SPECS.find((r) => r.id === base.regionId) ?? REGION_SPECS[0];
    const dist = reg.districts[i % reg.districts.length];
    entries.push({
      id: `act-${String(i + 1).padStart(2, '0')}`,
      pillar: 'life-culture',
      category: 'activities',
      name,
      subtitle: `${base.type} · ${base.players} · ${reg.label}`,
      regionId: reg.id,
      regionLabel: reg.label,
      district: dist,
      worldPoint: jitterPoint(reg.center, i + 12, 460),
      summary: base.summary,
      tags: [base.type, base.players],
      wikigtaviUrl: wikiUrl('activities', name, reg.id, dist),
      baselineVersion: LEONIDA_CODEX_BASELINE_VERSION,
      activityType: base.type,
      playersLabel: base.players,
      activityReward: base.reward,
    });
  }
  return entries.slice(0, 36);
}

function buildBusinessesDatabase(): CodexEntry[] {
  const entries: CodexEntry[] = [];

  // 1. Exact 5 Goods Fences
  const goodsFences: Array<{ name: string; regionId: LeonidaRegionId; district: string; summary: string }> = [
    { name: 'Gellhorn Pawn & Exchange (Goods Fence #1)', regionId: 'port-gellhorn', district: 'Gellhorn Strip & Pawn Row', summary: 'Primary Kelly County goods fence paying top dollar for stolen electronics, safes, and gold watches.' },
    { name: 'Little Cuba Relojería Backroom (Goods Fence #2)', regionId: 'vice-city', district: 'Little Cuba', summary: 'Discreet jewelry & luxury watch fence operating behind a Calle Ocho repair counter.' },
    { name: 'Bahia Flats Bait & Lockup (Goods Fence #3)', regionId: 'leonida-keys', district: 'Bahia Flats Marina', summary: 'Keys maritime fence buying salvaged cargo crates, dive gear, and smuggled rum barrels.' },
    { name: 'Wynwood Fine Art Consignment (Goods Fence #4)', regionId: 'vice-city', district: 'Wynwood Arts District', summary: 'High-margin gallery front fencing stolen penthouse paintings and collector statues.' },
    { name: 'Ambrosia Cane Depot Broker (Goods Fence #5)', regionId: 'ambrosia', district: 'Ambrosia Industrial Basin', summary: 'Backcountry industrial fence purchasing hijacked refinery tools and farm machinery.' },
  ];

  goodsFences.forEach((f, idx) => {
    const reg = REGION_SPECS.find((r) => r.id === f.regionId) ?? REGION_SPECS[0];
    entries.push({
      id: `biz-gfence-${idx + 1}`,
      pillar: 'life-culture',
      category: 'businesses',
      name: f.name,
      subtitle: `Goods Fence · ${f.district} · ${reg.label}`,
      regionId: reg.id,
      regionLabel: reg.label,
      district: f.district,
      worldPoint: jitterPoint(reg.center, idx + 1, 300),
      summary: f.summary,
      tags: ['Goods Fence', 'Fence', reg.label],
      wikigtaviUrl: wikiUrl('businesses', f.name, reg.id, f.district),
      baselineVersion: LEONIDA_CODEX_BASELINE_VERSION,
      businessRole: 'Goods Fence',
      brandGroup: 'Illicit Exchange Network',
      revenueTier: 'High-Margin Contraband Buyer',
    });
  });

  // 2. Exact 2 Car Fences
  const carFences: Array<{ name: string; regionId: LeonidaRegionId; district: string; summary: string }> = [
    { name: 'Vice Harbor Export Container Yard (Car Fence #1)', regionId: 'vice-city', district: 'Vice Harbor', summary: 'Primary luxury & supercar export fence loading boosted rides straight into outbound shipping containers.' },
    { name: 'Westside Rail Chop & Plate Shop (Car Fence #2)', regionId: 'port-gellhorn', district: 'Westside Rail Yard', summary: 'Heavy industrial car fence re-VINning stolen muscle cars, bikes, and freight trucks.' },
  ];

  carFences.forEach((f, idx) => {
    const reg = REGION_SPECS.find((r) => r.id === f.regionId) ?? REGION_SPECS[0];
    entries.push({
      id: `biz-cfence-${idx + 1}`,
      pillar: 'life-culture',
      category: 'businesses',
      name: f.name,
      subtitle: `Car Fence · ${f.district} · ${reg.label}`,
      regionId: reg.id,
      regionLabel: reg.label,
      district: f.district,
      worldPoint: jitterPoint(reg.center, idx + 8, 320),
      summary: f.summary,
      tags: ['Car Fence', 'Fence', reg.label],
      wikigtaviUrl: wikiUrl('businesses', f.name, reg.id, f.district),
      baselineVersion: LEONIDA_CODEX_BASELINE_VERSION,
      businessRole: 'Car Fence',
      brandGroup: 'Export Chop Network',
      revenueTier: 'Vehicle Export & Stripping',
    });
  });

  // 3. Front Operations (30 curated + indexed fronts)
  const frontBrands = [
    'SunCoast Laundromat',
    'Vice Auto Wash & Detail',
    'Heder Charter Tours',
    'Only Raw Soundstage',
    'Coral Reef Bail Bonds',
    'Allied Sugar Logistics',
  ];
  for (let i = 0; i < 30; i++) {
    const reg = REGION_SPECS[i % REGION_SPECS.length];
    const dist = reg.districts[i % reg.districts.length];
    const brand = frontBrands[i % frontBrands.length];
    const name = `${brand} · ${dist}`;
    entries.push({
      id: `biz-front-${String(i + 1).padStart(2, '0')}`,
      pillar: 'life-culture',
      category: 'businesses',
      name,
      subtitle: `Front Operation · ${reg.label}`,
      regionId: reg.id,
      regionLabel: reg.label,
      district: dist,
      worldPoint: jitterPoint(reg.center, i + 15, 480),
      summary: `Shell storefront cleaning heist cash payouts across ${dist} (${reg.label}) while generating steady daily cover ledger receipts.`,
      tags: ['Front Operation', brand],
      wikigtaviUrl: wikiUrl('businesses', name, reg.id, dist),
      baselineVersion: LEONIDA_CODEX_BASELINE_VERSION,
      businessRole: 'Front Operation',
      brandGroup: brand,
      revenueTier: 'Money Laundering Cover',
    });
  }

  // 4. Commercial Storefronts & Franchises (340 remaining = exact 377 total)
  const commercialBrands = [
    { brand: 'Ammu-Nation', sector: 'Firearms & Gear' },
    { brand: '24/7 Supermarket', sector: 'Convenience Retail' },
    { brand: "Cluckin' Bell", sector: 'Fast Food' },
    { brand: 'Burger Shot', sector: 'Fast Food' },
    { brand: 'Bean Machine Coffee', sector: 'Cafe' },
    { brand: 'Vice Customs & Auto', sector: 'Mod Shop' },
    { brand: 'Suburban Apparel', sector: 'Clothing' },
    { brand: 'Binco Threads', sector: 'Clothing' },
    { brand: 'Ponsonbys Vice', sector: 'Luxury Boutique' },
    { brand: 'Uncle Jack’s Liquor', sector: 'Liquor & Bar' },
    { brand: 'Tattoo Ink Studio', sector: 'Style & Ink' },
    { brand: 'Herr Kutz Barber', sector: 'Salon & Style' },
    { brand: 'Ron Oil & Gas', sector: 'Fuel Station' },
    { brand: 'LTD Gasoline', sector: 'Fuel & Mini-Mart' },
    { brand: 'Fleeca Bank Branch', sector: 'Banking' },
    { brand: 'Maze Bank ATM Plaza', sector: 'Banking' },
    { brand: 'Ocean View Lounge', sector: 'Nightlife Club' },
    { brand: 'Cool Beans Gelato', sector: 'Boardwalk Eatery' },
    { brand: 'Taco Bomb', sector: 'Street Food' },
    { brand: 'Hardcore Comic & Arcade', sector: 'Entertainment' },
  ];

  for (let i = 0; entries.length < 377; i++) {
    const cb = commercialBrands[i % commercialBrands.length];
    const reg = REGION_SPECS[(i * 3) % REGION_SPECS.length];
    const dist = reg.districts[(i + Math.floor(i / 7)) % reg.districts.length];
    const branchNum = Math.floor(i / commercialBrands.length) + 1;
    const name = `${cb.brand} — ${dist}${branchNum > 1 ? ` #${branchNum}` : ''}`;

    entries.push({
      id: `biz-store-${String(i + 1).padStart(3, '0')}`,
      pillar: 'life-culture',
      category: 'businesses',
      name,
      subtitle: `${cb.sector} · Storefront · ${reg.label}`,
      regionId: reg.id,
      regionLabel: reg.label,
      district: dist,
      worldPoint: jitterPoint(reg.center, i + 40, 620),
      summary: `Active ${cb.brand} storefront in ${dist} (${reg.label}). Supports retail service, street holdup targets, or neighborhood supply stops.`,
      tags: ['Storefront', cb.brand, cb.sector],
      wikigtaviUrl: wikiUrl('businesses', cb.brand, reg.id, dist),
      baselineVersion: LEONIDA_CODEX_BASELINE_VERSION,
      businessRole: 'Storefront',
      brandGroup: cb.brand,
      revenueTier: cb.sector,
    });
  }

  return entries.slice(0, 377);
}

function buildRadioDatabase(): CodexEntry[] {
  const stations: Array<{
    name: string;
    freq: string;
    dj: string;
    genre: string;
    regionId: LeonidaRegionId;
    summary: string;
    tracks: RadioTrackItem[];
  }> = [
    {
      name: 'Vice City FM',
      freq: '99.1 FM',
      dj: 'DJ Fernando Martinez',
      genre: '80s Pop & Neon Synth',
      regionId: 'vice-beach',
      summary: 'Iconic Vice Beach boulevard pop, glossy synth anthems, and late-night romance call-ins.',
      tracks: [
        { title: 'Hot Together', artist: 'The Pointer Sisters', year: 1986 },
        { title: 'Self Control', artist: 'Laura Branigan', year: 1984 },
        { title: 'Broken Wings', artist: 'Mr. Mister', year: 1985 },
      ],
    },
    {
      name: 'Emotion 98.3',
      freq: '98.3 FM',
      dj: 'DJ Anita Morales',
      genre: 'Power Ballads & Soft Rock',
      regionId: 'vice-city',
      summary: 'Sweeping sunset power ballads built for cruising the Starfish Causeway at dusk.',
      tracks: [
        { title: 'Missing You', artist: 'John Waite', year: 1984 },
        { title: 'Africa', artist: 'Toto', year: 1982 },
        { title: 'I Want to Know What Love Is', artist: 'Foreigner', year: 1984 },
      ],
    },
    {
      name: 'Love Is a Long Road Classics',
      freq: '100.7 FM',
      dj: 'DJ Tom Petty Tribute Desk',
      genre: 'Classic Rock & Highway Anthems',
      regionId: 'ambrosia',
      summary: 'High-octane highway rock bridging Port Gellhorn freeways and Lake Leonida levees.',
      tracks: [
        { title: 'Love Is a Long Road', artist: 'Tom Petty', year: 1989 },
        { title: 'Free Fallin’', artist: 'Tom Petty', year: 1989 },
        { title: 'Stranglehold', artist: 'Ted Nugent', year: 1975 },
      ],
    },
    {
      name: 'Only Raw 104.5',
      freq: '104.5 FM',
      dj: "Dre'Quan Priest & Real Dimez",
      genre: 'Leonida Hip-Hop & Trap',
      regionId: 'vice-city',
      summary: 'Downtown Vice City bass-heavy club anthems, Wynwood freestyles, and Only Raw exclusives.',
      tracks: [
        { title: 'Vice Breeze', artist: 'Real Dimez feat. Boobie', year: 2025 },
        { title: 'Causeway Motion', artist: 'Miami Bass Collective', year: 2024 },
        { title: 'Night Shift 305', artist: 'Kodak & Leonida Crew', year: 2025 },
      ],
    },
    {
      name: 'Little Cuba Ritmo 95.1',
      freq: '95.1 FM',
      dj: 'DJ Mateo & Elena',
      genre: 'Latin Urban, Salsa & Reggaeton',
      regionId: 'vice-city',
      summary: 'Hot tropical percussion, salsa classics, and Little Cuba street reggaeton.',
      tracks: [
        { title: 'Calle Ocho Nocturno', artist: 'La Tropical Vice', year: 2024 },
        { title: 'La Rebelión', artist: 'Joe Arroyo', year: 1986 },
        { title: 'Brisa del Puerto', artist: 'Sonora Leonida', year: 2023 },
      ],
    },
    {
      name: 'Keys Bassline 101.7',
      freq: '101.7 FM',
      dj: 'Captain Reef',
      genre: 'Island Reggae, Dub & Boat Yacht Rock',
      regionId: 'leonida-keys',
      summary: 'Laid-back coral island reggae and steel-drum dub tuned across marina speakers.',
      tracks: [
        { title: 'Key Lento Drift', artist: 'Coral Shoal Dub', year: 2024 },
        { title: 'Red Red Wine', artist: 'UB40', year: 1983 },
        { title: 'Tidewater Dub', artist: 'Bahia Roots', year: 2022 },
      ],
    },
    {
      name: 'Gellhorn Outlaw 93.7',
      freq: '93.7 FM',
      dj: 'DJ Hank "Axle" Boone',
      genre: 'Southern Rock & Outlaw Country',
      regionId: 'port-gellhorn',
      summary: 'Twangy guitars, highway tales, and roadside bar classics popular with Port Gellhorn bikers.',
      tracks: [
        { title: 'Gellhorn Dust', artist: 'Kelly County Boys', year: 2023 },
        { title: 'Highwaymen', artist: 'The Highwaymen', year: 1985 },
        { title: 'Swamp Mud Boogie', artist: 'Muddy Cane Band', year: 2021 },
      ],
    },
    {
      name: 'Grassrivers Swamp & Soul',
      freq: '96.9 FM',
      dj: 'Mama Bayou',
      genre: 'Southern Soul, Blues & Funk',
      regionId: 'grassrivers',
      summary: 'Gritty brass horns, Delta-meets-Leonida swamp blues, and horn-driven seventies funk.',
      tracks: [
        { title: 'Sawgrass Midnight', artist: 'Cypress Brass', year: 1978 },
        { title: 'Clean Up Woman', artist: 'Betty Wright', year: 1971 },
        { title: 'Bayou Moon', artist: 'Pelican Soul Revue', year: 1974 },
      ],
    },
    {
      name: 'Wave 103 Vice',
      freq: '103.1 FM',
      dj: 'DJ Adam First',
      genre: 'New Wave & Synthpop',
      regionId: 'vice-beach',
      summary: 'Crisp neon new wave, post-punk synth basslines, and coastal nightlife energy.',
      tracks: [
        { title: 'I Ran (So Far Away)', artist: 'A Flock of Seagulls', year: 1982 },
        { title: 'Obsession', artist: 'Animotion', year: 1984 },
        { title: 'Video Killed the Radio Star', artist: 'The Buggles', year: 1979 },
      ],
    },
    {
      name: 'Flash FM Reloaded',
      freq: '94.3 FM',
      dj: 'DJ Toni',
      genre: 'Dance Pop & Nu-Disco',
      regionId: 'vice-beach',
      summary: 'High-energy club pop and glistening nu-disco remixes blasting down Ocean Beach.',
      tracks: [
        { title: 'Out of Touch', artist: 'Hall & Oates', year: 1984 },
        { title: 'Vice Glitter', artist: 'Neon Velvet DJs', year: 2025 },
        { title: 'Run to You', artist: 'Bryan Adams', year: 1984 },
      ],
    },
  ];

  const moreStations: Array<{
    name: string;
    freq: string;
    dj: string;
    genre: string;
    regionId: LeonidaRegionId;
    tracks: RadioTrackItem[];
  }> = [
    { name: 'Kalaga Pine Indie 89.5', freq: '89.5 FM', dj: 'Maya Pine', genre: 'Indie Folk & Alt Rock', regionId: 'mount-kalaga', tracks: [{ title: 'Ridge Fog', artist: 'Lummox Pines', year: 2024 }, { title: 'Firewatch Sky', artist: 'Timber Trails', year: 2023 }] },
    { name: 'VCPR Leonida Public Talk', freq: '91.3 FM', dj: 'Maurice Chavez', genre: 'Satire & Talk Radio', regionId: 'vice-city', tracks: [{ title: 'Pressing Issues: Leonida Taxes', artist: 'VCPR Live Panel', year: 2026 }] },
    { name: 'K-Chat Vice Caller Line', freq: '92.1 FM', dj: 'Amy Sheckenhausen', genre: 'Comedy & Call-In Talk', regionId: 'vice-city', tracks: [{ title: 'Gator Backyard Hour', artist: 'K-Chat Callers', year: 2026 }] },
    { name: 'Harbor Bass 106.1', freq: '106.1 FM', dj: 'DJ Sub-Zero', genre: 'Miami Bass & Electro', regionId: 'vice-city', tracks: [{ title: '808 Causeway', artist: 'Vice Bass Labs', year: 2025 }, { title: 'Trunk Rattler', artist: 'DJ Lazaro', year: 1994 }] },
    { name: 'Starfish Yacht Chill 102.9', freq: '102.9 FM', dj: 'Julian Silk', genre: 'Yacht Rock & Balearic House', regionId: 'vice-beach', tracks: [{ title: 'Sailing at Dusk', artist: 'Starfish Collective', year: 2025 }] },
    { name: 'Wynwood Underground 88.9', freq: '88.9 FM', dj: 'Tessa Ink', genre: 'Hyperpop & Skate Punk', regionId: 'vice-city', tracks: [{ title: 'Spraypaint Canopy', artist: 'Brickell Riot', year: 2024 }] },
    { name: 'Caribbean Heat 97.5', freq: '97.5 FM', dj: 'King Marcus', genre: 'Dancehall, Soca & Kompa', regionId: 'vice-city', tracks: [{ title: 'Port-au-Vice Anthem', artist: 'Island Fire', year: 2024 }] },
    { name: 'Ambrosia Sugar Country 95.9', freq: '95.9 FM', dj: 'Betsy Cane', genre: 'Americana & Trucker Country', regionId: 'ambrosia', tracks: [{ title: 'Rim Road 27', artist: 'Cane Cutters', year: 2023 }] },
    { name: 'Kelly County Hard Rock 105.3', freq: '105.3 FM', dj: 'Axle Steel', genre: 'Heavy Metal & Hard Rock', regionId: 'port-gellhorn', tracks: [{ title: 'Iron Hog Throttle', artist: 'Refinery Fury', year: 2022 }] },
    { name: 'Coral Night Chillout 107.3', freq: '107.3 FM', dj: 'Marina Breeze', genre: 'Downtempo & Lo-Fi Beats', regionId: 'leonida-keys', tracks: [{ title: 'Midnight Causeway Mist', artist: 'Keys Lo-Fi', year: 2025 }] },
    { name: 'Vice Classical & Jazz 90.7', freq: '90.7 FM', dj: 'Arthur Vance', genre: 'Cool Jazz & Chamber', regionId: 'vice-city', tracks: [{ title: 'Blue Harbor Nocturne', artist: 'Vice Quartet', year: 1968 }] },
    { name: 'Club Neon 108.1', freq: '108.1 FM', dj: 'DJ Solange', genre: 'Techno, House & Trance', regionId: 'vice-beach', tracks: [{ title: '4AM Art Deco Strobe', artist: 'Ocean Strip Club', year: 2025 }] },
    { name: 'Spanish Talk & Sports 1140 AM', freq: '1140 AM', dj: 'Carlos & Tito', genre: 'Sports & Local News', regionId: 'vice-city', tracks: [{ title: 'Vice Mambas Post-Game', artist: 'Leonida Sports Desk', year: 2026 }] },
    { name: 'Swamp Gospel 89.1', freq: '89.1 FM', dj: 'Rev. Hollis', genre: 'Gospel & Folk Choir', regionId: 'grassrivers', tracks: [{ title: 'Wade in the Sawgrass', artist: 'Pelican Choir', year: 1998 }] },
    { name: 'Motel Late-Night Noir 101.1', freq: '101.1 FM', dj: 'Whispering Vic', genre: 'Dark Synth & Film Noir', regionId: 'port-gellhorn', tracks: [{ title: 'Neon Rain on Wet Asphalt', artist: 'Motel Static', year: 2025 }] },
  ];

  const all = [
    ...stations,
    ...moreStations.map((m) => ({
      ...m,
      summary: `${m.name} (${m.freq}) hosted by ${m.dj}, spinning ${m.genre} across ${m.regionId}.`,
    })),
  ];

  return all.slice(0, 25).map((st, idx) => {
    const reg = REGION_SPECS.find((r) => r.id === st.regionId) ?? REGION_SPECS[0];
    return {
      id: `rad-${String(idx + 1).padStart(2, '0')}`,
      pillar: 'life-culture',
      category: 'radio',
      name: st.name,
      subtitle: `${st.freq} · ${st.dj} · ${st.genre}`,
      regionId: reg.id,
      regionLabel: reg.label,
      district: reg.districts[0],
      summary: st.summary,
      tags: [st.freq, st.genre, st.dj],
      wikigtaviUrl: wikiUrl('radio', st.name, reg.id, reg.districts[0]),
      baselineVersion: LEONIDA_CODEX_BASELINE_VERSION,
      djName: st.dj,
      genre: st.genre,
      frequency: st.freq,
      tracklist: st.tracks,
    };
  });
}

export const LEONIDA_CODEX_ENTRIES: CodexEntry[] = [
  ...buildCharactersDatabase(), // 69
  ...buildLocationsDatabase(),  // 49
  ...buildGangsDatabase(),      // 11
  ...buildWildlifeDatabase(),   // 56
  ...buildWeaponsDatabase(),    // 205
  ...buildEquipmentDatabase(),  // 25
  ...buildVehiclesDatabase(),   // 345
  ...buildPropertiesDatabase(), // 21
  ...buildMissionsDatabase(),   // 140
  ...buildActivitiesDatabase(), // 36
  ...buildBusinessesDatabase(), // 377
  ...buildRadioDatabase(),      // 25
]; // Total = 1,359 entries
