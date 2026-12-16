import type { GtadbWorldPoint, ResolvedLocation } from '../types/map.ts';
import { type ElevationGrid, sampleElevationMeters } from './gtadbGeo.ts';

export type ShipwreckVesselStyle =
  | 'galleon'
  | 'freighter'
  | 'clipper'
  | 'tug'
  | 'barge';

export interface ShipwreckSiteSpec {
  id: string;
  title: string;
  district: string;
  worldPoint: GtadbWorldPoint;
  headingRad: number;
  lengthMeters: number;
  beamMeters: number;
  depthMeters: number;
  vesselStyle: ShipwreckVesselStyle;
  depthHint: string;
  note: string;
  activities: string[];
}

/**
 * Canonical 8 shallow-reef & coastal channel shipwreck sites around Leonida.
 * Each sits strictly in shallow turquoise water outside land neighborhood polygons.
 */
export const LEONIDA_SHIPWRECK_SITES: readonly ShipwreckSiteSpec[] = [
  {
    id: 'cat-shipwreck-1',
    title: 'SS Vice Queen Wreck',
    district: 'Atlantic Outer Reef · Vice Beach',
    worldPoint: { x: 2690, y: 720 },
    headingRad: 0.42,
    lengthMeters: 172,
    beamMeters: 44,
    depthMeters: 7,
    vesselStyle: 'freighter',
    depthHint: 'Shallow Reef · 6.5 m Depth',
    note: 'Split 1970s coastal steamer resting upright on a luminous turquoise sandbar just east of Vice Beach.',
    activities: [
      'Free-dive the fractured midship cargo hold',
      'Spot reef fish schooling around the exposed iron ribs',
      'Recover Kenton’s brass manifest tube',
    ],
  },
  {
    id: 'cat-shipwreck-2',
    title: 'Mariana Spanish Galleon',
    district: 'Key Lento Shoals',
    worldPoint: { x: -2040, y: -6820 },
    headingRad: -0.55,
    lengthMeters: 158,
    beamMeters: 42,
    depthMeters: 6,
    vesselStyle: 'galleon',
    depthHint: 'Coral Flats · 6 m Depth',
    note: 'Sunken 17th-century treasure galleon settled across bright turquoise coral terraces south of Key Lento.',
    activities: [
      'Trace the scattered ballast stones and cannon ring',
      'Inspect the snapped mainmast spar on the reef shelf',
      'Chart wreck coordinates for Kenton’s salvage ledger',
    ],
  },
  {
    id: 'cat-shipwreck-3',
    title: 'Biscayne Clipper Hull',
    district: 'Biscayne Outer Shelf',
    worldPoint: { x: 1690, y: -1910 },
    headingRad: 0.94,
    lengthMeters: 152,
    beamMeters: 38,
    depthMeters: 5,
    vesselStyle: 'clipper',
    depthHint: 'Bay Drop-Off · 5 m Depth',
    note: 'Sleek wooden smuggling clipper fractured along the second turquoise shelf before the cobalt trench drop.',
    activities: [
      'Dive the tilted bow prow along the reef ledge',
      'Search submerged timber ribs for waterproof lockboxes',
      'Boat back toward Port Vice channel markers',
    ],
  },
  {
    id: 'cat-shipwreck-4',
    title: 'Gator Channel Dredger',
    district: 'Gator Keys Channel',
    worldPoint: { x: -4380, y: -5460 },
    headingRad: 0.18,
    lengthMeters: 148,
    beamMeters: 40,
    depthMeters: 6,
    vesselStyle: 'freighter',
    depthHint: 'Keys Channel · 6 m Depth',
    note: 'Storm-beached iron channel dredger partially buried in pale turquoise flats between the Gator Keys.',
    activities: [
      'Swim through the rusted gantry frame in clear water',
      'Survey sandbar scour lines around the stern',
      'Collect washed-in salvage relics',
    ],
  },
  {
    id: 'cat-shipwreck-5',
    title: 'Wild Hog Gulf Salvage Tug',
    district: 'Wild Hog Point Gulf Shoals',
    worldPoint: { x: -7800, y: 3400 },
    headingRad: 1.24,
    lengthMeters: 136,
    beamMeters: 38,
    depthMeters: 4,
    vesselStyle: 'tug',
    depthHint: 'Gulf Shoals · 4 m Depth',
    note: 'Capsized Gulf harbor tugboat resting in shallow jade-turquoise shoals outside Port Gellhorn.',
    activities: [
      'Inspect the tilted wheelhouse above the sandbar',
      'Scout smuggling crates spilled near the stern',
      'Anchor offshore to evade Kelly County patrol boats',
    ],
  },
  {
    id: 'cat-shipwreck-6',
    title: 'Ocean Beach Bay Smuggler',
    district: 'Ocean Beach South Bay Shelf',
    worldPoint: { x: 1350, y: -100 },
    headingRad: -0.84,
    lengthMeters: 132,
    beamMeters: 34,
    depthMeters: 6,
    vesselStyle: 'clipper',
    depthHint: 'Bay Shallows · 6 m Depth',
    note: 'Fast twin-hull runner scuttled on a shallow turquoise flat overlooking Port Vice and Ocean Beach South.',
    activities: [
      'Snorkel the 6-meter reef ridge visible from the surface',
      'Tag the wreck buoy for boat pickups',
      'Capture panoramic skyline views from the shallow sandbar',
    ],
  },
  {
    id: 'cat-shipwreck-7',
    title: 'Lake Leonida Cane Barge',
    district: 'Lake Leonida Inland Basin',
    worldPoint: { x: -1942, y: 4824 },
    headingRad: 0.64,
    lengthMeters: 144,
    beamMeters: 40,
    depthMeters: 6,
    vesselStyle: 'barge',
    depthHint: 'Inland Shallows · 6 m Depth',
    note: 'Flat-bottomed Ambrosia sugar barge sunk during a hurricane over the shallow basin of Lake Leonida.',
    activities: [
      'Dive the submerged steel cargo coaming',
      'Follow the debris trail toward the Allied refinery shore',
      'Check for submerged contraband drums',
    ],
  },
  {
    id: 'cat-shipwreck-8',
    title: 'Mangrove Rum Runner',
    district: 'Grassrivers Estuary Flat',
    worldPoint: { x: -5600, y: -4020 },
    headingRad: -0.36,
    lengthMeters: 128,
    beamMeters: 34,
    depthMeters: 6,
    vesselStyle: 'galleon',
    depthHint: 'Estuary Flat · 6 m Depth',
    note: 'Prohibition-era wooden schooner nestled on an ultra-shallow turquoise tidal flat off the Grassrivers.',
    activities: [
      'Wade or free-dive the 6-meter timber skeleton',
      'Spot the broken rudder buried in pale marl sand',
      'Launch an airboat run back into Grassrivers',
    ],
  },
];

export const SHIPWRECK_SITE_BY_ID: ReadonlyMap<string, ShipwreckSiteSpec> =
  new Map(LEONIDA_SHIPWRECK_SITES.map((s) => [s.id, s]));

export function getShipwreckSiteSpec(
  loc: Pick<ResolvedLocation, 'seed'>
): ShipwreckSiteSpec | null {
  if (loc.seed.subCategoryId !== 'shipwreck') return null;
  const direct = SHIPWRECK_SITE_BY_ID.get(loc.seed.id);
  if (direct) return direct;
  const match = LEONIDA_SHIPWRECK_SITES.find(
    (s) => s.title === loc.seed.gameLabel
  );
  return match ?? null;
}

export function formatShipwreckDepthSummary(spec: ShipwreckSiteSpec): string {
  const styleLabel =
    spec.vesselStyle === 'galleon'
      ? 'Timber Galleon'
      : spec.vesselStyle === 'freighter'
        ? 'Coastal Freighter'
        : spec.vesselStyle === 'clipper'
          ? 'Reef Clipper'
          : spec.vesselStyle === 'tug'
            ? 'Salvage Tug'
            : 'Steel Barge';
  return `Shallow Reef · ${spec.depthMeters} m depth · ${styleLabel}`;
}

export interface ShipwreckMeshBuildResult {
  /** Interleaved vertices: [x, y, z, r, g, b, a] (7 floats per vertex) */
  vertices: Float32Array;
  vertexCount: number;
}

type Rgba = [number, number, number, number];

function pushTri(
  out: number[],
  ax: number,
  ay: number,
  az: number,
  bx: number,
  by: number,
  bz: number,
  cx: number,
  cy: number,
  cz: number,
  color: Rgba
) {
  out.push(
    ax, ay, az, color[0], color[1], color[2], color[3],
    bx, by, bz, color[0], color[1], color[2], color[3],
    cx, cy, cz, color[0], color[1], color[2], color[3]
  );
}

function pushQuad2D(
  out: number[],
  p0: [number, number],
  p1: [number, number],
  p2: [number, number],
  p3: [number, number],
  yLift: number,
  color: Rgba
) {
  pushTri(
    out,
    p0[0], yLift, -p0[1],
    p1[0], yLift, -p1[1],
    p2[0], yLift, -p2[1],
    color
  );
  pushTri(
    out,
    p0[0], yLift, -p0[1],
    p2[0], yLift, -p2[1],
    p3[0], yLift, -p3[1],
    color
  );
}

function toWorld(
  cx: number,
  cy: number,
  heading: number,
  lx: number,
  ly: number
): [number, number] {
  const c = Math.cos(heading);
  const s = Math.sin(heading);
  return [cx + lx * c - ly * s, cy + lx * s + ly * c];
}

function pushPolygon2D(
  out: number[],
  pts: Array<[number, number]>,
  yLift: number,
  color: Rgba
) {
  if (pts.length < 3) return;
  let cx = 0;
  let cy = 0;
  for (const [px, py] of pts) {
    cx += px;
    cy += py;
  }
  cx /= pts.length;
  cy /= pts.length;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % pts.length];
    pushTri(
      out,
      cx, yLift, -cy,
      a[0], yLift, -a[1],
      b[0], yLift, -b[1],
      color
    );
  }
}

function pushEllipse2D(
  out: number[],
  cx: number,
  cy: number,
  heading: number,
  rx: number,
  ry: number,
  segments: number,
  yLift: number,
  color: Rgba
) {
  const pts: Array<[number, number]> = [];
  for (let i = 0; i < segments; i++) {
    const t = (i / segments) * Math.PI * 2;
    pts.push(toWorld(cx, cy, heading, Math.cos(t) * rx, Math.sin(t) * ry));
  }
  pushPolygon2D(out, pts, yLift, color);
}

function pushOrientedBar(
  out: number[],
  cx: number,
  cy: number,
  heading: number,
  lx0: number,
  ly0: number,
  lx1: number,
  ly1: number,
  halfThick: number,
  yLift: number,
  color: Rgba
) {
  const dx = lx1 - lx0;
  const dy = ly1 - ly0;
  const len = Math.hypot(dx, dy) || 1;
  const nx = (-dy / len) * halfThick;
  const ny = (dx / len) * halfThick;
  const p0 = toWorld(cx, cy, heading, lx0 + nx, ly0 + ny);
  const p1 = toWorld(cx, cy, heading, lx1 + nx, ly1 + ny);
  const p2 = toWorld(cx, cy, heading, lx1 - nx, ly1 - ny);
  const p3 = toWorld(cx, cy, heading, lx0 - nx, ly0 - ny);
  pushQuad2D(out, p0, p1, p2, p3, yLift, color);
}

/**
 * Generates graphic-novel illustrated sunken ship hulls, exposed ribs, snapped masts,
 * sandbar scour rings, and directional drop shadows in world meters for WebGL2 Pass 1.5.
 */
export function buildShipwreckIllustrationMeshes(
  sites: readonly ShipwreckSiteSpec[],
  elevationGrid: ElevationGrid | null,
  showRelief: boolean,
  elevScale: number,
  isDark: boolean,
  isComicStyle: boolean
): ShipwreckMeshBuildResult {
  const out: number[] = [];

  // Palette blends naturally beneath shallow turquoise water while staying crisp & graphic-novel inked
  const scourColor: Rgba = isDark
    ? [0.12, 0.56, 0.64, 0.24]
    : [0.46, 0.96, 0.90, 0.34];
  const innerReefColor: Rgba = isDark
    ? [0.07, 0.40, 0.52, 0.30]
    : [0.14, 0.80, 0.84, 0.36];
  const shadowColor: Rgba = isDark
    ? [0.02, 0.06, 0.18, 0.68]
    : [0.04, 0.18, 0.42, 0.46];
  const inkColor: Rgba = isDark
    ? [0.03, 0.08, 0.22, 0.94]
    : [0.05, 0.14, 0.32, isComicStyle ? 0.92 : 0.78];

  const hullWoodOuter: Rgba = isDark
    ? [0.17, 0.42, 0.48, 0.90]
    : [0.24, 0.58, 0.64, 0.90];
  const hullRustOuter: Rgba = isDark
    ? [0.19, 0.38, 0.47, 0.90]
    : [0.22, 0.50, 0.58, 0.90];
  const hullCavity: Rgba = isDark
    ? [0.05, 0.19, 0.32, 0.92]
    : [0.07, 0.32, 0.50, 0.92];
  const ribHighlight: Rgba = isDark
    ? [0.34, 0.74, 0.78, 0.88]
    : [0.56, 0.90, 0.86, 0.88];
  const sparColor: Rgba = isDark
    ? [0.28, 0.62, 0.68, 0.86]
    : [0.42, 0.78, 0.78, 0.88];

  for (let sIdx = 0; sIdx < sites.length; sIdx++) {
    const site = sites[sIdx];
    const cx = site.worldPoint.x;
    const cy = site.worldPoint.y;

    const rawElev =
      showRelief && elevationGrid
        ? sampleElevationMeters(elevationGrid, cx, cy) ?? 0
        : 0;
    // Clamp close to sea surface so submerged hulls sit flush over the water terrace without Z-fighting
    const baseY = Math.max(-2, Math.min(2, rawElev)) * elevScale + 1.15;

    const halfL = site.lengthMeters * 0.5;
    const halfB = site.beamMeters * 0.5;
    const h = site.headingRad;
    const isMetal =
      site.vesselStyle === 'freighter' ||
      site.vesselStyle === 'tug' ||
      site.vesselStyle === 'barge';
    const hullTone = isMetal ? hullRustOuter : hullWoodOuter;

    // 1. Shallow Turquoise Sandbar Scour & Reef Halo
    pushEllipse2D(
      out,
      cx,
      cy,
      h,
      halfL * 1.48,
      halfB * 2.25,
      16,
      baseY,
      scourColor
    );
    pushEllipse2D(
      out,
      cx + 4,
      cy - 4,
      h + 0.08,
      halfL * 1.16,
      halfB * 1.65,
      14,
      baseY + 0.05,
      innerReefColor
    );

    // 2. Broken Two-Piece Hull Geometry (bow forward + tilted stern split)
    const bowCenter = toWorld(cx, cy, h, halfL * 0.28, 1.5);
    const sternCenter = toWorld(cx, cy, h, -halfL * 0.34, -2.5);
    const bowHeading = h + 0.11;
    const sternHeading = h - 0.15;

    const bowLocal: Array<[number, number]> = [
      [halfL * 0.44, 0], // pointed prow
      [halfL * 0.16, halfB * 0.74],
      [-halfL * 0.24, halfB * 0.92],
      [-halfL * 0.32, halfB * 0.32],
      [-halfL * 0.22, -halfB * 0.28],
      [-halfL * 0.30, -halfB * 0.88],
      [halfL * 0.14, -halfB * 0.72],
    ];

    const sternLocal: Array<[number, number]> =
      site.vesselStyle === 'barge'
        ? [
            [halfL * 0.26, halfB * 0.88],
            [-halfL * 0.36, halfB * 0.84],
            [-halfL * 0.40, 0],
            [-halfL * 0.36, -halfB * 0.84],
            [halfL * 0.26, -halfB * 0.88],
            [halfL * 0.18, 0],
          ]
        : [
            [halfL * 0.24, halfB * 0.86],
            [-halfL * 0.30, halfB * 0.76],
            [-halfL * 0.42, halfB * 0.46],
            [-halfL * 0.42, -halfB * 0.46],
            [-halfL * 0.30, -halfB * 0.76],
            [halfL * 0.24, -halfB * 0.86],
            [halfL * 0.14, 0],
          ];

    // Drop Shadow (SE offset)
    const shDx = 7.5;
    const shDy = -7.5;
    pushPolygon2D(
      out,
      bowLocal.map(([lx, ly]) => {
        const p = toWorld(bowCenter[0] + shDx, bowCenter[1] + shDy, bowHeading, lx * 1.06, ly * 1.06);
        return p;
      }),
      baseY + 0.12,
      shadowColor
    );
    pushPolygon2D(
      out,
      sternLocal.map(([lx, ly]) => {
        const p = toWorld(sternCenter[0] + shDx, sternCenter[1] + shDy, sternHeading, lx * 1.06, ly * 1.06);
        return p;
      }),
      baseY + 0.12,
      shadowColor
    );

    // Graphic-Novel Dark Ink Perimeter
    const inkPad = 1.16;
    pushPolygon2D(
      out,
      bowLocal.map(([lx, ly]) =>
        toWorld(bowCenter[0], bowCenter[1], bowHeading, lx * inkPad, ly * inkPad)
      ),
      baseY + 0.22,
      inkColor
    );
    pushPolygon2D(
      out,
      sternLocal.map(([lx, ly]) =>
        toWorld(sternCenter[0], sternCenter[1], sternHeading, lx * inkPad, ly * inkPad)
      ),
      baseY + 0.22,
      inkColor
    );

    // Main Submerged Hull Plates
    pushPolygon2D(
      out,
      bowLocal.map(([lx, ly]) =>
        toWorld(bowCenter[0], bowCenter[1], bowHeading, lx, ly)
      ),
      baseY + 0.30,
      hullTone
    );
    pushPolygon2D(
      out,
      sternLocal.map(([lx, ly]) =>
        toWorld(sternCenter[0], sternCenter[1], sternHeading, lx, ly)
      ),
      baseY + 0.30,
      hullTone
    );

    // Recessed Darkened Cargo Hold Cavity
    pushPolygon2D(
      out,
      bowLocal.map(([lx, ly]) =>
        toWorld(bowCenter[0], bowCenter[1], bowHeading, lx * 0.62, ly * 0.58)
      ),
      baseY + 0.38,
      hullCavity
    );
    pushPolygon2D(
      out,
      sternLocal.map(([lx, ly]) =>
        toWorld(sternCenter[0], sternCenter[1], sternHeading, lx * 0.64, ly * 0.60)
      ),
      baseY + 0.38,
      hullCavity
    );

    // Exposed Transverse Timber / Steel Ribs + Central Keel Spine
    for (const rx of [-0.14, 0.0, 0.14]) {
      pushOrientedBar(
        out,
        bowCenter[0],
        bowCenter[1],
        bowHeading,
        halfL * rx,
        -halfB * 0.62,
        halfL * rx,
        halfB * 0.62,
        1.7,
        baseY + 0.45,
        ribHighlight
      );
    }
    for (const rx of [-0.22, -0.06, 0.08]) {
      pushOrientedBar(
        out,
        sternCenter[0],
        sternCenter[1],
        sternHeading,
        halfL * rx,
        -halfB * 0.64,
        halfL * rx,
        halfB * 0.64,
        1.7,
        baseY + 0.45,
        ribHighlight
      );
    }

    // Snapped Mast Spar & Cross-Yard resting across the reef beside the wreck
    pushOrientedBar(
      out,
      cx,
      cy,
      h,
      -halfL * 0.08,
      halfB * 0.15,
      halfL * 0.34,
      halfB * 1.38,
      2.3,
      baseY + 0.42,
      inkColor
    );
    pushOrientedBar(
      out,
      cx,
      cy,
      h,
      -halfL * 0.08,
      halfB * 0.15,
      halfL * 0.34,
      halfB * 1.38,
      1.35,
      baseY + 0.48,
      sparColor
    );
    pushOrientedBar(
      out,
      cx,
      cy,
      h,
      halfL * 0.14,
      halfB * 0.96,
      halfL * 0.32,
      halfB * 0.72,
      1.25,
      baseY + 0.48,
      sparColor
    );

    // Scattered Submerged Debris Planks / Cargo Crates
    const debrisOffsets: Array<[number, number, number, number]> = [
      [-halfL * 0.60, halfB * 0.95, 11, 4.2],
      [halfL * 0.56, -halfB * 0.85, 9, 3.8],
      [-halfL * 0.05, -halfB * 1.28, 12, 3.6],
    ];
    for (let d = 0; d < debrisOffsets.length; d++) {
      const [ox, oy, dLen, dHalf] = debrisOffsets[d];
      const [wx, wy] = toWorld(cx, cy, h, ox, oy);
      const dAng = h + (d - 1) * 0.72;
      pushOrientedBar(
        out,
        wx,
        wy,
        dAng,
        -dLen * 0.5,
        0,
        dLen * 0.5,
        0,
        dHalf + 0.9,
        baseY + 0.32,
        inkColor
      );
      pushOrientedBar(
        out,
        wx,
        wy,
        dAng,
        -dLen * 0.45,
        0,
        dLen * 0.45,
        0,
        dHalf,
        baseY + 0.40,
        ribHighlight
      );
    }
  }

  return {
    vertices: new Float32Array(out),
    vertexCount: out.length / 7,
  };
}

/**
 * Checks whether a world tap point hits an illustrated underwater shipwreck hull footprint.
 */
export function pickShipwreckAtWorldPoint(
  sites: readonly ShipwreckSiteSpec[],
  worldX: number,
  worldY: number,
  hitRadiusPaddingMeters = 55
): ShipwreckSiteSpec | null {
  let closest: ShipwreckSiteSpec | null = null;
  let bestDistSq = Infinity;

  for (const site of sites) {
    const dx = worldX - site.worldPoint.x;
    const dy = worldY - site.worldPoint.y;
    const hitR = Math.max(site.lengthMeters * 0.56, 75) + hitRadiusPaddingMeters;
    const dSq = dx * dx + dy * dy;
    if (dSq <= hitR * hitR && dSq < bestDistSq) {
      bestDistSq = dSq;
      closest = site;
    }
  }

  return closest;
}
