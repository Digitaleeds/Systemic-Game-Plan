import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  createDefaultSubCategoryVisibility,
  createSubCategoryPreset,
  POI_CATEGORY_GROUPS,
  POI_SUBCATEGORIES,
} from '../data/poiCatalogSpec';
import type { GtadbSection, LayerId, PoiVisibilityFilters } from '../types/map';
import { countLocationsBySubCategory, filterLocations } from './mapLogic';
import { buildStrictLeonidaCatalog } from './poiCatalogBuilder';

const ALL_LAYERS_ON: Record<LayerId, boolean> = {
  landmarks: true,
  districts: true,
  beach: true,
  wilderness: true,
  transit: true,
  businesses: true,
  safehouses: true,
  collectibles: true,
};

const SAMPLE_SECTIONS: GtadbSection[] = [
  {
    id: 'sec-downtown',
    name: 'Downtown Vice City',
    county: 'Vice-Dale County',
    municipality: 'Vice City',
    points: [
      [-1200, -700],
      [200, -700],
      [200, 700],
      [-1200, 700],
    ],
    bounds: [-1200, -700, 200, 700],
    center: { x: -500, y: 0 },
  },
  {
    id: 'sec-beach',
    name: 'Vice Beach',
    county: 'Vice-Dale County',
    municipality: 'Vice Beach',
    points: [
      [1100, -500],
      [2000, -500],
      [2000, 2000],
      [1100, 2000],
    ],
    bounds: [1100, -500, 2000, 2000],
    center: { x: 1550, y: 750 },
  },
  {
    id: 'sec-port',
    name: 'Port Gellhorn',
    county: 'Kelly County',
    municipality: 'Port Gellhorn',
    points: [
      [-7800, 2900],
      [-5800, 2900],
      [-5800, 4600],
      [-7800, 4600],
    ],
    bounds: [-7800, 2900, -5800, 4600],
    center: { x: -6800, y: 3750 },
  },
  {
    id: 'sec-grassrivers',
    name: 'Grassrivers Marsh',
    county: 'Vice-Dale County',
    municipality: 'Grassrivers',
    points: [
      [-5400, -4200],
      [-3000, -4200],
      [-3000, -1800],
      [-5400, -1800],
    ],
    bounds: [-5400, -4200, -3000, -1800],
    center: { x: -4200, y: -3000 },
  },
];

describe('poiCatalogBuilder — Strict Gameplay & Reference-Matched Leonida POI Catalog', () => {
  it('builds every Core Gameplay and reference-image sub-category with exact target counts and zero generic buildings', () => {
    const catalog = buildStrictLeonidaCatalog(SAMPLE_SECTIONS, [
      {
        id: 'anchor-club-1',
        name: 'Jack of Hearts Club',
        fullLabel: 'Jack of Hearts Club, Vice Beach',
        worldPoint: { x: 1480, y: 1200 },
        categories: ['Nightclub'],
        inGamePhotoUrl: 'https://example.com/jack.jpg',
      },
      {
        id: 'anchor-unnamed-ignored',
        name: 'Unnamed Building 44',
        fullLabel: 'Unnamed Building 44',
        worldPoint: { x: -400, y: 100 },
        categories: ['Building'],
        inGamePhotoUrl: null,
      },
    ]);

    const expectedTotal = POI_SUBCATEGORIES.reduce((sum, s) => sum + s.count, 0);
    assert.equal(catalog.length, expectedTotal);

    const counts = countLocationsBySubCategory(catalog);
    for (const sub of POI_SUBCATEGORIES) {
      assert.equal(
        counts[sub.id],
        sub.count,
        `Sub-category ${sub.id} (${sub.label}) should have ${sub.count} POIs, got ${counts[sub.id]}`
      );
    }

    // Spot-check key counts from the 4 reference images
    assert.equal(counts['meteorite'], 304);
    assert.equal(counts['atm'], 223);
    assert.equal(counts['atm-towable'], 127);
    assert.equal(counts['bus-stop'], 287);
    assert.equal(counts['electric-charger'], 126);
    assert.equal(counts['basketball-hoop'], 100);
    assert.equal(counts['gold-doubloon'], 99);
    assert.equal(counts['golf-course'], 2);
    assert.equal(counts['ferry-terminal'], 2);

    // Ensure all 11 groups, 18 collectible card decks, 5 Waink items, and 11 AHOL items exist
    assert.equal(POI_CATEGORY_GROUPS.length, 11);
    assert.equal(
      POI_SUBCATEGORIES.filter((s) => s.groupId === 'cards').length,
      18
    );
    assert.equal(
      POI_SUBCATEGORIES.filter((s) => s.groupId === 'waink').length,
      5
    );
    assert.equal(
      POI_SUBCATEGORIES.filter((s) => s.groupId === 'ahol').length,
      11
    );

    // Ensure zero unnamed / generic GTADB structures ever appear
    for (const loc of catalog) {
      assert.ok(loc.seed.poiGroupId, `Missing poiGroupId on ${loc.seed.id}`);
      assert.ok(loc.seed.subCategoryId, `Missing subCategoryId on ${loc.seed.id}`);
      assert.ok(
        !/unnamed|^\?$|generic building/i.test(loc.seed.gameLabel),
        `Unexpected generic/unnamed POI label: ${loc.seed.gameLabel}`
      );
    }

    // Enriched anchor matched Club cleanly with photo
    const clubHit = catalog.find((l) => l.seed.gameLabel === 'Jack of Hearts Club');
    assert.ok(clubHit, 'Expected matched Club anchor to enrich catalog entry');
    assert.equal(clubHit.seed.subCategoryId, 'club');
    assert.equal(clubHit.inGamePhotoUrl, 'https://example.com/jack.jpg');
  });

  it('defaults Core Gameplay & key locations ON while keeping dense micro-POIs and all Collections OFF', () => {
    const defaults = createDefaultSubCategoryVisibility();

    // All 5 core gameplay categories ON
    for (const coreId of [
      'story-mission',
      'mission-item',
      'random-event',
      'race',
      'easter-egg',
    ]) {
      assert.equal(defaults[coreId], true, `${coreId} must default ON`);
    }

    // Dense micro-POIs OFF by default
    for (const denseId of [
      'atm',
      'atm-towable',
      'bus-stop',
      'electric-charger',
      'unique-look',
      'basketball-hoop',
    ]) {
      assert.equal(defaults[denseId], false, `${denseId} must default OFF`);
    }

    // All Collections groups OFF by default
    const collectionGroups = new Set(['exploration', 'kenton', 'cards', 'waink', 'ahol']);
    for (const sub of POI_SUBCATEGORIES) {
      if (collectionGroups.has(sub.groupId)) {
        assert.equal(
          defaults[sub.id],
          false,
          `Collection sub-category ${sub.id} must default OFF`
        );
      }
    }
  });

  it('filters catalog accurately when toggling individual sub-categories and presets', () => {
    const catalog = buildStrictLeonidaCatalog(SAMPLE_SECTIONS);
    const defaultVisibility: PoiVisibilityFilters = {
      chapter: 'all',
      chapterScope: 'upto',
      hideDiscovered: false,
      hiddenIds: new Set<string>(),
      focusClarityMode: false,
      activeSubCategories: createDefaultSubCategoryVisibility(),
    };

    const defaultVisible = filterLocations(
      catalog,
      ALL_LAYERS_ON,
      '',
      defaultVisibility,
      new Set<string>()
    );
    assert.ok(defaultVisible.length > 500 && defaultVisible.length < 1100);
    assert.equal(
      defaultVisible.some((l) => l.seed.subCategoryId === 'meteorite'),
      false
    );

    // Enable Meteorites specifically -> count increases by exact 304
    const withMeteorites = filterLocations(
      catalog,
      ALL_LAYERS_ON,
      '',
      {
        ...defaultVisibility,
        activeSubCategories: {
          ...defaultVisibility.activeSubCategories,
          meteorite: true,
        },
      },
      new Set<string>()
    );
    assert.equal(withMeteorites.length, defaultVisible.length + 304);

    // Collections preset shows only collection tier items
    const collectionsOnly = filterLocations(
      catalog,
      ALL_LAYERS_ON,
      '',
      {
        ...defaultVisibility,
        activeSubCategories: createSubCategoryPreset('collections'),
      },
      new Set<string>()
    );
    assert.ok(collectionsOnly.length > 1000);
    assert.equal(
      collectionsOnly.some((l) => l.seed.poiGroupId === 'missions'),
      false
    );
  });
});
