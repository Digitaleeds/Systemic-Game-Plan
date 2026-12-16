import assert from 'node:assert/strict';
import test from 'node:test';
import {
  LEONIDA_CODEX_DATABASES,
  LEONIDA_CODEX_ENTRIES,
} from '../data/leonidaCodexCatalog.ts';
import type { CodexUpdateCandidate } from '../types/codex.ts';
import {
  applyCandidatePatch,
  buildMergedCheckedSet,
  computeCodexTelemetry,
  filterCodexEntries,
  findLinkedCodexForMission,
  mergeCodexWithPatches,
  revertEntryPatch,
} from './leonidaCodexStore.ts';
import { GTA6_STORY_MISSIONS } from './missionTrackerLogic.ts';

test('leonidaCodexCatalog — exact 12-database entry counts totaling 1,359 entries', () => {
  const expectedCounts: Record<string, number> = {
    characters: 69,
    locations: 49,
    gangs: 11,
    wildlife: 56,
    weapons: 205,
    equipment: 25,
    vehicles: 345,
    properties: 21,
    missions: 140,
    activities: 36,
    businesses: 377,
    radio: 25,
  };

  const telemetry = computeCodexTelemetry(LEONIDA_CODEX_ENTRIES, new Set());
  assert.equal(telemetry.totalEntries, 1359);
  assert.equal(LEONIDA_CODEX_DATABASES.length, 12);

  const uniqueIds = new Set(LEONIDA_CODEX_ENTRIES.map((e) => e.id));
  assert.equal(uniqueIds.size, 1359, 'Every codex entry ID must be unique');

  for (const [cat, count] of Object.entries(expectedCounts)) {
    assert.equal(
      telemetry.countsByCategory[cat as keyof typeof telemetry.countsByCategory]
        .total,
      count,
      `Expected ${count} entries for ${cat}`
    );
  }
});

test('leonidaCodexCatalog — validates required named anchors, fences, side missions & 5-stat cards', () => {
  const byName = new Map(LEONIDA_CODEX_ENTRIES.map((e) => [e.name, e]));

  assert.ok(byName.has('Lucia Caminos'));
  assert.ok(byName.has('Jason Duval'));
  assert.ok(byName.has('Kingfishers'));
  assert.ok(byName.has('Dodos Rising'));
  assert.ok(byName.has('Duke Arms 556'));
  assert.ok(byName.has('Kozlov KZ-59'));

  const goodsFences = LEONIDA_CODEX_ENTRIES.filter(
    (e) => e.category === 'businesses' && e.businessRole === 'Goods Fence'
  );
  const carFences = LEONIDA_CODEX_ENTRIES.filter(
    (e) => e.category === 'businesses' && e.businessRole === 'Car Fence'
  );
  assert.equal(goodsFences.length, 5);
  assert.equal(carFences.length, 2);

  const sideMissions = LEONIDA_CODEX_ENTRIES.filter(
    (e) => e.category === 'missions' && e.missionKind === 'Side'
  );
  assert.ok(
    sideMissions.length >= 37,
    `Expected 37+ side missions, got ${sideMissions.length}`
  );
  const prologueMissions = LEONIDA_CODEX_ENTRIES.filter(
    (e) => e.category === 'missions' && e.chapterLabel === 'Prologue'
  );
  assert.ok(prologueMissions.length >= 1);

  const vehicles = LEONIDA_CODEX_ENTRIES.filter(
    (e) => e.category === 'vehicles'
  );
  assert.ok(
    vehicles.every((v) => v.vehicleStats && v.vehicleStats.topSpeed > 0)
  );

  const radioStations = LEONIDA_CODEX_ENTRIES.filter(
    (e) => e.category === 'radio'
  );
  assert.ok(
    radioStations.every((r) => r.djName && r.tracklist && r.tracklist.length > 0)
  );
});

test('leonidaCodexStore — applies and reverts WikiGTAVI delta patches cleanly', () => {
  const candidate: CodexUpdateCandidate = {
    id: 'upd-duke-556',
    entryId: 'wpn-1',
    entryName: 'Duke Arms 556',
    category: 'weapons',
    summary: 'Updated Ammu-Nation retail price from www.wikigtavi.com',
    sourceUrl: 'https://www.wikigtavi.com/guides',
    checkedAt: '2026-12-12T12:00:00Z',
    diffs: [
      {
        field: 'ammuNationPrice',
        label: 'Ammu-Nation Price',
        previousValue: '$6,850',
        newValue: '$7,150',
        patchKey: 'ammuNationPrice',
        rawNewValue: 7150,
      },
    ],
  };

  const patchMap = applyCandidatePatch({}, candidate);
  const patchedList = mergeCodexWithPatches(LEONIDA_CODEX_ENTRIES, patchMap);
  const patchedDuke = patchedList.find((e) => e.id === 'wpn-1');
  assert.equal(patchedDuke?.ammuNationPrice, 7150);
  assert.equal(patchedDuke?.isWikiUpdated, true);

  const revertedMap = revertEntryPatch(patchMap, 'wpn-1');
  const revertedList = mergeCodexWithPatches(LEONIDA_CODEX_ENTRIES, revertedMap);
  const revertedDuke = revertedList.find((e) => e.id === 'wpn-1');
  assert.equal(revertedDuke?.ammuNationPrice, 6850);
  assert.equal(revertedDuke?.isWikiUpdated, undefined);
});

test('leonidaCodexStore — syncs mission completion and resolves Strategy Guide cross-links', () => {
  const firstMission = GTA6_STORY_MISSIONS[0];
  const progressMap = {
    [firstMission.id]: firstMission.objectives.map((o) => o.id),
  };
  const checked = buildMergedCheckedSet(
    ['veh-001'],
    GTA6_STORY_MISSIONS,
    progressMap
  );
  assert.ok(checked.has(firstMission.id));
  assert.ok(checked.has('veh-001'));

  const filteredSideMissable = filterCodexEntries(
    LEONIDA_CODEX_ENTRIES,
    {
      pillar: 'life-culture',
      category: 'missions',
      regionId: 'all',
      subFilter: 'missable',
      completion: 'all',
      searchQuery: '',
    },
    checked
  );
  assert.ok(filteredSideMissable.length > 0);
  assert.ok(filteredSideMissable.every((m) => m.missable === true));

  const linked = findLinkedCodexForMission(firstMission, LEONIDA_CODEX_ENTRIES);
  assert.ok(linked.characters.length > 0);
  assert.ok(linked.weapons.length > 0);
  assert.ok(linked.vehicles.length > 0);
});
