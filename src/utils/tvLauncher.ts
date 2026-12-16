export const PUBLISHED_BETA_ORIGIN =
  'https://ais-pre-66vlk75m6d5cfra4onnzo3-248399280274.us-east1.run.app';

export const TV_COUCH_MODE_STORAGE_KEY = 'gta6-planner:tv-couch-mode';
export const TV_HISTORY_SAVED_KEY = 'gta6-planner:tv-history-saved-at';

export function resolvePublishedBetaOrigin(currentOrigin?: string): string {
  const trimmed = typeof currentOrigin === 'string' ? currentOrigin.trim() : '';
  if (!trimmed) {
    return PUBLISHED_BETA_ORIGIN;
  }

  try {
    const parsed = new URL(trimmed);
    const host = parsed.hostname.toLowerCase();
    // If already running on the published/shared build or a custom domain, keep it;
    // when on local dev or ais-dev preview, point TV links to the stable published URL.
    if (host.startsWith('ais-dev-') || host === 'localhost' || host === '127.0.0.1') {
      return PUBLISHED_BETA_ORIGIN;
    }
    return parsed.origin;
  } catch {
    return PUBLISHED_BETA_ORIGIN;
  }
}

export function buildTvPlannerUrl(origin?: string): string {
  const base = resolvePublishedBetaOrigin(origin).replace(/\/+$/, '');
  return `${base}/?tv=1`;
}

export function buildManifestUrl(origin?: string): string {
  const base = resolvePublishedBetaOrigin(origin).replace(/\/+$/, '');
  return `${base}/manifest.webmanifest`;
}

function escapeHtml(text: string): string {
  return text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

/**
 * Generates a Chrome-importable Netscape Bookmark HTML file that also works as
 * a standalone clickable quick-launch page when opened from a USB drive on TV.
 */
export function buildChromeBookmarkHtml(
  tvUrl: string,
  appTitle = 'GTA-VI Planner — Leonida Map & Strategy Guide (TV)'
): string {
  const safeUrl = escapeHtml(tvUrl);
  const safeTitle = escapeHtml(appTitle);
  const unixNow = Math.floor(Date.now() / 1000);

  return `<!DOCTYPE NETSCAPE-Bookmark-file-1>
<!-- Save onto a USB drive, open in TV Chrome, or import via Chrome Bookmarks Manager (chrome://bookmarks) -->
<META HTTP-EQUIV="Content-Type" CONTENT="text/html; charset=UTF-8">
<TITLE>${safeTitle}</TITLE>
<style>
  body { font-family: system-ui, sans-serif; background: #160921; color: #fdf4ff; padding: 36px; line-height: 1.5; }
  h1 { color: #f472b6; margin-bottom: 8px; }
  dl, dt, h3 { margin: 12px 0; }
  a { display: inline-block; padding: 12px 20px; border-radius: 12px; background: #be185d; color: #ffffff; font-weight: 700; text-decoration: none; }
  a:focus, a:hover { outline: 3px solid #fbbf24; }
  p { max-width: 640px; color: #e9d5ff; }
</style>
<H1>${safeTitle}</H1>
<p>Open the link below in Google Chrome on your TV to save it directly in Chrome History and launch TV Couch Mode, or import this file via <strong>Chrome &rarr; Bookmarks &rarr; Import bookmarks</strong>.</p>
<DL><p>
  <DT><H3 ADD_DATE="${unixNow}" LAST_MODIFIED="${unixNow}">GTA-VI Planner</H3>
  <DL><p>
    <DT><A HREF="${safeUrl}" ADD_DATE="${unixNow}">${safeTitle}</A>
  </DL><p>
</DL><p>
`;
}

/**
 * Generates a ready-to-run Google Bubblewrap script to compile & sign an Android TV
 * Trusted Web Activity (TWA) APK on any computer with Node.js + JDK 17 + Android SDK.
 */
export function buildBubblewrapUsbKitScript(manifestUrl: string): string {
  return `#!/usr/bin/env bash
set -euo pipefail

# GTA-VI Planner — Google TV / Android TV APK Builder (Bubblewrap TWA)
# Run this script on Windows (WSL/Git Bash), macOS, or Linux with Node.js 18+.
# Copy the resulting app-release-signed.apk onto your USB drive and install via
# a TV file manager or: adb install app-release-signed.apk

mkdir -p gta-vi-planner-tv-apk
cd gta-vi-planner-tv-apk

echo "1) Initializing Trusted Web Activity project from live PWA manifest:"
echo "   ${manifestUrl}"
npx --yes @bubblewrap/cli init --manifest="${manifestUrl}"

echo "2) Compiling signed Android APK (app-release-signed.apk)..."
npx --yes @bubblewrap/cli build

echo "Done! Copy app-release-signed.apk to your USB drive for Google TV."
`;
}

export function triggerTextDownload(
  filename: string,
  content: string,
  mimeType: string
): void {
  if (typeof document === 'undefined') return;
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function detectTvModeRequested(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const params = new URLSearchParams(window.location.search);
    if (params.get('tv') === '1' || params.get('tv') === 'true') {
      return true;
    }
    return window.localStorage.getItem(TV_COUCH_MODE_STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

export function loadTvCouchMode(): boolean {
  return detectTvModeRequested();
}

export function saveTvCouchMode(enabled: boolean): void {
  if (typeof window === 'undefined') return;
  try {
    if (enabled) {
      window.localStorage.setItem(TV_COUCH_MODE_STORAGE_KEY, '1');
    } else {
      window.localStorage.removeItem(TV_COUCH_MODE_STORAGE_KEY);
    }
  } catch {
    // ignore storage errors
  }
}

export function applyTvCouchModeClass(enabled: boolean): void {
  if (typeof document === 'undefined') return;
  document.documentElement.classList.toggle('tv-couch-mode', enabled);
}

/**
 * Records a clean TV-mode route in the active browser History (`?tv=1`) so
 * Chrome Sync makes it easy to open from Chrome History on Google TV or any device.
 */
export function recordTvSessionInBrowserHistory(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    const url = new URL(window.location.href);
    url.searchParams.set('tv', '1');
    url.hash = 'gta-vi-planner-tv';
    const nextPath = `${url.pathname}${url.search}${url.hash}`;
    const title = 'GTA-VI Planner — TV & Leonida Strategy Guide';
    document.title = title;
    window.history.pushState({ tvMode: true, savedAt: Date.now() }, title, nextPath);
    try {
      window.localStorage.setItem(TV_HISTORY_SAVED_KEY, new Date().toISOString());
    } catch {
      // ignore storage errors
    }
    return url.toString();
  } catch {
    return null;
  }
}

export function loadTvHistorySavedAt(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage.getItem(TV_HISTORY_SAVED_KEY);
  } catch {
    return null;
  }
}
