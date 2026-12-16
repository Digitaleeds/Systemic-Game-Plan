import React, { useId } from 'react';
import type { LayerId, PoiGroupId, ThemeMode } from '../types/map';

export type CoinIconKind =
  | 'safehouse'
  | 'dollar'
  | 'wrench'
  | 'nightlife'
  | 'collectible'
  | 'tower'
  | 'palm'
  | 'crown'
  | 'plane'
  | 'anchor'
  | 'bridge'
  | 'mountain'
  | 'boat'
  | 'shipwreck';

interface Minimal3DPoiPinProps {
  layerId: LayerId;
  subCategoryId?: string;
  poiGroupId?: PoiGroupId;
  label: string;
  accentHex: string;
  theme?: ThemeMode;
  isSelected?: boolean;
  isHovered?: boolean;
  isPulsing?: boolean;
  isDiscovered?: boolean;
  sizePx?: number;
}

function clampByte(n: number): number {
  return Math.max(0, Math.min(255, Math.round(n)));
}

/** Shifts a hex color lighter (+amount) or darker (-amount) in [-1, 1] for 3D bevel shading. */
export function shadeHexColor(hex: string, amount: number): string {
  const clean = hex.replace('#', '').trim();
  if (clean.length !== 6) return hex;
  const num = parseInt(clean, 16);
  const r = (num >> 16) & 255;
  const g = (num >> 8) & 255;
  const b = num & 255;
  const shift = (c: number) =>
    amount >= 0 ? c + (255 - c) * amount : c * (1 + amount);
  const nr = clampByte(shift(r)).toString(16).padStart(2, '0');
  const ng = clampByte(shift(g)).toString(16).padStart(2, '0');
  const nb = clampByte(shift(b)).toString(16).padStart(2, '0');
  return `#${nr}${ng}${nb}`;
}

/** Selects the authentic game circle-coin icon motif based on POI category, layer, and label. */
export function resolvePoiCoinIcon(
  layerId: LayerId,
  label: string,
  subCategoryId?: string,
  poiGroupId?: PoiGroupId
): CoinIconKind {
  if (subCategoryId) {
    if (subCategoryId === 'story-mission') return 'crown';
    if (subCategoryId === 'mission-item') return 'safehouse';
    if (subCategoryId === 'random-event') return 'collectible';
    if (subCategoryId === 'race') return 'bridge';
    if (subCategoryId === 'easter-egg') return 'mountain';
    if (subCategoryId === 'club') return 'nightlife';
    if (subCategoryId === 'ferry-terminal') return 'boat';
    if (subCategoryId === 'shipwreck') return 'shipwreck';
    if (subCategoryId === 'fishing-hotspot' || subCategoryId === 'underwater-discovery') return 'anchor';
    if (
      subCategoryId === 'pay-n-spray' ||
      subCategoryId === 'mod-shop' ||
      subCategoryId === 'car-wash' ||
      subCategoryId === 'garage' ||
      subCategoryId === 'purchasable-garage'
    ) {
      return 'wrench';
    }
  }
  if (poiGroupId === 'robberies') return 'dollar';
  if (poiGroupId === 'style') return 'crown';
  if (poiGroupId === 'activities') return 'palm';
  if (poiGroupId === 'kenton' || poiGroupId === 'cards' || poiGroupId === 'exploration' || poiGroupId === 'ahol') {
    return 'collectible';
  }
  if (poiGroupId === 'waink') return 'tower';

  const lower = label.toLowerCase();
  if (layerId === 'safehouses') return 'safehouse';
  if (layerId === 'collectibles') return 'collectible';
  if (layerId === 'beach') return 'palm';
  if (layerId === 'districts') return 'crown';
  if (layerId === 'landmarks') return 'tower';
  if (layerId === 'businesses') {
    if (lower.includes('custom') || lower.includes('mod')) return 'wrench';
    if (lower.includes('club') || lower.includes('bar')) return 'nightlife';
    if (lower.includes('boat') || lower.includes('charter')) return 'boat';
    return 'dollar';
  }
  if (layerId === 'transit') {
    if (lower.includes('airport')) return 'plane';
    if (lower.includes('causeway') || lower.includes('bridge')) return 'bridge';
    return 'anchor';
  }
  if (layerId === 'wilderness') {
    if (lower.includes('wreck') || lower.includes('galleon')) return 'shipwreck';
    if (lower.includes('airboat') || lower.includes('reef')) return 'boat';
    return 'mountain';
  }
  return 'tower';
}

export function CoinGlyphSvg({
  kind,
  strokeColor,
}: {
  kind: CoinIconKind;
  strokeColor: string;
}) {
  switch (kind) {
    case 'safehouse':
      return (
        <g fill={strokeColor} stroke={strokeColor} strokeLinecap="round" strokeLinejoin="round">
          <path d="M23.5 29.2L32 22.3L40.5 29.2" fill="none" strokeWidth="2.3" />
          <path d="M26 28.5V35.2H30.2V31.5H33.8V35.2H38V28.5L32 23.8Z" strokeWidth="0.6" />
        </g>
      );
    case 'dollar':
      return (
        <g fill="none" stroke={strokeColor} strokeLinecap="round" strokeLinejoin="round">
          <path d="M32 21.6V35.4" strokeWidth="2.1" />
          <path
            d="M35.4 25.1C35.4 23.7 33.9 23 32 23C30.1 23 28.7 23.8 28.7 25.2C28.7 26.8 30.2 27.3 32.1 27.8C34.2 28.3 35.8 29 35.8 30.9C35.8 32.6 34.2 33.7 32 33.7C29.8 33.7 28.4 32.8 28.2 31.4"
            strokeWidth="2.2"
          />
        </g>
      );
    case 'wrench':
      return (
        <g fill="none" stroke={strokeColor} strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
          <path d="M36.8 24.1A4.2 4.2 0 0 1 31.4 29.5L26.2 34.7A1.4 1.4 0 0 1 24.2 32.7L29.4 27.5A4.2 4.2 0 0 1 34.8 22.1L32.6 24.3L34.6 26.3Z" />
        </g>
      );
    case 'nightlife':
      return (
        <g fill="none" stroke={strokeColor} strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
          <path d="M25.5 23.2H38.5L32 29.6Z" fill={strokeColor} fillOpacity="0.2" />
          <path d="M32 29.6V35.1" />
          <path d="M28.5 35.1H35.5" />
        </g>
      );
    case 'collectible':
      return (
        <path
          d="M32 21.5L34.2 26.1L39.3 26.8L35.6 30.3L36.5 35.3L32 32.9L27.5 35.3L28.4 30.3L24.7 26.8L29.8 26.1Z"
          fill={strokeColor}
          stroke={strokeColor}
          strokeWidth="0.9"
          strokeLinejoin="round"
        />
      );
    case 'tower':
      return (
        <g fill={strokeColor}>
          <rect x="26.2" y="25.5" width="4.4" height="9.8" rx="0.6" />
          <rect x="31.5" y="22.1" width="5.2" height="13.2" rx="0.6" />
          <path d="M34.1 20.1V22.1" stroke={strokeColor} strokeWidth="1.6" strokeLinecap="round" />
          <rect x="27.6" y="27.3" width="1.6" height="1.4" fill="#FFFFFF" />
          <rect x="27.6" y="30.1" width="1.6" height="1.4" fill="#FFFFFF" />
          <rect x="33.2" y="24.2" width="1.8" height="1.5" fill="#FFFFFF" />
          <rect x="33.2" y="27.2" width="1.8" height="1.5" fill="#FFFFFF" />
          <rect x="33.2" y="30.2" width="1.8" height="1.5" fill="#FFFFFF" />
        </g>
      );
    case 'palm':
      return (
        <g fill="none" stroke={strokeColor} strokeLinecap="round" strokeLinejoin="round">
          <path d="M31.6 35.2C31.2 31.8 31.8 29.1 32.8 26.8" strokeWidth="2.1" />
          <path d="M32.6 26.8C29.8 24.6 26.8 25.1 25.2 27.1" strokeWidth="1.9" />
          <path d="M32.6 26.8C30.4 23.3 27.6 22.4 25.8 23.2" strokeWidth="1.8" />
          <path d="M32.6 26.8C35.4 24.4 38.1 25.1 39.2 27.2" strokeWidth="1.9" />
          <path d="M32.6 26.8C34.8 23.4 37.3 22.8 38.8 23.7" strokeWidth="1.8" />
          <path d="M26.5 35.2H37.5" strokeWidth="1.6" />
        </g>
      );
    case 'crown':
      return (
        <path
          d="M24.8 33.8L23.8 25.6L28.5 28.9L32 23.4L35.5 28.9L40.2 25.6L39.2 33.8Z"
          fill={strokeColor}
          stroke={strokeColor}
          strokeWidth="1"
          strokeLinejoin="round"
        />
      );
    case 'plane':
      return (
        <path
          d="M32 21.4L33.8 26.8L39.5 29.3V31.1L33.8 29.8L33.5 33.6L35.7 35V36.2L32 35.2L28.3 36.2V35L30.5 33.6L30.2 29.8L24.5 31.1V29.3L30.2 26.8Z"
          fill={strokeColor}
        />
      );
    case 'anchor':
      return (
        <g fill="none" stroke={strokeColor} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="32" cy="23.8" r="1.8" />
          <path d="M32 25.6V34.8" />
          <path d="M28.2 28H35.8" />
          <path d="M26.2 31.4C26.7 33.9 29.1 35.2 32 35.2C34.9 35.2 37.3 33.9 37.8 31.4" />
        </g>
      );
    case 'bridge':
      return (
        <g fill="none" stroke={strokeColor} strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
          <path d="M24.2 33.6H39.8" />
          <path d="M27.2 33.6V24.6" />
          <path d="M36.8 33.6V24.6" />
          <path d="M24.2 31.5C25.8 31.2 26.8 28.5 27.2 25.2C28.8 29.8 35.2 29.8 36.8 25.2C37.2 28.5 38.2 31.2 39.8 31.5" />
        </g>
      );
    case 'boat':
      return (
        <g fill="none" stroke={strokeColor} strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
          <path d="M25.5 30.8H38.5L36.8 34.4H27.2Z" fill={strokeColor} fillOpacity="0.25" />
          <path d="M31.6 30.8V23.2L37 28.2H31.6" fill={strokeColor} fillOpacity="0.2" />
        </g>
      );
    case 'shipwreck':
      return (
        <g fill="none" stroke={strokeColor} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          {/* Tilted sunken hull */}
          <path
            d="M24.4 29.8L38.4 33.4L36.4 36.2L25.6 33.5Z"
            fill={strokeColor}
            fillOpacity="0.28"
          />
          {/* Snapped mainmast & cross-spar */}
          <path d="M31.5 31.6L33.8 22.8" />
          <path d="M29.4 25.4L36.2 27.1" />
          {/* Gentle surface swell */}
          <path d="M24.2 22.6Q28 21.2 31.8 22.6T39.4 22.6" strokeWidth="1.4" strokeOpacity="0.82" />
        </g>
      );
    case 'mountain':
    default:
      return (
        <g fill={strokeColor} stroke={strokeColor} strokeWidth="0.9" strokeLinejoin="round">
          <path d="M23.5 34.6L29.6 24.2L33.1 29.6L35.4 26.6L40.5 34.6Z" />
          <path d="M28.3 26.7L29.6 24.5L31.1 26.8L29.7 26.1Z" fill="#FFFFFF" stroke="none" />
        </g>
      );
  }
}

/** Crisp upright pointy-bottom mini hexagon pin silhouette (64x74 viewBox, centered at 32,30). */
const MINI_HEX_BODY_PATH =
  'M 32 4.5 L 54.1 17.25 L 54.1 42.75 L 32 55.5 L 9.9 42.75 L 9.9 17.25 Z';

/** Subtle tapered grounding pointer chevron beneath the hexagon's lower vertex. */
const MINI_HEX_TIP_PATH =
  'M 26.8 52.5 L 32 63.5 L 37.2 52.5 Z';

/** Faceted upper-crown specular highlight across the top two hex slopes. */
const MINI_HEX_SHEEN_PATH =
  'M 32 6.8 L 51.6 18.1 L 32 25.4 L 12.4 18.1 Z';

/** Inner recessed mini hexagon emblem pocket for the category glyph. */
const MINI_HEX_INNER_BEVEL_PATH =
  'M 32 12.4 L 47.2 21.2 L 47.2 38.8 L 32 47.6 L 16.8 38.8 L 16.8 21.2 Z';

const MINI_HEX_COIN_PATH =
  'M 32 14.8 L 45.1 22.4 L 45.1 37.6 L 32 45.2 L 18.9 37.6 L 18.9 22.4 Z';

/**
 * Vibrant Mini Hexagon Map Marker POI matching the hexagonal cluster theming:
 * Features a faceted category-accent enamel hex body, solid high-contrast outer rim,
 * recessed mini-hex emblem holding the crisp category icon, grounded pointer shadow,
 * and soft bouncy spring selection pop.
 */
export const Minimal3DPoiPin: React.FC<Minimal3DPoiPinProps> = React.memo(({
  layerId,
  subCategoryId,
  poiGroupId,
  label,
  accentHex,
  theme = 'dark',
  isSelected = false,
  isHovered = false,
  isPulsing = false,
  isDiscovered = false,
  sizePx = 30,
}) => {
  const uid = useId().replace(/:/g, '');
  const coinKind = resolvePoiCoinIcon(layerId, label, subCategoryId, poiGroupId);
  const isDark = theme === 'dark';

  // Vibrant faceted enamel shading (sunlit upper facet -> true accent -> rich shaded base)
  const topHighlight = shadeHexColor(accentHex, 0.36);
  const midBody = accentHex;
  const tailDeep = shadeHexColor(accentHex, -0.34);
  const bevelDark = shadeHexColor(accentHex, -0.44);
  const bevelLight = shadeHexColor(accentHex, 0.42);

  const isGoldCoin = layerId === 'collectibles';
  const coinTop = isDiscovered
    ? '#ECFDF5'
    : isGoldCoin
      ? '#FEF9C3'
      : '#FFFFFF';
  const coinBottom = isDiscovered
    ? '#A7F3D0'
    : isGoldCoin
      ? '#F59E0B'
      : '#E9E2F5';
  const coinRim = isDiscovered
    ? '#10B981'
    : isGoldCoin
      ? '#D97706'
      : shadeHexColor(accentHex, 0.16);
  const glyphColor = isDiscovered
    ? '#065F46'
    : isGoldCoin
      ? '#78350F'
      : shadeHexColor(accentHex, -0.46);

  const heightPx = Math.round(sizePx * (74 / 64));
  const scaleFactor = isSelected ? 1.24 : isPulsing ? 1.16 : isHovered ? 1.14 : 1;
  const rippleDiameterPx = Math.round(sizePx * 1.14);
  const rippleHaloBorder = isDark ? '#09111A' : '#FFFFFF';

  return (
    <span
      data-marker-shape="mini-hex"
      className="relative inline-flex items-center justify-center select-none transition-transform duration-200 ease-[cubic-bezier(0.34,1.52,0.64,1)] motion-reduce:transition-none"
      style={{
        width: `${sizePx}px`,
        height: `${heightPx}px`,
        transform: `scale(${scaleFactor}) translateZ(0)`,
        transformOrigin: '50% 88%',
        backfaceVisibility: 'hidden',
        WebkitBackfaceVisibility: 'hidden',
      }}
    >
      {/* Expanding sunset radar ripple rings anchored at the mini-hex ground tip (GPU compositor-only) */}
      {isPulsing && (
        <span
          aria-hidden="true"
          data-testid="poi-pulse-rings"
          className="pointer-events-none absolute left-1/2 bottom-[2px] w-0 h-0"
          style={{
            transform: 'scaleY(0.52) translateZ(0)',
            transformOrigin: '50% 50%',
          }}
        >
          <span
            className="vice-poi-ripple-ring absolute left-0 top-0 rounded-full"
            style={{
              width: `${rippleDiameterPx}px`,
              height: `${rippleDiameterPx}px`,
              border: `2.5px solid ${accentHex}`,
              backgroundColor: `${accentHex}26`,
              boxShadow: `0 0 0 1px ${rippleHaloBorder}`,
            }}
          />
          <span
            className="vice-poi-ripple-ring-delayed absolute left-0 top-0 rounded-full"
            style={{
              width: `${rippleDiameterPx}px`,
              height: `${rippleDiameterPx}px`,
              border: `2px solid ${topHighlight}`,
              backgroundColor: `${accentHex}14`,
              boxShadow: `0 0 0 1px ${rippleHaloBorder}`,
            }}
          />
        </span>
      )}

      <span className={isSelected ? 'block vice-poi-select-pop' : 'block'}>
        <span className={isPulsing ? 'block vice-poi-lift-active' : 'block'}>
          <svg
            viewBox="0 0 64 74"
            width={sizePx}
            height={heightPx}
            className="overflow-visible block"
            aria-hidden="true"
          >
            <defs>
              {/* Vibrant enamel hex body gradient */}
              <linearGradient id={`body-${uid}`} x1="0.16" y1="0" x2="0.84" y2="1">
                <stop offset="0%" stopColor={topHighlight} />
                <stop offset="48%" stopColor={midBody} />
                <stop offset="100%" stopColor={tailDeep} />
              </linearGradient>

              {/* Recessed hex pocket bevel */}
              <linearGradient id={`bevel-${uid}`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={bevelDark} />
                <stop offset="55%" stopColor={midBody} />
                <stop offset="100%" stopColor={bevelLight} />
              </linearGradient>

              {/* Glossy inner hex icon tile */}
              <linearGradient id={`coin-${uid}`} x1="0.15" y1="0" x2="0.85" y2="1">
                <stop offset="0%" stopColor={coinTop} />
                <stop offset="100%" stopColor={coinBottom} />
              </linearGradient>

              {/* Soft NW-sun cast shadow */}
              <radialGradient id={`shadow-${uid}`} cx="42%" cy="50%" r="58%">
                <stop offset="0%" stopColor="#050A12" stopOpacity="0.80" />
                <stop offset="50%" stopColor="#08101C" stopOpacity="0.40" />
                <stop offset="82%" stopColor="#0A1422" stopOpacity="0.12" />
                <stop offset="100%" stopColor="#0A1422" stopOpacity="0" />
              </radialGradient>
            </defs>

            {/* Directional SE cast shadow + tight tip contact shadow */}
            <ellipse
              cx="35.8"
              cy="68.8"
              rx={isSelected ? '18.5' : '15.8'}
              ry="4.4"
              transform="rotate(-8 35.8 68.8)"
              fill={`url(#shadow-${uid})`}
            />
            <ellipse
              cx="32.2"
              cy="66.6"
              rx={isSelected ? '7.2' : '5.8'}
              ry="1.9"
              fill="#050A12"
              fillOpacity={isDark ? '0.86' : '0.58'}
            />

            {/* Luminous selection / hover / pulse outer hex aura */}
            {(isSelected || isHovered || isPulsing) && (
              <path
                d={MINI_HEX_BODY_PATH}
                fill="none"
                stroke={accentHex}
                strokeOpacity={isSelected || isPulsing ? '0.76' : '0.46'}
                strokeWidth={isSelected || isPulsing ? '8.6' : '6.2'}
                strokeLinejoin="round"
              />
            )}

            {/* Solid 100% opaque high-contrast separation rim around hex + grounding pointer */}
            <path
              d={MINI_HEX_TIP_PATH}
              fill={isDark ? '#09111A' : '#FFFFFF'}
              stroke={isDark ? '#09111A' : '#FFFFFF'}
              strokeWidth="4.6"
              strokeLinejoin="round"
            />
            <path
              d={MINI_HEX_BODY_PATH}
              fill="none"
              stroke={isDark ? '#09111A' : '#FFFFFF'}
              strokeOpacity="1"
              strokeWidth="5.2"
              strokeLinejoin="round"
            />

            {/* Grounding pointer chevron matching deep hex base */}
            <path
              d={MINI_HEX_TIP_PATH}
              fill={tailDeep}
              stroke={isSelected ? '#FFFFFF' : isDark ? '#F1F5F9' : '#1E1B4B'}
              strokeOpacity={isSelected ? '0.96' : isDark ? '0.68' : '0.24'}
              strokeWidth={isSelected ? '1.6' : '1.0'}
              strokeLinejoin="round"
            />

            {/* Vibrant Mini Hexagon Body */}
            <path
              d={MINI_HEX_BODY_PATH}
              fill={`url(#body-${uid})`}
              stroke={isSelected ? '#FFFFFF' : isDark ? '#F8FAFC' : '#1E1B4B'}
              strokeOpacity={isSelected ? '1' : isDark ? '0.78' : '0.28'}
              strokeWidth={isSelected ? '2.4' : '1.35'}
              strokeLinejoin="round"
            />

            {/* Faceted NW-sun upper sheen */}
            <path
              d={MINI_HEX_SHEEN_PATH}
              fill="#FFFFFF"
              fillOpacity="0.24"
            />

            {/* Recessed Inner Hex Bevel */}
            <path
              d={MINI_HEX_INNER_BEVEL_PATH}
              fill={`url(#bevel-${uid})`}
              strokeLinejoin="round"
            />

            {/* Inset Mini-Hex Enamel Icon Plate */}
            <path
              d={MINI_HEX_COIN_PATH}
              fill={`url(#coin-${uid})`}
              stroke={coinRim}
              strokeWidth="1.2"
              strokeLinejoin="round"
            />

            {/* Crisp Category Vector Glyph centered inside the Mini-Hex */}
            <g transform="translate(0, 1.4)">
              <CoinGlyphSvg kind={coinKind} strokeColor={glyphColor} />
            </g>

            {/* Small emerald completion checkmark at upper-right hex vertex when discovered */}
            {isDiscovered && (
              <g transform="translate(50, 13)">
                <circle cx="0" cy="0" r="6.2" fill="#059669" stroke="#FFFFFF" strokeWidth="1.6" />
                <path
                  d="M-2.6 0.2L-0.8 2.1L2.8 -1.8"
                  fill="none"
                  stroke="#FFFFFF"
                  strokeWidth="1.7"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </g>
            )}
          </svg>
        </span>
      </span>
    </span>
  );
});

/**
 * Draws the identical vibrant mini hexagon POI marker + category glyph + ground shadow
 * directly onto a 2D HTML5 Canvas for high-resolution Saved Places screenshots.
 */
export function drawMinimal3DPinOnCanvas(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  accentHex: string,
  layerId: LayerId,
  label: string,
  scale = 1,
  isDiscovered = false
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);

  // 1. Directional SE sun-cast shadow + tight contact occlusion shadow under hex tip
  const shGrad = ctx.createRadialGradient(4.2, 6.4, 0.5, 4.2, 6.4, 16.8);
  shGrad.addColorStop(0, 'rgba(5, 10, 18, 0.78)');
  shGrad.addColorStop(0.5, 'rgba(8, 16, 28, 0.40)');
  shGrad.addColorStop(1, 'rgba(10, 20, 34, 0)');
  ctx.save();
  ctx.scale(1, 0.3);
  ctx.beginPath();
  ctx.arc(4.2, 6.4 / 0.3, 16.2, 0, Math.PI * 2);
  ctx.fillStyle = shGrad;
  ctx.fill();
  ctx.restore();

  ctx.save();
  ctx.scale(1, 0.32);
  ctx.beginPath();
  ctx.arc(0.3, 4.4 / 0.32, 6.2, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(5, 10, 18, 0.72)';
  ctx.fill();
  ctx.restore();

  // Translate into 64x74 SVG space anchored at pointer tip (32, 63.5)
  ctx.translate(-32, -63.5);

  const topHighlight = shadeHexColor(accentHex, 0.36);
  const tailDeep = shadeHexColor(accentHex, -0.34);
  const bevelDark = shadeHexColor(accentHex, -0.44);
  const bevelLight = shadeHexColor(accentHex, 0.42);

  // 2. Opaque contrast separation halo + grounding pointer + vibrant mini hexagon body
  const bodyPath = new Path2D(MINI_HEX_BODY_PATH);
  const tipPath = new Path2D(MINI_HEX_TIP_PATH);
  ctx.strokeStyle = '#09111A';
  ctx.lineWidth = 4.8;
  ctx.lineJoin = 'round';
  ctx.stroke(tipPath);
  ctx.stroke(bodyPath);

  ctx.fillStyle = tailDeep;
  ctx.fill(tipPath);

  const bodyGrad = ctx.createLinearGradient(10, 4, 54, 56);
  bodyGrad.addColorStop(0, topHighlight);
  bodyGrad.addColorStop(0.48, accentHex);
  bodyGrad.addColorStop(1, tailDeep);
  ctx.fillStyle = bodyGrad;
  ctx.fill(bodyPath);
  ctx.strokeStyle = 'rgba(248, 250, 252, 0.82)';
  ctx.lineWidth = 1.3;
  ctx.stroke(bodyPath);

  // Faceted upper sheen
  ctx.fillStyle = 'rgba(255, 255, 255, 0.24)';
  ctx.fill(new Path2D(MINI_HEX_SHEEN_PATH));

  // 3. Recessed inner hex bevel
  const bevelGrad = ctx.createLinearGradient(0, 12, 0, 48);
  bevelGrad.addColorStop(0, bevelDark);
  bevelGrad.addColorStop(0.55, accentHex);
  bevelGrad.addColorStop(1, bevelLight);
  ctx.fillStyle = bevelGrad;
  ctx.fill(new Path2D(MINI_HEX_INNER_BEVEL_PATH));

  // 4. Inset mini-hex enamel plate
  const isGold = layerId === 'collectibles';
  const coinRim = isDiscovered ? '#10B981' : isGold ? '#D97706' : shadeHexColor(accentHex, 0.16);
  const coinGrad = ctx.createLinearGradient(18, 15, 46, 45);
  coinGrad.addColorStop(0, isDiscovered ? '#ECFDF5' : isGold ? '#FEF9C3' : '#FFFFFF');
  coinGrad.addColorStop(1, isDiscovered ? '#A7F3D0' : isGold ? '#F59E0B' : '#E9E2F5');
  const coinPath = new Path2D(MINI_HEX_COIN_PATH);
  ctx.fillStyle = coinGrad;
  ctx.fill(coinPath);
  ctx.strokeStyle = coinRim;
  ctx.lineWidth = 1.2;
  ctx.stroke(coinPath);

  // 5. Crisp vector category glyph centered inside mini hex
  const glyphColor = isDiscovered
    ? '#065F46'
    : isGold
      ? '#6B3404'
      : shadeHexColor(accentHex, -0.44);
  const kind = resolvePoiCoinIcon(layerId, label);

  ctx.save();
  ctx.translate(0, 1.4);
  ctx.fillStyle = glyphColor;
  ctx.strokeStyle = glyphColor;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  switch (kind) {
    case 'safehouse': {
      ctx.lineWidth = 2.3;
      ctx.stroke(new Path2D('M23.5 29.2L32 22.3L40.5 29.2'));
      ctx.fill(new Path2D('M26 28.5V35.2H30.2V31.5H33.8V35.2H38V28.5L32 23.8Z'));
      break;
    }
    case 'dollar': {
      ctx.lineWidth = 2.2;
      ctx.stroke(new Path2D('M32 21.6V35.4'));
      ctx.stroke(
        new Path2D(
          'M35.4 25.1C35.4 23.7 33.9 23 32 23C30.1 23 28.7 23.8 28.7 25.2C28.7 26.8 30.2 27.3 32.1 27.8C34.2 28.3 35.8 29 35.8 30.9C35.8 32.6 34.2 33.7 32 33.7C29.8 33.7 28.4 32.8 28.2 31.4'
        )
      );
      break;
    }
    case 'wrench': {
      ctx.lineWidth = 2.1;
      ctx.stroke(
        new Path2D(
          'M36.8 24.1A4.2 4.2 0 0 1 31.4 29.5L26.2 34.7A1.4 1.4 0 0 1 24.2 32.7L29.4 27.5A4.2 4.2 0 0 1 34.8 22.1L32.6 24.3L34.6 26.3Z'
        )
      );
      break;
    }
    case 'nightlife': {
      ctx.lineWidth = 2.1;
      ctx.stroke(new Path2D('M25.5 23.2H38.5L32 29.6Z M32 29.6V35.1 M28.5 35.1H35.5'));
      break;
    }
    case 'collectible': {
      ctx.fill(
        new Path2D(
          'M32 21.5L34.2 26.1L39.3 26.8L35.6 30.3L36.5 35.3L32 32.9L27.5 35.3L28.4 30.3L24.7 26.8L29.8 26.1Z'
        )
      );
      break;
    }
    case 'palm': {
      ctx.lineWidth = 2.0;
      ctx.stroke(
        new Path2D(
          'M31.6 35.2C31.2 31.8 31.8 29.1 32.8 26.8 M32.6 26.8C29.8 24.6 26.8 25.1 25.2 27.1 M32.6 26.8C30.4 23.3 27.6 22.4 25.8 23.2 M32.6 26.8C35.4 24.4 38.1 25.1 39.2 27.2 M32.6 26.8C34.8 23.4 37.3 22.8 38.8 23.7 M26.5 35.2H37.5'
        )
      );
      break;
    }
    case 'crown': {
      ctx.fill(new Path2D('M24.8 33.8L23.8 25.6L28.5 28.9L32 23.4L35.5 28.9L40.2 25.6L39.2 33.8Z'));
      break;
    }
    case 'plane': {
      ctx.fill(
        new Path2D(
          'M32 21.4L33.8 26.8L39.5 29.3V31.1L33.8 29.8L33.5 33.6L35.7 35V36.2L32 35.2L28.3 36.2V35L30.5 33.6L30.2 29.8L24.5 31.1V29.3L30.2 26.8Z'
        )
      );
      break;
    }
    case 'anchor': {
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      ctx.arc(32, 23.8, 1.8, 0, Math.PI * 2);
      ctx.stroke();
      ctx.stroke(
        new Path2D(
          'M32 25.6V34.8 M28.2 28H35.8 M26.2 31.4C26.7 33.9 29.1 35.2 32 35.2C34.9 35.2 37.3 33.9 37.8 31.4'
        )
      );
      break;
    }
    case 'bridge': {
      ctx.lineWidth = 1.9;
      ctx.stroke(
        new Path2D(
          'M24.2 33.6H39.8 M27.2 33.6V24.6 M36.8 33.6V24.6 M24.2 31.5C25.8 31.2 26.8 28.5 27.2 25.2C28.8 29.8 35.2 29.8 36.8 25.2C37.2 28.5 38.2 31.2 39.8 31.5'
        )
      );
      break;
    }
    case 'boat': {
      ctx.lineWidth = 1.9;
      ctx.stroke(new Path2D('M25.5 30.8H38.5L36.8 34.4H27.2Z M31.6 30.8V23.2L37 28.2H31.6'));
      break;
    }
    case 'shipwreck': {
      ctx.lineWidth = 1.8;
      ctx.fill(new Path2D('M24.4 29.8L38.4 33.4L36.4 36.2L25.6 33.5Z'));
      ctx.stroke(
        new Path2D(
          'M24.4 29.8L38.4 33.4L36.4 36.2L25.6 33.5Z M31.5 31.6L33.8 22.8 M29.4 25.4L36.2 27.1'
        )
      );
      break;
    }
    case 'mountain': {
      ctx.fill(new Path2D('M23.5 34.6L29.6 24.2L33.1 29.6L35.4 26.6L40.5 34.6Z'));
      break;
    }
    case 'tower':
    default: {
      ctx.fillRect(26.2, 25.5, 4.4, 9.8);
      ctx.fillRect(31.5, 22.1, 5.2, 13.2);
      ctx.lineWidth = 1.6;
      ctx.stroke(new Path2D('M34.1 20.1V22.1'));
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(27.6, 27.3, 1.6, 1.4);
      ctx.fillRect(27.6, 30.1, 1.6, 1.4);
      ctx.fillRect(33.2, 24.2, 1.8, 1.5);
      ctx.fillRect(33.2, 27.2, 1.8, 1.5);
      ctx.fillRect(33.2, 30.2, 1.8, 1.5);
      break;
    }
  }
  ctx.restore();

  if (isDiscovered) {
    ctx.beginPath();
    ctx.arc(50, 13, 6.2, 0, Math.PI * 2);
    ctx.fillStyle = '#059669';
    ctx.fill();
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.lineWidth = 1.8;
    ctx.stroke(new Path2D('M47.4 13.2L49.2 15.1L52.8 11.2'));
  }

  ctx.restore();
}
