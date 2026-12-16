import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Camera,
  ChevronDown,
  ChevronUp,
  CircleDot,
  Compass,
  Eye,
  EyeOff,
  Focus,
  Layers,
  Loader2,
  Menu,
  PanelBottom,
  PanelTop,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import type {
  PopoutDockMode,
  RadialWheelActionId,
  WheelCorner,
} from '../types/map';
import {
  computeWheelItemGeometry,
  RADIAL_WHEEL_INNER_RADIUS_PX,
  RADIAL_WHEEL_OUTER_RADIUS_PX,
  resolveSwipeOptionIndex,
} from '../utils/radialWheelMath';

interface CornerRadialWheelProps {
  dockMode: PopoutDockMode;
  onChangeDockMode: (mode: PopoutDockMode) => void;
  corner: WheelCorner;
  leftDrawerOpen: boolean;
  rightDrawerOpen: boolean;
  allUiHidden: boolean;
  focusClarityMode: boolean;
  isCapturing: boolean;
  headingDeg: number;
  onAction: (action: RadialWheelActionId) => void;
  onOpenChange?: (open: boolean) => void;
  compactTopOffset?: boolean;
}

interface WheelOptionSpec {
  id: RadialWheelActionId;
  label: string;
  shortLabel: string;
  isActive: boolean;
  disabled?: boolean;
  icon: React.ReactNode;
}

const DOCK_MODE_CHOICES: Array<{
  id: PopoutDockMode;
  label: string;
  title: string;
}> = [
  {
    id: 'bottom-drawer',
    label: 'Bottom',
    title: 'Dock sideways pill drawer along bottom edge',
  },
  {
    id: 'top-drawer',
    label: 'Top',
    title: 'Dock sideways pill drawer along top edge',
  },
  {
    id: 'corner-radial',
    label: 'Corner',
    title: 'Switch to classic corner radial wheel',
  },
];

function DockModeIcon({
  mode,
  className = 'w-3.5 h-3.5 shrink-0',
}: {
  mode: PopoutDockMode;
  className?: string;
}) {
  if (mode === 'bottom-drawer') {
    return <PanelBottom className={className} aria-hidden="true" />;
  }
  if (mode === 'top-drawer') {
    return <PanelTop className={className} aria-hidden="true" />;
  }
  return <CircleDot className={className} aria-hidden="true" />;
}

/**
 * Unified Dockable Pop-Out Menu:
 * - Default ('bottom-drawer') & 'top-drawer': Compact pinkish/purple edge tab
 *   that slides out sideways into 6 separate pinkish/purple action pills
 *   (Layers, Camera, Focus, Snap, Hide UI, North) + an inline Quick Dock switcher.
 * - 'corner-radial': Classic lower-corner dual-arc pop-out wheel with hold/swipe
 *   support and a quick Dock button to jump back to bottom/top pill drawer modes.
 */
export const CornerRadialWheel: React.FC<CornerRadialWheelProps> = React.memo(
  ({
    dockMode,
    onChangeDockMode,
    corner,
    leftDrawerOpen,
    rightDrawerOpen,
    allUiHidden,
    focusClarityMode,
    isCapturing,
    headingDeg,
    onAction,
    onOpenChange,
    compactTopOffset = false,
  }) => {
    const [isOpen, setIsOpen] = useState(false);

    useEffect(() => {
      onOpenChange?.(isOpen);
    }, [isOpen, onOpenChange]);
    const [dockMenuOpen, setDockMenuOpen] = useState(false);
    const [activeIndex, setActiveIndex] = useState<number | null>(null);
    const [isSwipeHolding, setIsSwipeHolding] = useState(false);

    const hubRef = useRef<HTMLButtonElement | null>(null);
    const pillContainerRef = useRef<HTMLDivElement | null>(null);
    const radialContainerRef = useRef<HTMLDivElement | null>(null);
    const holdTimerRef = useRef<number | null>(null);
    const lastPointerToggleTsRef = useRef<number>(0);
    const dragSessionRef = useRef<{
      pointerId: number;
      originX: number;
      originY: number;
      downTs: number;
      wasOpenOnDown: boolean;
      enteredHold: boolean;
      swipedOut: boolean;
    } | null>(null);

    const normalizedHeading = Math.round(((headingDeg % 360) + 360) % 360);
    const isPillDrawerMode =
      dockMode === 'bottom-drawer' || dockMode === 'top-drawer';

    const baseOptions = useMemo<WheelOptionSpec[]>(() => {
      return [
        {
          id: 'layers',
          label: 'Layers & Routes',
          shortLabel: 'Layers',
          isActive: leftDrawerOpen,
          icon: <Layers className="w-4 h-4 shrink-0" aria-hidden="true" />,
        },
        {
          id: 'camera',
          label: 'Camera & Map',
          shortLabel: 'Camera',
          isActive: rightDrawerOpen,
          icon: (
            <SlidersHorizontal className="w-4 h-4 shrink-0" aria-hidden="true" />
          ),
        },
        {
          id: 'focus',
          label: focusClarityMode ? 'Exit Focus' : 'Clean Focus',
          shortLabel: 'Focus',
          isActive: focusClarityMode,
          icon: <Focus className="w-4 h-4 shrink-0" aria-hidden="true" />,
        },
        {
          id: 'snapshot',
          label: isCapturing ? 'Saving...' : 'Save Snapshot',
          shortLabel: isCapturing ? 'Saving' : 'Snap',
          isActive: isCapturing,
          disabled: isCapturing,
          icon: isCapturing ? (
            <Loader2
              className="w-4 h-4 shrink-0 animate-spin"
              aria-hidden="true"
            />
          ) : (
            <Camera className="w-4 h-4 shrink-0" aria-hidden="true" />
          ),
        },
        {
          id: 'hide-ui',
          label: allUiHidden ? 'Show UI' : 'Hide UI',
          shortLabel: allUiHidden ? 'Show UI' : 'Hide UI',
          isActive: allUiHidden,
          icon: allUiHidden ? (
            <Eye className="w-4 h-4 shrink-0" aria-hidden="true" />
          ) : (
            <EyeOff className="w-4 h-4 shrink-0" aria-hidden="true" />
          ),
        },
        {
          id: 'reset-north',
          label:
            normalizedHeading === 0
              ? 'North 0°'
              : `Reset North (${normalizedHeading}°)`,
          shortLabel:
            normalizedHeading === 0 ? 'North' : `${normalizedHeading}°`,
          isActive: normalizedHeading !== 0,
          icon: (
            <Compass
              className="w-4 h-4 shrink-0 transition-transform duration-150"
              style={{ transform: `rotate(${-normalizedHeading}deg)` }}
              aria-hidden="true"
            />
          ),
        },
      ];
    }, [
      allUiHidden,
      focusClarityMode,
      isCapturing,
      leftDrawerOpen,
      normalizedHeading,
      rightDrawerOpen,
    ]);

    const radialOptions = useMemo<WheelOptionSpec[]>(() => {
      if (corner === 'bottom-left') {
        const inner = baseOptions.slice(0, 3).reverse();
        const outer = baseOptions.slice(3, 6).reverse();
        return [...inner, ...outer];
      }
      return baseOptions;
    }, [baseOptions, corner]);

    const activeList = isPillDrawerMode ? baseOptions : radialOptions;

    const geometries = useMemo(
      () =>
        radialOptions.map((_, idx) =>
          computeWheelItemGeometry(idx, radialOptions.length, corner)
        ),
      [corner, radialOptions]
    );

    const clearHoldTimer = useCallback(() => {
      if (holdTimerRef.current !== null) {
        window.clearTimeout(holdTimerRef.current);
        holdTimerRef.current = null;
      }
    }, []);

    const closeMenu = useCallback(() => {
      clearHoldTimer();
      setIsOpen(false);
      setDockMenuOpen(false);
      setActiveIndex(null);
      setIsSwipeHolding(false);
      dragSessionRef.current = null;
    }, [clearHoldTimer]);

    const handleSelectDockMode = useCallback(
      (nextMode: PopoutDockMode) => {
        onChangeDockMode(nextMode);
        setDockMenuOpen(false);
        // Keep the drawer open when moving between Bottom & Top so the relocation feels immediate
        if (nextMode === 'corner-radial') {
          setIsOpen(false);
          setActiveIndex(null);
        } else {
          setIsOpen(true);
        }
      },
      [onChangeDockMode]
    );

    useEffect(() => {
      if (!isOpen) return;

      const onKeyDown = (ev: KeyboardEvent) => {
        if (ev.key === 'Escape') {
          ev.preventDefault();
          if (dockMenuOpen) {
            setDockMenuOpen(false);
          } else {
            closeMenu();
          }
        } else if (ev.key === 'ArrowLeft' || ev.key === 'ArrowUp') {
          ev.preventDefault();
          setActiveIndex((cur) =>
            cur === null ? 0 : (cur - 1 + activeList.length) % activeList.length
          );
        } else if (ev.key === 'ArrowRight' || ev.key === 'ArrowDown') {
          ev.preventDefault();
          setActiveIndex((cur) =>
            cur === null ? 0 : (cur + 1) % activeList.length
          );
        } else if (ev.key === 'Enter' && activeIndex !== null) {
          ev.preventDefault();
          const chosen = activeList[activeIndex];
          if (chosen && !chosen.disabled) {
            onAction(chosen.id);
            closeMenu();
          }
        }
      };

      window.addEventListener('keydown', onKeyDown);
      return () => window.removeEventListener('keydown', onKeyDown);
    }, [activeIndex, activeList, closeMenu, dockMenuOpen, isOpen, onAction]);

    // Reset open radial state if user switches into corner-radial externally (e.g. from Camera & Settings)
    useEffect(() => {
      if (dockMode === 'corner-radial') {
        setIsOpen(false);
        setDockMenuOpen(false);
        setActiveIndex(null);
      }
    }, [dockMode]);

    // Non-blocking outside-click handling (never intercepts clicks on side drawers or header)
    useEffect(() => {
      if (!isOpen || isSwipeHolding) return;

      const onWindowPointerDown = (ev: PointerEvent) => {
        const target = ev.target as HTMLElement | null;
        if (!target) return;
        const container = isPillDrawerMode
          ? pillContainerRef.current
          : radialContainerRef.current;
        if (container?.contains(target)) return;

        if (dockMenuOpen) {
          setDockMenuOpen(false);
        }
        // Only auto-collapse when clicking on the open map canvas, not inside side drawers or top bar
        if (
          !target.closest('[role="region"]') &&
          !target.closest('header') &&
          !target.closest('[role="dialog"]')
        ) {
          setIsOpen(false);
          setActiveIndex(null);
        }
      };

      window.addEventListener('pointerdown', onWindowPointerDown);
      return () => window.removeEventListener('pointerdown', onWindowPointerDown);
    }, [dockMenuOpen, isOpen, isPillDrawerMode, isSwipeHolding]);

    useEffect(() => () => clearHoldTimer(), [clearHoldTimer]);

    const handleHubPointerDown = useCallback(
      (e: React.PointerEvent<HTMLButtonElement>) => {
        e.stopPropagation();
        if (e.button !== 0 && e.pointerType === 'mouse') return;

        const rect = e.currentTarget.getBoundingClientRect();
        const cx = rect.left + rect.width / 2;
        const cy = rect.top + rect.height / 2;

        e.currentTarget.setPointerCapture(e.pointerId);
        clearHoldTimer();

        const wasOpenOnDown = isOpen;
        dragSessionRef.current = {
          pointerId: e.pointerId,
          originX: cx,
          originY: cy,
          downTs: performance.now(),
          wasOpenOnDown,
          enteredHold: false,
          swipedOut: false,
        };

        holdTimerRef.current = window.setTimeout(() => {
          if (!dragSessionRef.current) return;
          dragSessionRef.current.enteredHold = true;
          setIsOpen(true);
          setIsSwipeHolding(true);
        }, 130);
      },
      [clearHoldTimer, isOpen]
    );

    const handleHubPointerMove = useCallback(
      (e: React.PointerEvent<HTMLButtonElement>) => {
        const session = dragSessionRef.current;
        if (!session || session.pointerId !== e.pointerId) return;
        e.stopPropagation();

        const dx = e.clientX - session.originX;
        const dy = e.clientY - session.originY;
        const dist = Math.hypot(dx, dy);

        if (!session.swipedOut && dist >= 12) {
          session.swipedOut = true;
          session.enteredHold = true;
          clearHoldTimer();
          setIsOpen(true);
          setIsSwipeHolding(true);
        }

        if (session.enteredHold || session.swipedOut) {
          const hitIdx = resolveSwipeOptionIndex(
            dx,
            dy,
            radialOptions.length,
            corner
          );
          setActiveIndex(hitIdx);
        }
      },
      [clearHoldTimer, corner, radialOptions.length]
    );

    const handleHubPointerUp = useCallback(
      (e: React.PointerEvent<HTMLButtonElement>) => {
        const session = dragSessionRef.current;
        if (!session || session.pointerId !== e.pointerId) return;
        e.stopPropagation();
        clearHoldTimer();

        if (e.currentTarget.hasPointerCapture(e.pointerId)) {
          e.currentTarget.releasePointerCapture(e.pointerId);
        }

        const dx = e.clientX - session.originX;
        const dy = e.clientY - session.originY;
        const elapsed = performance.now() - session.downTs;
        dragSessionRef.current = null;
        setIsSwipeHolding(false);

        if (session.enteredHold || session.swipedOut || elapsed >= 180) {
          const hitIdx = resolveSwipeOptionIndex(
            dx,
            dy,
            radialOptions.length,
            corner
          );
          if (hitIdx !== null) {
            const chosen = radialOptions[hitIdx];
            if (chosen && !chosen.disabled) {
              onAction(chosen.id);
            }
            setIsOpen(false);
            setActiveIndex(null);
            return;
          }
          setIsOpen(false);
          setActiveIndex(null);
          return;
        }

        lastPointerToggleTsRef.current = performance.now();
        if (session.wasOpenOnDown) {
          setIsOpen(false);
          setDockMenuOpen(false);
          setActiveIndex(null);
        } else {
          setIsOpen(true);
          setActiveIndex(null);
        }
      },
      [clearHoldTimer, corner, onAction, radialOptions]
    );

    // ─── Mode 1 & 2: Docked Sideways Pinkish/Purple Pill Drawer (Bottom or Top Edge) ───
    if (isPillDrawerMode) {
      const isTop = dockMode === 'top-drawer';
      const verticalPosClass = isTop
        ? compactTopOffset
          ? 'top-3'
          : 'top-[106px] md:top-[62px]'
        : 'bottom-4';
      const activeOptionCount = baseOptions.filter((o) => o.isActive).length;

      return (
        <div
          ref={pillContainerRef}
          data-testid="popout-pill-drawer"
          data-dock-mode={dockMode}
          data-open={isOpen ? 'true' : 'false'}
          className={`absolute left-1/2 -translate-x-1/2 ${verticalPosClass} z-40 max-w-[calc(100%-1.5rem)] select-none`}
        >
            {/* Compact Edge Tab (Resting State) */}
            {!isOpen ? (
              <button
                type="button"
                data-testid="corner-wheel-trigger"
                data-tutorial-target="menu-dock-trigger"
                aria-expanded={false}
                aria-label={`Open map menu drawer docked at ${isTop ? 'top' : 'bottom'}`}
                title="Open map tools drawer"
                onClick={(e) => {
                  e.stopPropagation();
                  setIsOpen(true);
                  setDockMenuOpen(false);
                }}
                className={`vice-dock-tab min-h-10 px-4 py-2 rounded-full inline-flex items-center gap-2 text-xs font-semibold tracking-wide transition-[transform,opacity,box-shadow,background-color] duration-200 ease-[cubic-bezier(0.34,1.52,0.64,1)] motion-reduce:transition-none cursor-pointer whitespace-nowrap focus:outline-none focus-visible:ring-2 focus-visible:ring-[#EC4899] ${
                  allUiHidden
                    ? 'opacity-75 hover:opacity-100 hover:scale-[1.05]'
                    : 'hover:scale-[1.05] active:scale-[0.95]'
                }`}
              >
                <Menu className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Menu</span>
                {activeOptionCount > 0 && (
                  <span
                    className="font-mono-tabular text-[11px] opacity-80"
                    aria-hidden="true"
                  >
                    · {activeOptionCount}
                  </span>
                )}
                {isTop ? (
                  <ChevronDown className="w-3.5 h-3.5 shrink-0 opacity-85" aria-hidden="true" />
                ) : (
                  <ChevronUp className="w-3.5 h-3.5 shrink-0 opacity-85" aria-hidden="true" />
                )}
              </button>
            ) : (
              /* Expanded Sideways Drawer of 6 Separate Pinkish/Purple Pills + Quick Dock Control */
              <div className="relative flex flex-col items-center">
                {/* Inline Quick Dock Selector Popover (opens upward on Bottom dock, downward on Top dock) */}
                {dockMenuOpen && (
                  <div
                    role="menu"
                    aria-label="Pop-out menu dock position"
                    data-testid="popout-dock-popover"
                    className={`vice-dock-popover absolute right-0 z-50 p-1.5 rounded-2xl flex items-center gap-1 ${
                      isTop
                        ? 'top-[52px] vice-popover-pop-down origin-top-right'
                        : 'bottom-[52px] vice-popover-pop-up origin-bottom-right'
                    }`}
                  >
                    {DOCK_MODE_CHOICES.map((choice) => {
                      const selected = dockMode === choice.id;
                      return (
                        <button
                          key={choice.id}
                          type="button"
                          role="menuitemradio"
                          aria-checked={selected}
                          data-testid={`popout-dock-option-${choice.id}`}
                          title={choice.title}
                          onClick={(e) => {
                            e.stopPropagation();
                            handleSelectDockMode(choice.id);
                          }}
                          className={`min-h-8 px-3 py-1 rounded-full text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                            selected
                              ? 'vice-dock-pill-active'
                              : 'text-[#4A1259] dark:text-[#FDF2F8] hover:bg-fuchsia-500/12 dark:hover:bg-pink-400/18'
                          }`}
                        >
                          <DockModeIcon mode={choice.id} />
                          <span>{choice.label}</span>
                        </button>
                      );
                    })}
                  </div>
                )}

                <div
                  role="toolbar"
                  aria-label="Map tools sideways drawer"
                  className="flex items-center gap-2 max-w-[calc(100%-0.5rem)] overflow-x-auto px-1 py-1"
                >
                  {/* Leading Collapse Pill */}
                  <button
                    type="button"
                    data-testid="corner-wheel-trigger"
                    aria-expanded={true}
                    aria-label="Close map menu drawer"
                    title="Close drawer (Esc)"
                    onClick={(e) => {
                      e.stopPropagation();
                      closeMenu();
                    }}
                    style={{
                      ['--pop-y' as string]: isTop ? '-10px' : '10px',
                      ['--pop-x' as string]: '0px',
                      animationDelay: '0ms',
                    }}
                    className="vice-dock-tab vice-dock-pill-pop w-10 h-10 rounded-full flex items-center justify-center shrink-0 cursor-pointer transition-[transform,background-color] duration-200 ease-[cubic-bezier(0.34,1.52,0.64,1)] hover:scale-[1.06] active:scale-[0.95] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#EC4899]"
                  >
                    <X className="w-4 h-4" aria-hidden="true" />
                  </button>

                  {/* Six Separate Pinkish/Purple Action Pills popping out horizontally */}
                  {baseOptions.map((opt, idx) => {
                    const isFocused = activeIndex === idx;
                    const delayMs = (idx + 1) * 22;

                    return (
                      <button
                        key={opt.id}
                        type="button"
                        disabled={opt.disabled}
                        data-testid={`wheel-option-${opt.id}`}
                        data-active={opt.isActive ? 'true' : 'false'}
                        aria-label={opt.label}
                        aria-pressed={opt.isActive}
                        title={opt.label}
                        onPointerEnter={() => setActiveIndex(idx)}
                        onPointerLeave={() =>
                          setActiveIndex((cur) => (cur === idx ? null : cur))
                        }
                        onClick={(e) => {
                          e.stopPropagation();
                          if (opt.disabled) return;
                          onAction(opt.id);
                          closeMenu();
                        }}
                        style={{
                          ['--pop-y' as string]: isTop ? '-10px' : '10px',
                          ['--pop-x' as string]: '-8px',
                          animationDelay: `${delayMs}ms`,
                        }}
                        className={`vice-dock-pill-pop min-h-10 px-3.5 py-2 rounded-full inline-flex items-center gap-2 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-[transform,opacity,background-color,box-shadow] duration-200 ease-[cubic-bezier(0.34,1.52,0.64,1)] motion-reduce:transition-none hover:scale-[1.05] active:scale-[0.95] disabled:opacity-60 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#EC4899] ${
                          opt.isActive
                            ? 'vice-dock-pill-active'
                            : 'vice-dock-pill'
                        } ${isFocused ? '-translate-y-0.5 scale-[1.05]' : ''}`}
                      >
                        {opt.icon}
                        <span
                          className={
                            opt.id === 'reset-north' && normalizedHeading !== 0
                              ? 'font-mono-tabular'
                              : undefined
                          }
                        >
                          {opt.shortLabel}
                        </span>
                      </button>
                    );
                  })}

                  {/* Trailing Quick Dock Switcher Pill */}
                  <button
                    type="button"
                    data-testid="popout-dock-trigger"
                    aria-haspopup="menu"
                    aria-expanded={dockMenuOpen}
                    aria-label="Change pop-out menu dock position"
                    title="Move menu dock (Bottom, Top, or Corner)"
                    onClick={(e) => {
                      e.stopPropagation();
                      setDockMenuOpen((v) => !v);
                    }}
                    style={{
                      ['--pop-y' as string]: isTop ? '-10px' : '10px',
                      ['--pop-x' as string]: '-10px',
                      animationDelay: `${(baseOptions.length + 1) * 22}ms`,
                    }}
                    className={`vice-dock-pill-pop min-h-10 px-3 py-2 rounded-full inline-flex items-center gap-1.5 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-[transform,background-color,box-shadow] duration-200 ease-[cubic-bezier(0.34,1.52,0.64,1)] hover:scale-[1.05] active:scale-[0.95] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#EC4899] ${
                      dockMenuOpen ? 'vice-dock-pill-active' : 'vice-dock-tab'
                    }`}
                  >
                    <DockModeIcon mode={dockMode} />
                    <span>Dock</span>
                  </button>
                </div>
              </div>
            )}
        </div>
      );
    }

    // ─── Mode 3: Classic Lower-Corner Dual-Arc Radial Wheel ───
    const isBottomRight = corner === 'bottom-right';
    const activeOption =
      activeIndex !== null ? radialOptions[activeIndex] : null;

    return (
      <div
        ref={radialContainerRef}
        data-testid="corner-radial-wheel"
        data-dock-mode={dockMode}
        data-corner={corner}
        className={`absolute bottom-5 z-40 select-none touch-none ${
          isBottomRight ? 'right-5' : 'left-5'
        }`}
      >
          <div className="relative w-14 h-14">
            {/* Subtle Dual-Arc Guide Rings + Active Pointer Vector */}
            <svg
              viewBox="-230 -230 460 460"
              width="460"
              height="460"
              aria-hidden="true"
              className={`pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 overflow-visible transition-opacity duration-200 motion-reduce:transition-none ${
                isOpen ? 'opacity-100' : 'opacity-0'
              }`}
            >
              <circle
                cx="0"
                cy="0"
                r={
                  (RADIAL_WHEEL_INNER_RADIUS_PX + RADIAL_WHEEL_OUTER_RADIUS_PX) /
                  2
                }
                fill="none"
                stroke="currentColor"
                className="text-[#9D174D]/15 dark:text-[#F472B6]/18"
                strokeWidth="1"
              />
              {activeIndex !== null && geometries[activeIndex] && (
                <line
                  x1="0"
                  y1="0"
                  x2={geometries[activeIndex].popX}
                  y2={geometries[activeIndex].popY}
                  stroke="currentColor"
                  className="text-[#BE185D] dark:text-[#F472B6]"
                  strokeOpacity="0.82"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                />
              )}
            </svg>

            {/* Spacious Dual-Arc Action Nodes (Zero Overlapping Icons + Clear Captions) */}
            {radialOptions.map((opt, idx) => {
              const geom = geometries[idx];
              const isPopped = activeIndex === idx;
              const tx = isOpen ? (isPopped ? geom.popX : geom.x) : 0;
              const ty = isOpen ? (isPopped ? geom.popY : geom.y) : 0;
              const scale = isOpen ? (isPopped ? 1.12 : 1) : 0.35;
              const delayMs = isOpen && !isPopped ? idx * 18 : 0;

              return (
                <button
                  key={opt.id}
                  type="button"
                  tabIndex={isOpen ? 0 : -1}
                  disabled={opt.disabled || !isOpen}
                  data-testid={`wheel-option-${opt.id}`}
                  data-ring={geom.ring}
                  data-popped={isPopped ? 'true' : 'false'}
                  aria-label={opt.label}
                  aria-pressed={opt.isActive}
                  onPointerEnter={() => {
                    if (isOpen && !isSwipeHolding) setActiveIndex(idx);
                  }}
                  onPointerLeave={() => {
                    if (isOpen && !isSwipeHolding) {
                      setActiveIndex((cur) => (cur === idx ? null : cur));
                    }
                  }}
                  onClick={(e) => {
                    e.stopPropagation();
                    if (!isOpen || opt.disabled) return;
                    onAction(opt.id);
                    closeMenu();
                  }}
                  style={{
                    transform: `translate3d(${tx.toFixed(1)}px, ${ty.toFixed(1)}px, 0) scale(${scale})`,
                    opacity: isOpen ? 1 : 0,
                    transitionDelay: `${delayMs}ms`,
                    backfaceVisibility: 'hidden',
                    WebkitBackfaceVisibility: 'hidden',
                  }}
                  className={`absolute left-1 top-1 w-12 h-12 rounded-2xl flex flex-col items-center justify-center gap-0.5 transition-[transform,opacity,background-color,box-shadow] duration-260 ease-[cubic-bezier(0.34,1.52,0.64,1)] motion-reduce:transition-none focus:outline-none focus-visible:ring-2 focus-visible:ring-[#BE185D] dark:focus-visible:ring-[#F472B6] ${
                    isOpen
                      ? 'pointer-events-auto cursor-pointer'
                      : 'pointer-events-none'
                  } ${
                    isPopped
                      ? 'atlas-wheel-node-popped z-20'
                      : opt.isActive
                        ? 'atlas-wheel-node ring-2 ring-[#BE185D] dark:ring-[#F472B6] z-10'
                        : 'atlas-wheel-node z-10'
                  }`}
                >
                  {opt.icon}
                  <span className="text-[9px] font-semibold leading-none tracking-tight whitespace-nowrap">
                    {opt.shortLabel}
                  </span>
                </button>
              );
            })}

            {/* Single Lower-Corner Master Hub Trigger (Hold & Swipe or Tap/Click) */}
            <button
              ref={hubRef}
              type="button"
              data-testid="corner-wheel-trigger"
              data-tutorial-target="menu-dock-trigger"
              aria-expanded={isOpen}
              aria-label={
                isOpen
                  ? 'Close map action wheel'
                  : 'Open map action wheel (hold and swipe, or tap)'
              }
              title="Tap or hold & swipe for map options"
              onPointerDown={handleHubPointerDown}
              onPointerMove={handleHubPointerMove}
              onPointerUp={handleHubPointerUp}
              onPointerCancel={handleHubPointerUp}
              onClick={(e) => {
                e.stopPropagation();
                if (performance.now() - lastPointerToggleTsRef.current < 280) {
                  return;
                }
                setIsOpen((v) => !v);
                setDockMenuOpen(false);
                setActiveIndex(null);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  lastPointerToggleTsRef.current = performance.now();
                  setIsOpen((v) => !v);
                  setDockMenuOpen(false);
                  setActiveIndex(null);
                }
              }}
              className={`relative z-30 w-14 h-14 rounded-2xl atlas-wheel-hub flex flex-col items-center justify-center transition-[transform,opacity,box-shadow] duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] motion-reduce:transition-none cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#BE185D] dark:focus-visible:ring-[#F472B6] ${
                isOpen
                  ? 'scale-95 ring-2 ring-[#BE185D]/80 dark:ring-[#F472B6]/80'
                  : allUiHidden
                    ? 'opacity-75 hover:opacity-100 hover:scale-105'
                    : 'hover:scale-105'
              }`}
            >
              {isOpen ? (
                <X className="w-5 h-5" aria-hidden="true" />
              ) : (
                <Menu className="w-5 h-5" aria-hidden="true" />
              )}
            </button>

            {/* Quick Dock Switcher Pill when radial wheel is open (lets users switch right back to Bottom or Top pill drawer) */}
            {isOpen && !isSwipeHolding && (
              <div
                className={`absolute bottom-[246px] flex flex-col gap-1.5 ${
                  isBottomRight ? 'right-0 items-end' : 'left-0 items-start'
                }`}
              >
                {dockMenuOpen && (
                  <div
                    role="menu"
                    aria-label="Pop-out menu dock position"
                    data-testid="popout-dock-popover"
                    className="vice-dock-popover vice-popover-pop-up p-1.5 rounded-2xl flex items-center gap-1"
                  >
                    {DOCK_MODE_CHOICES.map((choice) => {
                      const selected = dockMode === choice.id;
                      return (
                        <button
                          key={choice.id}
                          type="button"
                          role="menuitemradio"
                          aria-checked={selected}
                          data-testid={`popout-dock-option-${choice.id}`}
                          onClick={(e) => {
                            e.stopPropagation();
                            handleSelectDockMode(choice.id);
                          }}
                          className={`min-h-8 px-3 py-1 rounded-full text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                            selected
                              ? 'vice-dock-pill-active'
                              : 'text-[#4A1259] dark:text-[#FDF2F8] hover:bg-fuchsia-500/12 dark:hover:bg-pink-400/18'
                          }`}
                        >
                          <DockModeIcon mode={choice.id} />
                          <span>{choice.label}</span>
                        </button>
                      );
                    })}
                  </div>
                )}

                <div className="flex items-center gap-1.5">
                  {activeOption && (
                    <div
                      role="status"
                      aria-live="polite"
                      className="pointer-events-none whitespace-nowrap px-2.5 py-1 rounded-lg vice-floating-pill text-[11px] font-semibold text-white"
                    >
                      {activeOption.label}
                    </div>
                  )}
                  <button
                    type="button"
                    data-testid="popout-dock-trigger"
                    aria-haspopup="menu"
                    aria-expanded={dockMenuOpen}
                    onClick={(e) => {
                      e.stopPropagation();
                      setDockMenuOpen((v) => !v);
                    }}
                    className="vice-dock-tab min-h-8 px-3 py-1 rounded-full inline-flex items-center gap-1.5 text-[11px] font-semibold whitespace-nowrap cursor-pointer"
                  >
                    <DockModeIcon mode={dockMode} />
                    <span>Dock</span>
                  </button>
                </div>
              </div>
            )}

            {/* Swipe-Hold Readout Label */}
            {isOpen && isSwipeHolding && (
              <div
                role="status"
                aria-live="polite"
                className={`pointer-events-none absolute bottom-[246px] whitespace-nowrap px-2.5 py-1 rounded-lg vice-floating-pill text-[11px] font-semibold text-white transition-opacity duration-150 ${
                  isBottomRight ? 'right-0' : 'left-0'
                }`}
              >
                {activeOption ? activeOption.label : 'Swipe to option'}
              </div>
            )}
          </div>
        </div>
    );
  }
);
