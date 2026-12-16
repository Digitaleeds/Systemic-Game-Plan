import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  LEONIDA_LAYERS,
  LEONIDA_REGIONS,
  LEONIDA_SEED_QUERIES,
} from '../data/leonidaLayers';
import type { ResolvedLocation } from '../types/map';
import { uiZoomToPixelsPerMeter } from './gtadbGeo';
import { computeLeonidaGameRoute } from './leonidaRouting';
import {
  clampCameraForMode,
  computeChecklistStats,
  computeFitPoisCamera,
  computeVisibilitySummary,
  contrastRatio,
  countLocationsByLayer,
  createLayerVisibilityMap,
  filterLocations,
  formatDistance,
  formatDuration,
  inspectUiPaletteContrast,
  mergeChecklistProgress,
  resolvePoiChapter,
  STORY_CHAPTERS,
} from './mapLogic';

function makeLocation(
  id: string,
  layerId: ResolvedLocation['seed']['layerId']
): ResolvedLocation {
  return {
    seed: {
      id,
      layerId,
      regionId: 'vice-beach',
      regionName: 'Vice Beach',
      gameDistrict: 'Vice Beach',
      gameLabel: `POI ${id}`,
      gameNote: 'Lore note',
      sourceTag: 'Official Reveal',
      mapPoint: { x: 87, y: 52 },
      focusTilt: 55,
      focusHeading: 0,
      focusZoom: 16.5,
      focusRange: 600,
    },
    placeId: `pid-${id}`,
    mapPoint: { x: 87, y: 52 },
    rating: 4.7,
    userRatingCount: 120,
    photoUrl: null,
    websiteUri: null,
  };
}

describe('iFruit Maps — Camera, Leonida Regions, Routing, Checklist & Contrast QA', () => {
  it('enforces WCAG AA contrast (>= 4.5:1) across all light, dark, and Google profile UI tokens', () => {
    const results = inspectUiPaletteContrast();
    assert.ok(results.length >= 12);
    for (const check of results) {
      assert.equal(
        check.passesAA,
        true,
        `${check.pairName} failed WCAG AA (${check.ratio}:1 < 4.5:1)`
      );
    }
    assert.ok(contrastRatio('#FFFFFF', '#0369A1') >= 5.9);
  });

  it('clamps camera tilt, mapCenter, and heading per view mode', () => {
    const camSat = clampCameraForMode(
      {
        mapCenter: { x: 120, y: -10 },
        zoom: 25,
        tilt: 80,
        heading: -45,
        range: 50,
      },
      'leonidaSatellite'
    );
    assert.equal(camSat.tilt, 65);
    assert.equal(camSat.zoom, 20);
    assert.equal(camSat.heading, 315);
    assert.equal(camSat.mapCenter.x, 95);
    assert.equal(camSat.mapCenter.y, 5);

    const camAtlas = clampCameraForMode(
      {
        mapCenter: { x: 50, y: 50 },
        zoom: 16,
        tilt: 80,
        heading: 725,
        range: 900,
      },
      'leonidaAtlas'
    );
    assert.equal(camAtlas.tilt, 65);
    assert.equal(camAtlas.heading, 5);
  });

  it('covers all 7 State of Leonida regions, 8 POI layers, and 30 canonical POIs with lore & trivia', () => {
    assert.equal(LEONIDA_LAYERS.length, 8);
    assert.equal(LEONIDA_REGIONS.length, 7);
    assert.ok(LEONIDA_SEED_QUERIES.length >= 28);

    const regionsCovered = new Set(LEONIDA_SEED_QUERIES.map((s) => s.regionId));
    assert.ok(regionsCovered.has('vice-city'));
    assert.ok(regionsCovered.has('vice-beach'));
    assert.ok(regionsCovered.has('port-gellhorn'));
    assert.ok(regionsCovered.has('ambrosia'));
    assert.ok(regionsCovered.has('grassrivers'));
    assert.ok(regionsCovered.has('leonida-keys'));
    assert.ok(regionsCovered.has('mount-kalaga'));

    for (const seed of LEONIDA_SEED_QUERIES) {
      assert.ok(
        seed.mapPoint.x >= 0 &&
          seed.mapPoint.x <= 100 &&
          seed.mapPoint.y >= 0 &&
          seed.mapPoint.y <= 100,
        `${seed.id} has out-of-bounds mapPoint`
      );
      assert.ok(
        seed.activities && seed.activities.length >= 2,
        `${seed.id} missing activities`
      );
      assert.ok(
        seed.trivia && seed.trivia.options.length === 3,
        `${seed.id} missing trivia`
      );
    }
  });

  it('computes distinct Fastest vs Scenic routes across the State of Leonida road graph', () => {
    const origin = {
      id: 'pgh',
      label: 'Port Gellhorn Strip',
      subtitle: 'Port Gellhorn',
      mapPoint: { x: 27, y: 36 },
    };
    const dest = {
      id: 'vb',
      label: 'Ocean View Strip',
      subtitle: 'Vice Beach',
      mapPoint: { x: 87.5, y: 52 },
    };

    const fastest = computeLeonidaGameRoute(origin, dest, 'fastest');
    const scenic = computeLeonidaGameRoute(origin, dest, 'scenic');

    assert.ok(fastest.leonidaPath && fastest.leonidaPath.length >= 4);
    assert.ok(scenic.leonidaPath && scenic.leonidaPath.length >= 4);
    assert.ok(fastest.steps.length >= 2);
    assert.ok(scenic.steps.length >= 2);
    assert.ok(fastest.distanceMeters > 5000);
    assert.ok(
      fastest.summaryLabel.startsWith('Fastest via') &&
        scenic.summaryLabel.startsWith('Scenic via')
    );
  });

  it('filters, counts, and tracks discovered POIs, hidden collectibles, and trivia', () => {
    const locs = [
      makeLocation('a', 'landmarks'),
      makeLocation('b', 'businesses'),
      makeLocation('c', 'safehouses'),
      makeLocation('d', 'collectibles'),
      makeLocation('e', 'collectibles'),
    ];
    const counts = countLocationsByLayer(locs);
    assert.equal(counts.businesses, 1);
    assert.equal(counts.safehouses, 1);
    assert.equal(counts.collectibles, 2);

    const layers = createLayerVisibilityMap(false);
    layers.collectibles = true;
    const filtered = filterLocations(locs, layers, '');
    assert.equal(filtered.length, 2);

    const merged = mergeChecklistProgress(
      {
        discoveredIds: ['a', 'd'],
        answeredTrivia: { a: { selectedIndex: 0, isCorrect: true } },
        updatedAt: '2026-01-01T00:00:00Z',
      },
      {
        discoveredIds: ['d', 'c'],
        answeredTrivia: { c: { selectedIndex: 1, isCorrect: false } },
        updatedAt: '2026-01-02T00:00:00Z',
      }
    );
    assert.equal(merged.discoveredIds.length, 3);

    const stats = computeChecklistStats(locs, merged);
    assert.equal(stats.discoveredCount, 3);
    assert.equal(stats.collectedCount, 1);
    assert.equal(stats.totalCollectibles, 2);
    assert.equal(stats.triviaAnsweredCount, 2);
    assert.equal(stats.triviaCorrectCount, 1);
  });

  it('formats distances and durations accurately', () => {
    assert.equal(formatDistance(150), '150 m');
    assert.equal(formatDistance(3218.688), '2.0 mi');
    assert.equal(formatDuration(5400000), '1h 30m');
  });

  it('filters Story Chapters 1–5 (cumulative and current-only), individual hides, hide-found, and Clean Focus priority', () => {
    assert.equal(STORY_CHAPTERS.length, 5);

    const makeRegionLoc = (
      id: string,
      regionId: ResolvedLocation['seed']['regionId'],
      opts: {
        layerId?: ResolvedLocation['seed']['layerId'];
        prominence?: number;
        sourceTag?: ResolvedLocation['seed']['sourceTag'];
        isCustomWaypoint?: boolean;
      } = {}
    ): ResolvedLocation => ({
      ...makeLocation(id, opts.layerId ?? 'landmarks'),
      seed: {
        ...makeLocation(id, opts.layerId ?? 'landmarks').seed,
        regionId,
        sourceTag: opts.sourceTag ?? 'GTADB Live',
      },
      prominence: opts.prominence ?? 3.0,
      isCustomWaypoint: opts.isCustomWaypoint,
    });

    const keysCh1 = makeRegionLoc('keys-1', 'leonida-keys', { prominence: 5.2 });
    const pghCh2 = makeRegionLoc('pgh-2', 'port-gellhorn', { prominence: 2.4 });
    const vcCh3 = makeRegionLoc('vc-3', 'vice-city', { prominence: 5.6 });
    const ambCh4 = makeRegionLoc('amb-4', 'ambrosia', { prominence: 4.8 });
    const kalCh5 = makeRegionLoc('kal-5', 'mount-kalaga', { prominence: 5.1 });
    const customWp = makeRegionLoc('wp-custom', 'mount-kalaga', {
      prominence: 10,
      isCustomWaypoint: true,
    });

    assert.equal(resolvePoiChapter(keysCh1), 1);
    assert.equal(resolvePoiChapter(pghCh2), 2);
    assert.equal(resolvePoiChapter(vcCh3), 3);
    assert.equal(resolvePoiChapter(ambCh4), 4);
    assert.equal(resolvePoiChapter(kalCh5), 5);

    const allLocs = [keysCh1, pghCh2, vcCh3, ambCh4, kalCh5, customWp];
    const allLayers = createLayerVisibilityMap(true);

    // Chapter 2 cumulative hides Chapters 3, 4, 5 while keeping Ch 1, Ch 2, and custom waypoints
    const ch2UpTo = filterLocations(allLocs, allLayers, '', {
      chapter: 2,
      chapterScope: 'upto',
      hideDiscovered: false,
      hiddenIds: new Set(),
      focusClarityMode: false,
    });
    assert.deepEqual(
      ch2UpTo.map((l) => l.seed.id),
      ['keys-1', 'pgh-2', 'wp-custom']
    );

    // Chapter 2 strict ("only") hides Ch 1 as well as future chapters
    const ch2Only = filterLocations(allLocs, allLayers, '', {
      chapter: 2,
      chapterScope: 'only',
      hideDiscovered: false,
      hiddenIds: new Set(),
      focusClarityMode: false,
    });
    assert.deepEqual(
      ch2Only.map((l) => l.seed.id),
      ['pgh-2', 'wp-custom']
    );

    // Individual hide + hide found + Clean Focus priority filtering
    const discovered = new Set(['keys-1']);
    const hidden = new Set(['amb-4']);
    const focused = filterLocations(
      allLocs,
      allLayers,
      '',
      {
        chapter: 'all',
        chapterScope: 'upto',
        hideDiscovered: true,
        hiddenIds: hidden,
        focusClarityMode: true,
        selectedLocationId: null,
      },
      discovered
    );
    // keys-1 hidden (found), amb-4 hidden (manual), pgh-2 hidden (low prominence in Focus mode)
    assert.deepEqual(
      focused.map((l) => l.seed.id),
      ['vc-3', 'kal-5', 'wp-custom']
    );

    const summary = computeVisibilitySummary(allLocs, allLayers, discovered, {
      chapter: 4,
      chapterScope: 'upto',
      hideDiscovered: true,
      hiddenIds: hidden,
      focusClarityMode: true,
    });
    assert.equal(summary.chapterHiddenCount, 1); // kal-5
    assert.equal(summary.manuallyHiddenCount, 1); // amb-4
    assert.equal(summary.foundHiddenCount, 1); // keys-1
    assert.equal(summary.focusHiddenCount, 1); // pgh-2
    assert.equal(summary.visibleCount, 2); // vc-3, wp-custom
  });

  it('computes accurate Zoom to Fit camera framing across single, neighborhood, and statewide POI bounding boxes', () => {
    const baseCam = {
      mapCenter: { x: 50, y: 50 },
      worldCenter: { x: 0, y: 0 },
      zoom: 14.5,
      tilt: 52,
      heading: 315,
      range: 1800,
    };

    assert.equal(computeFitPoisCamera([], baseCam, 1280, 760), null);

    const makeWorldLoc = (id: string, wx: number, wy: number): ResolvedLocation => ({
      ...makeLocation(id, 'landmarks'),
      worldPoint: { x: wx, y: wy },
    });

    // 1. Single POI centers directly and uses comfortable close-up zoom
    const single = computeFitPoisCamera([makeWorldLoc('solo', 1400, -900)], baseCam, 1280, 760);
    assert.ok(single);
    assert.equal(single.worldCenter?.x, 1400);
    assert.equal(single.worldCenter?.y, -900);
    assert.equal(single.zoom, 16.4);
    assert.equal(single.heading, 0);

    // 2. Tight neighborhood box zooms closer than wide statewide box and contains all points inside viewport
    const tightPois = [
      makeWorldLoc('t1', 1000, 200),
      makeWorldLoc('t2', 1600, 800),
    ];
    const widePois = [
      makeWorldLoc('w1', -6500, -5200),
      makeWorldLoc('w2', 2100, 5800),
    ];

    const tightCam = computeFitPoisCamera(tightPois, baseCam, 1280, 760);
    const wideCam = computeFitPoisCamera(widePois, baseCam, 1280, 760);
    assert.ok(tightCam && wideCam);

    assert.equal(tightCam.worldCenter?.x, 1300);
    assert.equal(tightCam.worldCenter?.y, 500);
    assert.equal(wideCam.worldCenter?.x, -2200);
    assert.equal(wideCam.worldCenter?.y, 300);
    assert.ok(tightCam.zoom > wideCam.zoom, 'tighter bounding box should zoom in closer');
    assert.ok(wideCam.tilt <= 30, 'multi-POI fit lowers tilt so bounds stay in frame');

    // Verify full bounding span fits cleanly inside the 1280x760 canvas at the fitted zoom
    const widePxPerM = uiZoomToPixelsPerMeter(wideCam.zoom);
    assert.ok((2100 - -6500) * widePxPerM <= 1280 - 112);
    assert.ok((5800 - -5200) * widePxPerM <= 760 - 184);

    // 3. Open left sidebar inset reduces usable horizontal span -> slightly zoomed out when width-bound
    const horizPois = [
      makeWorldLoc('h1', -3000, 0),
      makeWorldLoc('h2', 3000, 0),
    ];
    const closedDrawerCam = computeFitPoisCamera(horizPois, baseCam, 1280, 760, {
      leftInsetPx: 56,
    });
    const openDrawerCam = computeFitPoisCamera(horizPois, baseCam, 1280, 760, {
      leftInsetPx: 360,
    });
    assert.ok(closedDrawerCam && openDrawerCam);
    assert.ok(
      openDrawerCam.zoom < closedDrawerCam.zoom,
      'open sidebar inset should zoom slightly further out to keep wide POIs unobstructed'
    );
  });
});

