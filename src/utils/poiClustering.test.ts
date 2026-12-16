import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { LayerId, ResolvedLocation } from '../types/map';
import {
  buildPoiSpatialIndex,
  clusterProjectedPois,
  computeHexHoneycombLayout,
  computeRadialFanPositions,
  filterToIsolatedCluster,
  isStrictlyInViewport,
  ProjectedPoiItem,
  queryVisiblePois,
  shouldReleaseClusterIsolation,
} from './poiClustering';

function makeLocation(
  id: string,
  wx: number,
  wy: number,
  options: {
    layerId?: LayerId;
    district?: string;
    prominence?: number;
    isCustomWaypoint?: boolean;
  } = {}
): ResolvedLocation {
  const layerId = options.layerId ?? 'landmarks';
  return {
    seed: {
      id,
      gameLabel: `Spot ${id}`,
      gameDistrict: options.district ?? 'Vice Beach',
      gameNote: 'Test landmark',
      sourceTag: 'GTADB Live',
      regionId: 'vice-city',
      regionName: 'Vice City',
      layerId,
      mapPoint: { x: 50, y: 50 },
      worldPoint: { x: wx, y: wy },
      focusTilt: 45,
      focusHeading: 0,
      focusZoom: 16,
      focusRange: 600,
      trivia: {
        question: 'Q?',
        options: ['A', 'B', 'C'],
        correctIndex: 0,
        explanation: 'E',
      },
    },
    placeId: `place-${id}`,
    mapPoint: { x: 50, y: 50 },
    worldPoint: { x: wx, y: wy },
    rating: null,
    userRatingCount: null,
    photoUrl: null,
    websiteUri: null,
    prominence: options.prominence ?? 3,
    isCustomWaypoint: options.isCustomWaypoint,
  };
}

describe('poiClustering spatial index and grouping engine', () => {
  it('culls distant off-screen POIs while always retaining selected and custom waypoints', () => {
    const locations = [
      makeLocation('near-1', 100, 100),
      makeLocation('near-2', 220, 180),
      makeLocation('far-1', 4200, 4200),
      makeLocation('far-selected', -3800, 3500),
      makeLocation('far-custom', 5100, -4900, { isCustomWaypoint: true }),
    ];

    const index = buildPoiSpatialIndex(locations, null);
    const visible = queryVisiblePois(
      index,
      { minX: -200, maxX: 600, minY: -200, maxY: 600 },
      'far-selected'
    );
    const ids = new Set(visible.map((v) => v.loc.seed.id));

    assert.equal(ids.has('near-1'), true);
    assert.equal(ids.has('near-2'), true);
    assert.equal(ids.has('far-1'), false);
    assert.equal(ids.has('far-selected'), true);
    assert.equal(ids.has('far-custom'), true);
  });

  it('groups tightly packed POIs into Sunset Category-Arc clusters while keeping selected & custom pins separate', () => {
    const locs = [
      makeLocation('a', 0, 0, { layerId: 'landmarks', district: 'Ocean Beach', prominence: 9 }),
      makeLocation('b', 10, 10, { layerId: 'businesses', district: 'Ocean Beach', prominence: 5 }),
      makeLocation('c', 15, 15, { layerId: 'businesses', district: 'Ocean Beach', prominence: 4 }),
      makeLocation('sel', 5, 5, { layerId: 'safehouses', district: 'Ocean Beach', prominence: 6 }),
      makeLocation('solo', 800, 800, { layerId: 'transit', district: 'VCIA', prominence: 8 }),
    ];

    const index = buildPoiSpatialIndex(locs, null);
    const screenCoords: Record<string, [number, number]> = {
      a: [400, 300],
      b: [414, 308],
      c: [392, 312],
      sel: [404, 304],
      solo: [920, 560],
    };

    const projected: ProjectedPoiItem[] = locs.map((loc) => {
      const indexed = index.byId.get(loc.seed.id)!;
      const [sx, sy] = screenCoords[loc.seed.id];
      return {
        indexed,
        loc,
        sx,
        sy,
        accent: '#FFB458',
        isSelected: loc.seed.id === 'sel',
        isDiscovered: loc.seed.id === 'a' || loc.seed.id === 'b',
      };
    });

    const result = clusterProjectedPois(projected, {
      zoom: 14.5,
      isSearching: false,
    });

    assert.equal(result.clusters.length, 1);
    assert.equal(result.clusters[0].count, 3);
    assert.equal(result.clusters[0].dominantLayerId, 'businesses');
    assert.equal(result.clusters[0].areaLabel, 'Ocean Beach');
    assert.equal(result.clusters[0].discoveredCount, 2);
    assert.equal(result.clusters[0].categoryCounts.landmarks, 1);
    assert.equal(result.clusters[0].categoryCounts.businesses, 2);

    // Selected pin and distant solo pin remain unclustered singles
    const singleIds = new Set(result.singles.map((s) => s.loc.seed.id));
    assert.equal(singleIds.has('sel'), true);
    assert.equal(singleIds.has('solo'), true);
    assert.equal(result.renderedNodeCount, 3);
  });

  it('clamps radial fan-out wheel positions cleanly inside viewport boundaries', () => {
    const { anchorX, anchorY, slots } = computeRadialFanPositions(
      12,
      14,
      6,
      1024,
      720
    );

    assert.equal(slots.length, 6);
    assert.ok(anchorX >= 100, 'anchorX should be pushed away from left edge');
    assert.ok(anchorY >= 100, 'anchorY should be pushed away from top edge');
    for (const slot of slots) {
      assert.ok(slot.x > 0 && slot.x < 1024, 'slot x inside viewport');
      assert.ok(slot.y > 0 && slot.y < 720, 'slot y inside viewport');
    }
  });

  it('keeps cluster membership and anchor IDs 100% invariant when panning or orbiting at the same zoom tier', () => {
    const locs = [
      makeLocation('tower-1', 100, 200, { layerId: 'landmarks', prominence: 8 }),
      makeLocation('shop-2', 165, 240, { layerId: 'businesses', prominence: 5 }),
      makeLocation('club-3', 130, 170, { layerId: 'businesses', prominence: 5 }),
      makeLocation('pier-4', 1200, 1400, { layerId: 'beach', prominence: 7 }),
    ];

    const index = buildPoiSpatialIndex(locs, null);

    const buildFrame = (shiftX: number, shiftY: number): ProjectedPoiItem[] =>
      locs.map((loc, idx) => ({
        indexed: index.byId.get(loc.seed.id)!,
        loc,
        sx: 300.37 + idx * 14.6 + shiftX,
        sy: 250.81 + idx * 9.4 + shiftY,
        accent: '#FFB458',
        isSelected: false,
        isDiscovered: false,
      }));

    // Simulate camera pan + small zoom wobble within the same 0.5 zoom tier (14.5..14.9)
    const frameA = clusterProjectedPois(buildFrame(0, 0), {
      zoom: 14.55,
      isSearching: false,
      viewportWidth: 1280,
      viewportHeight: 760,
    });
    const frameB = clusterProjectedPois(buildFrame(47.4, -31.7), {
      zoom: 14.88,
      isSearching: false,
      viewportWidth: 1280,
      viewportHeight: 760,
    });

    assert.equal(frameA.clusters.length, 1);
    assert.equal(frameB.clusters.length, 1);
    assert.equal(frameA.clusters[0].id, frameB.clusters[0].id);
    assert.equal(frameA.clusters[0].count, frameB.clusters[0].count);
    assert.deepEqual(
      frameA.singles.map((s) => s.loc.seed.id),
      frameB.singles.map((s) => s.loc.seed.id)
    );
    // Screen coordinates must be rounded to crisp integer pixels to eliminate sub-pixel flicker
    assert.equal(Number.isInteger(frameB.clusters[0].sx), true);
    assert.equal(Number.isInteger(frameB.clusters[0].sy), true);
    assert.equal(Number.isInteger(frameB.singles[0].sx), true);
    assert.equal(Number.isInteger(frameB.singles[0].sy), true);
  });

  it('retains a highlighted POI across spatial queries and pops it out of its cluster as a pulsing single pin', () => {
    const locs = [
      makeLocation('c1', 0, 0, { layerId: 'landmarks', prominence: 9 }),
      makeLocation('c2', 12, 8, { layerId: 'businesses', prominence: 5 }),
      makeLocation('c3', 18, 14, { layerId: 'businesses', prominence: 4 }),
      makeLocation('far-hl', 3600, -3400, { layerId: 'safehouses', prominence: 2 }),
    ];

    const index = buildPoiSpatialIndex(locs, null);

    // Spatial query must retrieve highlightedLocationId even outside visible bounds
    const visible = queryVisiblePois(
      index,
      { minX: -200, maxX: 200, minY: -200, maxY: 200 },
      null,
      'far-hl'
    );
    assert.equal(
      visible.some((v) => v.loc.seed.id === 'far-hl'),
      true,
      'highlighted POI outside bounds should still be returned'
    );

    // Highlighting a member ('c2') inside a dense 3-POI cluster pops it cleanly into singles
    const projected: ProjectedPoiItem[] = locs.slice(0, 3).map((loc, idx) => ({
      indexed: index.byId.get(loc.seed.id)!,
      loc,
      sx: 400 + idx * 10,
      sy: 300 + idx * 6,
      accent: '#FFB458',
      isSelected: false,
      isHighlighted: loc.seed.id === 'c2',
      isDiscovered: false,
    }));

    const result = clusterProjectedPois(projected, {
      zoom: 14.5,
      isSearching: false,
      viewportWidth: 1280,
      viewportHeight: 760,
    });

    assert.equal(result.clusters.length, 1);
    assert.equal(result.clusters[0].count, 2, 'remaining 2 POIs stay grouped in cluster');
    assert.equal(result.singles.length, 1, 'highlighted POI pops out as an unclustered single');
    assert.equal(result.singles[0].loc.seed.id, 'c2');
    assert.equal(result.singles[0].isHighlighted, true);
  });

  it('removes all other POIs when a cluster is isolated and repopulates strictly inside the viewport on zoom-out', () => {
    const locs = [
      // Cluster A (selected)
      makeLocation('a1', 100, 100, { district: 'Downtown', prominence: 8 }),
      makeLocation('a2', 118, 112, { district: 'Downtown', prominence: 6 }),
      makeLocation('a3', 124, 96, { district: 'Downtown', prominence: 5 }),
      // Cluster B (unrelated visible cluster — must be removed while A is isolated)
      makeLocation('b1', 900, 900, { district: 'Vice Beach', prominence: 8 }),
      makeLocation('b2', 915, 912, { district: 'Vice Beach', prominence: 5 }),
      // Cluster C (off-screen outside 1280x760 viewport — must NOT repopulate off-screen)
      makeLocation('c1', 2600, 2600, { district: 'Keys', prominence: 7 }),
      makeLocation('c2', 2612, 2608, { district: 'Keys', prominence: 4 }),
    ];

    const index = buildPoiSpatialIndex(locs, null);
    const allIndexed = locs.map((l) => index.byId.get(l.seed.id)!);
    const isolatedIds = new Set(['a1', 'a2', 'a3']);

    // 1. Exclusive isolation removes every candidate outside the selected cluster
    const isolatedCandidates = filterToIsolatedCluster(allIndexed, isolatedIds);
    assert.deepEqual(
      isolatedCandidates.map((i) => i.loc.seed.id),
      ['a1', 'a2', 'a3']
    );

    const screenPos: Record<string, [number, number]> = {
      a1: [520, 360],
      a2: [534, 368],
      a3: [542, 354],
      b1: [960, 420],
      b2: [972, 428],
      c1: [1480, 920],
      c2: [1492, 930],
    };

    const projectedAll: ProjectedPoiItem[] = allIndexed.map((indexed) => ({
      indexed,
      loc: indexed.loc,
      sx: screenPos[indexed.loc.seed.id][0],
      sy: screenPos[indexed.loc.seed.id][1],
      accent: '#38BDF8',
      isSelected: false,
      isDiscovered: false,
    }));

    // While cluster A is isolated, cluster B and cluster C are completely removed
    const isolatedResult = clusterProjectedPois(projectedAll, {
      zoom: 16.0,
      isSearching: false,
      viewportWidth: 1280,
      viewportHeight: 760,
      isolatedMemberIds: isolatedIds,
    });
    const isolatedVisibleIds = new Set([
      ...isolatedResult.singles.map((s) => s.loc.seed.id),
      ...isolatedResult.clusters.flatMap((c) => c.members.map((m) => m.loc.seed.id)),
    ]);
    assert.equal(isolatedVisibleIds.has('a1'), true);
    assert.equal(isolatedVisibleIds.has('b1'), false);
    assert.equal(isolatedVisibleIds.has('c1'), false);

    // 2. Zooming back out crosses the release threshold and repopulates ONLY screen-visible clusters
    assert.equal(shouldReleaseClusterIsolation(16.0, 14.8), false);
    assert.equal(shouldReleaseClusterIsolation(14.7, 14.8), true);

    const repopulated = clusterProjectedPois(projectedAll, {
      zoom: 14.5,
      isSearching: false,
      viewportWidth: 1280,
      viewportHeight: 760,
      isolatedMemberIds: null,
    });

    const repopIds = new Set(
      repopulated.clusters.flatMap((c) => c.members.map((m) => m.loc.seed.id))
    );
    assert.equal(repopulated.clusters.length, 2, 'only on-screen clusters A and B repopulate');
    assert.equal(repopIds.has('a1'), true);
    assert.equal(repopIds.has('b1'), true);
    assert.equal(repopIds.has('c1'), false, 'off-screen cluster C stays culled for performance');
    assert.equal(isStrictlyInViewport(1480, 920, 1280, 760), false);
    assert.equal(isStrictlyInViewport(640, 380, 1280, 760), true);
  });

  it('places expanded cluster labels outward on a wider adaptive ring with zero pairwise collisions or close-hub overlap', () => {
    const sampleLabels = [
      'Bayside Bailout',
      'Port Gellhorn Pawn Job',
      'Pawn & Gun',
      'Watkins Auto Parts',
      'Gellhorn Outfitters',
      'Transformer Station',
      'Port Gellhorn Train Station',
      'Pawn Shop?',
      'Vice Docks Terminal',
      'Ocean View Motel',
    ];

    const boxesOverlap = (
      a: { left: number; right: number; top: number; bottom: number },
      b: { left: number; right: number; top: number; bottom: number }
    ) =>
      a.left < b.right &&
      a.right > b.left &&
      a.top < b.bottom &&
      a.bottom > b.top;

    for (const count of [2, 4, 6, 8, 10]) {
      const labels = sampleLabels.slice(0, count);
      const { anchorX, anchorY, ringRadius, slots } = computeRadialFanPositions(
        640,
        380,
        count,
        1280,
        760,
        labels
      );

      assert.equal(slots.length, count);
      if (count >= 8) {
        assert.ok(
          ringRadius >= 106,
          `Expected wider ring radius for ${count}-pin cluster, got ${ringRadius}`
        );
      }

      // Pin 0 sits at 12 o'clock and should anchor upward
      assert.equal(slots[0].labelAnchor, 'top');

      // Central close hub box (36x36px around anchorX, anchorY) must stay 100% clear
      const hubBox = {
        left: anchorX - 18,
        right: anchorX + 18,
        top: anchorY - 18,
        bottom: anchorY + 18,
      };

      for (let i = 0; i < slots.length; i++) {
        assert.equal(
          boxesOverlap(slots[i].labelBox, hubBox),
          false,
          `Label ${i} (${labels[i]}) collided with center close hub in ${count}-pin cluster`
        );

        for (let j = i + 1; j < slots.length; j++) {
          assert.equal(
            boxesOverlap(slots[i].labelBox, slots[j].labelBox),
            false,
            `Labels ${i} (${labels[i]}) and ${j} (${labels[j]}) overlapped in ${count}-pin cluster`
          );
        }
      }
    }
  });

  it('tiles conjoined flat-top hexagons in spiraling rings around a center close hex with uniform interlocking seams and zero overlap', () => {
    const SQRT3 = Math.sqrt(3);

    for (const count of [1, 3, 6, 8, 12]) {
      const hasOverflow = count === 12;
      const layout = computeHexHoneycombLayout(
        640,
        380,
        count,
        1280,
        760,
        hasOverflow
      );

      assert.equal(layout.slots.length, count);
      const expectedStep = layout.hexRadius * SQRT3 + layout.seamGap;

      // Every Ring 1 tile sits at exact conjoined center-to-center distance from the center close hex
      for (const slot of layout.slots) {
        if (slot.ring === 1) {
          const dist = Math.hypot(slot.x - layout.anchorX, slot.y - layout.anchorY);
          assert.ok(
            Math.abs(dist - expectedStep) < 0.01,
            `Expected Ring 1 hex distance ${expectedStep}, got ${dist}`
          );
        }
      }

      // Collect all placed hex centers (center close hex + POI slots + optional overflow zoom hex)
      const centers: Array<{ x: number; y: number }> = [
        { x: layout.anchorX, y: layout.anchorY },
        ...layout.slots.map((s) => ({ x: s.x, y: s.y })),
      ];
      if (hasOverflow) {
        assert.ok(layout.overflowSlot, 'overflow zoom-in hex should be placed');
        centers.push({
          x: layout.overflowSlot!.x,
          y: layout.overflowSlot!.y,
        });
      }

      // Minimum center-to-center distance between any two hexes must be >= expectedStep (zero overlap!)
      for (let i = 0; i < centers.length; i++) {
        for (let j = i + 1; j < centers.length; j++) {
          const d = Math.hypot(
            centers[i].x - centers[j].x,
            centers[i].y - centers[j].y
          );
          assert.ok(
            d >= expectedStep - 0.05,
            `Hexes ${i} and ${j} overlapped in ${count}-pin honeycomb (d=${d}, min=${expectedStep})`
          );
        }
      }
    }

    // Corner viewport clamping keeps every single hex vertex inside screen boundaries and records tether distance
    const clamped = computeHexHoneycombLayout(18, 22, 8, 1280, 760, false);
    assert.ok(clamped.tetherDistance > 20, 'corner hive should tether back to origin');
    assert.ok(
      clamped.centerHexRadius <= clamped.hexRadius * 0.6 && clamped.centerHexRadius >= 22,
      `center close hex should be compact yet tappable (got ${clamped.centerHexRadius} vs outer ${clamped.hexRadius})`
    );
    assert.ok(
      clamped.dockY >= clamped.boundsBottom + 8 && clamped.dockY <= 760 - 40,
      `count dock should sit snug right underneath the honeycomb (dockY=${clamped.dockY}, boundsBottom=${clamped.boundsBottom})`
    );
    assert.ok(
      clamped.dockX >= 100 && clamped.dockX <= 1280 - 100,
      'count dock stays horizontally inside viewport'
    );
    for (const slot of clamped.slots) {
      assert.ok(slot.x - clamped.hexRadius >= 15, 'hex left edge stays inside viewport');
      assert.ok(slot.x + clamped.hexRadius <= 1265, 'hex right edge stays inside viewport');
      assert.ok(slot.y - clamped.hexHeight * 0.5 >= 67, 'hex top edge clears top nav bar');
      assert.ok(slot.y + clamped.hexHeight * 0.5 <= 675, 'hex bottom edge clears bottom dock');
    }

    // Bottom-edge cluster still leaves room for the directly docked count bar inside the viewport
    const bottomClamped = computeHexHoneycombLayout(640, 740, 8, 1280, 760, false);
    assert.equal(Math.round(bottomClamped.dockX), Math.round(bottomClamped.anchorX));
    assert.ok(
      bottomClamped.dockY >= bottomClamped.boundsBottom + 8 &&
        bottomClamped.dockY <= 760 - 50,
      'bottom-clamped honeycomb keeps count dock right underneath and clear of bottom edge'
    );
  });
});


