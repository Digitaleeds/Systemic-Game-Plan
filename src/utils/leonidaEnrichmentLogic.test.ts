import test from 'node:test';
import assert from 'node:assert/strict';
import type { GtadbSection, ResolvedLocation } from '../types/map';
import {
  buildLeonidaSectorDossier,
  LEONIDA_ENRICHMENT_SOURCE_LABEL,
  lookupLeonidaPoisAndSectors,
} from './leonidaEnrichmentLogic';

const SAMPLE_LOCATIONS: ResolvedLocation[] = [
  {
    seed: {
      id: 'ocean-drive-strip',
      layerId: 'beach',
      subCategoryId: 'landmark',
      subCategoryLabel: 'Iconic Strip',
      regionId: 'vice-beach',
      regionName: 'Vice Beach',
      gameDistrict: 'Ocean Beach',
      gameLabel: 'Ocean Drive Art Deco Strip',
      gameNote: 'Pastel Art Deco hotel row overlooking Vice Beach.',
      sourceTag: 'Trailer 1',
      mapPoint: { x: 82.38, y: 47.72 },
      worldPoint: { x: 2070, y: 800 },
      trivia: {
        question: 'Which district anchors Ocean Drive?',
        options: ['Ocean Beach', 'Ambrosia', 'Port Gellhorn'],
        correctIndex: 0,
        explanation:
          'Ocean Drive channels classic South Beach Art Deco hotel architecture along Vice Beach.',
      },
      focusTilt: 52,
      focusHeading: 325,
      focusZoom: 16.5,
      focusRange: 450,
    },
    placeId: 'gtadb:ocean-drive-strip',
    mapPoint: { x: 82.38, y: 47.72 },
    worldPoint: { x: 2070, y: 800 },
    county: 'Vice-Dale County',
    municipality: 'Vice Beach',
    groundElevation: 3.4,
    prominence: 5.5,
    rating: null,
    userRatingCount: null,
    photoUrl: null,
    websiteUri: null,
  },
  {
    seed: {
      id: 'vc-downtown-tower',
      layerId: 'landmarks',
      subCategoryId: 'landmark',
      subCategoryLabel: 'Skyscraper',
      regionId: 'vice-city',
      regionName: 'Vice City',
      gameDistrict: 'Downtown',
      gameLabel: 'Vice Financial Plaza',
      gameNote: 'Glass high-rise cluster in Downtown Vice City.',
      sourceTag: 'GTADB Live',
      mapPoint: { x: 64.7, y: 51.81 },
      worldPoint: { x: 400, y: 300 },
      focusTilt: 50,
      focusHeading: 0,
      focusZoom: 16.0,
      focusRange: 600,
    },
    placeId: 'gtadb:vc-downtown-tower',
    mapPoint: { x: 64.7, y: 51.81 },
    worldPoint: { x: 400, y: 300 },
    county: 'Vice-Dale County',
    municipality: 'Vice City',
    groundElevation: 7.2,
    prominence: 5.2,
    rating: null,
    userRatingCount: null,
    photoUrl: null,
    websiteUri: null,
  },
  {
    seed: {
      id: 'pg-uncle-jacks',
      layerId: 'businesses',
      subCategoryId: 'pawn',
      subCategoryLabel: 'Pawn & Gun',
      regionId: 'port-gellhorn',
      regionName: 'Port Gellhorn',
      gameDistrict: 'Gellhorn Strip',
      gameLabel: 'Uncle Jack Liquor & Pawn',
      gameNote: 'Port Gellhorn strip-mall pawn shop near Kelly County highway.',
      sourceTag: 'Trailer 1',
      mapPoint: { x: 24.24, y: 29.32 },
      worldPoint: { x: -6400, y: 3800 },
      focusTilt: 48,
      focusHeading: 15,
      focusZoom: 15.6,
      focusRange: 650,
    },
    placeId: 'gtadb:pg-uncle-jacks',
    mapPoint: { x: 24.24, y: 29.32 },
    worldPoint: { x: -6400, y: 3800 },
    county: 'Kelly County',
    municipality: 'Port Gellhorn',
    groundElevation: 5.0,
    prominence: 5.0,
    rating: null,
    userRatingCount: null,
    photoUrl: null,
    websiteUri: null,
  },
];

const SAMPLE_SECTIONS: GtadbSection[] = [
  {
    id: 'sec-ocean-beach',
    name: 'Ocean Beach',
    county: 'Vice-Dale County',
    municipality: 'Vice Beach',
    bounds: [1800, 600, 2300, 1100],
    points: [
      [1800, 600],
      [2300, 600],
      [2300, 1100],
      [1800, 1100],
    ],
    center: { x: 2050, y: 850 },
  },
  {
    id: 'sec-port-gellhorn',
    name: 'Gellhorn Strip',
    county: 'Kelly County',
    municipality: 'Port Gellhorn',
    bounds: [-6800, 3500, -6000, 4100],
    points: [
      [-6800, 3500],
      [-6000, 3500],
      [-6000, 4100],
      [-6800, 4100],
    ],
    center: { x: -6400, y: 3800 },
  },
];

test('lookupLeonidaPoisAndSectors strictly blocks off-topic and non-Leonida queries', () => {
  const blockedOtherGame = lookupLeonidaPoisAndSectors({
    query: 'Los Santos Grove Street',
    locations: SAMPLE_LOCATIONS,
    sections: SAMPLE_SECTIONS,
  });
  assert.equal(blockedOtherGame.allowed, false);
  assert.equal(blockedOtherGame.results.length, 0);
  assert.equal(blockedOtherGame.scopeEvaluation.reason, 'other-game');

  const blockedOffTopic = lookupLeonidaPoisAndSectors({
    query: 'best pizza near me in Chicago',
    locations: SAMPLE_LOCATIONS,
    sections: SAMPLE_SECTIONS,
  });
  assert.equal(blockedOffTopic.allowed, false);
  assert.equal(blockedOffTopic.results.length, 0);
  assert.equal(blockedOffTopic.scopeEvaluation.reason, 'general-offtopic');
});

test('lookupLeonidaPoisAndSectors matches Leonida POIs with region, county, elevation, and nearby anchors', () => {
  const res = lookupLeonidaPoisAndSectors({
    query: 'Ocean Drive',
    locations: SAMPLE_LOCATIONS,
    sections: SAMPLE_SECTIONS,
  });

  assert.equal(res.allowed, true);
  assert.equal(res.attributionLabel, LEONIDA_ENRICHMENT_SOURCE_LABEL);
  assert.ok(res.results.length >= 1);

  const top = res.results[0];
  assert.equal(top.id, 'ocean-drive-strip');
  assert.equal(top.regionMeta.id, 'vice-beach');
  assert.equal(top.county, 'Vice-Dale County');
  assert.equal(top.sectionName, 'Ocean Beach');
  assert.equal(top.elevationMeters, 3.4);
  assert.ok(top.counterpartNote.includes('Art Deco'));
  assert.ok(top.nearbyAnchors.length >= 1);
  assert.equal(res.sectorDossier?.regionMeta.id, 'vice-beach');
});

test('lookupLeonidaPoisAndSectors filters strictly by selected Leonida regionFilter', () => {
  const res = lookupLeonidaPoisAndSectors({
    query: '',
    regionFilter: 'port-gellhorn',
    locations: SAMPLE_LOCATIONS,
    sections: SAMPLE_SECTIONS,
  });

  assert.equal(res.allowed, true);
  assert.equal(res.results.length, 1);
  assert.equal(res.results[0].id, 'pg-uncle-jacks');
  assert.equal(res.results[0].county, 'Kelly County');

  const dossier = buildLeonidaSectorDossier(
    'vice-beach',
    SAMPLE_LOCATIONS,
    SAMPLE_SECTIONS,
    null
  );
  assert.equal(dossier.poiCount, 1);
  assert.deepEqual(dossier.elevationRangeMeters, { min: 3.4, max: 3.4 });
});
