import React, { useCallback, useRef, useState } from 'react';
import type { ThemeMode } from '../types/map';

interface Floating3DCompassProps {
  theme: ThemeMode;
  heading: number;
  tilt: number;
  onChangeHeading: (nextHeading: number) => void;
  onResetNorth: () => void;
  shiftLeftForRightDrawer?: boolean;
}

/**
 * Interactive Floating 3D Compass dial:
 * - Tilts subtly in perspective to mirror live 3D camera pitch.
 * - Drag around the dial to rotate 3D map heading 0°–359°.
 * - Click (without dragging) to smoothly snap back to North (0°).
 */
export const Floating3DCompass: React.FC<Floating3DCompassProps> = ({
  theme,
  heading,
  tilt,
  onChangeHeading,
  onResetNorth,
  shiftLeftForRightDrawer = false,
}) => {
  const dialRef = useRef<HTMLDivElement | null>(null);
  const [isRotating, setIsRotating] = useState(false);

  const dragRef = useRef<{
    pointerId: number;
    centerX: number;
    centerY: number;
    startPointerAngle: number;
    startHeading: number;
    moved: boolean;
  } | null>(null);

  const computeAngleDeg = (cx: number, cy: number, px: number, py: number) =>
    (Math.atan2(py - cy, px - cx) * 180) / Math.PI;

  const handlePointerDown = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      e.stopPropagation();
      if (e.button !== 0 && e.pointerType === 'mouse') return;
      const rect = dialRef.current?.getBoundingClientRect();
      if (!rect) return;
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      dragRef.current = {
        pointerId: e.pointerId,
        centerX: cx,
        centerY: cy,
        startPointerAngle: computeAngleDeg(cx, cy, e.clientX, e.clientY),
        startHeading: heading,
        moved: false,
      };
      e.currentTarget.setPointerCapture(e.pointerId);
    },
    [heading]
  );

  const handlePointerMove = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      const drag = dragRef.current;
      if (!drag || drag.pointerId !== e.pointerId) return;
      e.stopPropagation();

      const currentAngle = computeAngleDeg(
        drag.centerX,
        drag.centerY,
        e.clientX,
        e.clientY
      );
      let delta = currentAngle - drag.startPointerAngle;
      if (delta > 180) delta -= 360;
      if (delta < -180) delta += 360;

      if (!drag.moved && Math.abs(delta) > 3) {
        drag.moved = true;
        setIsRotating(true);
      }
      if (!drag.moved) return;

      const nextHeading = (((drag.startHeading - delta) % 360) + 360) % 360;
      onChangeHeading(Math.round(nextHeading));
    },
    [onChangeHeading]
  );

  const handlePointerUp = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      const drag = dragRef.current;
      if (!drag || drag.pointerId !== e.pointerId) return;
      e.stopPropagation();
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
      const wasMoved = drag.moved;
      dragRef.current = null;
      setIsRotating(false);
      if (!wasMoved) {
        onResetNorth();
      }
    },
    [onResetNorth]
  );

  const normalizedHeading = Math.round(((heading % 360) + 360) % 360);
  const visualPitch = Math.min(34, Math.round(tilt * 0.52));
  const isDark = theme === 'dark';

  return (
    <div
      className={`absolute top-3.5 z-30 flex flex-col items-center gap-1 select-none transition-[right] duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] motion-reduce:transition-none ${
        shiftLeftForRightDrawer ? 'right-4 sm:right-[396px]' : 'right-4'
      }`}
    >
      <div
        ref={dialRef}
        role="button"
        tabIndex={0}
        aria-label={`3D Compass heading ${normalizedHeading} degrees. Drag to rotate map or click to face North.`}
        title="Drag to rotate 3D map · Click to reset North"
        data-testid="floating-3d-compass"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onResetNorth();
          } else if (e.key === 'ArrowLeft') {
            e.preventDefault();
            onChangeHeading((normalizedHeading + 345) % 360);
          } else if (e.key === 'ArrowRight') {
            e.preventDefault();
            onChangeHeading((normalizedHeading + 15) % 360);
          }
        }}
        className={`relative w-16 h-16 rounded-full vice-compass-dial flex items-center justify-center touch-none focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FFB458] ${
          isRotating ? 'cursor-grabbing scale-105' : 'cursor-grab hover:scale-[1.03]'
        } transition-transform duration-150`}
        style={{ perspective: '240px' }}
      >
        {/* Inner 3D Tilted & Rotating Compass Rose */}
        <div
          className="w-full h-full flex items-center justify-center"
          style={{
            transform: `rotateX(${visualPitch}deg) rotateZ(${-heading}deg)`,
            transition: isRotating
              ? 'none'
              : 'transform 220ms cubic-bezier(0.22, 1, 0.36, 1)',
          }}
        >
          <svg
            viewBox="0 0 64 64"
            className="w-[54px] h-[54px] overflow-visible"
            aria-hidden="true"
          >
            {/* Outer subtle degree tick ring */}
            <circle
              cx="32"
              cy="32"
              r="26"
              fill="none"
              stroke={isDark ? 'rgba(255, 212, 232, 0.25)' : 'rgba(59, 20, 107, 0.2)'}
              strokeWidth="1.2"
              strokeDasharray="2 4.8"
            />
            {/* Cardinal letters */}
            <text
              x="32"
              y="11"
              textAnchor="middle"
              fontSize="9"
              fontWeight="800"
              fill={isDark ? '#FFB458' : '#C9349B'}
              style={{ fontFamily: 'Barlow Condensed, sans-serif' }}
            >
              N
            </text>
            <text
              x="54"
              y="35"
              textAnchor="middle"
              fontSize="7.5"
              fontWeight="700"
              fill={isDark ? '#E8C0DA' : '#5F3873'}
              style={{ fontFamily: 'Barlow Condensed, sans-serif' }}
            >
              E
            </text>
            <text
              x="32"
              y="59"
              textAnchor="middle"
              fontSize="7.5"
              fontWeight="700"
              fill={isDark ? '#E8C0DA' : '#5F3873'}
              style={{ fontFamily: 'Barlow Condensed, sans-serif' }}
            >
              S
            </text>
            <text
              x="10"
              y="35"
              textAnchor="middle"
              fontSize="7.5"
              fontWeight="700"
              fill={isDark ? '#E8C0DA' : '#5F3873'}
              style={{ fontFamily: 'Barlow Condensed, sans-serif' }}
            >
              W
            </text>

            {/* Sunset Coral-Gold North Needle */}
            <polygon points="32,14 36.2,32 27.8,32" fill="#F87572" />
            <polygon points="32,14 36.2,32 32,32" fill="#FFB458" />
            {/* Cool Violet-Plum South Needle */}
            <polygon
              points="32,50 36.2,32 27.8,32"
              fill={isDark ? '#A78BFA' : '#3B146B'}
              fillOpacity={0.78}
            />
            {/* Center Pivot Gem */}
            <circle
              cx="32"
              cy="32"
              r="3.2"
              fill={isDark ? '#FFF5FA' : '#240B3D'}
              stroke="#FFB458"
              strokeWidth="1.2"
            />
          </svg>
        </div>
      </div>

      {/* Crisp minimal tabular degree & tilt micro-readout */}
      <span className="px-2 py-0.5 rounded-full vice-floating-pill text-[10px] font-mono-tabular font-semibold text-[#FFE6F2] pointer-events-none">
        {normalizedHeading}° · {Math.round(tilt)}°
      </span>
    </div>
  );
};
