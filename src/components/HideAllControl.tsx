import React from 'react';
import { Camera, Eye, EyeOff, Loader2 } from 'lucide-react';
import { HideButtonDock } from '../types/map';

interface HideAllControlProps {
  isHidden: boolean;
  dock: HideButtonDock;
  onToggle: () => void;
  onQuickCapture?: () => void;
  isCapturing?: boolean;
}

const DOCK_POSITION_CLASSES: Record<HideButtonDock, string> = {
  top: 'top-3 left-1/2 -translate-x-1/2',
  bottom: 'bottom-4 left-1/2 -translate-x-1/2',
  left: 'bottom-4 left-3.5',
  right: 'bottom-4 right-3.5',
};

export const HideAllControl: React.FC<HideAllControlProps> = ({
  isHidden,
  dock,
  onToggle,
  onQuickCapture,
  isCapturing = false,
}) => {
  return (
    <div
      className={`absolute z-40 flex items-center gap-2 ${DOCK_POSITION_CLASSES[dock]}`}
    >
      {!isHidden && onQuickCapture && (
        <button
          type="button"
          onClick={onQuickCapture}
          disabled={isCapturing}
          aria-label="Capture high-resolution map screenshot to Saved Places"
          title="Save high-resolution map snapshot to Saved Places"
          data-testid="quick-snapshot-btn"
          className="min-h-[40px] px-3.5 py-2 rounded-full vice-floating-pill disabled:opacity-60 text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap transition-all duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FFB458] cursor-pointer"
        >
          {isCapturing ? (
            <Loader2 className="w-3.5 h-3.5 text-[#FFB458] animate-spin shrink-0" />
          ) : (
            <Camera className="w-3.5 h-3.5 text-[#FFB458] shrink-0" />
          )}
          <span>{isCapturing ? 'Saving...' : 'Snapshot'}</span>
        </button>
      )}

      <button
        type="button"
        onClick={onToggle}
        aria-pressed={isHidden}
        aria-label={
          isHidden
            ? 'Show all map panels and controls (H)'
            : 'Hide all map panels and controls (H)'
        }
        title={
          isHidden
            ? 'Show all panels (Shortcut: H)'
            : 'Hide all panels at once (Shortcut: H)'
        }
        className={`min-h-[40px] px-3.5 py-2 rounded-full vice-floating-pill text-xs font-semibold inline-flex items-center gap-2 whitespace-nowrap transition-all duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FFB458] cursor-pointer text-white ${
          isHidden ? 'ring-1 ring-[#FFB458]/70' : ''
        }`}
      >
        {isHidden ? (
          <>
            <Eye className="w-3.5 h-3.5 text-[#FFB458] shrink-0" />
            <span>Show UI</span>
          </>
        ) : (
          <>
            <EyeOff className="w-3.5 h-3.5 text-[#F87572] shrink-0" />
            <span>Hide UI</span>
          </>
        )}
        <span className="hidden sm:inline text-[11px] font-normal text-[#F4CBE0]">
          (H)
        </span>
      </button>
    </div>
  );
};
