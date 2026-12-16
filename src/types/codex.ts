import type { GtadbWorldPoint, LeonidaRegionId } from './map.ts';

export type CodexPillarId = 'people-world' | 'arsenal' | 'life-culture';

export type CodexDatabaseId =
  | 'characters'
  | 'locations'
  | 'gangs'
  | 'wildlife'
  | 'weapons'
  | 'equipment'
  | 'vehicles'
  | 'properties'
  | 'missions'
  | 'activities'
  | 'businesses'
  | 'radio';

export interface CodexDatabaseMeta {
  id: CodexDatabaseId;
  pillar: CodexPillarId;
  label: string;
  targetCount: number;
  description: string;
  keyFieldsLabel: string;
}

export interface CodexPillarMeta {
  id: CodexPillarId;
  label: string;
  subtitle: string;
  databases: CodexDatabaseId[];
}

export interface WeaponStats {
  damage: number;
  fireRate: number;
  range: number;
  accuracy: number;
  mobility: number;
}

export interface VehicleStats {
  topSpeed: number;
  acceleration: number;
  braking: number;
  handling: number;
  armor: number;
}

export interface RadioTrackItem {
  title: string;
  artist: string;
  year?: number;
}

export interface CodexEntry {
  id: string;
  pillar: CodexPillarId;
  category: CodexDatabaseId;
  name: string;
  subtitle: string;
  regionId: LeonidaRegionId;
  regionLabel: string;
  district: string;
  worldPoint?: GtadbWorldPoint;
  summary: string;
  tags: string[];
  wikigtaviUrl: string;
  baselineVersion: string;
  isWikiUpdated?: boolean;
  lastUpdatedAt?: string;

  // Characters
  role?: string;
  voiceActor?: string;
  affiliation?: string;
  storyStatus?: string;
  playable?: boolean;

  // Locations
  county?: string;
  sectorType?: string;
  climate?: string;

  // Gangs
  leader?: string;
  territory?: string;
  rivals?: string;
  threatLevel?: string;

  // Wildlife
  habitat?: 'Land' | 'Air' | 'Water';
  temperament?: string;
  rarity?: 'Common' | 'Uncommon' | 'Rare' | 'Apex';

  // Weapons
  weaponClass?: string;
  ammuNationPrice?: number;
  carryLimit?: string;
  weaponStats?: WeaponStats;

  // Equipment
  gearType?: string;
  unlockChapter?: string;
  carrySlots?: number;
  equipmentCost?: number;

  // Vehicles
  vehicleClass?: string;
  manufacturer?: string;
  isCustomVariant?: boolean;
  vehiclePrice?: number;
  spawnLocations?: string[];
  vehicleStats?: VehicleStats;

  // Properties
  propertyType?: string;
  propertyPrice?: number;
  garageSlots?: number;
  dailyIncome?: number;

  // Missions
  missionKind?: 'Story' | 'Side';
  chapterLabel?: string;
  mapLabel?: string;
  missable?: boolean;
  walkthroughSteps?: string[];
  linkedStoryMissionId?: string;

  // Activities
  activityType?: string;
  playersLabel?: string;
  activityReward?: string;

  // Businesses
  businessRole?: 'Storefront' | 'Goods Fence' | 'Car Fence' | 'Front Operation';
  brandGroup?: string;
  revenueTier?: string;

  // Radio
  djName?: string;
  genre?: string;
  frequency?: string;
  tracklist?: RadioTrackItem[];
}

export interface CodexFieldDiff {
  field: string;
  label: string;
  previousValue: string;
  newValue: string;
  patchKey:
    | 'summary'
    | 'subtitle'
    | 'storyStatus'
    | 'affiliation'
    | 'ammuNationPrice'
    | 'vehiclePrice'
    | 'propertyPrice'
    | 'territory'
    | 'leader'
    | 'mapLabel'
    | 'djName'
    | 'businessRole';
  rawNewValue: string | number;
}

export interface CodexUpdateCandidate {
  id: string;
  entryId: string;
  entryName: string;
  category: CodexDatabaseId;
  summary: string;
  sourceUrl: string;
  checkedAt: string;
  diffs: CodexFieldDiff[];
}

export interface CodexAppliedPatch {
  entryId: string;
  sourceUrl: string;
  appliedAt: string;
  summary: string;
  fields: Partial<
    Pick<
      CodexEntry,
      | 'summary'
      | 'subtitle'
      | 'storyStatus'
      | 'affiliation'
      | 'ammuNationPrice'
      | 'vehiclePrice'
      | 'propertyPrice'
      | 'territory'
      | 'leader'
      | 'mapLabel'
      | 'djName'
      | 'businessRole'
    >
  >;
}

export type CodexAppliedPatchMap = Record<string, CodexAppliedPatch>;

export interface CodexUpdateCheckResponse {
  checkedAt: string;
  baselineVersion: string;
  primaryOrigin: string;
  primaryUrl: string;
  status: 'updates-available' | 'up-to-date' | 'source-unreachable';
  modelUsed: string;
  groundedFromWeb: boolean;
  note: string;
  candidates: CodexUpdateCandidate[];
  sources: Array<{ title: string; uri: string }>;
}
