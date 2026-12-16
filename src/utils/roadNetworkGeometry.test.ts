import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  ALL_ROAD_RENDER_TIERS,
  buildRoadNetworkMeshes,
  classifyRoadTier,
  isMetroBusCorridorEdge,
  type RawGtadbRoadGraph,
  ROAD_PATTERN_ID,
  smoothPolylineChain,
  stitchTierPolylines,
  VICE_ROAD_TIER_COLORS,
  VICE_ROUTE_RIBBON_COLORS,
} from './roadNetworkGeometry';

describe('GTADB 3D 80s-90s Vice Comic transportation network, MetroBus corridors & patterned ribbons', () => {
  it('classifies highways, state routes, bus routes, local streets, trails, rail/metro, ferry lanes, and runways into 8 distinct tiers', () => {
    assert.equal(classifyRoadTier('highway'), 'highway');
    assert.equal(classifyRoadTier('highway link'), 'highway');
    assert.equal(classifyRoadTier('race track'), 'highway');
    assert.equal(classifyRoadTier('route'), 'major');
    assert.equal(classifyRoadTier('route link'), 'major');
    assert.equal(classifyRoadTier('bus'), 'bus');
    assert.equal(classifyRoadTier('bus route'), 'bus');
    assert.equal(classifyRoadTier('busway'), 'bus');
    assert.equal(classifyRoadTier('road'), 'local');
    assert.equal(classifyRoadTier('parking lot'), 'local');
    assert.equal(classifyRoadTier('dirt road'), 'path');
    assert.equal(classifyRoadTier('footpath'), 'path');
    assert.equal(classifyRoadTier('alleyway'), 'path');
    assert.equal(classifyRoadTier('train'), 'rail');
    assert.equal(classifyRoadTier('metro'), 'rail');
    assert.equal(classifyRoadTier('metro mover'), 'rail');
    assert.equal(classifyRoadTier('ferry'), 'waterway');
    assert.equal(classifyRoadTier('runway'), 'aviation');
    assert.equal(classifyRoadTier('taxiway'), 'aviation');
  });

  it('extracts MetroBus transit corridors on metro arterials and named boulevards inside service hubs', () => {
    assert.equal(isMetroBusCorridorEdge('bus', '', 0, 0), true);
    assert.equal(
      isMetroBusCorridorEdge('major', 'Vice City Ave', 180, 420),
      true
    );
    assert.equal(
      isMetroBusCorridorEdge('local', 'Ocean Blvd', 1720, 900),
      true
    );
    assert.equal(
      isMetroBusCorridorEdge('local', 'Quiet Cul-de-sac', 180, 420),
      false
    );
    assert.equal(
      isMetroBusCorridorEdge('highway', 'I-97', 180, 420),
      false
    );
  });

  it('generates 3-float casing quads and 5-float UV-patterned core quads for all 8 transportation tiers', () => {
    const graph: RawGtadbRoadGraph = {
      nodes: [
        [100, 350],
        [200, 350],
        [200, 470],
        [300, 470],
        [300, 560],
        [400, 560],
        [400, 660],
        [500, 660],
        [500, 760],
      ],
      types: [
        'highway',
        'route',
        'bus route',
        'road',
        'dirt road',
        'train',
        'ferry',
        'runway',
      ],
      names: ['Expressway', 'Vice Blvd', 'MetroBus 1', 'Local St'],
      edges: [
        [0, 1, 0, 0, 0],
        [1, 2, 1, 0, 1], // also qualifies as a MetroBus corridor inside Vice City hub
        [2, 3, 2, 0, 2],
        [3, 4, 3, 0, 3],
        [4, 5, 4, 0],
        [5, 6, 5, 0],
        [6, 7, 6, 0],
        [7, 8, 7, 0],
      ],
    };

    const meshes = buildRoadNetworkMeshes(graph, null, false, 1.5);
    assert.equal(meshes.totalEdges, 8);
    assert.equal(meshes.busEdges, 2); // 1 explicit bus route + 1 arterial MetroBus corridor

    for (const tier of ALL_ROAD_RENDER_TIERS) {
      assert.ok(meshes[tier].casingVertexCount >= 6);
      assert.ok(meshes[tier].coreVertexCount >= 6);
      assert.equal(
        meshes[tier].casingVertices.length,
        meshes[tier].casingVertexCount * 3
      );
      assert.equal(
        meshes[tier].coreVertices.length,
        meshes[tier].coreVertexCount * 5
      );
      // Core sits strictly higher than casing so there is zero Z-fighting
      assert.ok(
        meshes[tier].coreVertices[1] > meshes[tier].casingVertices[1],
        `Expected ${tier} core Y > casing Y`
      );
    }
  });

  it('provides distinct 80s-90s Vice Comic contrast colors and procedural pattern IDs across all 8 tiers in Dark and Light modes', () => {
    const colorDist = (
      a: [number, number, number, number],
      b: [number, number, number, number]
    ) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

    for (const mode of ['dark', 'light'] as const) {
      for (const tier of ALL_ROAD_RENDER_TIERS) {
        const pair = VICE_ROAD_TIER_COLORS[mode][tier];
        assert.equal(pair.casing.length, 4);
        assert.equal(pair.core.length, 4);
        assert.equal(pair.accent.length, 4);
        assert.equal(typeof ROAD_PATTERN_ID[tier], 'number');
      }

      const p = VICE_ROAD_TIER_COLORS[mode];
      // Verify vivid high-contrast separation between primary vehicle/transit purposes
      assert.ok(
        colorDist(p.highway.core, p.bus.core) > 0.55,
        `Expected ${mode} highway vs bus to have strong visual contrast`
      );
      assert.ok(
        colorDist(p.major.core, p.waterway.core) > 0.7,
        `Expected ${mode} major car arterial vs ferry waterway to have strong visual contrast`
      );
      assert.ok(
        colorDist(p.bus.core, p.rail.core) > 0.7,
        `Expected ${mode} bus vs rail to have strong visual contrast`
      );

      const routePal = VICE_ROUTE_RIBBON_COLORS[mode];
      assert.ok(
        colorDist(routePal.fastestCore, routePal.scenicCore) > 0.7,
        `Expected ${mode} fastest vs scenic GPS routes to contrast strongly`
      );
    }
  });

  it('stitches highway edges into continuous splines, smooths bends via Chaikin subdivision, and pins exact endpoints and junctions', () => {
    const nodes: Array<[number, number]> = [
      [0, 0],
      [100, 0],
      [170, 50],
      [200, 140],
      [100, -90], // branch ramp meeting node 1
    ];
    const chains = stitchTierPolylines(nodes, [
      { u: 0, v: 1 },
      { u: 1, v: 2 },
      { u: 2, v: 3 },
      { u: 1, v: 4 },
    ]);

    // Main highway stitches through degree-2 bend node 2, while ramp anchors at junction node 1
    assert.ok(chains.length >= 2);

    // Smooth a bent 4-point highway chain
    const bentChain = {
      isClosed: false,
      points: [
        { x: 0, y: 0, pinned: true },
        { x: 100, y: 0, pinned: false },
        { x: 170, y: 60, pinned: false },
        { x: 200, y: 160, pinned: true },
      ],
    };
    const smoothed = smoothPolylineChain(bentChain, 2, 28, -0.35);
    assert.ok(
      smoothed.points.length > bentChain.points.length,
      'Chaikin subdivision should add smooth intermediate curve points along highway bends'
    );
    // Exact start and end coordinates must stay 100% pinned
    assert.deepEqual(
      { x: smoothed.points[0].x, y: smoothed.points[0].y },
      { x: 0, y: 0 }
    );
    assert.deepEqual(
      {
        x: smoothed.points[smoothed.points.length - 1].x,
        y: smoothed.points[smoothed.points.length - 1].y,
      },
      { x: 200, y: 160 }
    );

    // Build full GPU buffers on a curving highway + closed roundabout loop and verify all vertices are finite
    const curveGraph: RawGtadbRoadGraph = {
      nodes: [
        [0, 0],
        [80, 10],
        [150, 65],
        [180, 150],
        // Closed roundabout loop
        [400, 0],
        [460, 0],
        [460, 60],
        [400, 60],
      ],
      types: ['highway'],
      edges: [
        [0, 1, 0, 0],
        [1, 2, 0, 0],
        [2, 3, 0, 0],
        [4, 5, 0, 0],
        [5, 6, 0, 0],
        [6, 7, 0, 0],
        [7, 4, 0, 0],
      ],
    };
    const meshes = buildRoadNetworkMeshes(curveGraph, null, false, 1.5);
    assert.ok(meshes.highway.casingVertexCount > 60);
    assert.ok(meshes.highway.coreVertexCount > 60);
    for (let i = 0; i < meshes.highway.casingVertices.length; i++) {
      assert.equal(Number.isFinite(meshes.highway.casingVertices[i]), true);
    }
    for (let i = 0; i < meshes.highway.coreVertices.length; i++) {
      assert.equal(Number.isFinite(meshes.highway.coreVertices[i]), true);
    }
  });
});
