import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  computeIllustratedTileUvRect,
  getTileGridWorldBounds,
  GTADB_TILE_RANGES,
  GTADB_TILE_STYLE_OPTIONS,
  ILLUSTRATED_MAP_URL,
  ILLUSTRATED_MAP_WORLD_BOUNDS,
  tileInRange,
  tileWorldBounds,
} from './gtadbGeo';

describe('GTADB Geo — Illustrated Clean Leonida Map Alignment', () => {
  it('exposes the illustrated map option first with matched Day/Night ocean RGBs', () => {
    assert.equal(ILLUSTRATED_MAP_URL, '/assets/leonida-illustrated-map.jpg');
    assert.equal(GTADB_TILE_STYLE_OPTIONS[0].id, 'illustrated');
    assert.deepEqual(GTADB_TILE_STYLE_OPTIONS[0].dayOceanRgb, [8, 110, 131]);
    assert.deepEqual(GTADB_TILE_STYLE_OPTIONS[0].darkOceanRgb, [5, 28, 48]);
    assert.ok(GTADB_TILE_RANGES.illustrated[0]);
    assert.equal(tileInRange('illustrated', 0, 1, 1), true);
  });

  it('maps illustrated map world bounds cleanly into tile UV rects across z=0..6', () => {
    const bounds = getTileGridWorldBounds('illustrated', 0);
    assert.equal(bounds.minX, ILLUSTRATED_MAP_WORLD_BOUNDS.west);
    assert.equal(bounds.maxX, ILLUSTRATED_MAP_WORLD_BOUNDS.east);
    assert.equal(bounds.minY, ILLUSTRATED_MAP_WORLD_BOUNDS.south);
    assert.equal(bounds.maxY, ILLUSTRATED_MAP_WORLD_BOUNDS.north);

    // Exact illustration bounds yield [0, 0, 1, 1] UV rectangle
    const full = computeIllustratedTileUvRect(
      ILLUSTRATED_MAP_WORLD_BOUNDS.west,
      ILLUSTRATED_MAP_WORLD_BOUNDS.east,
      ILLUSTRATED_MAP_WORLD_BOUNDS.south,
      ILLUSTRATED_MAP_WORLD_BOUNDS.north
    );
    assert.equal(full.overlaps, true);
    assert.ok(Math.abs(full.uvX) < 1e-9);
    assert.ok(Math.abs(full.uvY) < 1e-9);
    assert.ok(Math.abs(full.uvW - 1) < 1e-9);
    assert.ok(Math.abs(full.uvH - 1) < 1e-9);

    // Vice City center tile (0, 1, 1) overlaps the illustration cleanly
    const vcTile = tileWorldBounds(0, 1, 1);
    const vcUv = computeIllustratedTileUvRect(
      vcTile.west,
      vcTile.east,
      vcTile.south,
      vcTile.north
    );
    assert.equal(vcUv.overlaps, true);
    assert.ok(vcUv.uvW > 0 && vcUv.uvW < 1);
    assert.ok(vcUv.uvH > 0 && vcUv.uvH < 1);

    // Far-away off-map rectangle reports overlaps = false
    const outside = computeIllustratedTileUvRect(-16384, -12000, 12000, 16384);
    assert.equal(outside.overlaps, false);
  });
});
