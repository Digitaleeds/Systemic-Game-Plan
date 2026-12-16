import test from 'node:test';
import assert from 'node:assert/strict';
import type { ResolvedLocation } from '../types/map';
import { GTA6_STORY_MISSIONS } from './missionTrackerLogic';
import {
  POI_POSTER_CATALOG,
  resolveLinkedMissionForPoi,
  resolveMissionPoster,
  resolvePoiPoster,
} from './poiPosterResolver';

function makePoi(overrides: Partial<ResolvedLocation['seed']>): ResolvedLocation {
  return {
    seed: {
      id: 'test-poi',
      layerId: 'landmarks',
      subCategoryId: 'story-mission',
      subCategoryLabel: 'Story Mission',
      regionId: 'vice-city',
      regionName: 'Vice City',
      gameDistrict: 'Downtown',
      gameLabel: 'Vice Tower',
      gameNote: 'Downtown skyline landmark',
      sourceTag: 'GTADB Live',
      mapPoint: { x: 50, y: 50 },
      focusTilt: 45,
      focusHeading: 0,
      focusZoom: 15,
      focusRange: 800,
      ...overrides,
    },
    placeId: 'test-place',
    mapPoint: { x: 50, y: 50 },
    prominence: 4,
    rating: null,
    userRatingCount: null,
    photoUrl: null,
    websiteUri: null,
  };
}

test('poiPosterResolver — high-resolution mission & POI key-art poster mapping', async (t) => {
  await t.test('maps every catalog poster to a valid generated asset path', () => {
    const entries = Object.values(POI_POSTER_CATALOG);
    assert.equal(entries.length, 6);
    for (const poster of entries) {
      assert.ok(poster.src.startsWith('/src/assets/images/poster_'));
      assert.ok(poster.src.endsWith('.jpg'));
      assert.ok(poster.alt.length > 10);
    }
  });

  await t.test('routes shipwrecks, harbors, wetlands, refineries, highlands, and Vice City to distinct matching posters', () => {
    assert.equal(
      resolvePoiPoster(
        makePoi({
          subCategoryId: 'shipwreck',
          layerId: 'collectibles',
          gameLabel: 'SS Coral Queen',
          regionId: 'vice-city',
        })
      ).id,
      'leonida-keys-reef'
    );
    assert.equal(
      resolvePoiPoster(
        makePoi({ regionId: 'port-gellhorn', gameLabel: 'Freight Crane 4' })
      ).id,
      'port-gellhorn-docks'
    );
    assert.equal(
      resolvePoiPoster(
        makePoi({ regionId: 'grassrivers', gameLabel: 'Cypress Dock' })
      ).id,
      'grassrivers-airboat'
    );
    assert.equal(
      resolvePoiPoster(
        makePoi({ regionId: 'ambrosia', gameLabel: 'Allied Sugar Mill' })
      ).id,
      'ambrosia-convoy'
    );
    assert.equal(
      resolvePoiPoster(
        makePoi({ regionId: 'mount-kalaga', gameLabel: 'Kalaga Peak' })
      ).id,
      'mount-kalaga-ridge'
    );
    assert.equal(
      resolvePoiPoster(
        makePoi({ regionId: 'vice-beach', gameLabel: 'Ocean View Hotel' })
      ).id,
      'vice-neon-heist'
    );
  });

  await t.test('resolves every story mission to a poster and links clicked POIs to relevant walkthrough missions', () => {
    for (const mission of GTA6_STORY_MISSIONS) {
      const poster = resolveMissionPoster(mission);
      assert.ok(poster.src.includes('/src/assets/images/poster_'));
    }

    const exactLinked = resolveLinkedMissionForPoi(
      makePoi({ id: 'mission-ch2-gellhorn-yard-heist', regionId: 'port-gellhorn' })
    );
    assert.equal(exactLinked.id, 'ch2-gellhorn-yard-heist');

    const regionLinked = resolveLinkedMissionForPoi(
      makePoi({ id: 'poi-swamp-1', regionId: 'grassrivers' })
    );
    assert.equal(regionLinked.regionId, 'grassrivers');
  });
});
