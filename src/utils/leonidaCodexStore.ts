import {
  LEONIDA_CODEX_DATABASES,
  LEONIDA_CODEX_ENTRIES,
  LEONIDA_CODEX_PILLARS,
} from '../data/leonidaCodexCatalog.ts';
import type {
  CodexAppliedPatch,
  CodexAppliedPatchMap,
  CodexDatabaseId,
  CodexEntry,
  CodexPillarId,
  CodexUpdateCandidate,
} from '../types/codex.ts';
import type { LeonidaRegionId } from '../types/map.ts';
import type {
  MissionProgressMap,
  StoryMissionSpec,
} from './missionTrackerLogic.ts';

export const CODEX_CHECKLIST_STORAGE_KEY = 'gta6_leonida_codex_checklist_v1';
export const CODEX_PATCHES_STORAGE_KEY = 'gta6_leonida_codex_patches_v1';

export type CodexCompletionFilter = 'all' | 'checked' | 'remaining';

export interface CodexFilterCriteria {
  pillar: CodexPillarId | 'all';
  category: CodexDatabaseId | 'all';
  regionId: LeonidaRegionId | 'all';
  subFilter: string;
  completion: CodexCompletionFilter;
  searchQuery: string;
}

export interface CodexTelemetrySummary {
  totalEntries: number;
  checkedEntries: number;
  completionPercent: number;
  patchedEntriesCount: number;
  countsByCategory: Record<CodexDatabaseId, { total: number; checked: number }>;
  countsByPillar: Record<CodexPillarId, { total: number; checked: number }>;
}

const PATCHABLE_FIELD_ALLOWLIST = new Set([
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

export function loadCodexChecklistIds(): string[] {
  try {
    const raw = window.localStorage.getItem(CODEX_CHECKLIST_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((id): id is string => typeof id === 'string');
  } catch {
    return [];
  }
}

export function saveCodexChecklistIds(ids: string[]): void {
  try {
    window.localStorage.setItem(
      CODEX_CHECKLIST_STORAGE_KEY,
      JSON.stringify(Array.from(new Set(ids)))
    );
  } catch {
    // ignore storage errors
  }
}

export function loadCodexAppliedPatches(): CodexAppliedPatchMap {
  try {
    const raw = window.localStorage.getItem(CODEX_PATCHES_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return {};
    return parsed as CodexAppliedPatchMap;
  } catch {
    return {};
  }
}

export function saveCodexAppliedPatches(patches: CodexAppliedPatchMap): void {
  try {
    window.localStorage.setItem(
      CODEX_PATCHES_STORAGE_KEY,
      JSON.stringify(patches)
    );
  } catch {
    // ignore storage errors
  }
}

export function mergeCodexWithPatches(
  baseEntries: ReadonlyArray<CodexEntry>,
  patches: CodexAppliedPatchMap
): CodexEntry[] {
  if (!patches || Object.keys(patches).length === 0) {
    return [...baseEntries];
  }
  return baseEntries.map((entry) => {
    const patch = patches[entry.id];
    if (!patch) return entry;
    const updated: CodexEntry = { ...entry };
    for (const [k, v] of Object.entries(patch.fields)) {
      if (!PATCHABLE_FIELD_ALLOWLIST.has(k) || v === undefined) continue;
      (updated as unknown as Record<string, unknown>)[k] = v;
    }
    updated.isWikiUpdated = true;
    updated.lastUpdatedAt = patch.appliedAt;
    if (patch.sourceUrl) {
      updated.wikigtaviUrl = patch.sourceUrl;
    }
    return updated;
  });
}

export function applyCandidatePatch(
  existingPatches: CodexAppliedPatchMap,
  candidate: CodexUpdateCandidate
): CodexAppliedPatchMap {
  const fields: CodexAppliedPatch['fields'] = {};
  for (const diff of candidate.diffs) {
    if (!PATCHABLE_FIELD_ALLOWLIST.has(diff.patchKey)) continue;
    (fields as Record<string, unknown>)[diff.patchKey] = diff.rawNewValue;
  }
  return {
    ...existingPatches,
    [candidate.entryId]: {
      entryId: candidate.entryId,
      sourceUrl: candidate.sourceUrl,
      appliedAt: candidate.checkedAt || new Date().toISOString(),
      summary: candidate.summary,
      fields,
    },
  };
}

export function revertEntryPatch(
  existingPatches: CodexAppliedPatchMap,
  entryId: string
): CodexAppliedPatchMap {
  if (!Object.prototype.hasOwnProperty.call(existingPatches, entryId)) {
    return existingPatches;
  }
  const next = { ...existingPatches };
  delete next[entryId];
  return next;
}

export function isStoryMissionCompletedInMap(
  missionId: string,
  storyMissions: ReadonlyArray<StoryMissionSpec>,
  progressMap: MissionProgressMap
): boolean {
  const spec = storyMissions.find((m) => m.id === missionId);
  if (!spec || spec.objectives.length === 0) return false;
  const doneIds = progressMap[missionId] ?? [];
  return spec.objectives.every((obj) => doneIds.includes(obj.id));
}

export function buildMergedCheckedSet(
  checklistIds: ReadonlyArray<string>,
  storyMissions: ReadonlyArray<StoryMissionSpec>,
  progressMap: MissionProgressMap
): Set<string> {
  const merged = new Set<string>(checklistIds);
  for (const mission of storyMissions) {
    if (isStoryMissionCompletedInMap(mission.id, storyMissions, progressMap)) {
      merged.add(mission.id);
    } else {
      merged.delete(mission.id);
    }
  }
  return merged;
}

export function toggleCodexChecklistId(
  currentIds: ReadonlyArray<string>,
  entryId: string
): string[] {
  const exists = currentIds.includes(entryId);
  return exists
    ? currentIds.filter((id) => id !== entryId)
    : [...currentIds, entryId];
}

export function filterCodexEntries(
  entries: ReadonlyArray<CodexEntry>,
  criteria: CodexFilterCriteria,
  checkedSet: ReadonlySet<string>
): CodexEntry[] {
  const q = criteria.searchQuery.trim().toLowerCase();
  const sub = criteria.subFilter.trim().toLowerCase();

  return entries.filter((entry) => {
    if (criteria.pillar !== 'all' && entry.pillar !== criteria.pillar) {
      return false;
    }
    if (criteria.category !== 'all' && entry.category !== criteria.category) {
      return false;
    }
    if (criteria.regionId !== 'all' && entry.regionId !== criteria.regionId) {
      return false;
    }

    const isChecked = checkedSet.has(entry.id);
    if (criteria.completion === 'checked' && !isChecked) return false;
    if (criteria.completion === 'remaining' && isChecked) return false;

    if (sub && sub !== 'all') {
      const subMatches =
        (sub === 'missable' && entry.missable === true) ||
        (sub === 'side' && entry.missionKind === 'Side') ||
        (sub === 'story' && entry.missionKind === 'Story') ||
        (sub === 'goods-fence' && entry.businessRole === 'Goods Fence') ||
        (sub === 'car-fence' && entry.businessRole === 'Car Fence') ||
        (sub === 'front-op' && entry.businessRole === 'Front Operation') ||
        (sub === 'protagonist' && entry.playable === true) ||
        (sub === 'land' && entry.habitat === 'Land') ||
        (sub === 'air' && entry.habitat === 'Air') ||
        (sub === 'water' && entry.habitat === 'Water') ||
        (sub === 'custom-veh' && entry.isCustomVariant === true) ||
        (sub === 'wiki-updated' && entry.isWikiUpdated === true) ||
        entry.tags.some((t) => t.toLowerCase() === sub);
      if (!subMatches) return false;
    }

    if (q) {
      const haystack = [
        entry.name,
        entry.subtitle,
        entry.regionLabel,
        entry.district,
        entry.summary,
        entry.manufacturer ?? '',
        entry.weaponClass ?? '',
        entry.vehicleClass ?? '',
        entry.affiliation ?? '',
        entry.leader ?? '',
        entry.djName ?? '',
        entry.genre ?? '',
        entry.businessRole ?? '',
        entry.mapLabel ?? '',
        ...entry.tags,
        ...(entry.tracklist?.map((t) => `${t.title} ${t.artist}`) ?? []),
      ]
        .join(' ')
        .toLowerCase();
      if (!haystack.includes(q)) return false;
    }

    return true;
  });
}

export function computeCodexTelemetry(
  entries: ReadonlyArray<CodexEntry>,
  checkedSet: ReadonlySet<string>
): CodexTelemetrySummary {
  const countsByCategory = {} as Record<
    CodexDatabaseId,
    { total: number; checked: number }
  >;
  for (const db of LEONIDA_CODEX_DATABASES) {
    countsByCategory[db.id] = { total: 0, checked: 0 };
  }

  const countsByPillar = {} as Record<
    CodexPillarId,
    { total: number; checked: number }
  >;
  for (const pillar of LEONIDA_CODEX_PILLARS) {
    countsByPillar[pillar.id] = { total: 0, checked: 0 };
  }

  let checkedEntries = 0;
  let patchedEntriesCount = 0;

  for (const entry of entries) {
    const isChecked = checkedSet.has(entry.id);
    if (isChecked) checkedEntries++;
    if (entry.isWikiUpdated) patchedEntriesCount++;

    const catBucket = countsByCategory[entry.category];
    if (catBucket) {
      catBucket.total++;
      if (isChecked) catBucket.checked++;
    }

    const pilBucket = countsByPillar[entry.pillar];
    if (pilBucket) {
      pilBucket.total++;
      if (isChecked) pilBucket.checked++;
    }
  }

  const totalEntries = entries.length;
  const completionPercent =
    totalEntries > 0 ? Math.round((checkedEntries / totalEntries) * 100) : 0;

  return {
    totalEntries,
    checkedEntries,
    completionPercent,
    patchedEntriesCount,
    countsByCategory,
    countsByPillar,
  };
}

export function getCodexSubFiltersForCategory(
  category: CodexDatabaseId | 'all'
): Array<{ id: string; label: string }> {
  switch (category) {
    case 'characters':
      return [
        { id: 'all', label: 'All Cast' },
        { id: 'protagonist', label: 'Protagonists' },
        { id: 'lead protagonist', label: 'Lead' },
      ];
    case 'wildlife':
      return [
        { id: 'all', label: 'All Habitats' },
        { id: 'land', label: 'Land' },
        { id: 'air', label: 'Air' },
        { id: 'water', label: 'Water' },
      ];
    case 'vehicles':
      return [
        { id: 'all', label: 'All Vehicles' },
        { id: 'super', label: 'Super' },
        { id: 'sports', label: 'Sports' },
        { id: 'muscle', label: 'Muscle' },
        { id: 'boats & yachts', label: 'Boats' },
        { id: 'helicopters & planes', label: 'Aircraft' },
        { id: 'custom-veh', label: 'Custom Variants' },
      ];
    case 'weapons':
      return [
        { id: 'all', label: 'All Arsenal' },
        { id: 'assault rifle', label: 'Assault Rifles' },
        { id: 'pistol', label: 'Pistols' },
        { id: 'smg', label: 'SMGs' },
        { id: 'shotgun', label: 'Shotguns' },
        { id: 'sniper rifle', label: 'Snipers' },
        { id: 'melee', label: 'Melee' },
      ];
    case 'missions':
      return [
        { id: 'all', label: 'All Missions' },
        { id: 'story', label: 'Story (Prologue + Ch 1-5)' },
        { id: 'side', label: 'Side Missions (42)' },
        { id: 'missable', label: 'Missable Only' },
      ];
    case 'businesses':
      return [
        { id: 'all', label: 'All Businesses' },
        { id: 'goods-fence', label: 'Goods Fences (5)' },
        { id: 'car-fence', label: 'Car Fences (2)' },
        { id: 'front-op', label: 'Front Operations' },
      ];
    default:
      return [{ id: 'all', label: 'All Entries' }];
  }
}

export interface LinkedCodexIntelBundle {
  characters: CodexEntry[];
  weapons: CodexEntry[];
  vehicles: CodexEntry[];
  gangs: CodexEntry[];
  fencesAndBusinesses: CodexEntry[];
}

export function findLinkedCodexForMission(
  mission: StoryMissionSpec,
  allEntries: ReadonlyArray<CodexEntry> = LEONIDA_CODEX_ENTRIES
): LinkedCodexIntelBundle {
  const byCategory = (cat: CodexDatabaseId) =>
    allEntries.filter((e) => e.category === cat);

  const regionalPriority = (list: CodexEntry[], limit: number): CodexEntry[] => {
    const exactRegion = list.filter((e) => e.regionId === mission.regionId);
    const others = list.filter((e) => e.regionId !== mission.regionId);
    return [...exactRegion, ...others].slice(0, limit);
  };

  const missionGearLower = mission.recommendedGear.toLowerCase();
  const matchedWeapons = byCategory('weapons').filter((w) =>
    missionGearLower.includes(w.weaponClass?.toLowerCase() ?? '') ||
    missionGearLower.includes(w.name.toLowerCase().split(' ')[0])
  );

  return {
    characters: regionalPriority(byCategory('characters'), 3),
    weapons: (matchedWeapons.length > 0
      ? matchedWeapons
      : regionalPriority(byCategory('weapons'), 3)
    ).slice(0, 3),
    vehicles: regionalPriority(byCategory('vehicles'), 3),
    gangs: regionalPriority(byCategory('gangs'), 2),
    fencesAndBusinesses: [
      ...byCategory('businesses').filter(
        (b) =>
          b.regionId === mission.regionId &&
          (b.businessRole === 'Goods Fence' || b.businessRole === 'Car Fence')
      ),
      ...byCategory('businesses').filter(
        (b) => b.regionId === mission.regionId && b.businessRole === 'Front Operation'
      ),
    ].slice(0, 3),
  };
}
