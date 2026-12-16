import { type ChangeEvent, useRef, useState } from 'react';
import {
  AlertCircle,
  BookmarkCheck,
  CheckCircle2,
  Download,
  Info,
  LogOut,
  RotateCcw,
  Save,
  SlidersHorizontal,
  Sparkles,
  Upload,
  User,
} from 'lucide-react';
import type { GoogleProfileState } from '../hooks/useGoogleProfile';
import type {
  ChecklistProgress,
  ConfirmActionRequest,
  ProfileBackupDocument,
  ResolvedLocation,
  UserMapPreferences,
} from '../types/map';
import type { ChecklistStats } from '../utils/mapLogic';
import {
  buildProfileBackupDocument,
  parseProfileBackupDocument,
} from '../utils/profileStorage';
import { GoogleSignInButton } from './GoogleSignInButton';

interface ProfilePanelProps {
  googleProfile: GoogleProfileState;
  locations: ResolvedLocation[];
  checklistProgress: ChecklistProgress;
  checklistStats: ChecklistStats;
  preferences: UserMapPreferences;
  localPresetUpdatedAt: string | null;
  onSaveLocalPreset: () => void;
  onRestoreLocalPreset: () => boolean;
  onResetLocalPreset: () => void;
  tutorialLearnedCount: number;
  tutorialTotalCount: number;
  onApplyProfileImport: (backup: ProfileBackupDocument) => void;
  onResetPreferences: () => void;
  onOpenTutorial: () => void;
  onRequestConfirm: (req: ConfirmActionRequest) => void;
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'G';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function ProfilePanel({
  googleProfile,
  locations,
  checklistProgress,
  checklistStats,
  preferences,
  localPresetUpdatedAt,
  onSaveLocalPreset,
  onRestoreLocalPreset,
  onResetLocalPreset,
  tutorialLearnedCount,
  tutorialTotalCount,
  onApplyProfileImport,
  onResetPreferences,
  onOpenTutorial,
  onRequestConfirm,
}: ProfilePanelProps) {
  const { user, configured, signingIn, feedback, signInWithGoogle, signOut } =
    googleProfile;
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [backupFeedback, setBackupFeedback] = useState<{
    tone: 'ok' | 'error';
    text: string;
  } | null>(null);
  const [localPresetFeedback, setLocalPresetFeedback] = useState<{
    tone: 'ok' | 'error';
    text: string;
  } | null>(null);

  const discoveryPct =
    checklistStats.totalLocations > 0
      ? Math.min(
          100,
          Math.round(
            (checklistStats.discoveredCount / checklistStats.totalLocations) *
              100
          )
        )
      : 0;

  const collectiblesPct =
    checklistStats.totalCollectibles > 0
      ? Math.min(
          100,
          Math.round(
            (checklistStats.collectedCount / checklistStats.totalCollectibles) *
              100
          )
        )
      : 0;

  const enabledLayerCount = Object.values(preferences.activeLayers).filter(
    Boolean
  ).length;
  const customYoutubeCount = Object.keys(preferences.customYoutubeLinks).length;
  const customWaypointCount = locations.filter(
    (loc) => loc.isCustomWaypoint
  ).length;

  const handleExportJson = () => {
    try {
      const backup = buildProfileBackupDocument({
        user,
        checklistProgress,
        preferences,
        locations,
      });
      const json = JSON.stringify(backup, null, 2);
      const blob = new Blob([json], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const dateStamp = new Date().toISOString().slice(0, 10);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = `gta-vi-planner-profile-${dateStamp}.json`;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      setBackupFeedback({
        tone: 'ok',
        text: `Exported ${backup.checklistProgress.discoveredIds.length} discoveries, preferences, and ${backup.customWaypoints.length} custom pins.`,
      });
    } catch (err) {
      setBackupFeedback({
        tone: 'error',
        text:
          err instanceof Error
            ? err.message
            : 'Unable to export profile backup.',
      });
    }
  };

  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setBackupFeedback(null);
    try {
      const rawText = await file.text();
      const parsed = parseProfileBackupDocument(rawText, preferences);
      const foundCount = parsed.checklistProgress.discoveredIds.length;
      const wpCount = parsed.customWaypoints.length;

      onRequestConfirm({
        title: 'Import profile backup?',
        description: `Restore map preferences and merge ${foundCount} discovered landmarks${
          wpCount > 0 ? ` and ${wpCount} custom waypoints` : ''
        } from "${file.name}" into your active profile.`,
        confirmLabel: 'Import Backup',
        destructive: false,
        onConfirm: () => {
          onApplyProfileImport(parsed);
          setBackupFeedback({
            tone: 'ok',
            text: `Imported "${file.name}" (${foundCount} discoveries & map preferences applied).`,
          });
        },
      });
    } catch (err) {
      setBackupFeedback({
        tone: 'error',
        text:
          err instanceof Error
            ? err.message
            : 'Could not read the selected JSON file.',
      });
    }
  };

  const handleRequestResetPreferences = () => {
    onRequestConfirm({
      title: 'Reset map preferences?',
      description:
        'Restore default wheel corner, marker display mode, Clean Focus, Story Chapter, and layer visibility. Your discovered landmarks and collectibles will stay intact.',
      confirmLabel: 'Reset Preferences',
      destructive: true,
      onConfirm: () => {
        onResetPreferences();
        setBackupFeedback({
          tone: 'ok',
          text: 'Map preferences reset to defaults. Checklist progress kept.',
        });
      },
    });
  };

  const markerModeLabel =
    preferences.markerMode === 'spotlight'
      ? 'Spotlight'
      : preferences.markerMode === 'sleep'
        ? 'Sleep'
        : 'Clusters';

  const handleSaveLocalPresetClick = () => {
    onSaveLocalPreset();
    setLocalPresetFeedback({
      tone: 'ok',
      text: 'Saved all map settings, active route, chapter, camera, and checklist to your local preset.',
    });
  };

  const handleRestoreLocalPresetClick = () => {
    const ok = onRestoreLocalPreset();
    setLocalPresetFeedback(
      ok
        ? {
            tone: 'ok',
            text: 'Restored map settings, active route, chapter, camera, and checklist from your local preset.',
          }
        : {
            tone: 'error',
            text: 'No saved local preset found yet. Make a change or click Save Preset first.',
          }
    );
  };

  const handleResetLocalPresetClick = () => {
    onRequestConfirm({
      title: 'Reset single local preset?',
      description:
        'Clear your saved local-only workspace preset and restore default settings. Optional Google Sign-In remains unaffected.',
      confirmLabel: 'Reset Preset',
      destructive: true,
      onConfirm: () => {
        onResetLocalPreset();
        setLocalPresetFeedback({
          tone: 'ok',
          text: 'Local preset cleared and workspace restored to defaults.',
        });
      },
    });
  };

  const formattedPresetTime = localPresetUpdatedAt
    ? new Date(localPresetUpdatedAt).toLocaleTimeString([], {
        hour: '2-digit',
        minute: '2-digit',
      })
    : null;

  return (
    <div
      data-testid="profile-panel"
      className="flex-1 overflow-y-auto p-4 space-y-4"
    >
      {/* Section 1: Single Local-Only Preset (No Sign-In Required) */}
      <section
        aria-label="Single local preset without sign-in"
        data-tutorial-target="local-preset-card"
        data-testid="local-preset-card"
        className="p-4 rounded-xl vice-subsurface space-y-3"
      >
        <div className="flex items-start gap-2.5">
          <div className="w-9 h-9 rounded-full bg-[#BE185D]/14 dark:bg-[#EC4899]/22 text-[#BE185D] dark:text-[#F472B6] flex items-center justify-center shrink-0">
            <BookmarkCheck className="w-4 h-4" aria-hidden="true" />
          </div>
          <div className="min-w-0 flex-1">
            <h2 className="font-display text-base font-bold uppercase tracking-wide text-[#240B3D] dark:text-white">
              Local Preset (No Sign-In)
            </h2>
            <p className="text-[11px] font-medium text-[#6B4380] dark:text-[#E8C5DB] mt-0.5">
              1 active preset · Auto-saved locally
              {formattedPresetTime ? ` · Updated ${formattedPresetTime}` : ''}
            </p>
          </div>
        </div>

        <p className="text-xs text-[#3B146B] dark:text-[#F3E8FF] leading-relaxed">
          Automatically saves your map settings, active multi-stop route, Story
          Chapter, camera view, and checklist into one local browser preset
          without signing in.
        </p>

        <div className="grid grid-cols-3 gap-1.5">
          <button
            type="button"
            onClick={handleSaveLocalPresetClick}
            data-testid="local-preset-save-btn"
            className="min-h-9 px-2 py-1.5 text-[11px] font-semibold rounded-lg vice-cta-primary inline-flex items-center justify-center gap-1 cursor-pointer whitespace-nowrap"
          >
            <Save className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>Save Preset</span>
          </button>
          <button
            type="button"
            onClick={handleRestoreLocalPresetClick}
            disabled={!localPresetUpdatedAt}
            data-testid="local-preset-restore-btn"
            className="min-h-9 px-2 py-1.5 text-[11px] font-semibold rounded-lg border border-[#C9349B]/30 dark:border-[#FFD5E4]/25 text-[#3B0F4C] dark:text-[#FDF4FF] hover:bg-[#C9349B]/10 dark:hover:bg-white/10 disabled:opacity-40 disabled:cursor-not-allowed inline-flex items-center justify-center gap-1 cursor-pointer whitespace-nowrap transition-colors"
          >
            <RotateCcw className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>Restore</span>
          </button>
          <button
            type="button"
            onClick={handleResetLocalPresetClick}
            data-testid="local-preset-reset-btn"
            className="min-h-9 px-2 py-1.5 text-[11px] font-medium rounded-lg border border-[#C9349B]/22 dark:border-white/18 text-[#5D2978] dark:text-[#E8C5DB] hover:text-rose-700 dark:hover:text-rose-300 hover:border-rose-400/60 inline-flex items-center justify-center gap-1 cursor-pointer whitespace-nowrap transition-colors"
          >
            <span>Reset</span>
          </button>
        </div>

        {localPresetFeedback && (
          <div
            role="status"
            data-testid="local-preset-status"
            className={`p-2.5 rounded-lg text-xs flex items-start gap-2 ${
              localPresetFeedback.tone === 'ok'
                ? 'bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-500/35 text-emerald-900 dark:text-emerald-200'
                : 'bg-rose-50 dark:bg-rose-950/60 border border-rose-500/35 text-rose-900 dark:text-rose-200'
            }`}
          >
            {localPresetFeedback.tone === 'ok' ? (
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
            ) : (
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
            )}
            <span>{localPresetFeedback.text}</span>
          </div>
        )}
      </section>

      {/* Section 2: Optional Google Profile Card */}
      <section
        aria-label="Google profile"
        className="p-4 rounded-xl vice-subsurface space-y-3"
      >
        {user ? (
          <>
            <div className="flex items-center gap-3">
              {user.avatarUrl ? (
                <img
                  src={user.avatarUrl}
                  alt={user.name}
                  referrerPolicy="no-referrer"
                  className="w-11 h-11 rounded-full object-cover shrink-0 border border-slate-300/70 dark:border-slate-600/70 shadow-sm"
                />
              ) : (
                <div className="w-11 h-11 rounded-full bg-gradient-to-br from-[#BE185D] to-[#7E22CE] text-white font-display font-bold text-base flex items-center justify-center shrink-0 shadow-sm">
                  {getInitials(user.name)}
                </div>
              )}
              <div className="min-w-0 flex-1">
                <div className="text-sm font-bold text-slate-900 dark:text-white truncate">
                  {user.name}
                </div>
                <div className="text-xs text-slate-600 dark:text-slate-300 truncate">
                  {user.email}
                </div>
                <div className="text-[11px] font-medium text-emerald-700 dark:text-emerald-300 mt-0.5">
                  Google profile active · Progress synced
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={signOut}
              data-testid="profile-signout-btn"
              className="w-full min-h-9 px-3 py-1.5 text-xs font-semibold rounded-lg border border-slate-300/80 dark:border-slate-600/70 text-slate-700 dark:text-slate-200 hover:bg-slate-900/5 dark:hover:bg-white/10 inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
            >
              <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Sign out of Google</span>
            </button>
          </>
        ) : (
          <>
            <div className="flex items-start gap-2.5">
              <div className="w-9 h-9 rounded-full bg-[#BE185D]/14 dark:bg-[#EC4899]/22 text-[#BE185D] dark:text-[#F472B6] flex items-center justify-center shrink-0">
                <User className="w-4 h-4" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <h2 className="font-display text-base font-bold uppercase tracking-wide text-slate-900 dark:text-white">
                  Google Profile
                </h2>
                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed mt-0.5">
                  Sign in with Google to keep your checklist discoveries,
                  Mission Tracker chapters, custom pins, and map preferences
                  synced across sessions.
                </p>
              </div>
            </div>

            <GoogleSignInButton
              onClick={() => void signInWithGoogle()}
              loading={signingIn}
              testId="profile-google-signin-btn"
            />

            {!configured && (
              <div className="p-2.5 rounded-lg bg-[#F6E3F4]/60 dark:bg-[#2B1242]/75 border border-[#A21CAF]/18 dark:border-[#F472B6]/22 text-[11px] text-[#4A1259] dark:text-[#F5D0FE] flex items-start gap-2">
                <Info
                  className="w-3.5 h-3.5 shrink-0 mt-0.5 text-[#BE185D] dark:text-[#F472B6]"
                  aria-hidden="true"
                />
                <span>
                  Browsing as Guest. Local progress and JSON backups are active
                  right now.
                </span>
              </div>
            )}
          </>
        )}

        {feedback && (
          <div
            className={`p-2.5 rounded-lg text-xs flex items-start gap-2 ${
              feedback.tone === 'ok'
                ? 'bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-500/35 text-emerald-800 dark:text-emerald-200'
                : feedback.tone === 'info'
                  ? 'bg-sky-50 dark:bg-sky-950/60 border border-sky-500/35 text-sky-900 dark:text-sky-200'
                  : 'bg-rose-50 dark:bg-rose-950/60 border border-rose-500/35 text-rose-800 dark:text-rose-200'
            }`}
          >
            {feedback.tone === 'ok' ? (
              <CheckCircle2
                className="w-4 h-4 shrink-0 mt-0.5"
                aria-hidden="true"
              />
            ) : feedback.tone === 'info' ? (
              <Info className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
            ) : (
              <AlertCircle
                className="w-4 h-4 shrink-0 mt-0.5"
                aria-hidden="true"
              />
            )}
            <span>{feedback.text}</span>
          </div>
        )}
      </section>

      {/* Section 2: Checklist Progress & Map Preferences Snapshot */}
      <section
        aria-label="Progress and saved preferences"
        className="p-4 rounded-xl vice-subsurface space-y-3"
      >
        <div className="flex items-center justify-between gap-2">
          <h3 className="font-display text-sm font-bold uppercase tracking-wide text-[#3B0F4C] dark:text-white flex items-center gap-1.5">
            <SlidersHorizontal
              className="w-3.5 h-3.5 text-[#BE185D] dark:text-[#F472B6]"
              aria-hidden="true"
            />
            <span>Saved Progress & Preferences</span>
          </h3>
          <button
            type="button"
            onClick={onOpenTutorial}
            data-testid="profile-replay-tutorial-btn"
            className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#BE185D] dark:text-[#F472B6] hover:underline cursor-pointer whitespace-nowrap"
          >
            <Sparkles className="w-3 h-3" aria-hidden="true" />
            <span>
              {tutorialLearnedCount < tutorialTotalCount
                ? `Continue guide (${tutorialLearnedCount}/${tutorialTotalCount})`
                : 'Replay guide'}
            </span>
          </button>
        </div>

        {/* Checklist Bars */}
        <div className="space-y-2">
          <div className="space-y-1">
            <div className="flex items-center justify-between text-[11px] font-mono-tabular text-slate-700 dark:text-slate-200">
              <span>Discovered Landmarks</span>
              <span>
                {checklistStats.discoveredCount}/
                {checklistStats.totalLocations} ({discoveryPct}%)
              </span>
            </div>
            <div className="h-1.5 w-full rounded-full bg-slate-900/12 dark:bg-white/12 overflow-hidden">
              <div
                className="h-full vice-progress-fill transition-all duration-200"
                style={{ width: `${discoveryPct}%` }}
              />
            </div>
          </div>

          <div className="space-y-1">
            <div className="flex items-center justify-between text-[11px] font-mono-tabular text-slate-700 dark:text-slate-200">
              <span>Collectibles & Trivia</span>
              <span>
                {checklistStats.collectedCount}/
                {checklistStats.totalCollectibles} ·{' '}
                {checklistStats.triviaCorrectCount}/
                {checklistStats.triviaAnsweredCount} trivia
              </span>
            </div>
            <div className="h-1.5 w-full rounded-full bg-slate-900/12 dark:bg-white/12 overflow-hidden">
              <div
                className="h-full bg-emerald-500 dark:bg-emerald-400 transition-all duration-200"
                style={{ width: `${collectiblesPct}%` }}
              />
            </div>
          </div>
        </div>

        {/* Active Map Preferences Readout */}
        <dl className="grid grid-cols-2 gap-2 pt-1 text-[11px]">
          <div className="p-2 rounded-lg bg-[#F6E3F4]/55 dark:bg-[#2B1242]/65 border border-[#A21CAF]/14 dark:border-[#F472B6]/16">
            <dt className="text-[#86198F] dark:text-[#F0ABFC]">Menu Dock</dt>
            <dd className="font-semibold text-[#3B0F4C] dark:text-white mt-0.5">
              {preferences.popoutDockMode === 'top-drawer'
                ? 'Top Drawer'
                : preferences.popoutDockMode === 'corner-radial'
                  ? preferences.wheelCorner === 'bottom-left'
                    ? 'Corner Left'
                    : 'Corner Right'
                  : 'Bottom Drawer'}
            </dd>
          </div>
          <div className="p-2 rounded-lg bg-[#F6E3F4]/55 dark:bg-[#2B1242]/65 border border-[#A21CAF]/14 dark:border-[#F472B6]/16">
            <dt className="text-[#86198F] dark:text-[#F0ABFC]">Pin Mode</dt>
            <dd className="font-semibold text-[#3B0F4C] dark:text-white mt-0.5">
              {markerModeLabel}
              {preferences.focusClarityMode ? ' · Focus' : ''}
            </dd>
          </div>
          <div className="p-2 rounded-lg bg-[#F6E3F4]/55 dark:bg-[#2B1242]/65 border border-[#A21CAF]/14 dark:border-[#F472B6]/16">
            <dt className="text-[#86198F] dark:text-[#F0ABFC]">Story Filter</dt>
            <dd className="font-semibold text-[#3B0F4C] dark:text-white mt-0.5">
              {preferences.activeChapter === 'all'
                ? 'All Chapters'
                : `Chapter ${preferences.activeChapter}`}
            </dd>
          </div>
          <div className="p-2 rounded-lg bg-[#F6E3F4]/55 dark:bg-[#2B1242]/65 border border-[#A21CAF]/14 dark:border-[#F472B6]/16">
            <dt className="text-[#86198F] dark:text-[#F0ABFC]">
              Layers & Guides
            </dt>
            <dd className="font-semibold text-[#3B0F4C] dark:text-white mt-0.5 font-mono-tabular">
              {enabledLayerCount}/8 · {customYoutubeCount} YT ·{' '}
              {customWaypointCount} pins
            </dd>
          </div>
        </dl>
      </section>

      {/* Section 3: Portable JSON Export & Import */}
      <section
        aria-label="JSON profile backup and restore"
        className="p-4 rounded-xl vice-subsurface space-y-3"
      >
        <div>
          <h3 className="font-display text-sm font-bold uppercase tracking-wide text-slate-900 dark:text-white">
            Portable JSON Backup
          </h3>
          <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed mt-0.5">
            Export your checklist discoveries, custom pins, and map preferences
            as a single JSON file, or restore a backup on any device.
          </p>
        </div>

        <input
          ref={fileInputRef}
          type="file"
          accept=".json,application/json"
          onChange={(e) => void handleFileChange(e)}
          className="hidden"
          data-testid="profile-import-file-input"
        />

        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={handleExportJson}
            data-testid="profile-export-json-btn"
            className="min-h-10 px-3 py-2 text-xs font-semibold rounded-lg vice-cta-primary inline-flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Export JSON</span>
          </button>
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            data-testid="profile-import-json-btn"
            className="min-h-10 px-3 py-2 text-xs font-semibold rounded-lg border border-slate-300/80 dark:border-slate-600/70 text-slate-800 dark:text-slate-100 hover:bg-slate-900/5 dark:hover:bg-white/10 inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
          >
            <Upload className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Import JSON</span>
          </button>
        </div>

        <button
          type="button"
          onClick={handleRequestResetPreferences}
          data-testid="profile-reset-prefs-btn"
          className="w-full min-h-9 px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-300/70 dark:border-slate-700/70 text-slate-600 dark:text-slate-300 hover:text-rose-700 dark:hover:text-rose-300 hover:border-rose-400/60 inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
        >
          <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Reset map preferences to defaults</span>
        </button>

        {backupFeedback && (
          <div
            className={`p-2.5 rounded-lg text-xs flex items-start gap-2 ${
              backupFeedback.tone === 'ok'
                ? 'bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-500/35 text-emerald-800 dark:text-emerald-200'
                : 'bg-rose-50 dark:bg-rose-950/60 border border-rose-500/35 text-rose-800 dark:text-rose-200'
            }`}
          >
            {backupFeedback.tone === 'ok' ? (
              <CheckCircle2
                className="w-4 h-4 shrink-0 mt-0.5"
                aria-hidden="true"
              />
            ) : (
              <AlertCircle
                className="w-4 h-4 shrink-0 mt-0.5"
                aria-hidden="true"
              />
            )}
            <span>{backupFeedback.text}</span>
          </div>
        )}
      </section>
    </div>
  );
}
