import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { POI_SUBCATEGORIES } from '../data/poiCatalogSpec';
import { buildStrictLeonidaCatalog } from './poiCatalogBuilder';
import {
  buildShipwreckIllustrationMeshes,
  formatShipwreckDepthSummary,
  getShipwreckSiteSpec,
  LEONIDA_SHIPWRECK_SITES,
  pickShipwreckAtWorldPoint,
} from './waterBathymetry';

describe('waterBathymetry — Shallow Shipwrecks & Underwater Illustration Meshes', () => {
  it('defines 8 named shallow-reef shipwrecks matching the catalog shipwreck count', () => {
    const shipwreckSub = POI_SUBCATEGORIES.find((s) => s.id === 'shipwreck');
    assert.ok(shipwreckSub, 'shipwreck sub-category must exist');
    assert.equal(LEONIDA_SHIPWRECK_SITES.length, shipwreckSub.count);

    for (const site of LEONIDA_SHIPWRECK_SITES) {
      assert.ok(site.depthMeters >= 4 && site.depthMeters <= 12, 'shipwrecks belong in shallow coastal reefs');
      assert.ok(site.lengthMeters >= 110, 'shipwreck hull scale must be readable on map');
    }
  });

  it('builds non-empty 7-float-stride WebGL vertex geometry for all sunken shipwrecks', () => {
    const mesh = buildShipwreckIllustrationMeshes(
      LEONIDA_SHIPWRECK_SITES,
      null,
      true,
      1.55,
      false,
      true
    );
    assert.ok(mesh.vertexCount > 300);
    assert.equal(mesh.vertices.length, mesh.vertexCount * 7);
    for (let i = 0; i < mesh.vertices.length; i++) {
      assert.ok(Number.isFinite(mesh.vertices[i]), `vertex[${i}] must be finite`);
    }
  });

  it('hydrates strict catalog shipwreck entries with shallow wreck specs and supports hit-testing', () => {
    const catalog = buildStrictLeonidaCatalog([]);
    const wrecks = catalog.filter((l) => l.seed.subCategoryId === 'shipwreck');
    assert.equal(wrecks.length, 8);

    const first = wrecks[0];
    const spec = getShipwreckSiteSpec(first);
    assert.ok(spec, 'catalog shipwreck should map to a named ShipwreckSiteSpec');
    assert.match(formatShipwreckDepthSummary(spec), /Shallow Reef · \d+ m depth/);

    const hit = pickShipwreckAtWorldPoint(
      LEONIDA_SHIPWRECK_SITES,
      spec.worldPoint.x + 12,
      spec.worldPoint.y - 10
    );
    assert.equal(hit?.id, spec.id);

    const miss = pickShipwreckAtWorldPoint(LEONIDA_SHIPWRECK_SITES, -99999, 99999);
    assert.equal(miss, null);
  });
});
