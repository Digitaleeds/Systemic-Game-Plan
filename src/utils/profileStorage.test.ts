import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { GoogleProfileUser, ResolvedLocation } from '../types/map';
import {
  buildProfileBackupDocument,
  createDefaultMapPreferences,
  loadActiveGoogleUser,
  loadStoredProfileRecord,
  parseProfileBackupDocument,
  resolveProfileSignInState,
  saveActiveGoogleUser,
  type StorageLike,
} from './profileStorage';

function createMemoryStorage(): StorageLike {
  const map = new Map<string, string>();
  return {
    getItem: (key) => map.get(key) ?? null,
    setItem: (key, value) => {
      map.set(key, value);
    },
    removeItem: (key) => {
      map.delete(key);
    },
  };
}

function makeCustomWaypoint(id: string): ResolvedLocation {
  return {
    seed: {
      id,
      layerId: 'safehouses',
      regionId: 'vice-city',
      regionName: 'Vice City',
      gameDistrict: 'Ocean Beach',
      gameLabel: 'Ocean Beach Hideout',
      gameNote: 'Custom safehouse pin',
      sourceTag: 'Community Mapping',
      mapPoint: { x: 85, y: 52 },
      focusTilt: 52,
      focusHeading: 0,
      focusZoom: 16.5,
      focusRange: 650,
    },
    placeId: `pid-${id}`,
    mapPoint: { x: 85, y: 52 },
    rating: null,
    userRatingCount: null,
    photoUrl: null,
    websiteUri: null,
    isCustomWaypoint: true,
  };
}

describe('iFruit Maps — Simplified Google Profile & JSON Backup', () => {
  it('round-trips a full profile JSON backup including progress, map preferences, and custom waypoints', () => {
    const user: GoogleProfileUser = {
      id: 'google-sub-123',
      name: 'Lucia Caminos',
      givenName: 'Lucia',
      email: 'lucia@example.com',
      avatarUrl: 'https://lh3.googleusercontent.com/a/example',
      signedInAt: '2026-11-26T21:00:00Z',
    };

    const prefs = createDefaultMapPreferences();
    assert.equal(prefs.tileStyle, 'illustrated');
    assert.equal(prefs.popoutDockMode, 'bottom-drawer');
    prefs.popoutDockMode = 'top-drawer';
    prefs.wheelCorner = 'bottom-left';
    prefs.markerMode = 'spotlight';
    prefs.activeChapter = 2;
    prefs.chapterScope = 'only';
    prefs.focusClarityMode = true;
    prefs.hideDiscovered = true;
    prefs.hiddenPoiIds = ['poi-hidden-1'];
    prefs.customYoutubeLinks = {
      'poi-1': 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
      'poi-bad': 'javascript:alert(1)',
    };

    const backup = buildProfileBackupDocument({
      user,
      checklistProgress: {
        discoveredIds: ['poi-1', 'poi-2'],
        answeredTrivia: {
          'poi-1': { selectedIndex: 1, isCorrect: true },
        },
        updatedAt: '2026-11-26T21:10:00Z',
      },
      preferences: prefs,
      locations: [makeCustomWaypoint('custom-wp-1')],
    });

    // Unsafe YouTube URL must be stripped during sanitization
    assert.equal(backup.preferences.customYoutubeLinks['poi-bad'], undefined);
    assert.equal(
      backup.preferences.customYoutubeLinks['poi-1'],
      'https://www.youtube.com/watch?v=dQw4w9WgXcQ'
    );

    const parsed = parseProfileBackupDocument(JSON.stringify(backup));
    assert.equal(parsed.version, 2);
    assert.equal(parsed.profile?.name, 'Lucia Caminos');
    assert.deepEqual(parsed.checklistProgress.discoveredIds, ['poi-1', 'poi-2']);
    assert.equal(parsed.preferences.popoutDockMode, 'top-drawer');
    assert.equal(parsed.preferences.wheelCorner, 'bottom-left');
    assert.equal(parsed.preferences.markerMode, 'spotlight');
    assert.equal(parsed.preferences.activeChapter, 2);
    assert.equal(parsed.preferences.chapterScope, 'only');
    assert.equal(parsed.preferences.focusClarityMode, true);
    assert.equal(parsed.customWaypoints.length, 1);
    assert.equal(parsed.customWaypoints[0].seed.id, 'custom-wp-1');
  });

  it('merges guest checklist discoveries and restores saved preferences per Google account ID', () => {
    const storage = createMemoryStorage();
    const user: GoogleProfileUser = {
      id: 'google-sub-999',
      name: 'Jason Duval',
      givenName: 'Jason',
      email: 'jason@example.com',
      avatarUrl: null,
      signedInAt: '2026-11-26T21:00:00Z',
    };

    saveActiveGoogleUser(user, storage);
    assert.equal(loadActiveGoogleUser(storage)?.email, 'jason@example.com');

    const accountPrefs = createDefaultMapPreferences();
    accountPrefs.popoutDockMode = 'corner-radial';
    accountPrefs.wheelCorner = 'bottom-left';
    accountPrefs.tileStyle = 'yanis,18';

    // First sign-in seeds the account record
    const first = resolveProfileSignInState({
      user,
      currentProgress: {
        discoveredIds: ['poi-account-1'],
        answeredTrivia: {},
        updatedAt: '2026-11-26T20:00:00Z',
      },
      currentPreferences: accountPrefs,
      storage,
    });
    assert.equal(first.restoredExistingProfile, false);
    assert.equal(
      loadStoredProfileRecord(user.id, storage)?.preferences.wheelCorner,
      'bottom-left'
    );

    // Later guest discoveries merge seamlessly when signing back into the same Google account
    const guestPrefs = createDefaultMapPreferences();
    const second = resolveProfileSignInState({
      user,
      currentProgress: {
        discoveredIds: ['poi-guest-2'],
        answeredTrivia: { 'poi-guest-2': { selectedIndex: 0, isCorrect: true } },
        updatedAt: '2026-11-26T21:05:00Z',
      },
      currentPreferences: guestPrefs,
      storage,
    });

    assert.equal(second.restoredExistingProfile, true);
    assert.equal(second.resolvedPreferences.popoutDockMode, 'corner-radial');
    assert.equal(second.resolvedPreferences.wheelCorner, 'bottom-left');
    assert.equal(second.resolvedPreferences.tileStyle, 'yanis,18');
    assert.deepEqual(second.mergedProgress.discoveredIds.sort(), [
      'poi-account-1',
      'poi-guest-2',
    ]);
  });

  it('rejects malformed or unrelated JSON files cleanly', () => {
    assert.throws(
      () => parseProfileBackupDocument('{not-json'),
      /not valid JSON/
    );
    assert.throws(
      () => parseProfileBackupDocument('{"hello":"world"}'),
      /does not look like an iFruit Maps profile backup/
    );
  });
});
