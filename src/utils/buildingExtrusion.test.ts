import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { GtadbWireframeDataset } from '../types/map';
import { buildSolidBuildingsFromWireframes } from './buildingExtrusion';

describe('Solid 3D building extrusion from GTADB wireframes', () => {
  it('builds solid lit walls, sunlit roof triangles, SE cast shadows, and edges for a 3D box building', () => {
    // Simple 20x20x30m building wireframe (4 roof edges + 4 base edges)
    const verts = new Float32Array([
      // Base loop at z = 0
      0, 0, 0, 20, 0, 0,
      20, 0, 0, 20, 20, 0,
      20, 20, 0, 0, 20, 0,
      0, 20, 0, 0, 0, 0,
      // Roof loop at z = 30
      0, 0, 30, 20, 0, 30,
      20, 0, 30, 20, 20, 30,
      20, 20, 30, 0, 20, 30,
      0, 20, 30, 0, 0, 30,
    ]);

    const dataset: GtadbWireframeDataset = {
      objectCount: 1,
      segmentCount: 8,
      groups: [
        {
          colorHex: '#A0B8D0',
          vertices: verts,
          segmentCount: 8,
        },
      ],
    };

    const mesh = buildSolidBuildingsFromWireframes(dataset, 1.5);

    // 8 wireframe segments -> 16 edge vertices
    assert.equal(mesh.edgeVertexCount, 16);
    // 4 walls * 6 verts + 4 roof fan triangles * 3 verts = 36 solid vertices
    assert.ok(mesh.solidVertexCount >= 36, `Expected >= 36 solid verts, got ${mesh.solidVertexCount}`);
    // 4 roofline shadow quads * 6 verts = 24 shadow vertices
    assert.equal(mesh.shadowVertexCount, 24);

    // Verify roof vertices carry upward (0, 1, 0) surface normal
    let upwardNormalCount = 0;
    for (let i = 0; i < mesh.solidVertices.length; i += 9) {
      const ny = mesh.solidVertices[i + 4];
      if (ny > 0.99) upwardNormalCount++;
    }
    assert.ok(upwardNormalCount >= 12, 'Expected sunlit roof triangles with upward normals');
  });
});
