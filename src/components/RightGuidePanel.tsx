import React from 'react';
import { Anchor, ListChecks, SlidersHorizontal } from 'lucide-react';
import type {
  ChapterFilterScope,
  ThemeMode,
} from '../types/map';
import type {
  MissionProgressMap,
  StoryMissionSpec,
} from '../utils/missionTrackerLogic';
import type { ShipwreckSiteSpec } from '../utils/waterBathymetry';
import { CameraTiltHud } from './CameraTiltHud';
import { MissionTrackerTab } from './MissionTrackerTab';
import { ShipwreckGalleryTab } from './ShipwreckGalleryTab';

export type RightDrawerTab = 'missions' | 'controls' | 'shipwrecks';

type CameraTiltHudProps = React.ComponentProps<typeof CameraTiltHud>;

interface RightGuidePanelProps extends CameraTiltHudProps {
  activeTab: RightDrawerTab;
  onChangeTab: (tab: RightDrawerTab) => void;
  theme: ThemeMode;
  selectedLocationId: string | null;
  discoveredIds: Set<string>;
  onFlyToShipwreck: (spec: ShipwreckSiteSpec) => void;
  onRouteToShipwreck: (spec: ShipwreckSiteSpec) => void;
  chapterScope: ChapterFilterScope;
  onChangeChapterScope: (scope: ChapterFilterScope) => void;
  missions?: StoryMissionSpec[];
  missionProgress: MissionProgressMap;
  onToggleMissionComplete: (mission: StoryMissionSpec) => void;
  onToggleMissionObjective: (
    mission: StoryMissionSpec,
    objectiveId: string
  ) => void;
  onOpenMissionInGuide: (missionId: string) => void;
  onLocateMissionOnMap: (mission: StoryMissionSpec) => void;
}

export const RightGuidePanel: React.FC<RightGuidePanelProps> = React.memo(
  ({
    activeTab,
    onChangeTab,
    theme,
    selectedLocationId,
    discoveredIds,
    onFlyToShipwreck,
    onRouteToShipwreck,
    chapterScope,
    onChangeChapterScope,
    missions,
    missionProgress,
    onToggleMissionComplete,
    onToggleMissionObjective,
    onOpenMissionInGuide,
    onLocateMissionOnMap,
    ...cameraHudProps
  }) => {
    return (
      <div className="w-full h-full flex flex-col overflow-hidden bg-transparent">
        {/* Top Segmented Switcher: Missions | Controls | Wrecks */}
        <div className="px-3.5 pt-3 pb-3 border-b border-[#A21CAF]/14 dark:border-[#F472B6]/16 shrink-0">
          <div
            role="tablist"
            aria-label="Right guide dock panels"
            className="grid grid-cols-3 gap-1 p-1 vice-segmented-track rounded-lg"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'missions'}
              aria-label="Mission Tracker"
              data-testid="right-drawer-tab-missions"
              onClick={() => onChangeTab('missions')}
              className={`min-h-9 px-1.5 py-1.5 text-[11px] font-semibold rounded-md inline-flex items-center justify-center gap-1 transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === 'missions'
                  ? 'vice-cta-primary'
                  : 'text-slate-700 dark:text-slate-200 hover:text-slate-950 dark:hover:text-white'
              }`}
            >
              <ListChecks className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Missions</span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'controls'}
              aria-label="Map and Camera Controls"
              data-testid="right-drawer-tab-controls"
              onClick={() => onChangeTab('controls')}
              className={`min-h-9 px-1.5 py-1.5 text-[11px] font-semibold rounded-md inline-flex items-center justify-center gap-1 transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === 'controls'
                  ? 'vice-cta-primary'
                  : 'text-slate-700 dark:text-slate-200 hover:text-slate-950 dark:hover:text-white'
              }`}
            >
              <SlidersHorizontal
                className="w-3.5 h-3.5 shrink-0"
                aria-hidden="true"
              />
              <span>Controls</span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'shipwrecks'}
              aria-label="Shipwreck Gallery"
              data-testid="right-drawer-tab-shipwrecks"
              onClick={() => onChangeTab('shipwrecks')}
              className={`min-h-9 px-1.5 py-1.5 text-[11px] font-semibold rounded-md inline-flex items-center justify-center gap-1 transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === 'shipwrecks'
                  ? 'vice-cta-primary'
                  : 'text-slate-700 dark:text-slate-200 hover:text-slate-950 dark:hover:text-white'
              }`}
            >
              <Anchor className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Wrecks</span>
            </button>
          </div>
        </div>

        {/* Active Tab Body */}
        <div className="flex-1 min-h-0 overflow-hidden">
          {activeTab === 'missions' ? (
            <MissionTrackerTab
              activeChapter={cameraHudProps.activeChapter}
              onChangeActiveChapter={cameraHudProps.onChangeActiveChapter}
              chapterScope={chapterScope}
              onChangeChapterScope={onChangeChapterScope}
              missions={missions}
              missionProgress={missionProgress}
              onToggleMissionComplete={onToggleMissionComplete}
              onToggleMissionObjective={onToggleMissionObjective}
              onOpenMissionInGuide={onOpenMissionInGuide}
              onLocateMissionOnMap={onLocateMissionOnMap}
            />
          ) : activeTab === 'shipwrecks' ? (
            <ShipwreckGalleryTab
              theme={theme}
              selectedLocationId={selectedLocationId}
              discoveredIds={discoveredIds}
              onFlyToShipwreck={onFlyToShipwreck}
              onRouteToShipwreck={onRouteToShipwreck}
            />
          ) : (
            <CameraTiltHud {...cameraHudProps} />
          )}
        </div>
      </div>
    );
  }
);
