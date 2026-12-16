import { useEffect, useState } from 'react';
import {
  BookOpen,
  Building2,
  Check,
  CheckCircle2,
  Circle,
  ClipboardCopy,
  Compass,
  Download,
  ExternalLink,
  EyeOff,
  Flag,
  Gamepad2,
  HelpCircle,
  Image as ImageIcon,
  Link2,
  Loader2,
  MapPin,
  Maximize2,
  MessageSquare,
  Navigation,
  PlayCircle,
  Plus,
  RotateCcw,
  X,
  XCircle,
} from 'lucide-react';
import { LEONIDA_LAYERS } from '../data/leonidaLayers';
import type {
  ResolvedLocation,
  ThemeMode,
  TriviaAnswerRecord,
} from '../types/map';
import {
  ElevationGrid,
  formatElevationMeters,
  formatGtadbMeters,
  legacyMapPointToGtadbWorld,
  sampleElevationMeters,
} from '../utils/gtadbGeo';
import { resolvePoiChapter } from '../utils/mapLogic';
import {
  GOOGLE_KEEP_URL,
  PLAYSTATION_APP_URL,
  XBOX_MESSAGES_URL,
  type ConsoleSharePlatform,
  copyTextToClipboard,
  formatPoiConsoleMessage,
  formatPoiKeepNote,
  resolvePoiYoutubeLink,
  sanitizeYoutubeUrl,
  shareWithConsoleMessenger,
} from '../utils/missionKeepHelpers';
import {
  GTA6_STORY_MISSIONS,
  type StoryMissionSpec,
} from '../utils/missionTrackerLogic';
import {
  resolveLinkedMissionForPoi,
  resolvePoiPoster,
} from '../utils/poiPosterResolver';
import {
  formatShipwreckDepthSummary,
  getShipwreckSiteSpec,
} from '../utils/waterBathymetry';
import { buildWikigtaviLocationUrl } from '../utils/wikigtaviSource';

interface LocationInspectorProps {
  location: ResolvedLocation;
  elevationGrid: ElevationGrid | null;
  theme: ThemeMode;
  isOrigin: boolean;
  isDiscovered: boolean;
  triviaAnswer?: TriviaAnswerRecord;
  onToggleDiscovered: (seedId: string) => void;
  onAnswerTrivia: (
    seedId: string,
    selectedIndex: number,
    isCorrect: boolean
  ) => void;
  onClose: () => void;
  onRouteHere: (location: ResolvedLocation) => void;
  onSetOrigin: (location: ResolvedLocation) => void;
  onAddRouteStop: (location: ResolvedLocation) => void;
  onFocus3D: (location: ResolvedLocation) => void;
  onHideLocation: (seedId: string) => void;
  customYoutubeUrl?: string;
  onSaveCustomYoutubeUrl: (seedId: string, url: string | null) => void;
  onCaptureAndCopyScreenshot: (
    location: ResolvedLocation
  ) => Promise<'copied' | 'downloaded' | 'failed'>;
  onSaveLocationScreenshot?: (location: ResolvedLocation) => Promise<boolean>;
  onCaptureLocationShotForShare?: (
    location: ResolvedLocation
  ) => Promise<{ imageDataUrl: string; filename: string } | null>;
  isCapturingSnapshot?: boolean;
  rightDrawerOpen?: boolean;
  compactTopOffset?: boolean;
  missions?: ReadonlyArray<StoryMissionSpec>;
  onOpenMissionInGuide?: (missionId: string) => void;
  onInspectLeonidaSector?: (location: ResolvedLocation) => void;
}

export function LocationInspector({
  location,
  elevationGrid,
  theme,
  isOrigin,
  isDiscovered,
  triviaAnswer,
  onToggleDiscovered,
  onAnswerTrivia,
  onClose,
  onRouteHere,
  onSetOrigin,
  onAddRouteStop,
  onFocus3D,
  onHideLocation,
  customYoutubeUrl,
  onSaveCustomYoutubeUrl,
  onCaptureAndCopyScreenshot,
  onSaveLocationScreenshot,
  onCaptureLocationShotForShare,
  isCapturingSnapshot = false,
  rightDrawerOpen = false,
  compactTopOffset = false,
  missions = GTA6_STORY_MISSIONS,
  onOpenMissionInGuide,
  onInspectLeonidaSector,
}: LocationInspectorProps) {
  const hasIg = Boolean(location.inGamePhotoUrl);
  const missionPoster = resolvePoiPoster(location);
  const linkedMission = resolveLinkedMissionForPoi(location, missions);

  // Default to the crisp high-resolution Mission Key-Art Poster for every clicked POI
  const [photoTab, setPhotoTab] = useState<'poster' | 'ig'>('poster');
  const [imgFailed, setImgFailed] = useState(false);
  const [posterLightboxOpen, setPosterLightboxOpen] = useState(false);
  const [editingYoutube, setEditingYoutube] = useState(false);
  const [youtubeDraft, setYoutubeDraft] = useState(customYoutubeUrl ?? '');
  const [youtubeError, setYoutubeError] = useState<string | null>(null);
  const [keepFeedback, setKeepFeedback] = useState<string | null>(null);

  useEffect(() => {
    setPhotoTab('poster');
    setImgFailed(false);
    setPosterLightboxOpen(false);
    setEditingYoutube(false);
    setYoutubeDraft(customYoutubeUrl ?? '');
    setYoutubeError(null);
    setKeepFeedback(null);
  }, [
    location.seed.id,
    location.inGamePhotoUrl,
    customYoutubeUrl,
  ]);

  useEffect(() => {
    if (!posterLightboxOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setPosterLightboxOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [posterLightboxOpen]);

  const activePhotoUrl =
    photoTab === 'ig'
      ? location.inGamePhotoUrl ?? missionPoster.src
      : missionPoster.src;

  const layer = LEONIDA_LAYERS.find((l) => l.id === location.seed.layerId);
  const accent =
    theme === 'dark'
      ? layer?.darkAccentHex ?? '#FFB458'
      : layer?.lightAccentHex ?? '#C9349B';

  const isCollectible = location.seed.layerId === 'collectibles';
  const activities = location.seed.activities ?? [];
  const trivia = location.seed.trivia;

  const worldPt =
    location.worldPoint ?? legacyMapPointToGtadbWorld(location.mapPoint);
  const elevMeters = sampleElevationMeters(elevationGrid, worldPt.x, worldPt.y);

  const cleanTags = (location.gtadbCategories ?? []).slice(0, 5);
  const poiChapter = resolvePoiChapter(location);
  const ytLink = resolvePoiYoutubeLink(location, customYoutubeUrl);
  const shipwreckSpec = getShipwreckSiteSpec(location);
  const wikigtaviUrl =
    location.wikiSourceUrl ??
    location.websiteUri ??
    buildWikigtaviLocationUrl({
      label: location.seed.gameLabel,
      regionId: location.seed.regionId,
      district: location.seed.gameDistrict,
      categoryLabel: location.seed.subCategoryLabel ?? location.seed.categoryHint,
    });

  const showKeepStatus = (msg: string) => {
    setKeepFeedback(msg);
    window.setTimeout(() => {
      setKeepFeedback((cur) => (cur === msg ? null : cur));
    }, 3200);
  };

  const handleSaveYoutube = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = youtubeDraft.trim();
    if (!trimmed) {
      onSaveCustomYoutubeUrl(location.seed.id, null);
      setYoutubeError(null);
      setEditingYoutube(false);
      return;
    }
    const safe = sanitizeYoutubeUrl(trimmed);
    if (!safe) {
      setYoutubeError('Enter a valid youtube.com or youtu.be URL.');
      return;
    }
    onSaveCustomYoutubeUrl(location.seed.id, safe);
    setYoutubeDraft(safe);
    setYoutubeError(null);
    setEditingYoutube(false);
  };

  const handleCopyKeepNote = async () => {
    const noteText = formatPoiKeepNote(location, {
      chapter: poiChapter,
      elevMeters,
      youtubeUrl: ytLink.url,
      isDiscovered,
    });
    const ok = await copyTextToClipboard(noteText);
    showKeepStatus(
      ok
        ? 'Note copied — paste directly into Google Keep.'
        : 'Clipboard blocked — copy details manually.'
    );
  };

  const handleCopyMapShot = async () => {
    const result = await onCaptureAndCopyScreenshot(location);
    if (result === 'copied') {
      showKeepStatus('Screenshot copied & saved — paste in Keep.');
    } else if (result === 'downloaded') {
      showKeepStatus('PNG downloaded & saved — drop into Keep.');
    } else {
      showKeepStatus('Unable to capture map screenshot right now.');
    }
  };

  const handleSaveMapShot = async () => {
    if (onSaveLocationScreenshot) {
      const ok = await onSaveLocationScreenshot(location);
      showKeepStatus(
        ok
          ? 'PNG screenshot saved to your device & Saved Places.'
          : 'Unable to save map screenshot right now.'
      );
      return;
    }
    const fallback = await onCaptureAndCopyScreenshot(location);
    showKeepStatus(
      fallback !== 'failed'
        ? 'Screenshot saved to Saved Places.'
        : 'Unable to save map screenshot right now.'
    );
  };

  const handleShareToConsole = async (platform: ConsoleSharePlatform) => {
    const label = platform === 'xbox' ? 'Xbox Messages' : 'PlayStation Messages';
    const messageText = formatPoiConsoleMessage(location, platform, {
      chapter: poiChapter,
      elevMeters,
      youtubeUrl: ytLink.url,
      isDiscovered,
    });
    const captured = onCaptureLocationShotForShare
      ? await onCaptureLocationShotForShare(location)
      : null;
    const res = await shareWithConsoleMessenger({
      platform,
      title: `${location.seed.gameLabel} · GTA 6 Leonida`,
      text: messageText,
      imageDataUrl: captured?.imageDataUrl,
      filename: captured?.filename,
    });
    if (res.status === 'shared') {
      showKeepStatus(
        res.pngSaved
          ? `Shared note & PNG screenshot to ${label}.`
          : `Shared note to ${label}.`
      );
    } else if (res.status === 'copied') {
      showKeepStatus(
        res.pngSaved
          ? `Copied ${label} text & saved PNG screenshot — paste in ${label}.`
          : `Copied ${label} text — paste in ${label}.`
      );
    } else if (res.status === 'cancelled') {
      showKeepStatus(`Cancelled ${label} share.`);
    } else {
      showKeepStatus(`Unable to share to ${label} right now.`);
    }
  };

  return (
    <section
      aria-label={`Details for ${location.seed.gameLabel}`}
      data-testid="location-inspector"
      className={`absolute ${
        compactTopOffset
          ? 'top-3 max-h-[calc(100%-4.5rem)]'
          : 'top-[106px] md:top-[62px] max-h-[calc(100%-11.5rem)] md:max-h-[calc(100%-9.25rem)]'
      } z-20 w-[min(348px,calc(100%-2rem))] flex flex-col vice-glass-panel vice-popover-pop-down origin-top-right rounded-2xl overflow-hidden transition-[right] duration-200 ease-[cubic-bezier(0.34,1.26,0.64,1)] motion-reduce:transition-none ${
        rightDrawerOpen ? 'right-4 lg:right-[336px]' : 'right-4'
      }`}
    >
      {/* High-Resolution Mission Key-Art Poster Header with Optional Photo Switcher */}
      <div className="group relative h-48 w-full shrink-0 bg-[#160921] overflow-hidden">
        <button
          type="button"
          onClick={() => setPosterLightboxOpen(true)}
          aria-label={`Expand poster artwork for ${location.seed.gameLabel}`}
          data-testid="inspector-poster-expand-btn"
          className="block w-full h-full cursor-zoom-in focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-[#FFB458]"
        >
          <img
            src={imgFailed ? missionPoster.src : activePhotoUrl}
            alt={
              photoTab === 'poster'
                ? `${location.seed.gameLabel} — ${missionPoster.alt}`
                : location.seed.gameLabel
            }
            referrerPolicy="no-referrer"
            onError={() => {
              if (!imgFailed && photoTab !== 'poster') {
                setImgFailed(true);
              }
            }}
            className="w-full h-full object-cover transition-transform duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-[1.03]"
          />
        </button>

        <div
          className="absolute inset-0 bg-gradient-to-t from-[#140620]/94 via-[#140620]/32 to-black/15 pointer-events-none"
          aria-hidden="true"
        />

        {/* Poster / In-Game Switcher (only shown if in-game GTADB photo exists) */}
        {hasIg && (
          <div
            role="group"
            aria-label="Artwork and photo view"
            className="absolute top-2.5 left-2.5 inline-flex items-center p-0.5 rounded-full bg-[#160921]/92 border border-white/20"
          >
            <button
              type="button"
              onClick={() => {
                setPhotoTab('poster');
                setImgFailed(false);
              }}
              aria-pressed={photoTab === 'poster'}
              className={`px-2.5 py-1 text-[10px] font-semibold rounded-full transition-colors whitespace-nowrap cursor-pointer ${
                photoTab === 'poster'
                  ? 'bg-[#FFB458] text-[#240A3D]'
                  : 'text-white/90 hover:text-white'
              }`}
            >
              Poster
            </button>
            <button
              type="button"
              onClick={() => {
                setPhotoTab('ig');
                setImgFailed(false);
              }}
              aria-pressed={photoTab === 'ig'}
              className={`px-2.5 py-1 text-[10px] font-semibold rounded-full transition-colors whitespace-nowrap cursor-pointer ${
                photoTab === 'ig'
                  ? 'bg-[#FFB458] text-[#240A3D]'
                  : 'text-white/90 hover:text-white'
              }`}
            >
              In-Game
            </button>
          </div>
        )}

        <div className="absolute top-2.5 right-2.5 flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setPosterLightboxOpen(true)}
            aria-label="View full poster"
            title="View full poster"
            className="min-w-8 min-h-8 flex items-center justify-center rounded-full bg-[#240A3D]/80 text-white hover:bg-[#3B146B] border border-white/20 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-[#FFB458]"
          >
            <Maximize2 className="w-3.5 h-3.5" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close details"
            className="min-w-8 min-h-8 flex items-center justify-center rounded-full bg-[#240A3D]/80 text-white hover:bg-[#3B146B] border border-white/20 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-[#FFB458]"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <div className="absolute bottom-3 left-3.5 right-3.5 text-white pointer-events-none">
          <div className="text-[11px] text-[#FFD6E8] font-medium truncate">
            {location.seed.regionName}
            {location.county ? ` · ${location.county}` : ''} ·{' '}
            {location.seed.subCategoryLabel ?? layer?.label ?? 'Location'}
          </div>
          <h2 className="font-display text-xl font-extrabold leading-tight truncate drop-shadow-sm">
            {location.seed.gameLabel}
          </h2>
        </div>
      </div>

      {/* Scrollable Body Content */}
      <div className="p-4 space-y-3.5 overflow-y-auto flex-1">
        {/* Neighborhood & Checklist Toggle */}
        <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-[#C9349B]/18 dark:border-white/14">
          <div className="min-w-0">
            <div className="text-xs font-semibold text-[#240B3D] dark:text-white truncate">
              {location.seed.gameDistrict}
            </div>
            <div className="text-[11px] text-[#5F3873] dark:text-[#E8C0DA] truncate mt-0.5">
              {location.seed.sourceTag} · Chapter {resolvePoiChapter(location)}
              {location.gtadbId ? ` · ID ${location.gtadbId}` : ''}
            </div>
            {shipwreckSpec && (
              <div
                data-testid="inspector-shipwreck-depth"
                className="text-[11px] font-semibold text-[#0E7490] dark:text-[#5EEAD4] truncate mt-0.5"
              >
                {formatShipwreckDepthSummary(shipwreckSpec)}
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={() => onToggleDiscovered(location.seed.id)}
            aria-pressed={isDiscovered}
            data-testid="toggle-discovered-btn"
            className={`min-h-8 px-2.5 py-1 text-xs font-semibold rounded-lg border inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
              isDiscovered
                ? 'border-emerald-500/70 bg-emerald-500/15 text-emerald-800 dark:text-[#86F8CC]'
                : 'border-[#C9349B]/28 dark:border-white/22 text-[#3B146B] dark:text-[#FFE3EE] hover:bg-[#C9349B]/10 dark:hover:bg-white/12'
            }`}
          >
            {isDiscovered ? (
              <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
            ) : (
              <Circle className="w-3.5 h-3.5" aria-hidden="true" />
            )}
            <span>
              {isDiscovered
                ? isCollectible
                  ? 'Collected'
                  : 'Discovered'
                : isCollectible
                  ? 'Mark collected'
                  : 'Mark discovered'}
            </span>
          </button>
        </div>

        {/* Leonida Classification & Lore Note (Unboxed, Zero Static Pills) */}
        <div className="space-y-2">
          {location.seed.categoryHint && (
            <p className="text-xs text-[#4A2260] dark:text-[#F4D2E8] flex items-start gap-1.5">
              <MapPin
                className="w-3.5 h-3.5 shrink-0 mt-0.5"
                style={{ color: accent }}
                aria-hidden="true"
              />
              <span>
                <span className="font-semibold text-[#240B3D] dark:text-white">
                  Leonida classification:
                </span>{' '}
                {location.seed.categoryHint}
              </span>
            </p>
          )}
          <p className="text-xs text-[#4A2260] dark:text-[#F4D2E8] leading-relaxed">
            {location.seed.gameNote}
          </p>
          {cleanTags.length > 0 && (
            <div className="text-[11px] text-[#6B4380] dark:text-[#E8C0DA] capitalize">
              Categories: {cleanTags.join(' · ')}
            </div>
          )}
        </div>

        {/* Available Activities */}
        {activities.length > 0 && (
          <div className="pt-2.5 border-t border-[#C9349B]/18 dark:border-white/14 space-y-1.5">
            <h3 className="text-xs font-semibold text-[#240B3D] dark:text-white flex items-center gap-1.5">
              <Compass
                className="w-3.5 h-3.5 text-[#C9349B] dark:text-[#FFB458]"
                aria-hidden="true"
              />
              <span>Activities here</span>
            </h3>
            <ul className="space-y-1 text-xs text-[#4A2260] dark:text-[#F4D2E8]">
              {activities.map((activity, idx) => (
                <li key={idx} className="flex items-start gap-2">
                  <span
                    className="w-1.5 h-1.5 rounded-full mt-1.5 shrink-0"
                    style={{ backgroundColor: accent }}
                    aria-hidden="true"
                  />
                  <span className="leading-snug">{activity}</span>
                </li>
              ))}
            </ul>
          </div>
        )}

        {/* Interactive Lore Trivia */}
        {trivia && (
          <div
            data-testid="poi-trivia-card"
            className="p-3 rounded-xl vice-subsurface space-y-2"
          >
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-xs font-semibold text-[#240B3D] dark:text-white flex items-center gap-1.5">
                <HelpCircle
                  className="w-3.5 h-3.5 text-[#C9349B] dark:text-[#FFB458]"
                  aria-hidden="true"
                />
                <span>Leonida Lore Trivia</span>
              </h3>
              {triviaAnswer && (
                <span
                  className={`text-[11px] font-semibold ${
                    triviaAnswer.isCorrect
                      ? 'text-emerald-700 dark:text-[#86F8CC]'
                      : 'text-rose-700 dark:text-[#FFA3B0]'
                  }`}
                >
                  {triviaAnswer.isCorrect ? 'Correct' : 'Answered'}
                </span>
              )}
            </div>

            <p className="text-xs text-[#240B3D] dark:text-white font-medium leading-snug">
              {trivia.question}
            </p>

            <div className="space-y-1.5">
              {trivia.options.map((option, idx) => {
                const isSelected = triviaAnswer?.selectedIndex === idx;
                const isCorrectOpt = trivia.correctIndex === idx;
                const answered = Boolean(triviaAnswer);

                let btnClass =
                  'border-[#C9349B]/22 dark:border-white/18 bg-white/80 dark:bg-[#230B3D]/70 text-[#240B3D] dark:text-white hover:bg-[#C9349B]/10 dark:hover:bg-white/12';
                if (answered) {
                  if (isCorrectOpt) {
                    btnClass =
                      'border-emerald-500/80 bg-emerald-500/18 text-emerald-950 dark:text-[#D1FAE5] font-semibold';
                  } else if (isSelected) {
                    btnClass =
                      'border-rose-500/80 bg-rose-500/18 text-rose-950 dark:text-[#FFE4E6]';
                  } else {
                    btnClass =
                      'border-[#C9349B]/14 dark:border-white/10 bg-white/40 dark:bg-black/20 text-[#7C568F] dark:text-[#CFA9C6]';
                  }
                }

                return (
                  <button
                    key={idx}
                    type="button"
                    disabled={answered}
                    onClick={() =>
                      onAnswerTrivia(
                        location.seed.id,
                        idx,
                        idx === trivia.correctIndex
                      )
                    }
                    className={`w-full text-left min-h-8 px-2.5 py-1.5 text-xs rounded-md border flex items-center justify-between gap-2 transition-colors ${
                      answered ? 'cursor-default' : 'cursor-pointer'
                    } ${btnClass}`}
                  >
                    <span className="leading-snug">{option}</span>
                    {answered && isCorrectOpt && (
                      <CheckCircle2
                        className="w-3.5 h-3.5 text-emerald-600 dark:text-[#5EF2B8] shrink-0"
                        aria-hidden="true"
                      />
                    )}
                    {answered && isSelected && !isCorrectOpt && (
                      <XCircle
                        className="w-3.5 h-3.5 text-rose-600 dark:text-[#F87572] shrink-0"
                        aria-hidden="true"
                      />
                    )}
                  </button>
                );
              })}
            </div>

            {triviaAnswer && (
              <p className="text-[11px] text-[#5F3873] dark:text-[#F2CCE2] leading-relaxed pt-1 border-t border-[#C9349B]/18 dark:border-white/12">
                {trivia.explanation}
              </p>
            )}
          </div>
        )}

        {/* Exact Coordinates, Elevation & Primary Open Source Link (WikiGTAVI) */}
        <div className="flex items-center justify-between gap-2 text-[11px] font-mono-tabular text-[#5F3873] dark:text-[#E8C0DA] pt-1">
          <span className="truncate">
            {formatGtadbMeters(worldPt.x, worldPt.y)} · Elev{' '}
            {formatElevationMeters(elevMeters)}
          </span>
          <a
            href={wikigtaviUrl}
            target="_blank"
            rel="noopener noreferrer"
            data-testid="inspector-wikigtavi-link"
            className="inline-flex items-center gap-1 text-[#A3217D] dark:text-[#FFB458] hover:underline font-sans font-semibold whitespace-nowrap shrink-0"
          >
            <span>WikiGTAVI</span>
            <ExternalLink className="w-3 h-3 shrink-0" aria-hidden="true" />
          </a>
        </div>

        {/* Mission Video Support (Smart YouTube Walkthrough + Custom URL) */}
        <div className="pt-2.5 border-t border-[#C9349B]/18 dark:border-white/14 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-[#240B3D] dark:text-white">
              Mission video support
            </span>
            <button
              type="button"
              data-testid="poi-youtube-edit-btn"
              onClick={() => {
                setEditingYoutube((v) => !v);
                setYoutubeDraft(customYoutubeUrl ?? '');
                setYoutubeError(null);
              }}
              className="text-[11px] font-semibold text-[#A3217D] dark:text-[#FFB458] hover:underline inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Link2 className="w-3 h-3" aria-hidden="true" />
              <span>{ytLink.isCustom ? 'Edit URL' : 'Custom URL'}</span>
            </button>
          </div>

          <a
            href={ytLink.url}
            target="_blank"
            rel="noopener noreferrer"
            data-testid="poi-youtube-link"
            className="w-full min-h-9 px-3 py-2 rounded-lg border border-[#C9349B]/30 dark:border-[#FFB458]/35 bg-[#C9349B]/10 dark:bg-[#2A0E49]/70 hover:bg-[#C9349B]/16 dark:hover:bg-[#3B146B]/85 text-[#240B3D] dark:text-white text-xs font-semibold flex items-center justify-between gap-2 transition-colors"
          >
            <span className="inline-flex items-center gap-2 min-w-0">
              <PlayCircle
                className="w-4 h-4 text-[#D92D4B] dark:text-[#FF7B89] shrink-0"
                aria-hidden="true"
              />
              <span className="truncate">{ytLink.label}</span>
            </span>
            <ExternalLink
              className="w-3.5 h-3.5 text-[#7A2A6A] dark:text-[#FFB458] shrink-0"
              aria-hidden="true"
            />
          </a>

          {editingYoutube && (
            <form
              onSubmit={handleSaveYoutube}
              className="p-2.5 rounded-lg vice-subsurface space-y-2"
            >
              <input
                type="url"
                aria-label="Custom YouTube mission guide URL"
                data-testid="poi-youtube-url-input"
                value={youtubeDraft}
                onChange={(e) => {
                  setYoutubeDraft(e.target.value);
                  if (youtubeError) setYoutubeError(null);
                }}
                placeholder="https://youtube.com/watch?v=..."
                className="w-full min-h-8 px-2.5 py-1 text-xs rounded-md vice-input"
              />
              {youtubeError && (
                <p
                  role="alert"
                  className="text-[11px] font-medium text-rose-700 dark:text-[#FFA3B0]"
                >
                  {youtubeError}
                </p>
              )}
              <div className="flex items-center justify-between gap-2">
                {ytLink.isCustom ? (
                  <button
                    type="button"
                    data-testid="poi-youtube-reset-btn"
                    onClick={() => {
                      onSaveCustomYoutubeUrl(location.seed.id, null);
                      setYoutubeDraft('');
                      setYoutubeError(null);
                      setEditingYoutube(false);
                    }}
                    className="text-[11px] font-medium text-[#5F3873] dark:text-[#E8C0DA] hover:text-[#240B3D] dark:hover:text-white inline-flex items-center gap-1 cursor-pointer"
                  >
                    <RotateCcw className="w-3 h-3" aria-hidden="true" />
                    <span>Reset to search</span>
                  </button>
                ) : (
                  <span className="text-[10px] text-[#5F3873] dark:text-[#E8C0DA]">
                    youtube.com or youtu.be
                  </span>
                )}
                <button
                  type="submit"
                  data-testid="poi-youtube-save-btn"
                  className="min-h-7 px-2.5 py-1 text-[11px] font-semibold rounded-md vice-cta-primary whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Save link
                </button>
              </div>
            </form>
          )}
        </div>

        {/* Google Keep & Console Share Support */}
        <div className="pt-2.5 border-t border-[#C9349B]/18 dark:border-white/14 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-[#240B3D] dark:text-white">
              Google Keep &amp; Share
            </span>
            <a
              href={GOOGLE_KEEP_URL}
              target="_blank"
              rel="noopener noreferrer"
              data-testid="inspector-open-keep-link"
              className="text-[11px] font-semibold text-[#A3217D] dark:text-[#FFB458] hover:underline inline-flex items-center gap-1 whitespace-nowrap shrink-0"
            >
              <span>Open Keep</span>
              <ExternalLink className="w-3 h-3" aria-hidden="true" />
            </a>
          </div>

          <div className="grid grid-cols-3 gap-1.5">
            <button
              type="button"
              data-testid="inspector-copy-keep-note-btn"
              onClick={() => void handleCopyKeepNote()}
              className="min-h-8 px-2 py-1.5 text-[11px] font-semibold rounded-lg border border-[#C9349B]/26 dark:border-white/22 text-[#3B146B] dark:text-[#FFE3EE] hover:bg-[#C9349B]/10 dark:hover:bg-white/12 inline-flex items-center justify-center gap-1 whitespace-nowrap cursor-pointer transition-colors"
            >
              <ClipboardCopy className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Copy note</span>
            </button>

            <button
              type="button"
              data-testid="inspector-copy-keep-shot-btn"
              disabled={isCapturingSnapshot}
              onClick={() => void handleCopyMapShot()}
              className="min-h-8 px-2 py-1.5 text-[11px] font-semibold rounded-lg border border-[#C9349B]/26 dark:border-white/22 text-[#3B146B] dark:text-[#FFE3EE] hover:bg-[#C9349B]/10 dark:hover:bg-white/12 disabled:opacity-60 inline-flex items-center justify-center gap-1 whitespace-nowrap cursor-pointer transition-colors"
            >
              {isCapturingSnapshot ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" aria-hidden="true" />
              ) : (
                <ImageIcon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              )}
              <span>{isCapturingSnapshot ? 'Busy...' : 'Copy shot'}</span>
            </button>

            <button
              type="button"
              data-testid="inspector-save-keep-shot-btn"
              disabled={isCapturingSnapshot}
              onClick={() => void handleSaveMapShot()}
              className="min-h-8 px-2 py-1.5 text-[11px] font-semibold rounded-lg border border-[#C9349B]/26 dark:border-white/22 text-[#3B146B] dark:text-[#FFE3EE] hover:bg-[#C9349B]/10 dark:hover:bg-white/12 disabled:opacity-60 inline-flex items-center justify-center gap-1 whitespace-nowrap cursor-pointer transition-colors"
            >
              <Download className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Save PNG</span>
            </button>
          </div>

          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              data-testid="inspector-share-xbox-btn"
              disabled={isCapturingSnapshot}
              onClick={() => void handleShareToConsole('xbox')}
              className="min-h-8 px-2.5 py-1.5 text-[11px] font-semibold rounded-lg border border-[#107C10]/45 dark:border-[#6EE7B7]/45 bg-[#107C10]/10 dark:bg-[#107C10]/25 text-[#14532D] dark:text-[#BBF7D0] hover:bg-[#107C10]/18 dark:hover:bg-[#107C10]/38 disabled:opacity-60 inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors"
            >
              <Gamepad2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Xbox Messages</span>
            </button>

            <button
              type="button"
              data-testid="inspector-share-psn-btn"
              disabled={isCapturingSnapshot}
              onClick={() => void handleShareToConsole('playstation')}
              className="min-h-8 px-2.5 py-1.5 text-[11px] font-semibold rounded-lg border border-[#006FCD]/45 dark:border-[#7DD3FC]/45 bg-[#006FCD]/10 dark:bg-[#006FCD]/25 text-[#0C4A6E] dark:text-[#BAE6FD] hover:bg-[#006FCD]/18 dark:hover:bg-[#006FCD]/38 disabled:opacity-60 inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors"
            >
              <MessageSquare className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>PS Messages</span>
            </button>
          </div>

          <div className="flex items-center justify-between gap-2 text-[11px] text-[#5F3873] dark:text-[#E8C0DA]">
            <span>Console portals:</span>
            <div className="flex items-center gap-3">
              <a
                href={XBOX_MESSAGES_URL}
                target="_blank"
                rel="noopener noreferrer"
                data-testid="inspector-open-xbox-link"
                className="font-semibold text-[#15803D] dark:text-[#86EFAC] hover:underline inline-flex items-center gap-1 whitespace-nowrap"
              >
                <span>Xbox</span>
                <ExternalLink className="w-3 h-3" aria-hidden="true" />
              </a>
              <a
                href={PLAYSTATION_APP_URL}
                target="_blank"
                rel="noopener noreferrer"
                data-testid="inspector-open-psn-link"
                className="font-semibold text-[#0369A1] dark:text-[#7DD3FC] hover:underline inline-flex items-center gap-1 whitespace-nowrap"
              >
                <span>PlayStation App</span>
                <ExternalLink className="w-3 h-3" aria-hidden="true" />
              </a>
            </div>
          </div>

          {keepFeedback && (
            <p
              role="status"
              data-testid="inspector-keep-feedback"
              className="text-[11px] font-medium text-emerald-800 dark:text-[#86F8CC] flex items-start gap-1.5"
            >
              <Check className="w-3.5 h-3.5 shrink-0 mt-0.5" aria-hidden="true" />
              <span>{keepFeedback}</span>
            </p>
          )}
        </div>

        {/* Actions */}
        <div className="grid grid-cols-2 gap-2 pt-1">
          <button
            type="button"
            onClick={() => onRouteHere(location)}
            className="min-h-9 px-2.5 py-1.5 text-xs font-semibold rounded-lg vice-cta-primary inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer"
          >
            <Navigation className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Route here</span>
          </button>

          <button
            type="button"
            onClick={() => onSetOrigin(location)}
            aria-pressed={isOrigin}
            className={`min-h-9 px-2.5 py-1.5 text-xs font-semibold rounded-lg border inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer ${
              isOrigin
                ? 'border-[#C9349B] dark:border-[#FFB458]/80 bg-[#C9349B]/14 dark:bg-[#FFB458]/18 text-[#8F196D] dark:text-[#FFE8C8]'
                : 'border-[#C9349B]/24 dark:border-white/20 text-[#3B146B] dark:text-[#FFE3EE] hover:bg-[#C9349B]/10 dark:hover:bg-white/12'
            }`}
          >
            <Flag className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{isOrigin ? 'Start set' : 'Set start'}</span>
          </button>

          <button
            type="button"
            onClick={() => onAddRouteStop(location)}
            className="min-h-9 px-2.5 py-1.5 text-xs font-semibold rounded-lg border border-[#C9349B]/24 dark:border-white/20 text-[#3B146B] dark:text-[#FFE3EE] hover:bg-[#C9349B]/10 dark:hover:bg-white/12 inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Add stop</span>
          </button>

          <button
            type="button"
            onClick={() => onFocus3D(location)}
            className="min-h-9 px-2.5 py-1.5 text-xs font-semibold rounded-lg border border-[#C9349B]/24 dark:border-white/20 text-[#3B146B] dark:text-[#FFE3EE] hover:bg-[#C9349B]/10 dark:hover:bg-white/12 inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer"
          >
            <Building2 className="w-3.5 h-3.5" aria-hidden="true" />
            <span>3D view</span>
          </button>

          {onOpenMissionInGuide && (
            <button
              type="button"
              data-testid="inspector-open-mission-guide-btn"
              onClick={() => onOpenMissionInGuide(linkedMission.id)}
              className="col-span-2 min-h-9 px-3 py-1.5 text-xs font-semibold rounded-lg border border-[#BE185D]/35 dark:border-[#F472B6]/40 bg-[#BE185D]/10 dark:bg-[#F472B6]/14 text-[#3B0F4C] dark:text-[#FDF4FF] hover:bg-[#BE185D]/18 dark:hover:bg-[#F472B6]/22 inline-flex items-center justify-center gap-1.5 whitespace-nowrap transition-colors cursor-pointer"
            >
              <BookOpen className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span className="truncate">
                Walkthrough: {linkedMission.code} · {linkedMission.title}
              </span>
            </button>
          )}

          {onInspectLeonidaSector && (
            <button
              type="button"
              data-testid="inspector-leonida-sector-btn"
              onClick={() => onInspectLeonidaSector(location)}
              className="col-span-2 min-h-8 px-2.5 py-1.5 text-xs font-semibold rounded-lg border border-[#C9349B]/26 dark:border-[#F472B6]/32 bg-[#FDF2F8]/70 dark:bg-[#2F144A]/70 text-[#3B0F4C] dark:text-[#FDF4FF] hover:bg-[#FCE7F3] dark:hover:bg-[#3F1961] inline-flex items-center justify-center gap-1.5 whitespace-nowrap transition-colors cursor-pointer"
            >
              <Compass className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Inspect Leonida Sector</span>
            </button>
          )}

          <button
            type="button"
            data-testid="inspector-hide-marker-btn"
            onClick={() => onHideLocation(location.seed.id)}
            className="col-span-2 min-h-8 px-2.5 py-1.5 text-xs font-medium rounded-lg border border-[#C9349B]/20 dark:border-white/16 text-[#5F3873] dark:text-[#E8C0DA] hover:text-[#240B3D] dark:hover:text-white hover:bg-[#C9349B]/8 dark:hover:bg-white/10 inline-flex items-center justify-center gap-1.5 whitespace-nowrap transition-colors cursor-pointer"
          >
            <EyeOff className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>Hide marker from map</span>
          </button>
        </div>
      </div>

      {/* Full-Resolution Poster Lightbox */}
      {posterLightboxOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Full poster for ${location.seed.gameLabel}`}
          data-testid="inspector-poster-lightbox"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-8 bg-[#0E0418]/92"
          onClick={() => setPosterLightboxOpen(false)}
        >
          <div
            className="relative w-full max-w-4xl rounded-2xl overflow-hidden shadow-[0_24px_64px_rgba(0,0,0,0.65)] border border-white/18 bg-[#160921]"
            onClick={(e) => e.stopPropagation()}
          >
            <img
              src={imgFailed ? missionPoster.src : activePhotoUrl}
              alt={`${location.seed.gameLabel} — ${missionPoster.alt}`}
              referrerPolicy="no-referrer"
              className="w-full max-h-[76vh] object-cover"
            />
            <div className="p-4 flex items-center justify-between gap-4 bg-[#160921] text-white">
              <div className="min-w-0">
                <div className="font-display text-xl font-extrabold truncate">
                  {location.seed.gameLabel}
                </div>
                <p className="text-xs text-[#E9D5FF]/80 truncate">
                  {missionPoster.caption} · {location.seed.gameDistrict} ·
                  Chapter {poiChapter}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPosterLightboxOpen(false)}
                aria-label="Close full poster"
                className="min-h-9 px-3.5 py-1.5 rounded-xl vice-cta-primary text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
