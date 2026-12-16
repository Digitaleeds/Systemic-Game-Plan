import React from 'react';
import {
  BookMarked,
  BookOpen,
  Columns2,
  Map as MapIcon,
  Moon,
  Sparkles,
  Sun,
} from 'lucide-react';
import type { GoogleProfileState } from '../hooks/useGoogleProfile';
import type { LeonidaRegionId, ThemeMode } from '../types/map';
import { GTADB_REGION_JUMPS } from '../utils/gtadbGeo';
import type { AppWorkspaceMode } from '../utils/splitWorkspaceLogic';
import { GoogleMark } from './GoogleSignInButton';
import { PWAInstallButton } from './PWAInstallButton';

export type { AppWorkspaceMode } from '../utils/splitWorkspaceLogic';

interface TopBarProps {
  workspaceMode: AppWorkspaceMode;
  onChangeWorkspaceMode: (mode: AppWorkspaceMode) => void;
  theme: ThemeMode;
  onToggleTheme: () => void;
  showMinimap: boolean;
  onToggleMinimap: () => void;
  onQuickJumpRegion: (regionId: LeonidaRegionId) => void;
  googleProfile: GoogleProfileState;
  onOpenProfileDrawer: () => void;
  chatOpen: boolean;
  onToggleChat: () => void;
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'G';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export const TopBar = React.memo(function TopBar({
  workspaceMode,
  onChangeWorkspaceMode,
  theme,
  onToggleTheme,
  showMinimap,
  onToggleMinimap,
  onQuickJumpRegion,
  googleProfile,
  onOpenProfileDrawer,
  chatOpen,
  onToggleChat,
}: TopBarProps) {
  const { user, configured, signingIn, signInWithGoogle } = googleProfile;
  const isMapVisible = workspaceMode === 'map' || workspaceMode === 'split';

  const handleHeaderSignInClick = () => {
    if (configured) {
      void signInWithGoogle();
    } else {
      onOpenProfileDrawer();
    }
  };

  return (
    <header className="fixed top-0 inset-x-0 z-30 min-h-14 py-1.5 md:py-0 md:h-14 px-2.5 md:px-5 flex flex-wrap md:flex-nowrap items-center justify-between gap-y-1.5 gap-x-2 pointer-events-none">
      {/* Zone 1: Borderless Floating Brand Wordmark + Map / Split / Strategy Guide / Codex Switch */}
      <div className="pointer-events-auto w-full md:w-auto flex items-center justify-between md:justify-start gap-1.5 sm:gap-2 min-w-0">
        <a
          href="#top"
          onClick={(e) => {
            e.preventDefault();
            if (!isMapVisible) {
              onChangeWorkspaceMode('map');
            }
            onQuickJumpRegion('vice-city');
          }}
          className="vice-floating-brand inline-flex items-center gap-1 sm:gap-2 pl-1.5 pr-2.5 sm:pl-2 sm:pr-3.5 py-1 rounded-full font-display text-[11px] sm:text-lg md:text-xl font-extrabold tracking-wide vice-brand-text whitespace-nowrap shrink-0 transition-transform duration-200 ease-[cubic-bezier(0.34,1.52,0.64,1)] hover:scale-[1.04] active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#BE185D] dark:focus-visible:outline-[#F472B6]"
        >
          <img
            src="/assets/aistudio/1797095262457_d362723b.png"
            alt=""
            aria-hidden="true"
            referrerPolicy="no-referrer"
            className="w-4 h-4 sm:w-6 sm:h-6 object-contain shrink-0"
          />
          <span>GTA-VI Planner</span>
        </a>

        <div
          role="tablist"
          aria-label="Switch between Interactive Map, Split Screen, Strategy Guide, and Leonida Codex"
          data-tutorial-target="workspace-switcher"
          className="vice-floating-nav-pill inline-flex items-center p-0.5 sm:p-1 rounded-full gap-0.5 sm:gap-1 min-w-0 shrink overflow-x-auto max-w-full"
        >
          <button
            type="button"
            role="tab"
            aria-selected={workspaceMode === 'map'}
            data-testid="workspace-switch-map"
            onClick={() => onChangeWorkspaceMode('map')}
            className={`inline-flex items-center gap-1 sm:gap-1.5 min-h-8 px-2 sm:px-3 py-1 rounded-full text-[11px] sm:text-xs font-semibold transition-[transform,background-color,color,box-shadow] duration-200 ease-[cubic-bezier(0.34,1.52,0.64,1)] whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#BE185D] dark:focus-visible:outline-[#F472B6] ${
              workspaceMode === 'map'
                ? 'vice-cta-primary'
                : 'text-[#5B216E] dark:text-[#E9D5FF] hover:text-[#BE185D] dark:hover:text-white'
            }`}
          >
            <MapIcon className="w-3 h-3 sm:w-3.5 sm:h-3.5 shrink-0" aria-hidden="true" />
            <span>Map</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={workspaceMode === 'split'}
            data-testid="workspace-switch-split"
            onClick={() => onChangeWorkspaceMode('split')}
            className={`inline-flex items-center gap-1 sm:gap-1.5 min-h-8 px-2 sm:px-3 py-1 rounded-full text-[11px] sm:text-xs font-semibold transition-[transform,background-color,color,box-shadow] duration-200 ease-[cubic-bezier(0.34,1.52,0.64,1)] whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#BE185D] dark:focus-visible:outline-[#F472B6] ${
              workspaceMode === 'split'
                ? 'vice-cta-primary'
                : 'text-[#5B216E] dark:text-[#E9D5FF] hover:text-[#BE185D] dark:hover:text-white'
            }`}
          >
            <Columns2 className="w-3 h-3 sm:w-3.5 sm:h-3.5 shrink-0" aria-hidden="true" />
            <span>Split</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={workspaceMode === 'guide'}
            data-testid="workspace-switch-guide"
            onClick={() => onChangeWorkspaceMode('guide')}
            className={`inline-flex items-center gap-1 sm:gap-1.5 min-h-8 px-2 sm:px-3 py-1 rounded-full text-[11px] sm:text-xs font-semibold transition-[transform,background-color,color,box-shadow] duration-200 ease-[cubic-bezier(0.34,1.52,0.64,1)] whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#BE185D] dark:focus-visible:outline-[#F472B6] ${
              workspaceMode === 'guide'
                ? 'vice-cta-primary'
                : 'text-[#5B216E] dark:text-[#E9D5FF] hover:text-[#BE185D] dark:hover:text-white'
            }`}
          >
            <BookOpen className="w-3 h-3 sm:w-3.5 sm:h-3.5 shrink-0" aria-hidden="true" />
            <span className="hidden sm:inline">Strategy Guide</span>
            <span className="sm:hidden">Guide</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={workspaceMode === 'codex'}
            data-testid="workspace-switch-codex"
            onClick={() => onChangeWorkspaceMode('codex')}
            className={`inline-flex items-center gap-1 sm:gap-1.5 min-h-8 px-2 sm:px-3 py-1 rounded-full text-[11px] sm:text-xs font-semibold transition-[transform,background-color,color,box-shadow] duration-200 ease-[cubic-bezier(0.34,1.52,0.64,1)] whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#BE185D] dark:focus-visible:outline-[#F472B6] ${
              workspaceMode === 'codex'
                ? 'vice-cta-primary'
                : 'text-[#5B216E] dark:text-[#E9D5FF] hover:text-[#BE185D] dark:hover:text-white'
            }`}
          >
            <BookMarked className="w-3 h-3 sm:w-3.5 sm:h-3.5 shrink-0" aria-hidden="true" />
            <span>Codex</span>
          </button>
        </div>
      </div>

      {/* Zone 2: Floating Region Quick-Jumps (Map & Split workspaces) */}
      {isMapVisible && (
        <nav
          aria-label="State of Leonida regions"
          className="pointer-events-auto hidden 2xl:flex items-center gap-3.5 px-4 py-1.5 rounded-full vice-floating-nav-pill overflow-x-auto"
        >
          {GTADB_REGION_JUMPS.map((jump) => (
            <button
              key={jump.id}
              type="button"
              onClick={() => onQuickJumpRegion(jump.id)}
              className="text-xs font-medium text-[#5B216E] dark:text-[#E9D5FF] hover:text-[#BE185D] dark:hover:text-[#F472B6] transition-[transform,color] duration-200 ease-[cubic-bezier(0.34,1.52,0.64,1)] hover:scale-[1.05] active:scale-[0.96] whitespace-nowrap shrink-0 py-0.5 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#BE185D] dark:focus-visible:outline-[#F472B6]"
            >
              {jump.label}
            </button>
          ))}
        </nav>
      )}

      {/* Zone 3: Tactical AI / Install App / Google Profile Sign-In / Minimap Toggle / Theme Toggle */}
      <div className="pointer-events-auto w-full md:w-auto flex items-center justify-end gap-1.5 sm:gap-2 shrink-0">
        <button
          type="button"
          data-testid="header-tactical-ai-btn"
          onClick={onToggleChat}
          aria-pressed={chatOpen}
          aria-label="Toggle GTA-VI Tactical Assistant"
          title="GTA-VI Tactical Assistant"
          className={`inline-flex items-center gap-1.5 min-h-9 px-3 py-1.5 text-xs font-semibold rounded-full transition-[transform,background-color,box-shadow] duration-200 ease-[cubic-bezier(0.34,1.52,0.64,1)] hover:scale-[1.04] active:scale-[0.97] whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#BE185D] dark:focus-visible:outline-[#F472B6] ${
            chatOpen ? 'vice-dock-pill-active' : 'vice-dock-pill'
          }`}
        >
          <Sparkles className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span className="hidden md:inline">AI Guide</span>
          <span className="md:hidden">AI</span>
        </button>

        <PWAInstallButton />

        {user ? (
          <button
            type="button"
            onClick={() => {
              if (!isMapVisible) onChangeWorkspaceMode('map');
              onOpenProfileDrawer();
            }}
            data-testid="header-google-profile-btn"
            aria-label={`Google profile ${user.name} — open profile panel`}
            className="vice-dock-pill inline-flex items-center gap-2 min-h-9 pl-1.5 pr-3 py-1 text-xs font-semibold rounded-full transition-[transform,background-color,box-shadow] duration-200 ease-[cubic-bezier(0.34,1.52,0.64,1)] hover:scale-[1.04] active:scale-[0.97] whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#BE185D] dark:focus-visible:outline-[#F472B6]"
          >
            {user.avatarUrl ? (
              <img
                src={user.avatarUrl}
                alt={user.name}
                referrerPolicy="no-referrer"
                className="w-6 h-6 rounded-full object-cover shrink-0 border border-[#A21CAF]/30 dark:border-[#F472B6]/40"
              />
            ) : (
              <span className="w-6 h-6 rounded-full bg-gradient-to-br from-[#BE185D] to-[#7E22CE] text-white text-[10px] font-bold flex items-center justify-center shrink-0">
                {getInitials(user.name)}
              </span>
            )}
            <span className="max-w-28 truncate">
              {user.givenName || user.name}
            </span>
          </button>
        ) : (
          <button
            type="button"
            onClick={() => {
              if (!configured && !isMapVisible) {
                onChangeWorkspaceMode('map');
              }
              handleHeaderSignInClick();
            }}
            disabled={signingIn}
            data-testid="header-google-signin-btn"
            aria-label="Sign in with Google"
            className="inline-flex items-center gap-2 min-h-9 px-3.5 py-1.5 text-xs font-semibold rounded-full bg-white/95 text-[#1F1F1F] hover:bg-[#FDF2F8] shadow-[0_4px_14px_rgba(74,18,89,0.16)] transition-[transform,background-color,box-shadow] duration-200 ease-[cubic-bezier(0.34,1.52,0.64,1)] hover:scale-[1.04] active:scale-[0.97] whitespace-nowrap shrink-0 disabled:opacity-60 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#BE185D] dark:focus-visible:outline-[#F472B6]"
          >
            <GoogleMark className="w-3.5 h-3.5" />
            <span className="hidden lg:inline">
              {signingIn ? 'Signing in...' : 'Sign in with Google'}
            </span>
            <span className="lg:hidden">{signingIn ? '...' : 'Sign in'}</span>
          </button>
        )}

        {isMapVisible && (
          <button
            type="button"
            data-testid="header-minimap-toggle-btn"
            onClick={onToggleMinimap}
            aria-pressed={showMinimap}
            aria-label={showMinimap ? 'Hide minimap (M)' : 'Show minimap (M)'}
            title="Toggle minimap (M)"
            className={`inline-flex items-center gap-1.5 min-h-9 px-3 py-1.5 text-xs font-semibold rounded-full transition-[transform,background-color,box-shadow] duration-200 ease-[cubic-bezier(0.34,1.52,0.64,1)] hover:scale-[1.04] active:scale-[0.97] whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#BE185D] dark:focus-visible:outline-[#F472B6] ${
              showMinimap ? 'vice-dock-pill-active' : 'vice-dock-pill'
            }`}
          >
            <MapIcon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span className="hidden lg:inline">Minimap</span>
          </button>
        )}

        <button
          type="button"
          onClick={onToggleTheme}
          aria-label={
            theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'
          }
          className="vice-dock-pill inline-flex items-center gap-1.5 min-h-9 px-3 py-1.5 text-xs font-semibold rounded-full transition-[transform,background-color,box-shadow] duration-200 ease-[cubic-bezier(0.34,1.52,0.64,1)] hover:scale-[1.04] active:scale-[0.97] whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#BE185D] dark:focus-visible:outline-[#F472B6]"
        >
          {theme === 'dark' ? (
            <>
              <Sun className="w-3.5 h-3.5 text-amber-300" aria-hidden="true" />
              <span className="hidden md:inline">Day</span>
            </>
          ) : (
            <>
              <Moon className="w-3.5 h-3.5 text-[#BE185D]" aria-hidden="true" />
              <span className="hidden md:inline">Night</span>
            </>
          )}
        </button>
      </div>
    </header>
  );
});
