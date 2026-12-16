import React from 'react';
import { X } from 'lucide-react';

interface EdgeDrawerProps {
  side: 'left' | 'right';
  isOpen: boolean;
  hiddenAll: boolean;
  compactTopOffset?: boolean;
  tutorialTargetId?: string;
  title: string;
  handleIcon: React.ReactNode;
  onOpenChange: (open: boolean) => void;
  children: React.ReactNode;
}

/**
 * Translucent frosted-glass side drawer toggled cleanly from the Corner Radial Action Wheel
 * (no persistent side-edge tab handle cluttering the viewport, no decorative silhouette art).
 */
export const EdgeDrawer: React.FC<EdgeDrawerProps> = React.memo(
  ({
    side,
    isOpen,
    hiddenAll,
    compactTopOffset = false,
    tutorialTargetId,
    title,
    handleIcon,
    onOpenChange,
    children,
  }) => {
    const isVisible = isOpen && !hiddenAll;
    const isLeft = side === 'left';

    return (
      <div
        role="region"
        aria-label={title}
        aria-hidden={!isVisible}
        data-tutorial-target={tutorialTargetId}
        style={{ contain: 'layout style' }}
        className={`absolute ${
          compactTopOffset ? 'top-3' : 'top-[106px] md:top-[62px]'
        } bottom-3 z-30 flex flex-col overflow-hidden rounded-2xl vice-glass-panel transition-[transform,opacity] duration-260 ease-[cubic-bezier(0.34,1.26,0.64,1)] motion-reduce:transition-none ${
          isLeft
            ? 'left-3 w-[min(344px,calc(100%-1.5rem))]'
            : 'right-3 w-[min(308px,calc(100%-1.5rem))]'
        } ${
          isVisible
            ? 'translate-x-0 opacity-100 pointer-events-auto'
            : isLeft
              ? '-translate-x-[calc(100%+1.5rem)] opacity-0 pointer-events-none'
              : 'translate-x-[calc(100%+1.5rem)] opacity-0 pointer-events-none'
        }`}
      >
        {/* Drawer Header */}
        <div className="relative z-10 shrink-0 px-4 py-3 vice-panel-header flex items-center justify-between gap-2">
          <div className="min-w-0 flex items-center gap-2">
            <span className="text-[#BE185D] dark:text-[#F472B6] shrink-0">
              {handleIcon}
            </span>
            <h2 className="font-display text-base font-bold tracking-wide text-[#3B0F4C] dark:text-[#FDF4FF] truncate">
              {title}
            </h2>
          </div>

          <button
            type="button"
            onClick={() => onOpenChange(false)}
            aria-label={`Close ${title}`}
            className="h-8 w-8 rounded-lg inline-flex items-center justify-center text-[#6B21A8] dark:text-[#F5D0FE] hover:text-[#3B0F4C] dark:hover:text-white hover:bg-[#BE185D]/10 dark:hover:bg-[#F472B6]/16 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#BE185D] dark:focus-visible:ring-[#F472B6] cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Drawer Body */}
        <div className="relative z-10 flex-1 min-h-0 flex flex-col overflow-hidden">
          {children}
        </div>
      </div>
    );
  }
);
