import React from 'react';
import { Check, X, ZoomIn } from 'lucide-react';
import type { ResolvedLocation, ThemeMode } from '../types/map';
import type { HexClusterLayout, HexClusterTileSlot } from '../utils/poiClustering';
import {
  CoinGlyphSvg,
  resolvePoiCoinIcon,
  shadeHexColor,
} from './Minimal3DPoiPin';

export interface HexClusterTileItem {
  loc: ResolvedLocation;
  slot: HexClusterTileSlot;
  accent: string;
  isSelected: boolean;
  isHighlighted: boolean;
  isDiscovered: boolean;
}

interface HexClusterHoneycombProps {
  clusterId: string;
  areaLabel: string;
  totalCount: number;
  layout: HexClusterLayout;
  tiles: HexClusterTileItem[];
  theme: ThemeMode;
  hoveredId: string | null;
  onHoverChange: (id: string | null) => void;
  onSelectLocation: (loc: ResolvedLocation) => void;
  onClose: () => void;
  onZoomIn: () => void;
}

const HEX_POINTS = '25.8,1.7 74.2,1.7 98.3,43.3 74.2,84.9 25.8,84.9 1.7,43.3';

export const HexClusterHoneycomb = React.memo(function HexClusterHoneycomb({
  clusterId,
  areaLabel,
  totalCount,
  layout,
  tiles,
  theme,
  hoveredId,
  onHoverChange,
  onSelectLocation,
  onClose,
  onZoomIn,
}: HexClusterHoneycombProps) {
  const isDark = theme === 'dark';
  const {
    anchorX,
    anchorY,
    originX,
    originY,
    tetherDistance,
    hexWidth,
    hexHeight,
    centerHexWidth,
    centerHexHeight,
    dockX,
    dockY,
    overflowSlot,
  } = layout;
  const remainingCount = Math.max(0, totalCount - tiles.length);
  const compactTile = layout.hexRadius <= 43;

  return (
    <div
      key={clusterId}
      data-testid="hex-cluster-honeycomb"
      className="pointer-events-none absolute inset-0 z-[34]"
    >
      {/* Subtle ground anchor tether (when clamped away from screen edges) & interlocking hive seams */}
      <svg
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 w-full h-full"
      >
        {tetherDistance > 16 && (
          <g>
            <line
              x1={Math.round(originX)}
              y1={Math.round(originY)}
              x2={Math.round(anchorX)}
              y2={Math.round(anchorY)}
              stroke={isDark ? '#F472B6' : '#BE185D'}
              strokeOpacity="0.65"
              strokeWidth="1.5"
              strokeDasharray="4 4"
              strokeLinecap="round"
            />
            <circle
              cx={Math.round(originX)}
              cy={Math.round(originY)}
              r="5"
              fill={isDark ? '#EC4899' : '#BE185D'}
              stroke="#FFFFFF"
              strokeWidth="1.6"
            />
          </g>
        )}

        {/* Luminous honeycomb seam bridges tying Ring 1 & Ring 2 back to the center hub */}
        {tiles.map((tile) => {
          const isTileHovered = hoveredId === tile.loc.seed.id;
          return (
            <line
              key={`hex-seam-${tile.loc.seed.id}`}
              x1={Math.round(anchorX)}
              y1={Math.round(anchorY)}
              x2={Math.round(tile.slot.x)}
              y2={Math.round(tile.slot.y)}
              stroke={isTileHovered ? tile.accent : isDark ? '#F472B6' : '#A21CAF'}
              strokeOpacity={isTileHovered ? '0.82' : '0.26'}
              strokeWidth={isTileHovered ? '2.4' : '1.4'}
              strokeLinecap="round"
            />
          );
        })}
      </svg>

      {/* Compact Center Close Hexagon Hub at axial (0, 0) */}
      <div
        style={{
          transform: `translate3d(${Math.round(anchorX)}px, ${Math.round(anchorY)}px, 0) translate(-50%, -50%)`,
          width: `${Math.round(centerHexWidth)}px`,
          height: `${Math.round(centerHexHeight)}px`,
          zIndex: 42,
        }}
        className="pointer-events-none absolute left-0 top-0 vice-hex-drop-shadow"
      >
        <div className="w-full h-full vice-hex-hub-spring">
          <button
            type="button"
            data-testid="radial-fan-close"
            onClick={(ev) => {
              ev.stopPropagation();
              onClose();
            }}
            aria-label={`Collapse ${areaLabel} cluster (${totalCount} places)`}
            title={`Close ${areaLabel} (${totalCount} places)`}
            className="pointer-events-auto relative w-full h-full vice-hex-clip vice-hex-hub-glass flex items-center justify-center text-white cursor-pointer transition-transform duration-150 hover:scale-[1.08] active:scale-95 focus:outline-none focus-visible:ring-2 focus-visible:ring-white"
          >
            <svg
              viewBox="0 0 100 86.6"
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 w-full h-full"
            >
              <polygon
                points={HEX_POINTS}
                fill="none"
                stroke="rgba(255,255,255,0.78)"
                strokeWidth="3.2"
                strokeLinejoin="round"
              />
            </svg>
            <X className="w-4 h-4 shrink-0 stroke-[2.4]" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Conjoined Frosted Vice Glass POI Hexagon Tiles */}
      {tiles.map((tile) => {
        const isHovered = hoveredId === tile.loc.seed.id;
        const isPulsing = Boolean(tile.isHighlighted || tile.isSelected);
        const coinKind = resolvePoiCoinIcon(
          tile.loc.seed.layerId,
          tile.loc.seed.gameLabel,
          tile.loc.seed.subCategoryId,
          tile.loc.seed.poiGroupId
        );
        const glyphStroke = isDark
          ? '#FDF4FF'
          : shadeHexColor(tile.accent, -0.32);

        return (
          <div
            key={`hex-poi-${tile.loc.seed.id}`}
            style={{
              transform: `translate3d(${Math.round(tile.slot.x)}px, ${Math.round(tile.slot.y)}px, 0) translate(-50%, -50%)`,
              width: `${Math.round(hexWidth)}px`,
              height: `${Math.round(hexHeight)}px`,
              zIndex: tile.isHighlighted ? 55 : isHovered ? 52 : 38 + tile.slot.ring,
            }}
            className="pointer-events-none absolute left-0 top-0 vice-hex-drop-shadow"
          >
            <div
              className="w-full h-full vice-hex-spring"
              style={
                {
                  '--hex-from-x': `${Math.round(-tile.slot.dx * 0.52)}px`,
                  '--hex-from-y': `${Math.round(-tile.slot.dy * 0.52)}px`,
                  animationDelay: `${tile.slot.delayMs}ms`,
                } as React.CSSProperties
              }
            >
              <button
                type="button"
                data-testid={`radial-fan-pin-${tile.loc.seed.id}`}
                data-hex-ring={tile.slot.ring}
                data-pulsing={isPulsing ? 'true' : 'false'}
                onClick={(ev) => {
                  ev.stopPropagation();
                  onSelectLocation(tile.loc);
                }}
                onPointerEnter={() => onHoverChange(tile.loc.seed.id)}
                onPointerLeave={() =>
                  onHoverChange(hoveredId === tile.loc.seed.id ? null : hoveredId)
                }
                aria-label={`${tile.loc.seed.gameLabel} (${tile.loc.seed.gameDistrict})`}
                className={`pointer-events-auto relative w-full h-full vice-hex-clip vice-hex-tile-glass flex flex-col items-center justify-center ${
                  compactTile ? 'gap-0.5 px-2.5 py-1' : 'gap-1 px-3 py-1.5'
                } cursor-pointer transition-transform duration-200 ease-[cubic-bezier(0.34,1.52,0.64,1)] active:scale-95 focus:outline-none ${
                  isHovered || isPulsing
                    ? 'scale-[1.09] brightness-[1.06]'
                    : 'hover:scale-[1.09]'
                }`}
              >
                {/* Crisp Category-Accented Hexagonal Rim & Glass Sheen */}
                <svg
                  viewBox="0 0 100 86.6"
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 w-full h-full"
                >
                  <polygon
                    points={HEX_POINTS}
                    fill={
                      isHovered || isPulsing
                        ? tile.accent
                        : 'transparent'
                    }
                    fillOpacity={isHovered || isPulsing ? (isDark ? '0.16' : '0.12') : '0'}
                    stroke={tile.accent}
                    strokeOpacity={isHovered || isPulsing ? '1' : isDark ? '0.84' : '0.78'}
                    strokeWidth={isHovered || isPulsing ? '3.4' : '2.2'}
                    strokeLinejoin="round"
                  />
                  <line
                    x1="28"
                    y1="3.4"
                    x2="72"
                    y2="3.4"
                    stroke="#FFFFFF"
                    strokeOpacity={isDark ? '0.28' : '0.78'}
                    strokeWidth="1.4"
                    strokeLinecap="round"
                  />
                </svg>

                {/* Category Icon Coin Emblem */}
                <span
                  className={`relative shrink-0 rounded-full flex items-center justify-center ${
                    compactTile ? 'w-5 h-5' : 'w-6 h-6'
                  }`}
                  style={{
                    backgroundColor: isDark
                      ? `${tile.accent}30`
                      : `${tile.accent}24`,
                    border: `1.5px solid ${tile.accent}`,
                  }}
                >
                  <svg
                    viewBox="21 19 22 20"
                    className={compactTile ? 'w-3.5 h-3.5' : 'w-4 h-4'}
                    aria-hidden="true"
                  >
                    <CoinGlyphSvg kind={coinKind} strokeColor={glyphStroke} />
                  </svg>
                  {tile.isDiscovered && (
                    <span
                      aria-hidden="true"
                      className="absolute -right-1 -bottom-1 w-3 h-3 rounded-full bg-emerald-500 text-white flex items-center justify-center ring-1 ring-white dark:ring-[#1E0C2E]"
                    >
                      <Check className="w-2 h-2 stroke-[3]" />
                    </span>
                  )}
                </span>

                {/* Crisp Two-Line Place Name */}
                <span
                  className={`${
                    compactTile
                      ? 'text-[9px] leading-[1.12]'
                      : 'text-[10.5px] leading-[1.16]'
                  } font-semibold text-[#3B0F4C] dark:text-[#FDF4FF] text-center line-clamp-2 max-w-full [text-wrap:balance] select-none`}
                >
                  {tile.loc.seed.gameLabel}
                </span>
              </button>
            </div>
          </div>
        );
      })}

      {/* Optional Conjoined Zoom-In Hex when Cluster Overflow Exists */}
      {overflowSlot && remainingCount > 0 && (
        <div
          style={{
            transform: `translate3d(${Math.round(overflowSlot.x)}px, ${Math.round(overflowSlot.y)}px, 0) translate(-50%, -50%)`,
            width: `${Math.round(hexWidth)}px`,
            height: `${Math.round(hexHeight)}px`,
            zIndex: 41,
          }}
          className="pointer-events-none absolute left-0 top-0 vice-hex-drop-shadow"
        >
          <div
            className="w-full h-full vice-hex-spring"
            style={
              {
                '--hex-from-x': `${Math.round(-overflowSlot.dx * 0.52)}px`,
                '--hex-from-y': `${Math.round(-overflowSlot.dy * 0.52)}px`,
                animationDelay: `${overflowSlot.delayMs}ms`,
              } as React.CSSProperties
            }
          >
            <button
              type="button"
              data-testid="hex-cluster-zoom-more"
              onClick={(ev) => {
                ev.stopPropagation();
                onZoomIn();
              }}
              aria-label={`Zoom in to see ${remainingCount} more places in ${areaLabel}`}
              className="pointer-events-auto relative w-full h-full vice-hex-clip vice-hex-tile-glass flex flex-col items-center justify-center gap-0.5 px-2.5 cursor-pointer transition-transform duration-150 hover:scale-[1.07] active:scale-95 focus:outline-none"
            >
              <svg
                viewBox="0 0 100 86.6"
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 w-full h-full"
              >
                <polygon
                  points={HEX_POINTS}
                  fill={isDark ? '#EC4899' : '#BE185D'}
                  fillOpacity="0.14"
                  stroke={isDark ? '#F472B6' : '#BE185D'}
                  strokeWidth="2.4"
                  strokeDasharray="6 3"
                  strokeLinejoin="round"
                />
              </svg>
              <ZoomIn
                className="w-4 h-4 text-[#BE185D] dark:text-[#F472B6] shrink-0"
                aria-hidden="true"
              />
              <span className="text-[10.5px] leading-tight font-bold text-[#9D174D] dark:text-[#FBCFE8] font-mono-tabular">
                +{remainingCount} more
              </span>
              <span className="text-[9px] leading-none font-medium text-[#6B21A8]/85 dark:text-[#E9D5FF]/85">
                Zoom in
              </span>
            </button>
          </div>
        </div>
      )}
      {/* Compact Count Dock Positioned Snug Directly Underneath the Popped-Out Cluster */}
      <div
        style={{
          transform: `translate3d(${Math.round(dockX)}px, ${Math.round(dockY)}px, 0) translate(-50%, 0)`,
          zIndex: 46,
        }}
        className="pointer-events-none absolute left-0 top-0 max-w-[calc(100vw-1.5rem)]"
      >
        <div
          data-testid="isolated-cluster-banner"
          style={{ animationDelay: '90ms', transformOrigin: 'top center' }}
          className="pointer-events-auto vice-popover-pop-down flex items-center gap-2.5 px-3 py-1.5 rounded-full vice-floating-pill text-[11.5px] text-[#FDF2F8] shadow-lg"
        >
          <span className="font-semibold truncate max-w-[10.5rem]">
            {areaLabel}
          </span>
          <span className="text-[#F5D0FE] font-mono-tabular whitespace-nowrap shrink-0">
            {totalCount} {totalCount === 1 ? 'place' : 'places'}
          </span>
          <button
            type="button"
            data-testid="isolated-cluster-show-all"
            onClick={(ev) => {
              ev.stopPropagation();
              onClose();
            }}
            className="pl-2 border-l border-pink-300/30 text-[#F472B6] hover:text-white font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors"
          >
            Show all
          </button>
        </div>
      </div>
    </div>
  );
});
