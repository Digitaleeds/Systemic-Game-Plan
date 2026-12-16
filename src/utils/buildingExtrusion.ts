import type { GtadbWireframeDataset } from '../types/map';

/**
 * Interleaved solid 3D building geometry ready for WebGL2 lit triangle rendering:
 * Each vertex has 9 floats: [x, y, z, nx, ny, nz, r, g, b]
 * where WebGL2 coordinates are (wx, elev * elevScale, -wy).
 */
export interface SolidBuildingMeshData {
  /** Solid shaded walls + rooftops: 9 floats/vertex [x,y,z, nx,ny,nz, r,g,b] */
  solidVertices: Float32Array;
  solidVertexCount: number;
  /** Crisp dark/bright architectural edge lines: 3 floats/vertex [x,y,z] */
  edgeVertices: Float32Array;
  edgeVertexCount: number;
  /** Grounded SE directional cast shadow triangles: 3 floats/vertex [x,y,z] */
  shadowVertices: Float32Array;
  shadowVertexCount: number;
}

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '').trim();
  if (clean.length !== 6) return [0.76, 0.80, 0.85];
  const n = parseInt(clean, 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}

function pushVertex(
  out: number[],
  x: number,
  y: number,
  z: number,
  nx: number,
  ny: number,
  nz: number,
  r: number,
  g: number,
  b: number
) {
  out.push(x, y, z, nx, ny, nz, r, g, b);
}

/**
 * Converts GTADB 3D wireframe line segments into solid shaded 3D extruded building
 * volumes (lit walls + sunlit rooftops + SE cast shadow polygons + architectural edges).
 *
 * Strategy:
 * 1. Analyze every segment in each wireframe group.
 * 2. Horizontal elevated segments (e.g. rooflines, upper floor plates, cornices) extrude
 *    cleanly downward to the building base elevation to form solid opaque facades with
 *    exact outward surface normals.
 * 3. Closed/chained elevated rooftop loops at similar height in each local spatial cell
 *    triangulate into solid sunlit flat roofs so towers & landmarks look solid from every
 *    angle including top-down and 45° oblique views.
 * 4. Elevated wall edges also cast solid SE shadow quads on the ground plane for crisp
 *    realistic architectural depth.
 */
export function buildSolidBuildingsFromWireframes(
  dataset: GtadbWireframeDataset,
  elevScale = 1.45
): SolidBuildingMeshData {
  const solid: number[] = [];
  const edges: number[] = [];
  const shadows: number[] = [];

  if (dataset.meshes && dataset.meshes.length > 0) {
    for (let mIdx = 0; mIdx < dataset.meshes.length; mIdx++) {
      const m = dataset.meshes[mIdx];
      const pos = m.positions;
      const idx = m.indices;
      if (pos.length < 9 || idx.length < 3) continue;

      // Subtle Miami / Vice City architectural palette variation per building
      const lbl = m.label.toLowerCase();
      const hash = ((mIdx * 2654435761) >>> 0) % 1000 / 1000;
      const isBeach = lbl.includes('ocean beach') || lbl.includes('washington beach');
      const baseR = isBeach ? 0.86 + hash * 0.10 : 0.68 + hash * 0.14;
      const baseG = isBeach ? 0.78 + hash * 0.10 : 0.72 + hash * 0.12;
      const baseB = isBeach ? 0.75 + hash * 0.10 : 0.79 + hash * 0.12;

      for (let t = 0; t + 2 < idx.length; t += 3) {
        const i0 = idx[t] * 3;
        const i1 = idx[t + 1] * 3;
        const i2 = idx[t + 2] * 3;
        if (i0 + 2 >= pos.length || i1 + 2 >= pos.length || i2 + 2 >= pos.length) {
          continue;
        }

        // Transform GTADB (wx, wy, wz) -> Three.js GL (wx, wz * elevScale, -wy)
        const ax = pos[i0];
        const ay = Math.max(-8, pos[i0 + 2]) * elevScale;
        const az = -pos[i0 + 1];

        const bx = pos[i1];
        const by = Math.max(-8, pos[i1 + 2]) * elevScale;
        const bz = -pos[i1 + 1];

        const cx = pos[i2];
        const cy = Math.max(-8, pos[i2 + 2]) * elevScale;
        const cz = -pos[i2 + 1];

        const ux = bx - ax;
        const uy = by - ay;
        const uz = bz - az;
        const vx = cx - ax;
        const vy = cy - ay;
        const vz = cz - az;

        let nx = uy * vz - uz * vy;
        let ny = uz * vx - ux * vz;
        let nz = ux * vy - uy * vx;
        const nLen = Math.hypot(nx, ny, nz);
        if (nLen < 1e-5) continue;
        nx /= nLen;
        ny /= nLen;
        nz /= nLen;

        // Brighter limestone/stucco rooftops when face normal points upward
        const roofFactor = Math.max(0, Math.abs(ny));
        const r = Math.min(0.98, baseR + roofFactor * 0.12);
        const g = Math.min(0.98, baseG + roofFactor * 0.11);
        const b = Math.min(0.98, baseB + roofFactor * 0.08);

        pushVertex(solid, ax, ay, az, nx, ny, nz, r, g, b);
        pushVertex(solid, bx, by, bz, nx, ny, nz, r, g, b);
        pushVertex(solid, cx, cy, cz, nx, ny, nz, r, g, b);

        // Emit crisp upper cornice/roofline architectural edges cleanly without wireframe clutter
        if (roofFactor > 0.65 || (ay > 18 && by > 18 && Math.abs(ay - by) < 1.2)) {
          edges.push(ax, ay, az, bx, by, bz);
        }
        if (roofFactor > 0.65) {
          edges.push(bx, by, bz, cx, cy, cz);
        }
      }
    }

    return {
      solidVertices: new Float32Array(solid),
      solidVertexCount: solid.length / 9,
      edgeVertices: new Float32Array(edges),
      edgeVertexCount: edges.length / 3,
      shadowVertices: new Float32Array(shadows),
      shadowVertexCount: 0,
    };
  }

  for (const group of dataset.groups) {
    const src = group.vertices;
    if (src.length < 6) continue;

    // Subtle realistic architectural facade palette derived from group hue (desaturated concrete/glass/limestone)
    const [rawR, rawG, rawB] = hexToRgb(group.colorHex);
    const lum = rawR * 0.3 + rawG * 0.55 + rawB * 0.15;
    const baseR = Math.min(0.95, 0.62 + lum * 0.24 + (rawR - lum) * 0.14);
    const baseG = Math.min(0.95, 0.65 + lum * 0.22 + (rawG - lum) * 0.12);
    const baseB = Math.min(0.97, 0.69 + lum * 0.20 + (rawB - lum) * 0.10);

    // Slightly warmer brighter roof tone for unmistakable top-down separation
    const roofR = Math.min(0.98, baseR * 1.12);
    const roofG = Math.min(0.98, baseG * 1.10);
    const roofB = Math.min(0.98, baseB * 1.06);

    // First pass: estimate ground/base elevation per 40m spatial bucket so buildings anchor cleanly
    const cellMinZ = new Map<string, number>();
    const cellMaxZ = new Map<string, number>();
    const cellRoofPts = new Map<
      string,
      Array<{ x: number; y: number; z: number }>
    >();

    for (let i = 0; i + 5 < src.length; i += 6) {
      const x1 = src[i];
      const y1 = src[i + 1];
      const z1 = src[i + 2] * elevScale;
      const x2 = src[i + 3];
      const y2 = src[i + 4];
      const z2 = src[i + 5] * elevScale;

      const cx = Math.floor((x1 + x2) * 0.5 / 44);
      const cy = Math.floor((y1 + y2) * 0.5 / 44);
      const key = `${cx}:${cy}`;

      const lo = Math.min(z1, z2);
      const hi = Math.max(z1, z2);
      const prevLo = cellMinZ.get(key);
      if (prevLo === undefined || lo < prevLo) cellMinZ.set(key, lo);
      const prevHi = cellMaxZ.get(key);
      if (prevHi === undefined || hi > prevHi) cellMaxZ.set(key, hi);
    }

    // Second pass: emit architectural edges, solid extruded wall facades & cast shadow quads
    for (let i = 0; i + 5 < src.length; i += 6) {
      const x1 = src[i];
      const y1 = src[i + 1];
      const z1 = src[i + 2] * elevScale;
      const x2 = src[i + 3];
      const y2 = src[i + 4];
      const z2 = src[i + 5] * elevScale;

      // Always keep crisp architectural edge line
      edges.push(x1, z1, -y1, x2, z2, -y2);

      const dx = x2 - x1;
      const dy = y2 - y1;
      const horizLen = Math.hypot(dx, dy);
      const dz = Math.abs(z2 - z1);

      // Skip near-vertical pillars for wall quad extrusion (they're already edges)
      if (horizLen < 1.2) continue;

      const cx = Math.floor((x1 + x2) * 0.5 / 44);
      const cy = Math.floor((y1 + y2) * 0.5 / 44);
      const key = `${cx}:${cy}`;
      const minZ = Math.max(0, (cellMinZ.get(key) ?? 0) - 0.5);
      const maxZ = cellMaxZ.get(key) ?? Math.max(z1, z2);
      const segTop = Math.max(z1, z2);

      // Only extrude segments that sit above the base to create solid building facades
      if (segTop - minZ > 2.2) {
        // Wall normal in WebGL2 space (X, Y=elev, Z=-wy)
        // Edge tangent T = (dx, 0, -dy), Up = (0, 1, 0) -> Normal = normalize(-dy, 0, -dx)
        const nx = -dy / horizLen;
        const nz = -dx / horizLen;

        const wz1 = -y1;
        const wz2 = -y2;
        const b1 = Math.min(minZ, z1 - 1.5);
        const b2 = Math.min(minZ, z2 - 1.5);

        // Two triangles forming solid vertical building wall quad
        pushVertex(solid, x1, b1, wz1, nx, 0, nz, baseR, baseG, baseB);
        pushVertex(solid, x2, b2, wz2, nx, 0, nz, baseR, baseG, baseB);
        pushVertex(solid, x2, z2, wz2, nx, 0, nz, baseR, baseG, baseB);

        pushVertex(solid, x1, b1, wz1, nx, 0, nz, baseR, baseG, baseB);
        pushVertex(solid, x2, z2, wz2, nx, 0, nz, baseR, baseG, baseB);
        pushVertex(solid, x1, z1, wz1, nx, 0, nz, baseR, baseG, baseB);

        // Collect upper-level roofline points for solid sunlit roof fill
        if (dz < 4.5 && segTop >= maxZ - Math.max(4.0, (maxZ - minZ) * 0.18)) {
          let pts = cellRoofPts.get(key);
          if (!pts) {
            pts = [];
            cellRoofPts.set(key, pts);
          }
          if (pts.length < 48) {
            pts.push({ x: x1, y: y1, z: z1 }, { x: x2, y: y2, z: z2 });
          }

          // Cast solid SE ground shadow quad from top roofline edge
          const sh1 = Math.max(0, z1 - minZ) * 0.44;
          const sh2 = Math.max(0, z2 - minZ) * 0.44;
          const sx1 = x1 + sh1 * 0.80;
          const sz1 = wz1 + sh1 * 0.66;
          const sx2 = x2 + sh2 * 0.80;
          const sz2 = wz2 + sh2 * 0.66;
          const groundY = minZ + 0.85;

          shadows.push(
            x1, groundY, wz1,
            x2, groundY, wz2,
            sx2, groundY, sz2,
            x1, groundY, wz1,
            sx2, groundY, sz2,
            sx1, groundY, sz1
          );
        }
      }
    }

    // Third pass: triangulate solid sunlit rooftops via angular convex/star fan around each roof centroid
    for (const pts of cellRoofPts.values()) {
      if (pts.length < 3) continue;
      // Deduplicate nearby vertices
      const unique: Array<{ x: number; y: number; z: number }> = [];
      for (const p of pts) {
        let dup = false;
        for (let k = 0; k < unique.length; k++) {
          if (
            Math.abs(unique[k].x - p.x) < 1.5 &&
            Math.abs(unique[k].y - p.y) < 1.5
          ) {
            dup = true;
            break;
          }
        }
        if (!dup) unique.push(p);
      }
      if (unique.length < 3) continue;

      let cx = 0;
      let cy = 0;
      let cz = 0;
      for (const p of unique) {
        cx += p.x;
        cy += p.y;
        cz += p.z;
      }
      cx /= unique.length;
      cy /= unique.length;
      cz /= unique.length;

      // Sort radially around centroid for clean non-self-intersecting roof fan
      unique.sort(
        (a, b) =>
          Math.atan2(a.y - cy, a.x - cx) - Math.atan2(b.y - cy, b.x - cx)
      );

      for (let k = 0; k < unique.length; k++) {
        const a = unique[k];
        const b = unique[(k + 1) % unique.length];
        // Guard against long accidental bridges across wide street gaps (> 75m)
        if (Math.hypot(b.x - a.x, b.y - a.y) > 75) continue;

        pushVertex(solid, cx, cz, -cy, 0, 1, 0, roofR, roofG, roofB);
        pushVertex(solid, a.x, a.z, -a.y, 0, 1, 0, roofR, roofG, roofB);
        pushVertex(solid, b.x, b.z, -b.y, 0, 1, 0, roofR, roofG, roofB);
      }
    }
  }

  return {
    solidVertices: new Float32Array(solid),
    solidVertexCount: Math.floor(solid.length / 9),
    edgeVertices: new Float32Array(edges),
    edgeVertexCount: Math.floor(edges.length / 3),
    shadowVertices: new Float32Array(shadows),
    shadowVertexCount: Math.floor(shadows.length / 3),
  };
}
