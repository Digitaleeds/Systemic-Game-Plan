import assert from 'node:assert/strict';
import test from 'node:test';
import type { CameraState, RouteStop } from '../types/map';
import {
  buildLocalWorkspacePreset,
  clearLocalWorkspacePreset,
  loadLocalWorkspacePreset,
  saveLocalWorkspacePreset,
  type StorageLike,
} from './localPresetStorage';
import { createDefaultMapPreferences } from './profileStorage';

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

const DEFAULT_CAM: CameraState = {
  mapCenter: { x: 50, y: 50 },
  worldCenter: { x: 0, y: 0 },
  tileStyle: 'day',
  zoom: 14.3,
  tilt: 42,
  heading: 344,
  range: 2100,
};

const STOP_A: RouteStop = {
  id: 'vc-downtown',
  label: 'Vice City Downtown',
  subtitle: 'Vice-Dale County',
  mapPoint: { x: 64, y: 52 },
  worldPoint: { x: 1800, y: -400 },
};

const STOP_B: RouteStop = {
  id: 'ocean-beach',
  label: 'Ocean Beach',
  subtitle: 'Vice Beach',
  mapPoint: { x: 78, y: 58 },
  worldPoint: { x: 5200, y: -1400 },
};

test('saveLocalWorkspacePreset stores strictly one unified local preset without sign-in', () => {
  const storage = makeMemoryStorage();
  const prefs = createDefaultMapPreferences();
  prefs.theme = 'light';
  prefs.activeChapter = 3;
  prefs.chapterScope = 'only';

  const first = buildLocalWorkspacePreset({
    preferences: prefs,
    activeRoute: {
      stops: [STOP_A, STOP_B],
      routeProfile: 'scenic',
      durationMode: 'in-game',
      distanceUnit: 'meters',
    },
    camera: {
      ...DEFAULT_CAM,
      zoom: 16.2,
      tilt: 55,
      worldCenter: { x: 2400, y: -800 },
    },
    checklistProgress: {
      discoveredIds: ['poi-1', 'poi-2'],
      answeredTrivia: { 'poi-1': { selectedIndex: 1, isCorrect: true } },
      updatedAt: '2026-11-29T12:00:00.000Z',
    },
    missionProgress: {
      'low-tide-parole': ['obj-1', 'obj-2'],
    },
    updatedAt: '2026-11-29T12:00:00.000Z',
  });

  saveLocalWorkspacePreset(first, storage);

  // Overwriting saves into the single local preset slot
  prefs.activeChapter = 4;
  const second = buildLocalWorkspacePreset({
    ...first,
    preferences: prefs,
    updatedAt: '2026-11-29T12:05:00.000Z',
  });
  saveLocalWorkspacePreset(second, storage);

  const loaded = loadLocalWorkspacePreset(DEFAULT_CAM, storage);
  assert.ok(loaded);
  assert.equal(loaded.preferences.theme, 'light');
  assert.equal(loaded.preferences.activeChapter, 4);
  assert.equal(loaded.preferences.chapterScope, 'only');
  assert.equal(loaded.activeRoute.stops[0]?.label, 'Vice City Downtown');
  assert.equal(loaded.activeRoute.stops[1]?.label, 'Ocean Beach');
  assert.equal(loaded.activeRoute.routeProfile, 'scenic');
  assert.equal(loaded.activeRoute.durationMode, 'in-game');
  assert.equal(loaded.activeRoute.distanceUnit, 'meters');
  assert.equal(loaded.camera.zoom, 16.2);
  assert.deepEqual(loaded.checklistProgress.discoveredIds, ['poi-1', 'poi-2']);
  assert.deepEqual(loaded.missionProgress['low-tide-parole'], ['obj-1', 'obj-2']);
});

test('clearLocalWorkspacePreset removes the single local preset cleanly', () => {
  const storage = makeMemoryStorage();
  const preset = buildLocalWorkspacePreset({
    preferences: createDefaultMapPreferences(),
    activeRoute: {
      stops: [null, null],
      routeProfile: 'fastest',
      durationMode: 'real-life',
      distanceUnit: 'miles',
    },
    camera: DEFAULT_CAM,
    checklistProgress: {
      discoveredIds: [],
      answeredTrivia: {},
      updatedAt: '2026-11-29T12:00:00.000Z',
    },
    missionProgress: {},
  });

  saveLocalWorkspacePreset(preset, storage);
  assert.ok(loadLocalWorkspacePreset(DEFAULT_CAM, storage));
  clearLocalWorkspacePreset(storage);
  assert.equal(loadLocalWorkspacePreset(DEFAULT_CAM, storage), null);
});

test('loadLocalWorkspacePreset safely handles corrupted JSON', () => {
  const storage = makeMemoryStorage();
  storage.setItem('gta-vi-planner-local-preset-v1', '{broken');
  assert.equal(loadLocalWorkspacePreset(DEFAULT_CAM, storage), null);
});
