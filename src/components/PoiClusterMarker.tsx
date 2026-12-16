import React, { useMemo } from 'react';
import type { LayerDefinition, LayerId, ThemeMode } from '../types/map';
import type { PoiCluster } from '../utils/poiClustering';

interface PoiClusterMarkerProps {
  cluster: PoiCluster;
  theme: ThemeMode;
  layerMap: Map<LayerId, LayerDefinition>;
  isHovered: boolean;
  canFanOut: boolean;
  onHoverChange: (clusterId: string | null) => void;
  onClick: (cluster: PoiCluster) => void;
}

const HEX_RING_RADIUS = 20.4;
const HEX_PERIMETER = 6 * HEX_RING_RADIUS;

function buildHexPath(cx: number, cy: number, r: number): string {
  const dx = r * 0.8660254;
  const dy = r * 0.5;
  return `M ${cx} ${cy - r} L ${cx + dx} ${cy - dy} L ${cx + dx} ${cy + dy} L ${cx} ${cy + r} L ${cx - dx} ${cy + dy} L ${cx - dx} ${cy - dy} Z`;
}

const CLUSTER_OUTER_HALO_HEX = buildHexPath(26, 26, 24.2);
const CLUSTER_HOVER_AURA_HEX = buildHexPath(26, 26, 25.6);
const CLUSTER_RING_HEX = buildHexPath(26, 26, HEX_RING_RADIUS);
const CLUSTER_CORE_HEX = buildHexPath(26, 26, 17.8);

/**
 * Hexagonal Category-Perimeter Cluster Medallion:
 * Harmonizes directly with the mini hexagon POI markers and popped-out honeycomb hive,
 * encoding the exact mix of POI categories along its 6-sided perimeter ring.
 */
export const PoiClusterMarker: React.FC<PoiClusterMarkerProps> = React.memo(
  ({
    cluster,
    theme,
    layerMap,
    isHovered,
    canFanOut,
    onHoverChange,
    onClick,
  }) => {
    const isDark = theme === 'dark';
    const allDiscovered =
      cluster.count > 0 && cluster.discoveredCount === cluster.count;

    // Scale medallion smoothly by cluster size (compact 38px -> 50px max)
    const sizePx =
      cluster.count >= 40
        ? 50
        : cluster.count >= 15
          ? 46
          : cluster.count >= 6
            ? 42
            : 38;

    const countLabel = cluster.count > 99 ? '99+' : String(cluster.count);

    // Compute proportional SVG stroke-dasharray segments along the hexagonal perimeter
    const arcs = useMemo(() => {
      const entries = (
        Object.entries(cluster.categoryCounts) as Array<[LayerId, number]>
      )
        .filter(([, cnt]) => cnt > 0)
        .sort((a, b) => b[1] - a[1]);

      const gap = entries.length > 1 ? 2.6 : 0;
      let offset = 0;

      return entries.map(([layerId, count]) => {
        const layer = layerMap.get(layerId);
        const color = isDark
          ? layer?.darkAccentHex ?? '#FFB458'
          : layer?.lightAccentHex ?? '#C9349B';
        const rawLen = (count / cluster.count) * HEX_PERIMETER;
        const segLen = Math.max(2.5, rawLen - gap);
        const arc = {
          layerId,
          color,
          dashArray: `${segLen} ${Math.max(0, HEX_PERIMETER - segLen)}`,
          dashOffset: -offset,
        };
        offset += rawLen;
        return arc;
      });
    }, [cluster.categoryCounts, cluster.count, isDark, layerMap]);

    const previewItems = cluster.members.slice(0, 3);
    const remainingCount = Math.max(0, cluster.count - previewItems.length);

    return (
      <button
        type="button"
        data-testid={`poi-cluster-${cluster.id}`}
        data-marker-shape="hex-cluster"
        onClick={(ev) => {
          ev.stopPropagation();
          onClick(cluster);
        }}
        onPointerEnter={() => onHoverChange(cluster.id)}
        onPointerLeave={() => onHoverChange(null)}
        aria-label={`${cluster.count} locations in ${cluster.areaLabel}. ${
          canFanOut ? 'Click to fan out markers.' : 'Click to zoom into area.'
        }`}
        style={{
          transform: `translate3d(${Math.round(cluster.sx)}px, ${Math.round(cluster.sy)}px, 0) translate(-50%, -50%)`,
          zIndex: isHovered ? 44 : 20,
          backfaceVisibility: 'hidden',
          WebkitBackfaceVisibility: 'hidden',
        }}
        className="pointer-events-auto absolute left-0 top-0 p-0 border-0 bg-transparent cursor-pointer group focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FFB458] rounded-xl"
      >
        <span
          className="relative inline-flex items-center justify-center select-none transition-transform duration-200 ease-[cubic-bezier(0.34,1.52,0.64,1)] motion-reduce:transition-none group-hover:scale-110 group-active:scale-95"
          style={{
            width: `${sizePx}px`,
            height: `${sizePx + 6}px`,
            backfaceVisibility: 'hidden',
          }}
        >
          <svg
            viewBox="0 0 52 58"
            width={sizePx}
            height={sizePx + 6}
            className="overflow-visible block"
            aria-hidden="true"
          >
            {/* Directional SE sun-cast shadow + tight contact occlusion shadow */}
            <ellipse
              cx="29.5"
              cy="54.2"
              rx={isHovered ? '18.5' : '16'}
              ry="4.4"
              fill={isDark ? 'rgba(4, 9, 16, 0.56)' : 'rgba(15, 23, 42, 0.28)'}
            />
            <ellipse
              cx="26.4"
              cy="52.6"
              rx={isHovered ? '11.2' : '9.2'}
              ry="2.2"
              fill={isDark ? 'rgba(4, 9, 16, 0.88)' : 'rgba(15, 23, 42, 0.56)'}
            />

            {/* 100% opaque hexagonal outer contrast halo */}
            <path
              d={CLUSTER_OUTER_HALO_HEX}
              fill={isDark ? '#09111A' : '#FFFFFF'}
              stroke={isDark ? '#09111A' : '#FFFFFF'}
              strokeWidth="2.4"
              strokeLinejoin="round"
            />

            {/* Crisp outer hex focus halo on hover */}
            {isHovered && (
              <path
                d={CLUSTER_HOVER_AURA_HEX}
                fill="none"
                stroke={isDark ? '#F472B6' : '#BE185D'}
                strokeOpacity="0.86"
                strokeWidth="2.6"
                strokeLinejoin="round"
              />
            )}

            {/* Inner twilight plum / clean blush hexagonal core */}
            <path
              d={CLUSTER_CORE_HEX}
              fill={isDark ? '#240E34' : '#FDF4FC'}
              stroke={
                allDiscovered
                  ? '#10B981'
                  : isDark
                    ? 'rgba(226, 232, 240, 0.24)'
                    : 'rgba(15, 23, 42, 0.16)'
              }
              strokeWidth="1.2"
              strokeLinejoin="round"
            />

            {/* Hexagonal Category-Perimeter Breakdown Segments */}
            {arcs.map((arc) => (
              <path
                key={arc.layerId}
                d={CLUSTER_RING_HEX}
                fill="none"
                stroke={allDiscovered ? '#10B981' : arc.color}
                strokeWidth="4.2"
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeDasharray={arc.dashArray}
                strokeDashoffset={arc.dashOffset}
              />
            ))}

            {/* Bold Tabular Count Label */}
            <text
              x="26"
              y="26.5"
              textAnchor="middle"
              dominantBaseline="central"
              fill={isDark ? '#F8FAFC' : '#3B0F4C'}
              fontSize={countLabel.length >= 3 ? '12' : '14'}
              fontWeight="800"
              style={{
                fontVariantNumeric: 'tabular-nums',
                fontFamily: 'var(--font-display, system-ui, sans-serif)',
              }}
            >
              {countLabel}
            </text>

            {/* Emerald checkmark badge at upper-right hex vertex if all POIs are discovered */}
            {allDiscovered && (
              <g transform="translate(42, 11)">
                <circle
                  cx="0"
                  cy="0"
                  r="6"
                  fill="#059669"
                  stroke="#FFFFFF"
                  strokeWidth="1.5"
                />
                <path
                  d="M-2.4 0.2L-0.7 2L2.6 -1.7"
                  fill="none"
                  stroke="#FFFFFF"
                  strokeWidth="1.6"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </g>
            )}
          </svg>
        </span>

        {/* Compact Frosted-Glass Hover Hotspot Preview Card with Bouncy Pop */}
        {isHovered && (
          <div className="pointer-events-none absolute left-1/2 -translate-x-1/2 bottom-full mb-2 w-52">
            <div className="vice-popover-pop-up px-3 py-2 rounded-xl vice-floating-pill text-left text-white">
              <div className="flex items-center justify-between gap-2 text-[11px] font-semibold">
                <span className="truncate text-sky-300">
                  {cluster.areaLabel}
                </span>
                <span className="font-mono-tabular text-slate-200 shrink-0">
                  {cluster.count} POIs
                </span>
              </div>
              <ul className="mt-1 space-y-0.5 text-[11px] text-slate-100">
                {previewItems.map((m) => (
                  <li key={m.loc.seed.id} className="truncate">
                    {m.loc.seed.gameLabel}
                  </li>
                ))}
                {remainingCount > 0 && (
                  <li className="text-[10px] text-slate-300 font-mono-tabular">
                    +{remainingCount} more nearby
                  </li>
                )}
              </ul>
              <div className="mt-1.5 pt-1 border-t border-white/15 text-[10px] font-medium text-sky-300">
                {canFanOut ? 'Click to pop open hive' : 'Click to zoom closer'}
              </div>
            </div>
          </div>
        )}
      </button>
    );
  }
);
