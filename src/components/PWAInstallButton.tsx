import React, { useEffect, useMemo, useState } from 'react';
import {
  BookmarkPlus,
  Check,
  Copy,
  Download,
  ExternalLink,
  History,
  MonitorSmartphone,
  Share,
  Terminal,
  Tv,
  Wifi,
  X,
} from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import {
  applyTvCouchModeClass,
  buildBubblewrapUsbKitScript,
  buildChromeBookmarkHtml,
  buildManifestUrl,
  buildTvPlannerUrl,
  loadTvCouchMode,
  loadTvHistorySavedAt,
  recordTvSessionInBrowserHistory,
  saveTvCouchMode,
  triggerTextDownload,
} from '../utils/tvLauncher';
import { GlowingViEmblem } from './GlowingViEmblem';

type InstallModalTab = 'browser' | 'tv';

export const PWAInstallButton: React.FC = () => {
  const {
    isInstallable,
    isInstalled,
    isIOS,
    isEmbeddedFrame,
    installOutcome,
    install,
  } = usePWAInstall();
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<InstallModalTab>('browser');
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [copiedTvUrl, setCopiedTvUrl] = useState(false);
  const [tvCouchMode, setTvCouchMode] = useState<boolean>(() =>
    loadTvCouchMode()
  );
  const [historySavedAt, setHistorySavedAt] = useState<string | null>(() =>
    loadTvHistorySavedAt()
  );
  const [downloadNotice, setDownloadNotice] = useState<string | null>(null);

  const currentOrigin =
    typeof window !== 'undefined' ? window.location.origin : '';
  const tvPlannerUrl = useMemo(
    () => buildTvPlannerUrl(currentOrigin),
    [currentOrigin]
  );
  const manifestUrl = useMemo(
    () => buildManifestUrl(currentOrigin),
    [currentOrigin]
  );

  useEffect(() => {
    if (!isModalOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsModalOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isModalOpen]);

  // Hide completely once launched as an installed standalone PWA
  if (isInstalled) {
    return null;
  }

  const handlePrimaryInstall = async () => {
    const outcome = await install();
    if (outcome === 'accepted') {
      setIsModalOpen(false);
    }
  };

  const handleCopyUrl = async () => {
    if (typeof window === 'undefined' || !navigator.clipboard) return;
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopiedUrl(true);
      window.setTimeout(() => setCopiedUrl(false), 2200);
    } catch {
      setCopiedUrl(false);
    }
  };

  const handleCopyTvUrl = async () => {
    if (typeof window === 'undefined' || !navigator.clipboard) return;
    try {
      await navigator.clipboard.writeText(tvPlannerUrl);
      setCopiedTvUrl(true);
      window.setTimeout(() => setCopiedTvUrl(false), 2200);
    } catch {
      setCopiedTvUrl(false);
    }
  };

  const handleToggleTvCouchMode = () => {
    const next = !tvCouchMode;
    setTvCouchMode(next);
    saveTvCouchMode(next);
    applyTvCouchModeClass(next);
  };

  const handleSaveToChromeHistory = () => {
    recordTvSessionInBrowserHistory();
    setTvCouchMode(true);
    saveTvCouchMode(true);
    applyTvCouchModeClass(true);
    setHistorySavedAt(new Date().toISOString());
  };

  const handleDownloadUsbBookmark = () => {
    const html = buildChromeBookmarkHtml(tvPlannerUrl);
    triggerTextDownload(
      'GTA-VI-Planner-TV-Bookmark.html',
      html,
      'text/html;charset=utf-8'
    );
    setDownloadNotice('Downloaded USB Chrome Bookmark (.html)');
    window.setTimeout(() => setDownloadNotice(null), 8000);
  };

  const handleDownloadApkKit = () => {
    const script = buildBubblewrapUsbKitScript(manifestUrl);
    triggerTextDownload(
      'build-gta-vi-tv-apk.sh',
      script,
      'text/x-shellscript;charset=utf-8'
    );
    setDownloadNotice('Downloaded Bubblewrap APK Builder (.sh)');
    window.setTimeout(() => setDownloadNotice(null), 8000);
  };

  return (
    <>
      <button
        type="button"
        onClick={() => setIsModalOpen(true)}
        data-testid="header-pwa-install-btn"
        aria-label="Install GTA-VI Planner web app in Google Chrome or set up for Google TV"
        title="Install GTA-VI Planner app & Google TV setup"
        className="vice-dock-pill inline-flex items-center gap-2 min-h-9 pl-1.5 pr-3 py-1 text-xs font-semibold rounded-full transition-[transform,background-color,box-shadow] duration-200 ease-[cubic-bezier(0.34,1.52,0.64,1)] hover:scale-[1.04] active:scale-[0.97] whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#BE185D] dark:focus-visible:outline-[#F472B6]"
      >
        <GlowingViEmblem size="badge" />
        <span className="hidden sm:inline">Install App</span>
        <span className="sm:hidden">Install</span>
      </button>

      {isModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="pwa-install-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#12051E]/60 backdrop-blur-sm pointer-events-auto"
          onClick={() => setIsModalOpen(false)}
        >
          <div
            className="vice-glass-panel vice-popover-pop-up relative w-full max-w-md max-h-[88vh] overflow-y-auto rounded-2xl p-5 sm:p-6 text-[#3B0F4C] dark:text-[#FDF4FF]"
            onClick={(event) => event.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setIsModalOpen(false)}
              aria-label="Close install dialog"
              className="absolute top-4 right-4 inline-flex items-center justify-center w-9 h-9 rounded-full text-[#6D2869] dark:text-[#E9D5FF] hover:bg-[#BE185D]/10 dark:hover:bg-[#F472B6]/15 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#BE185D] dark:focus-visible:outline-[#F472B6]"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>

            {/* Emblem Showcase + App Identity */}
            <div className="flex items-center gap-4 pr-8">
              <GlowingViEmblem size="showcase" />
              <div className="min-w-0">
                <h2
                  id="pwa-install-modal-title"
                  className="font-display text-2xl font-extrabold tracking-wide leading-tight text-[#3B0F4C] dark:text-[#FDF4FF] text-balance"
                >
                  GTA-VI Planner
                </h2>
                <p className="mt-1 text-xs font-medium text-[#6D2869] dark:text-[#E9D5FF]/85">
                  Chrome Web App
                  <span aria-hidden="true"> · </span>
                  Google TV &amp; History
                </p>
              </div>
            </div>

            {/* Clean Mode Switcher: Chrome / Phone vs Google TV & History */}
            <div
              role="tablist"
              aria-label="Choose installation target"
              className="mt-4 grid grid-cols-2 gap-1 p-1 vice-segmented-track rounded-xl"
            >
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'browser'}
                data-testid="pwa-tab-browser"
                onClick={() => setActiveTab('browser')}
                className={`inline-flex items-center justify-center gap-1.5 min-h-9 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                  activeTab === 'browser'
                    ? 'vice-cta-primary'
                    : 'text-[#5B216E] dark:text-[#E9D5FF] hover:text-[#3B0F4C] dark:hover:text-white'
                }`}
              >
                <MonitorSmartphone className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Chrome / Phone</span>
              </button>

              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'tv'}
                data-testid="pwa-tab-tv"
                onClick={() => setActiveTab('tv')}
                className={`inline-flex items-center justify-center gap-1.5 min-h-9 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                  activeTab === 'tv'
                    ? 'vice-cta-primary'
                    : 'text-[#5B216E] dark:text-[#E9D5FF] hover:text-[#3B0F4C] dark:hover:text-white'
                }`}
              >
                <Tv className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Google TV &amp; USB</span>
              </button>
            </div>

            {activeTab === 'browser' ? (
              <>
                {/* Key Capabilities */}
                <div className="mt-5 pt-4 border-t border-[#A21CAF]/15 dark:border-[#F472B6]/20 space-y-3 text-sm">
                  <div className="flex items-start gap-3">
                    <MonitorSmartphone
                      className="w-4 h-4 mt-0.5 text-[#BE185D] dark:text-[#F472B6] shrink-0"
                      aria-hidden="true"
                    />
                    <p className="text-[#4A1259] dark:text-[#F5E1FF] leading-snug">
                      Launches in its own borderless window with the GTA-VI Planner
                      app icon pinned to your Chrome launcher, taskbar, or home
                      screen.
                    </p>
                  </div>
                  <div className="flex items-start gap-3">
                    <Wifi
                      className="w-4 h-4 mt-0.5 text-[#BE185D] dark:text-[#F472B6] shrink-0"
                      aria-hidden="true"
                    />
                    <p className="text-[#4A1259] dark:text-[#F5E1FF] leading-snug">
                      Precaches the interface, fonts, and core Leonida map data for
                      rapid startup and resilient offline browsing.
                    </p>
                  </div>
                </div>

                {/* Adaptive Chrome / iOS Action Section */}
                <div className="mt-6">
                  {isInstallable ? (
                    <div className="space-y-3">
                      <button
                        type="button"
                        onClick={() => void handlePrimaryInstall()}
                        disabled={installOutcome === 'prompting'}
                        data-testid="pwa-confirm-install-btn"
                        className="vice-cta-primary w-full inline-flex items-center justify-center gap-2 min-h-11 px-4 py-2.5 text-sm font-semibold rounded-xl transition-[transform,box-shadow] duration-200 ease-[cubic-bezier(0.34,1.52,0.64,1)] hover:scale-[1.01] active:scale-[0.98] whitespace-nowrap cursor-pointer disabled:opacity-65 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#BE185D] dark:focus-visible:outline-[#F472B6]"
                      >
                        <Download className="w-4 h-4 shrink-0" aria-hidden="true" />
                        <span>
                          {installOutcome === 'prompting'
                            ? 'Opening Chrome Prompt...'
                            : 'Install in Chrome'}
                        </span>
                      </button>
                      {installOutcome === 'dismissed' && (
                        <p className="text-xs text-center text-[#6D2869] dark:text-[#E9D5FF]/80">
                          Prompt dismissed — you can install anytime from here or
                          Chrome&apos;s address bar.
                        </p>
                      )}
                    </div>
                  ) : isIOS ? (
                    <div className="vice-subsurface rounded-xl p-4 space-y-2 text-xs leading-relaxed text-[#4A1259] dark:text-[#F5E1FF]">
                      <p className="font-semibold text-[#3B0F4C] dark:text-[#FDF4FF] flex items-center gap-1.5">
                        <Share
                          className="w-3.5 h-3.5 text-[#BE185D] dark:text-[#F472B6]"
                          aria-hidden="true"
                        />
                        Install on iPhone or iPad
                      </p>
                      <ol className="list-decimal list-inside space-y-1">
                        <li>
                          Tap the <strong>Share</strong> button in Safari&apos;s
                          toolbar.
                        </li>
                        <li>
                          Scroll down and choose{' '}
                          <strong>Add to Home Screen</strong>.
                        </li>
                        <li>
                          Confirm <strong>GTA-VI</strong> to pin the app icon.
                        </li>
                      </ol>
                    </div>
                  ) : (
                    <div className="vice-subsurface rounded-xl p-4 space-y-3 text-xs leading-relaxed text-[#4A1259] dark:text-[#F5E1FF]">
                      <p className="font-semibold text-[#3B0F4C] dark:text-[#FDF4FF] flex items-center gap-1.5">
                        <Download
                          className="w-3.5 h-3.5 text-[#BE185D] dark:text-[#F472B6]"
                          aria-hidden="true"
                        />
                        Install via Google Chrome
                      </p>
                      {isEmbeddedFrame ? (
                        <p>
                          Google Chrome enables one-click app installation when
                          opened directly in a standalone Chrome tab rather than an
                          embedded frame.
                        </p>
                      ) : null}
                      <ol className="list-decimal list-inside space-y-1">
                        <li>
                          Open this app URL directly in <strong>Google Chrome</strong>.
                        </li>
                        <li>
                          Click the <strong>Install</strong> icon in the right side
                          of Chrome&apos;s address bar, or open{' '}
                          <strong>Menu (⋮) → Cast, save, and share → Install GTA-VI Planner</strong>.
                        </li>
                      </ol>
                      <div className="pt-1 flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => void handleCopyUrl()}
                          className="vice-cta-primary flex-1 inline-flex items-center justify-center gap-2 min-h-10 px-4 py-2 text-xs font-semibold rounded-xl transition-[transform,box-shadow] duration-200 ease-[cubic-bezier(0.34,1.52,0.64,1)] active:scale-[0.98] whitespace-nowrap cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#BE185D] dark:focus-visible:outline-[#F472B6]"
                        >
                          {copiedUrl ? (
                            <>
                              <Check
                                className="w-3.5 h-3.5 shrink-0"
                                aria-hidden="true"
                              />
                              <span>App URL Copied</span>
                            </>
                          ) : (
                            <>
                              <Copy
                                className="w-3.5 h-3.5 shrink-0"
                                aria-hidden="true"
                              />
                              <span>Copy App URL for Chrome</span>
                            </>
                          )}
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </>
            ) : (
              <div className="mt-4 pt-4 border-t border-[#A21CAF]/15 dark:border-[#F472B6]/20 space-y-4 text-xs">
                {/* Save to Chrome History Section */}
                <div className="vice-subsurface rounded-xl p-3.5 space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="font-semibold text-sm text-[#3B0F4C] dark:text-[#FDF4FF] flex items-center gap-1.5">
                        <History
                          className="w-4 h-4 text-[#BE185D] dark:text-[#F472B6] shrink-0"
                          aria-hidden="true"
                        />
                        <span>Save in Chrome History for TV</span>
                      </p>
                      <p className="mt-1 text-[#5B216E] dark:text-[#E9D5FF]/85 leading-relaxed">
                        Save the TV link into Chrome History so it appears under{' '}
                        <strong>Chrome → History / Recent tabs</strong> on your
                        TV or any signed-in browser.
                      </p>
                    </div>
                  </div>

                  <div className="rounded-lg px-2.5 py-1.5 bg-[#A21CAF]/6 dark:bg-black/25 border border-[#A21CAF]/15 dark:border-white/10 font-mono-tabular text-[11px] break-all text-[#4A1259] dark:text-[#FBCFE8]">
                    {tvPlannerUrl}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      data-testid="tv-save-history-btn"
                      onClick={handleSaveToChromeHistory}
                      className="vice-cta-primary flex-1 inline-flex items-center justify-center gap-1.5 min-h-9 px-3 py-1.5 rounded-xl font-semibold cursor-pointer whitespace-nowrap"
                    >
                      {historySavedAt ? (
                        <Check className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      ) : (
                        <History className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      )}
                      <span>
                        {historySavedAt
                          ? 'Saved to Browser History'
                          : 'Save to Chrome History Now'}
                      </span>
                    </button>

                    <button
                      type="button"
                      data-testid="tv-copy-url-btn"
                      onClick={() => void handleCopyTvUrl()}
                      className="vice-dock-pill inline-flex items-center gap-1.5 min-h-9 px-3 py-1.5 rounded-xl font-semibold cursor-pointer whitespace-nowrap"
                    >
                      {copiedTvUrl ? (
                        <Check className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      ) : (
                        <Copy className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      )}
                      <span>{copiedTvUrl ? 'Copied' : 'Copy'}</span>
                    </button>
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-1 border-t border-[#A21CAF]/12 dark:border-white/10">
                    <a
                      href={tvPlannerUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 font-semibold text-[#9D174D] dark:text-[#FBCFE8] hover:underline"
                    >
                      <span>Open Published Beta Link</span>
                      <ExternalLink className="w-3 h-3 shrink-0" aria-hidden="true" />
                    </a>

                    <button
                      type="button"
                      role="switch"
                      aria-checked={tvCouchMode}
                      data-testid="tv-couch-mode-toggle"
                      onClick={handleToggleTvCouchMode}
                      className={`inline-flex items-center gap-1.5 min-h-7 px-2.5 py-1 rounded-lg font-semibold cursor-pointer transition-colors ${
                        tvCouchMode
                          ? 'vice-cta-primary'
                          : 'vice-dock-pill'
                      }`}
                    >
                      <Tv className="w-3 h-3 shrink-0" aria-hidden="true" />
                      <span>{tvCouchMode ? 'TV Mode On' : 'TV Couch Mode'}</span>
                    </button>
                  </div>
                </div>

                {/* USB Drive Bookmark + Bubblewrap APK Kit */}
                <div className="vice-subsurface rounded-xl p-3.5 space-y-2.5">
                  <p className="font-semibold text-sm text-[#3B0F4C] dark:text-[#FDF4FF] flex items-center gap-1.5">
                    <BookmarkPlus
                      className="w-4 h-4 text-[#BE185D] dark:text-[#F472B6] shrink-0"
                      aria-hidden="true"
                    />
                    <span>USB Drive TV Files &amp; APK Kit</span>
                  </p>
                  <p className="text-[#5B216E] dark:text-[#E9D5FF]/85 leading-relaxed">
                    Download the USB Bookmark file to open or import into TV
                    Chrome right away. Compiling a signed <code>.apk</code>{' '}
                    requires Android build tools on a computer—use the Bubblewrap
                    script below to generate <code>app-release-signed.apk</code>{' '}
                    for your USB drive.
                  </p>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <button
                      type="button"
                      data-testid="tv-download-bookmark-btn"
                      onClick={handleDownloadUsbBookmark}
                      className="vice-dock-pill inline-flex items-center justify-center gap-1.5 min-h-9 px-3 py-1.5 rounded-xl font-semibold cursor-pointer whitespace-nowrap"
                    >
                      <Download className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span>USB Bookmark (.html)</span>
                    </button>

                    <button
                      type="button"
                      data-testid="tv-download-apk-kit-btn"
                      onClick={handleDownloadApkKit}
                      className="vice-dock-pill inline-flex items-center justify-center gap-1.5 min-h-9 px-3 py-1.5 rounded-xl font-semibold cursor-pointer whitespace-nowrap"
                    >
                      <Terminal className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span>APK Builder (.sh)</span>
                    </button>
                  </div>

                  {downloadNotice && (
                    <p
                      data-testid="tv-download-notice"
                      className="text-[11px] font-semibold text-[#0F766E] dark:text-[#5EEAD4]"
                    >
                      {downloadNotice}
                    </p>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
};
