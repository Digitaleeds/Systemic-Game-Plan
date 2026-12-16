import React from 'react';
import { Anchor, CheckCircle2, Compass, Navigation } from 'lucide-react';
import type { ThemeMode } from '../types/map';
import {
  LEONIDA_SHIPWRECK_SITES,
  type ShipwreckSiteSpec,
  type ShipwreckVesselStyle,
} from '../utils/waterBathymetry';

interface ShipwreckGalleryTabProps {
  theme: ThemeMode;
  selectedLocationId: string | null;
  discoveredIds: Set<string>;
  onFlyToShipwreck: (spec: ShipwreckSiteSpec) => void;
  onRouteToShipwreck: (spec: ShipwreckSiteSpec) => void;
}

function vesselStyleLabel(style: ShipwreckVesselStyle): string {
  switch (style) {
    case 'galleon':
      return 'Timber Galleon';
    case 'freighter':
      return 'Coastal Freighter';
    case 'clipper':
      return 'Reef Clipper';
    case 'tug':
      return 'Salvage Tug';
    case 'barge':
    default:
      return 'Steel Barge';
  }
}

function ShipwreckIllustrationSvg({
  spec,
  theme,
}: {
  spec: ShipwreckSiteSpec;
  theme: ThemeMode;
}) {
  const isDark = theme === 'dark';
  const c0 = isDark ? '#36C4B8' : '#9DF7E8';
  const c1 = isDark ? '#1B7D91' : '#29CED0';
  const c2 = isDark ? '#13446B' : '#1E7DA8';
  const c3 = isDark ? '#091936' : '#102B54';
  const seam = isDark ? '#07152B' : '#0E294D';
  const hullDark = isDark ? '#3B2820' : '#4E342A';
  const hullMid = isDark ? '#6D4C3D' : '#855B46';
  const hullHighlight = isDark ? '#9E745E' : '#B58569';
  const steelDark = isDark ? '#334155' : '#475569';
  const steelMid = isDark ? '#64748B' : '#78899E';
  const rustTint = isDark ? '#9A4E37' : '#B85D43';
  const tiltDeg = ((spec.headingRad * 180) / Math.PI) * 0.16;

  return (
    <svg
      viewBox="0 0 240 104"
      className="w-full h-24 block select-none"
      aria-hidden="true"
    >
      {/* Painted-Wood Stepped Bathymetry Backdrop */}
      <rect x="0" y="0" width="240" height="104" fill={c3} />
      <path
        d="M0 16 Q60 6 122 18 T240 12 L240 104 L0 104 Z"
        fill={c2}
        stroke={seam}
        strokeWidth="1.2"
      />
      <path
        d="M0 34 Q72 22 138 36 T240 28 L240 104 L0 104 Z"
        fill={c1}
        stroke={seam}
        strokeWidth="1.15"
      />
      <path
        d="M0 54 Q64 42 132 56 T240 48 L240 104 L0 104 Z"
        fill={c0}
        stroke={seam}
        strokeWidth="1.1"
      />
      {/* Subtle Horizontal Painted Wood-Grain Lines */}
      <g stroke={isDark ? '#FFFFFF' : '#0B2347'} strokeOpacity="0.09" strokeWidth="0.8">
        <path d="M12 22 Q90 19 190 23" fill="none" />
        <path d="M24 41 Q120 38 228 42" fill="none" />
        <path d="M8 70 Q110 66 232 71" fill="none" />
        <path d="M18 89 Q124 85 218 90" fill="none" />
      </g>

      {/* Submerged Shipwreck Illustration per Vessel Class */}
      <g transform={`translate(120 56) rotate(${tiltDeg.toFixed(1)})`}>
        {/* Soft Sandbar Scour Shadow */}
        <ellipse
          cx="4"
          cy="14"
          rx="62"
          ry="13"
          fill="#07152B"
          fillOpacity={isDark ? '0.46' : '0.28'}
        />

        {spec.vesselStyle === 'galleon' && (
          <g stroke={seam} strokeWidth="1.4" strokeLinejoin="round" strokeLinecap="round">
            <path d="M-54 -4 L-38 -15 L36 -13 L58 0 L38 14 L-40 13 Z" fill={hullMid} />
            <path d="M-38 -15 L36 -13 L50 -2 L32 8 L-34 7 Z" fill={hullDark} />
            <path d="M-42 -4 L44 -2" stroke={hullHighlight} strokeWidth="2.2" />
            {/* Ribs & Forecastle */}
            <path d="M-24 -12 V9 M-8 -12 V10 M8 -12 V10 M24 -11 V9" stroke={hullHighlight} strokeWidth="1.5" />
            {/* Snapped Mainmast & Cross-Spar */}
            <path d="M-4 0 L10 -34" stroke={hullHighlight} strokeWidth="2.6" />
            <path d="M-12 -24 L18 -19" stroke={hullHighlight} strokeWidth="2" />
            <path d="M18 4 L34 -22" stroke={hullMid} strokeWidth="1.9" />
          </g>
        )}

        {spec.vesselStyle === 'freighter' && (
          <g stroke={seam} strokeWidth="1.4" strokeLinejoin="round" strokeLinecap="round">
            {/* Split Midship Freighter */}
            <path d="M-58 -5 L-40 -14 L-4 -13 L-6 12 L-44 12 Z" fill={steelDark} />
            <path d="M4 -12 L42 -12 L62 0 L42 13 L2 12 Z" fill={rustTint} />
            <rect x="-36" y="-8" width="24" height="14" rx="2" fill={steelMid} />
            <rect x="14" y="-8" width="22" height="14" rx="2" fill={hullDark} />
            <path d="M-28 -14 L-24 -27" stroke={steelMid} strokeWidth="2.4" />
            <path d="M-32 -23 L-18 -21" stroke={steelMid} strokeWidth="1.8" />
          </g>
        )}

        {spec.vesselStyle === 'clipper' && (
          <g stroke={seam} strokeWidth="1.4" strokeLinejoin="round" strokeLinecap="round">
            <path d="M-58 0 L-22 -12 L38 -10 L62 0 L38 10 L-22 12 Z" fill={hullMid} />
            <path d="M-46 0 L48 0" stroke={hullHighlight} strokeWidth="2" />
            <path d="M-14 -9 V9 M4 -9 V9 M22 -8 V8" stroke={hullDark} strokeWidth="1.5" />
            <path d="M4 1 L22 -28" stroke={hullHighlight} strokeWidth="2.4" />
            <path d="M-2 -20 L26 -15" stroke={hullHighlight} strokeWidth="1.8" />
          </g>
        )}

        {spec.vesselStyle === 'tug' && (
          <g stroke={seam} strokeWidth="1.4" strokeLinejoin="round" strokeLinecap="round">
            <path d="M-46 -4 L-30 -15 L32 -14 L48 0 L32 14 L-30 15 Z" fill={rustTint} />
            <rect x="-18" y="-10" width="28" height="20" rx="3" fill={steelMid} />
            <rect x="-8" y="-6" width="12" height="12" rx="1.5" fill={hullHighlight} />
            <circle cx="-28" cy="0" r="5" fill={steelDark} />
            <path d="M12 -1 L26 -22" stroke={steelMid} strokeWidth="2.2" />
          </g>
        )}

        {spec.vesselStyle === 'barge' && (
          <g stroke={seam} strokeWidth="1.4" strokeLinejoin="round" strokeLinecap="round">
            <rect x="-52" y="-14" width="104" height="28" rx="4" fill={steelDark} />
            <rect x="-42" y="-9" width="84" height="18" rx="2" fill={rustTint} />
            <path d="M-24 -9 V9 M0 -9 V9 M24 -9 V9" stroke={steelMid} strokeWidth="2" />
            <rect x="28" y="-11" width="14" height="22" rx="2" fill={steelMid} />
          </g>
        )}
      </g>

      {/* Bottom Scrim for Crisp Depth & Coordinates Overlay */}
      <defs>
        <linearGradient id={`wreck-scrim-${spec.id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#07152B" stopOpacity="0" />
          <stop offset="100%" stopColor="#07152B" stopOpacity="0.62" />
        </linearGradient>
      </defs>
      <rect x="0" y="64" width="240" height="40" fill={`url(#wreck-scrim-${spec.id})`} />
      <text
        x="10"
        y="95"
        fill="#ECFEFF"
        fontSize="10"
        fontWeight="700"
        fontFamily="JetBrains Mono, ui-monospace, monospace"
      >
        {spec.depthMeters} m · {spec.depthHint.split('·')[0].trim()}
      </text>
    </svg>
  );
}

export const ShipwreckGalleryTab: React.FC<ShipwreckGalleryTabProps> = React.memo(
  ({
    theme,
    selectedLocationId,
    discoveredIds,
    onFlyToShipwreck,
    onRouteToShipwreck,
  }) => {
    const chartedCount = LEONIDA_SHIPWRECK_SITES.filter((site) =>
      discoveredIds.has(site.id)
    ).length;

    return (
      <div
        aria-label="Leonida shipwreck gallery"
        data-testid="shipwreck-gallery-tab"
        className="w-full h-full overflow-y-auto atlas-scroll-smooth p-4 space-y-3.5"
      >
        {/* Clean Unboxed Editorial Intro */}
        <div className="space-y-1 pb-2.5 border-b border-[#A21CAF]/16 dark:border-[#F472B6]/20">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-display text-sm font-bold tracking-wide text-[#3B0F4C] dark:text-[#FDF4FF] inline-flex items-center gap-1.5">
              <Anchor
                className="w-3.5 h-3.5 text-[#0E7490] dark:text-[#5EEAD4] shrink-0"
                aria-hidden="true"
              />
              <span>Sunken Fleet &amp; Reef Wrecks</span>
            </h3>
            <span className="text-[11px] font-mono-tabular font-semibold text-[#0E7490] dark:text-[#5EEAD4]">
              {chartedCount}/{LEONIDA_SHIPWRECK_SITES.length} charted
            </span>
          </div>
          <p className="text-[11.5px] leading-relaxed text-[#5F3873] dark:text-[#E8C0DA]">
            Explore eight shallow coastal hulls resting on Leonida’s seafoam reefs. Jump straight to a wreck or plot a GPS course to its dive marker.
          </p>
        </div>

        {/* Shipwreck Gallery Cards */}
        <div className="space-y-3">
          {LEONIDA_SHIPWRECK_SITES.map((spec) => {
            const isSelected = selectedLocationId === spec.id;
            const isCharted = discoveredIds.has(spec.id);

            return (
              <article
                key={spec.id}
                data-testid={`shipwreck-card-${spec.id}`}
                className={`rounded-xl overflow-hidden border transition-[transform,border-color,box-shadow] duration-200 ease-[cubic-bezier(0.34,1.26,0.64,1)] ${
                  isSelected
                    ? 'border-[#0891B2] dark:border-[#5EEAD4] vice-subsurface ring-1 ring-[#0891B2]/45 dark:ring-[#5EEAD4]/40'
                    : 'border-[#A21CAF]/18 dark:border-[#F472B6]/22 vice-subsurface hover:border-[#0891B2]/60 dark:hover:border-[#5EEAD4]/55'
                }`}
              >
                <ShipwreckIllustrationSvg spec={spec} theme={theme} />

                <div className="p-3 space-y-2">
                  <div className="space-y-0.5">
                    <div className="flex items-start justify-between gap-2">
                      <h4 className="font-display text-base font-bold leading-tight text-[#240B3D] dark:text-white">
                        {spec.title}
                      </h4>
                      {isCharted && (
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 dark:text-[#86F8CC] shrink-0">
                          <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Charted</span>
                        </span>
                      )}
                    </div>
                    <div className="text-[11px] font-medium text-[#0E7490] dark:text-[#5EEAD4] font-mono-tabular">
                      {spec.depthMeters} m · {vesselStyleLabel(spec.vesselStyle)} · {spec.district}
                    </div>
                  </div>

                  <p className="text-xs leading-relaxed text-[#4A2260] dark:text-[#F4D2E8]">
                    {spec.note}
                  </p>

                  {spec.activities[0] && (
                    <p className="text-[11px] leading-snug text-[#6B4380] dark:text-[#E8C0DA]">
                      Dive highlight: {spec.activities[0]}
                    </p>
                  )}

                  <div className="grid grid-cols-2 gap-2 pt-1">
                    <button
                      type="button"
                      data-testid={`shipwreck-fly-btn-${spec.id}`}
                      onClick={() => onFlyToShipwreck(spec)}
                      className="min-h-9 px-2.5 py-1.5 text-xs font-semibold rounded-lg vice-cta-primary inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer transition-transform duration-150 active:scale-[0.97]"
                    >
                      <Compass className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span>Fly To</span>
                    </button>

                    <button
                      type="button"
                      data-testid={`shipwreck-route-btn-${spec.id}`}
                      onClick={() => onRouteToShipwreck(spec)}
                      className="min-h-9 px-2.5 py-1.5 text-xs font-semibold rounded-lg border border-[#0891B2]/35 dark:border-[#5EEAD4]/35 text-[#0E7490] dark:text-[#99F6E4] hover:bg-[#0891B2]/10 dark:hover:bg-[#5EEAD4]/14 inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors"
                    >
                      <Navigation className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span>Route Here</span>
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </div>
    );
  }
);
