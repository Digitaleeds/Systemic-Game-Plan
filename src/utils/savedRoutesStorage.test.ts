import assert from 'node:assert/strict';
import test from 'node:test';
import type { RouteStop } from '../types/map';
import {
  buildSavedRoutesExportDocument,
  buildSingleRouteExportFilename,
  createSavedRoutePreset,
  loadSavedRoutes,
  mergeImportedSavedRoutes,
  parseSavedRoutesDocument,
  saveSavedRoutes,
  type StorageLike,
} from './savedRoutesStorage';

function makeMemoryStorage(): StorageLike {
  const map = new Map<string, string>();
  return {
    getItem: (key) => map.get(key) ?? null,
    setItem: (key, val) => {
      map.set(key, val);
    },
    removeItem: (key) => {
      map.delete(key);
    },
  };
}

const STOP_PGH: RouteStop = {
  id: 'stop-pgh',
  label: 'Port Gellhorn',
  subtitle: 'Port Gellhorn County',
  mapPoint: { x: 24.1, y: 42.3 },
  worldPoint: { x: -4920, y: 1210 },
};

const STOP_AMB: RouteStop = {
  id: 'stop-amb',
  label: 'Ambrosia',
  subtitle: 'Leonard County',
  mapPoint: { x: 52.8, y: 39.4 },
  worldPoint: { x: 1120, y: 1680 },
};

const STOP_VB: RouteStop = {
  id: 'stop-vb',
  label: 'Vice Beach',
  subtitle: 'Vice-Dale County',
  mapPoint: { x: 78.4, y: 58.2 },
  worldPoint: { x: 5400, y: -1450 },
};

const STOP_KEYS: RouteStop = {
  id: 'stop-keys',
  label: 'Bahia Honda Keys',
  subtitle: 'Leonida Keys',
  mapPoint: { x: 48.2, y: 84.9 },
  worldPoint: { x: 210, y: -6840 },
};

test('createSavedRoutePreset preserves exact multi-stop order, slots, and route settings', () => {
  const preset = createSavedRoutePreset({
    id: 'heist-getaway',
    name: 'Keys Scenic Escape',
    stops: [STOP_PGH, null, STOP_AMB, STOP_VB, STOP_KEYS],
    routeProfile: 'scenic',
    durationMode: 'in-game',
    distanceUnit: 'meters',
    now: '2026-11-29T12:00:00.000Z',
  });

  assert.ok(preset);
  assert.equal(preset.id, 'heist-getaway');
  assert.equal(preset.name, 'Keys Scenic Escape');
  assert.equal(preset.routeProfile, 'scenic');
  assert.equal(preset.durationMode, 'in-game');
  assert.equal(preset.distanceUnit, 'meters');
  assert.equal(preset.stops.length, 5);
  assert.equal(preset.stops[0]?.label, 'Port Gellhorn');
  assert.equal(preset.stops[1], null);
  assert.equal(preset.stops[2]?.label, 'Ambrosia');
  assert.equal(preset.stops[3]?.label, 'Vice Beach');
  assert.equal(preset.stops[4]?.label, 'Bahia Honda Keys');
  assert.deepEqual(preset.stops[4]?.worldPoint, { x: 210, y: -6840 });
});

test('createSavedRoutePreset rejects fewer than 2 valid stops', () => {
  const preset = createSavedRoutePreset({
    stops: [STOP_PGH, null],
    routeProfile: 'fastest',
    durationMode: 'real-life',
    distanceUnit: 'miles',
  });
  assert.equal(preset, null);
});

test('buildSavedRoutesExportDocument & parseSavedRoutesDocument round-trip preserving stop order and settings', () => {
  const routeA = createSavedRoutePreset({
    id: 'route-a',
    name: 'Coastline Run',
    stops: [STOP_VB, STOP_AMB, STOP_PGH],
    routeProfile: 'scenic',
    durationMode: 'in-game',
    distanceUnit: 'meters',
    now: '2026-11-29T12:00:00.000Z',
  })!;
  const routeB = createSavedRoutePreset({
    id: 'route-b',
    name: 'Highway Sprint',
    stops: [STOP_PGH, STOP_KEYS],
    routeProfile: 'fastest',
    durationMode: 'real-life',
    distanceUnit: 'miles',
    now: '2026-11-29T12:05:00.000Z',
  })!;

  const doc = buildSavedRoutesExportDocument(
    [routeA, routeB],
    '2026-11-29T12:10:00.000Z'
  );
  assert.equal(doc.version, 1);
  assert.equal(doc.app, 'GTA-VI Planner');

  const json = JSON.stringify(doc, null, 2);
  const parsed = parseSavedRoutesDocument(json);

  assert.equal(parsed.length, 2);
  assert.deepEqual(
    parsed[0].stops.map((s) => s?.label),
    ['Vice Beach', 'Ambrosia', 'Port Gellhorn']
  );
  assert.equal(parsed[0].routeProfile, 'scenic');
  assert.equal(parsed[0].durationMode, 'in-game');
  assert.equal(parsed[0].distanceUnit, 'meters');

  assert.deepEqual(
    parsed[1].stops.map((s) => s?.label),
    ['Port Gellhorn', 'Bahia Honda Keys']
  );
  assert.equal(parsed[1].routeProfile, 'fastest');
  assert.equal(parsed[1].durationMode, 'real-life');
  assert.equal(parsed[1].distanceUnit, 'miles');
});

test('parseSavedRoutesDocument accepts direct single-route JSON object', () => {
  const singleJson = JSON.stringify({
    name: 'Direct Single Export',
    stops: [STOP_KEYS, STOP_VB, STOP_PGH],
    routeProfile: 'scenic',
    durationMode: 'in-game',
    distanceUnit: 'meters',
  });

  const parsed = parseSavedRoutesDocument(singleJson);
  assert.equal(parsed.length, 1);
  assert.equal(parsed[0].name, 'Direct Single Export');
  assert.deepEqual(
    parsed[0].stops.map((s) => s?.id),
    ['stop-keys', 'stop-vb', 'stop-pgh']
  );
  assert.equal(parsed[0].routeProfile, 'scenic');
  assert.equal(parsed[0].durationMode, 'in-game');
  assert.equal(parsed[0].distanceUnit, 'meters');
});

test('parseSavedRoutesDocument rejects malformed, non-object, or unrelated JSON', () => {
  assert.throws(() => parseSavedRoutesDocument('{not-json'), /valid JSON/i);
  assert.throws(() => parseSavedRoutesDocument('[]'), /object/i);
  assert.throws(
    () => parseSavedRoutesDocument(JSON.stringify({ version: 2, checklistProgress: {} })),
    /multi-stop route format/i
  );
  assert.throws(
    () =>
      parseSavedRoutesDocument(
        JSON.stringify({
          routes: [{ name: 'Broken', stops: [{ label: 'Only one', mapPoint: { x: 10, y: 10 } }] }],
        })
      ),
    /No valid multi-stop routes/i
  );
  assert.throws(
    () =>
      parseSavedRoutesDocument(
        JSON.stringify({
          stops: [
            { label: 'A', mapPoint: { x: 9999, y: 10 } },
            { label: 'B', mapPoint: { x: 20, y: 20 } },
          ],
        })
      ),
    /at least 2 valid stops/i
  );
});

test('saveSavedRoutes, loadSavedRoutes, and mergeImportedSavedRoutes persist and deduplicate cleanly', () => {
  const storage = makeMemoryStorage();
  const r1 = createSavedRoutePreset({
    id: 'r1',
    name: 'First Route',
    stops: [STOP_PGH, STOP_AMB],
    routeProfile: 'fastest',
    durationMode: 'real-life',
    distanceUnit: 'miles',
  })!;
  const r2 = createSavedRoutePreset({
    id: 'r2',
    name: 'Second Route',
    stops: [STOP_AMB, STOP_VB, STOP_KEYS],
    routeProfile: 'scenic',
    durationMode: 'in-game',
    distanceUnit: 'meters',
  })!;

  saveSavedRoutes([r1], storage);
  const loaded1 = loadSavedRoutes(storage);
  assert.equal(loaded1.length, 1);
  assert.equal(loaded1[0].name, 'First Route');

  const merged = mergeImportedSavedRoutes(loaded1, [r2, r1]);
  saveSavedRoutes(merged, storage);
  const loaded2 = loadSavedRoutes(storage);
  assert.equal(loaded2.length, 2);
  assert.equal(loaded2[0].id, 'r2');
  assert.equal(loaded2[1].id, 'r1');
  assert.equal(
    buildSingleRouteExportFilename('Vice Beach → Port Gellhorn!'),
    'vice-beach-port-gellhorn.gtadb-route.json'
  );
});
