import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ChevronDown, Map as MapIcon } from 'lucide-react';
import type {
  CameraState,
  GtadbSection,
  GtadbTileStyle,
  GtadbWorldPoint,
  MapCalibrationConfig,
  MinimapCameraTelemetry,
  PopoutDockMode,
  ResolvedLocation,
  RouteProfile,
  RouteSummary,
  ThemeMode,
  WheelCorner,
} from '../types/map';
import { VICE_ROUTE_RIBBON_COLORS } from '../utils/roadNetworkGeometry';
import {
  findSectionAtPoint,
  getGtadbTileUrl,
  GTADB_DEFAULT_WORLD_CENTER,
  GTADB_REGION_JUMPS,
  GTADB_TILE_RANGES,
  GTADB_TILE_STYLE_OPTIONS,
  ILLUSTRATED_MAP_URL,
  ILLUSTRATED_MAP_WORLD_BOUNDS,
  tileWorldBounds,
} from '../utils/gtadbGeo';
import {
  inverseTransformWorldPoint,
  resolveLayerTransform,
  transformWorldPoint,
} from '../utils/mapRecalibration';
import {
  minimapNormToWorld,
  tileBoundsToMinimapCanvasRect,
  worldToMinimapNorm,
} from '../utils/minimapMath';

const MINIMAP_W = 168;
const MINIMAP_H = 184;

export type MinimapTelemetryListener = (t: MinimapCameraTelemetry) => void;

export interface MinimapTelemetryChannel {
  subscribe: (fn: MinimapTelemetryListener) => () => void;
  getLatest: () => MinimapCameraTelemetry | null;
}

interface GtadbMinimapProps {
  isOpen: boolean;
  onToggleOpen: () => void;
  allUiHidden: boolean;
  leftDrawerOpen: boolean;
  popoutDockMode: PopoutDockMode;
  popoutDrawerOpen?: boolean;
  wheelCorner: WheelCorner;
  theme: ThemeMode;
  tileStyle: GtadbTileStyle;
  camera: CameraState;
  telemetryChannel: MinimapTelemetryChannel;
  sections: GtadbSection[];
  selectedLocation: ResolvedLocation | null;
  routeProfile?: RouteProfile;
  routeSummary: RouteSummary | null;
  mapCalibration?: MapCalibrationConfig;
  onNavigateWorld: (world: GtadbWorldPoint) => void;
  compactSplitLayout?: boolean;
}

export const GtadbMinimap = React.memo(function GtadbMinimap({
  isOpen,
  onToggleOpen,
  allUiHidden,
  leftDrawerOpen,
  popoutDockMode,
  popoutDrawerOpen = false,
  wheelCorner,
  theme,
  tileStyle,
  camera,
  telemetryChannel,
  sections,
  selectedLocation,
  routeProfile = 'fastest',
  routeSummary,
  mapCalibration,
  onNavigateWorld,
  compactSplitLayout = false,
}: GtadbMinimapProps) {
  const baseCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const overlayCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const isDraggingRef = useRef(false);
  const [hoverLabel, setHoverLabel] = useState<string | null>(null);
  const [activeRegionLabel, setActiveRegionLabel] = useState<string>('Vice City');
  const [tileRenderTick, setTileRenderTick] = useState(0);

  const latestPropsRef = useRef({
    theme,
    tileStyle,
    selectedLocation,
    routeProfile,
    routeSummary,
    sections,
    camera,
    mapCalibration,
  });
  latestPropsRef.current = {
    theme,
    tileStyle,
    selectedLocation,
    routeProfile,
    routeSummary,
    sections,
    camera,
    mapCalibration,
  };

  // Load and paint the low-zoom GTADB island overview mosaic onto the base canvas
  useEffect(() => {
    if (!isOpen) return;
    let cancelled = false;

    const canvas = baseCanvasRef.current;
    if (!canvas) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = Math.round(MINIMAP_W * dpr);
    const h = Math.round(MINIMAP_H * dpr);
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }

    const styleMeta =
      GTADB_TILE_STYLE_OPTIONS.find((s) => s.id === tileStyle) ??
      GTADB_TILE_STYLE_OPTIONS[0];
    const isDark = theme === 'dark';
    const bgRgb = isDark ? styleMeta.darkOceanRgb : styleMeta.dayOceanRgb;

    let illustratedImg: HTMLImageElement | null = null;
    const loadedTiles: Array<{
      img: HTMLImageElement;
      z: number;
      x: number;
      y: number;
    }> = [];

    const paintBase = () => {
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.save();
      ctx.scale(dpr, dpr);
      ctx.fillStyle = `rgb(${bgRgb[0]}, ${bgRgb[1]}, ${bgRgb[2]})`;
      ctx.fillRect(0, 0, MINIMAP_W, MINIMAP_H);

      ctx.save();
      if (isDark) {
        ctx.filter =
          tileStyle === 'illustrated'
            ? 'brightness(0.56) contrast(1.16) saturate(0.84)'
            : 'brightness(0.68) contrast(1.18) saturate(0.84)';
      } else {
        ctx.filter =
          tileStyle === 'illustrated'
            ? 'contrast(1.04) saturate(1.06)'
            : 'contrast(1.06) saturate(1.12)';
      }
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';

      if (tileStyle === 'illustrated') {
        if (illustratedImg && illustratedImg.naturalWidth > 0) {
          const rect = tileBoundsToMinimapCanvasRect(
            {
              west: ILLUSTRATED_MAP_WORLD_BOUNDS.west,
              east: ILLUSTRATED_MAP_WORLD_BOUNDS.east,
              north: ILLUSTRATED_MAP_WORLD_BOUNDS.north,
              south: ILLUSTRATED_MAP_WORLD_BOUNDS.south,
            },
            MINIMAP_W,
            MINIMAP_H
          );
          ctx.drawImage(illustratedImg, rect.x, rect.y, rect.w, rect.h);
        }
      } else {
        // Draw z=0 first as complete backdrop, then z=1 on top for razor-sharp island coastline
        const sorted = [...loadedTiles].sort((a, b) => a.z - b.z);
        for (const tile of sorted) {
          const bounds = tileWorldBounds(tile.z, tile.x, tile.y);
          const rect = tileBoundsToMinimapCanvasRect(bounds, MINIMAP_W, MINIMAP_H);
          ctx.drawImage(
            tile.img,
            rect.x,
            rect.y,
            rect.w + 0.6,
            rect.h + 0.6
          );
        }
      }
      ctx.restore();

      // Subtle region guide markers (minimal micro-dots for spatial grounding)
      ctx.fillStyle = isDark
        ? 'rgba(226, 232, 240, 0.34)'
        : 'rgba(15, 23, 42, 0.28)';
      for (const jump of GTADB_REGION_JUMPS) {
        const pt = worldToMinimapNorm(jump.worldCenter);
        if (pt.u < 0 || pt.u > 1 || pt.v < 0 || pt.v > 1) continue;
        ctx.beginPath();
        ctx.arc(pt.u * MINIMAP_W, pt.v * MINIMAP_H, 1.5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    };

    paintBase();

    if (tileStyle === 'illustrated') {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.decoding = 'async';
      img.onload = () => {
        if (cancelled || img.naturalWidth === 0) return;
        illustratedImg = img;
        paintBase();
        setTileRenderTick((t) => t + 1);
      };
      img.src = ILLUSTRATED_MAP_URL;
      return () => {
        cancelled = true;
      };
    }

    const rangeZ0 = GTADB_TILE_RANGES[tileStyle]?.[0];
    const rangeZ1 = GTADB_TILE_RANGES[tileStyle]?.[1];
    const requests: Array<{ z: number; x: number; y: number }> = [];
    if (rangeZ0) {
      const [[x0, y0], [x1, y1]] = rangeZ0;
      for (let ty = y0; ty <= y1; ty++) {
        for (let tx = x0; tx <= x1; tx++) {
          requests.push({ z: 0, x: tx, y: ty });
        }
      }
    }
    if (rangeZ1) {
      const [[x0, y0], [x1, y1]] = rangeZ1;
      for (let ty = y0; ty <= y1; ty++) {
        for (let tx = x0; tx <= x1; tx++) {
          // Only fetch z=1 tiles overlapping our tight Leonida island bounding box
          const b = tileWorldBounds(1, tx, ty);
          const rect = tileBoundsToMinimapCanvasRect(b, MINIMAP_W, MINIMAP_H);
          if (
            rect.x + rect.w < 0 ||
            rect.x > MINIMAP_W ||
            rect.y + rect.h < 0 ||
            rect.y > MINIMAP_H
          ) {
            continue;
          }
          requests.push({ z: 1, x: tx, y: ty });
        }
      }
    }

    for (const req of requests) {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.decoding = 'async';
      img.onload = () => {
        if (cancelled || img.naturalWidth === 0) return;
        loadedTiles.push({ img, z: req.z, x: req.x, y: req.y });
        paintBase();
        setTileRenderTick((t) => t + 1);
      };
      img.src = getGtadbTileUrl(tileStyle, req.z, req.x, req.y);
    }

    return () => {
      cancelled = true;
    };
  }, [isOpen, tileStyle, theme]);

  // Draw live camera viewport quad, directional heading arrow, route path & selected POI
  const drawOverlay = useCallback((telemetry: MinimapCameraTelemetry | null) => {
    const canvas = overlayCanvasRef.current;
    if (!canvas) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = Math.round(MINIMAP_W * dpr);
    const h = Math.round(MINIMAP_H * dpr);
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const {
      theme: curTheme,
      tileStyle: curStyle,
      selectedLocation: curSel,
      routeProfile: curProfile,
      routeSummary: curRoute,
      camera: curCam,
      sections: curSections,
      mapCalibration: curCal,
    } = latestPropsRef.current;
    const isDark = curTheme === 'dark';
    const minimapTransform = resolveLayerTransform(curCal, curStyle, 'minimap');
    const roadsTransform = resolveLayerTransform(curCal, curStyle, 'roads');
    const districtsTransform = resolveLayerTransform(
      curCal,
      curStyle,
      'districts'
    );
    const toMinimapOverlayNorm = (worldPt: GtadbWorldPoint) =>
      worldToMinimapNorm(inverseTransformWorldPoint(worldPt, minimapTransform));

    ctx.save();
    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, MINIMAP_W, MINIMAP_H);

    // 1. Active multi-stop route polyline (aligned with roads & minimap calibration)
    if (curRoute?.worldPath && curRoute.worldPath.length >= 2) {
      ctx.beginPath();
      const step = Math.max(1, Math.floor(curRoute.worldPath.length / 240));
      for (let i = 0; i < curRoute.worldPath.length; i += step) {
        const [wx, wy] = curRoute.worldPath[i];
        const calRoutePt = transformWorldPoint({ x: wx, y: wy }, roadsTransform);
        const p = toMinimapOverlayNorm(calRoutePt);
        const px = p.u * MINIMAP_W;
        const py = p.v * MINIMAP_H;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      const last = curRoute.worldPath[curRoute.worldPath.length - 1];
      const lp = toMinimapOverlayNorm(
        transformWorldPoint({ x: last[0], y: last[1] }, roadsTransform)
      );
      ctx.lineTo(lp.u * MINIMAP_W, lp.v * MINIMAP_H);
      const routePal = isDark
        ? VICE_ROUTE_RIBBON_COLORS.dark
        : VICE_ROUTE_RIBBON_COLORS.light;
      ctx.strokeStyle = routePal.casingHex;
      ctx.lineWidth = 3.4;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.stroke();

      ctx.strokeStyle =
        curProfile === 'scenic' ? routePal.scenicHex : routePal.fastestHex;
      ctx.lineWidth = 1.85;
      ctx.stroke();
    }

    // 2. Selected POI indicator dot
    if (curSel?.worldPoint) {
      const sp = toMinimapOverlayNorm(curSel.worldPoint);
      const sx = sp.u * MINIMAP_W;
      const sy = sp.v * MINIMAP_H;
      if (sx >= -6 && sx <= MINIMAP_W + 6 && sy >= -6 && sy <= MINIMAP_H + 6) {
        ctx.beginPath();
        ctx.arc(sx, sy, 4.2, 0, Math.PI * 2);
        ctx.fillStyle = '#F59E0B';
        ctx.fill();
        ctx.lineWidth = 1.6;
        ctx.strokeStyle = isDark ? '#0B121D' : '#FFFFFF';
        ctx.stroke();
      }
    }

    // 3. Live Main Camera Viewport Quadrilateral (2D rectangle or 3D perspective trapezoid)
    const centerWorld =
      telemetry?.centerWorld ?? curCam.worldCenter ?? GTADB_DEFAULT_WORLD_CENTER;
    const headingDeg = telemetry?.headingDeg ?? curCam.heading ?? 0;

    if (telemetry && telemetry.viewportQuad.length >= 4) {
      ctx.beginPath();
      for (let i = 0; i < telemetry.viewportQuad.length; i++) {
        const pt = toMinimapOverlayNorm(telemetry.viewportQuad[i]);
        const px = pt.u * MINIMAP_W;
        const py = pt.v * MINIMAP_H;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fillStyle = isDark
        ? 'rgba(244, 114, 182, 0.18)'
        : 'rgba(190, 24, 93, 0.15)';
      ctx.fill();

      ctx.strokeStyle = isDark ? '#1B0928' : '#FFFFFF';
      ctx.lineWidth = 3;
      ctx.lineJoin = 'round';
      ctx.stroke();

      ctx.strokeStyle = isDark ? '#F472B6' : '#BE185D';
      ctx.lineWidth = 1.65;
      ctx.stroke();
    }

    // 4. Camera Center Anchor + Directional Heading Arrow
    const cp = toMinimapOverlayNorm(centerWorld);
    const cx = Math.max(6, Math.min(MINIMAP_W - 6, cp.u * MINIMAP_W));
    const cy = Math.max(6, Math.min(MINIMAP_H - 6, cp.v * MINIMAP_H));
    const rad = (headingDeg * Math.PI) / 180;

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(rad);

    // Directional sight cone chevron
    ctx.beginPath();
    ctx.moveTo(0, -10.5);
    ctx.lineTo(5.2, -3.0);
    ctx.lineTo(0, -5.2);
    ctx.lineTo(-5.2, -3.0);
    ctx.closePath();
    ctx.fillStyle = isDark ? '#F472B6' : '#BE185D';
    ctx.fill();
    ctx.strokeStyle = isDark ? '#1B0928' : '#FFFFFF';
    ctx.lineWidth = 1.1;
    ctx.stroke();

    // Center pinpoint dot
    ctx.beginPath();
    ctx.arc(0, 0, 3.3, 0, Math.PI * 2);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();
    ctx.strokeStyle = isDark ? '#BE185D' : '#3B0F4C';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.restore();

    ctx.restore();

    // Update compact district readout throttled via calibrated section hit
    if (curSections.length > 0 && !isDraggingRef.current) {
      const rawQuery = inverseTransformWorldPoint(
        centerWorld,
        districtsTransform
      );
      const sec = findSectionAtPoint(curSections, rawQuery.x, rawQuery.y);
      if (sec?.name) {
        setActiveRegionLabel((prev) => (prev === sec.name ? prev : sec.name));
      }
    }
  }, []);

  // Subscribe to zero-rerender 60 FPS camera telemetry updates
  useEffect(() => {
    if (!isOpen) return;
    let rafId = 0;
    let pending: MinimapCameraTelemetry | null = telemetryChannel.getLatest();

    const flush = () => {
      rafId = 0;
      drawOverlay(pending);
    };

    drawOverlay(pending);

    const unsubscribe = telemetryChannel.subscribe((next) => {
      pending = next;
      if (!rafId) {
        rafId = window.requestAnimationFrame(flush);
      }
    });

    return () => {
      unsubscribe();
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [
    isOpen,
    telemetryChannel,
    drawOverlay,
    theme,
    selectedLocation,
    routeProfile,
    routeSummary,
    tileRenderTick,
    mapCalibration,
    tileStyle,
  ]);

  const pointerToWorld = useCallback(
    (clientX: number, clientY: number): GtadbWorldPoint | null => {
      const el = overlayCanvasRef.current;
      if (!el) return null;
      const rect = el.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return null;
      const u = (clientX - rect.left) / rect.width;
      const v = (clientY - rect.top) / rect.height;
      const rawWorld = minimapNormToWorld(u, v);
      const minimapTransform = resolveLayerTransform(
        latestPropsRef.current.mapCalibration,
        latestPropsRef.current.tileStyle,
        'minimap'
      );
      return transformWorldPoint(rawWorld, minimapTransform);
    },
    []
  );

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    isDraggingRef.current = true;
    const world = pointerToWorld(e.clientX, e.clientY);
    if (world) {
      const sec = findSectionAtPoint(sections, world.x, world.y);
      setHoverLabel(sec?.name ?? null);
      onNavigateWorld(world);
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    e.stopPropagation();
    const world = pointerToWorld(e.clientX, e.clientY);
    if (!world) return;
    const sec = findSectionAtPoint(sections, world.x, world.y);
    setHoverLabel(sec?.name ?? null);
    if (isDraggingRef.current) {
      onNavigateWorld(world);
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    e.stopPropagation();
    isDraggingRef.current = false;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
  };

  if (allUiHidden) {
    return null;
  }

  const bottomPosClass =
    popoutDockMode === 'corner-radial' && wheelCorner === 'bottom-left'
      ? 'bottom-[88px]'
      : popoutDockMode === 'bottom-drawer'
        ? popoutDrawerOpen || compactSplitLayout
          ? 'bottom-16'
          : 'bottom-16 md:bottom-4'
        : 'bottom-4';
  const drawerOffsetClass = leftDrawerOpen
    ? 'lg:translate-x-[352px]'
    : 'translate-x-0';

  if (!isOpen) {
    return (
      <div
        className={`absolute left-4 ${bottomPosClass} z-20 transition-[transform,bottom] duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] motion-reduce:transition-none ${drawerOffsetClass}`}
      >
        <button
          type="button"
          data-testid="minimap-expand-btn"
          onClick={onToggleOpen}
          aria-label="Show Leonida minimap (M)"
          title="Show minimap (M)"
          className="vice-dock-tab min-h-10 px-3.5 py-2 rounded-full inline-flex items-center gap-1.5 text-xs font-semibold whitespace-nowrap cursor-pointer transition-[transform,background-color,box-shadow] duration-150 hover:scale-[1.03] active:scale-[0.98] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#EC4899]"
        >
          <MapIcon
            className="w-3.5 h-3.5 text-[#BE185D] dark:text-[#F472B6] shrink-0"
            aria-hidden="true"
          />
          <span>Minimap</span>
        </button>
      </div>
    );
  }

  return (
    <section
      aria-label="Leonida interactive minimap"
      data-testid="leonida-minimap"
      className={`absolute left-4 ${bottomPosClass} z-20 w-[178px] rounded-2xl overflow-hidden vice-glass-panel transition-[transform,bottom] duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] motion-reduce:transition-none select-none ${drawerOffsetClass}`}
    >
      {/* Compact Header Bar */}
      <div className="px-2.5 py-1.5 flex items-center justify-between gap-1.5 vice-panel-header">
        <span
          data-testid="minimap-region-label"
          className="text-[11px] font-semibold text-[#3B0F4C] dark:text-[#FDF4FF] truncate"
        >
          {hoverLabel ?? activeRegionLabel}
        </span>
        <button
          type="button"
          data-testid="minimap-collapse-btn"
          onClick={onToggleOpen}
          aria-label="Collapse minimap (M)"
          title="Hide minimap (M)"
          className="min-w-6 min-h-6 flex items-center justify-center rounded-md text-[#7E22CE] dark:text-[#F9A8D4] hover:text-[#3B0F4C] dark:hover:text-white hover:bg-[#BE185D]/10 dark:hover:bg-[#F472B6]/18 cursor-pointer shrink-0 transition-colors"
        >
          <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
        </button>
      </div>

      {/* Interactive Dual-Canvas Map Frame */}
      <div
        className="relative mx-auto my-1.5 rounded-xl overflow-hidden border border-[#A21CAF]/18 dark:border-[#F472B6]/24"
        style={{ width: `${MINIMAP_W}px`, height: `${MINIMAP_H}px` }}
      >
        <canvas
          ref={baseCanvasRef}
          aria-hidden="true"
          className="absolute inset-0 w-full h-full block pointer-events-none"
        />
        <canvas
          ref={overlayCanvasRef}
          data-testid="minimap-interactive-canvas"
          role="application"
          aria-label="Click or drag minimap to pan main Leonida map"
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          onPointerLeave={() => {
            if (!isDraggingRef.current) setHoverLabel(null);
          }}
          className="absolute inset-0 w-full h-full block cursor-crosshair touch-none"
        />

        {/* Subtle North Compass Indicator */}
        <span
          aria-hidden="true"
          className="pointer-events-none absolute top-1.5 right-1.5 px-1.5 py-0.5 rounded bg-[#240C34]/85 border border-[#F472B6]/35 text-[9px] font-bold tracking-wider text-[#FDF4FF] leading-none"
        >
          N
        </span>
      </div>
    </section>
  );
});
