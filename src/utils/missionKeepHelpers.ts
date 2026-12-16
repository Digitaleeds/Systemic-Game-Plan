import type { ResolvedLocation, SavedPlaceSnapshot } from '../types/map';
import {
  formatElevationMeters,
  formatGtadbMeters,
  legacyMapPointToGtadbWorld,
} from './gtadbGeo';
import { buildWikigtaviLocationUrl } from './wikigtaviSource';

export const GOOGLE_KEEP_URL = 'https://keep.google.com/';

const ALLOWED_YOUTUBE_HOSTS = new Set([
  'youtube.com',
  'www.youtube.com',
  'm.youtube.com',
  'youtu.be',
]);

/**
 * Validates and normalizes a user-supplied YouTube URL to strictly safe https:// YouTube hosts.
 * Returns null if the URL is empty, malformed, or points outside YouTube.
 */
export function sanitizeYoutubeUrl(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;

  const candidate = /^https?:\/\//i.test(trimmed)
    ? trimmed
    : /^(www\.)?(youtube\.com|m\.youtube\.com|youtu\.be)\//i.test(trimmed)
      ? `https://${trimmed}`
      : null;

  if (!candidate) return null;

  try {
    const parsed = new URL(candidate);
    const host = parsed.hostname.toLowerCase();
    if (!ALLOWED_YOUTUBE_HOSTS.has(host)) {
      return null;
    }
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return null;
    }
    parsed.protocol = 'https:';
    return parsed.toString();
  } catch {
    return null;
  }
}

/**
 * Builds a smart, context-aware YouTube mission & walkthrough search link for any Leonida POI.
 */
export function buildSmartYoutubeSearchUrl(loc: ResolvedLocation): string {
  const parts: string[] = ['GTA 6', loc.seed.gameLabel];

  if (
    loc.seed.gameDistrict &&
    !loc.seed.gameLabel
      .toLowerCase()
      .includes(loc.seed.gameDistrict.toLowerCase())
  ) {
    parts.push(loc.seed.gameDistrict);
  }

  switch (loc.seed.layerId) {
    case 'collectibles':
      parts.push('collectible location guide');
      break;
    case 'safehouses':
      parts.push('safehouse mission walkthrough');
      break;
    case 'businesses':
      parts.push('mission guide walkthrough');
      break;
    default:
      parts.push('mission walkthrough guide');
      break;
  }

  const query = parts.join(' ').replace(/\s+/g, ' ').trim();
  return `https://www.youtube.com/results?search_query=${encodeURIComponent(query)}`;
}

export interface ResolvedYoutubeLink {
  url: string;
  isCustom: boolean;
  label: string;
}

export function resolvePoiYoutubeLink(
  loc: ResolvedLocation,
  customUrl?: string | null
): ResolvedYoutubeLink {
  const safeCustom = customUrl ? sanitizeYoutubeUrl(customUrl) : null;
  if (safeCustom) {
    return {
      url: safeCustom,
      isCustom: true,
      label: 'Watch saved YouTube guide',
    };
  }
  return {
    url: buildSmartYoutubeSearchUrl(loc),
    isCustom: false,
    label: 'Watch mission guide on YouTube',
  };
}

/**
 * Formats a clean, plain-text note structured for pasting straight into Google Keep.
 */
export function formatPoiKeepNote(
  loc: ResolvedLocation,
  options: {
    chapter: number;
    elevMeters?: number | null;
    youtubeUrl: string;
    isDiscovered: boolean;
  }
): string {
  const worldPt =
    loc.worldPoint ?? legacyMapPointToGtadbWorld(loc.mapPoint);
  const lines: string[] = [
    `${loc.seed.gameLabel} (Chapter ${options.chapter})`,
    `${loc.seed.gameDistrict} · ${loc.seed.regionName}${loc.county ? ` · ${loc.county}` : ''}`,
    `Coords: ${formatGtadbMeters(worldPt.x, worldPt.y)} · Elev ${formatElevationMeters(options.elevMeters ?? null)}`,
    `Status: ${options.isDiscovered ? 'Found / Completed' : 'Active Objective'}`,
  ];

  if (loc.seed.gameNote) {
    lines.push('', loc.seed.gameNote);
  }
  if (loc.seed.activities && loc.seed.activities.length > 0) {
    lines.push('', 'Mission & Activity Checklist:');
    for (const act of loc.seed.activities) {
      lines.push(`[ ] ${act}`);
    }
  }
  const wikiUrl =
    loc.wikiSourceUrl ||
    loc.websiteUri ||
    buildWikigtaviLocationUrl({
      label: loc.seed.gameLabel,
      regionId: loc.seed.regionId,
      district: loc.seed.gameDistrict,
      categoryLabel: loc.seed.subCategoryLabel ?? loc.seed.categoryHint,
    });
  lines.push('', `WikiGTAVI: ${wikiUrl}`, `YouTube Guide: ${options.youtubeUrl}`);
  return lines.join('\n');
}

/**
 * Formats a single Saved Place map snapshot into a Keep-ready reference note.
 */
export function formatSavedPlaceKeepNote(snapshot: SavedPlaceSnapshot): string {
  const lines: string[] = [
    `GTA-VI Planner Saved Place: ${snapshot.title}`,
    snapshot.camera.worldCenter
      ? `Coords: ${formatGtadbMeters(snapshot.camera.worldCenter.x, snapshot.camera.worldCenter.y)}`
      : `Grid: ${snapshot.camera.mapCenter.x.toFixed(1)}, ${snapshot.camera.mapCenter.y.toFixed(1)}`,
    `Camera: Zoom ${snapshot.camera.zoom.toFixed(1)} · Tilt ${snapshot.camera.tilt.toFixed(0)}° · Heading ${Math.round(snapshot.camera.heading)}°`,
  ];

  if (snapshot.selectedLocationLabel) {
    lines.push(`Pinned POI: ${snapshot.selectedLocationLabel}`);
  }
  if (snapshot.note.trim()) {
    lines.push(`Note: ${snapshot.note.trim()}`);
  }
  lines.push(`Saved: ${new Date(snapshot.createdAt).toLocaleString()}`);
  return lines.join('\n');
}

/**
 * Formats all Saved Places into a single Google Keep reference checklist.
 */
export function formatSavedPlacesBundleKeepNote(
  snapshots: SavedPlaceSnapshot[]
): string {
  if (snapshots.length === 0) {
    return 'GTA-VI Planner — Leonida Saved Places\nNo saved map snapshots yet.';
  }

  const lines: string[] = [
    `GTA-VI Planner — Leonida Saved Places (${snapshots.length})`,
    '',
  ];

  snapshots.forEach((snap, idx) => {
    const coordStr = snap.camera.worldCenter
      ? formatGtadbMeters(snap.camera.worldCenter.x, snap.camera.worldCenter.y)
      : `Grid ${snap.camera.mapCenter.x.toFixed(1)}, ${snap.camera.mapCenter.y.toFixed(1)}`;
    lines.push(
      `[ ] ${idx + 1}. ${snap.title} — ${coordStr}${snap.note.trim() ? ` (${snap.note.trim()})` : ''}`
    );
  });

  return lines.join('\n');
}

export const XBOX_MESSAGES_URL = 'https://www.xbox.com/play';
export const PLAYSTATION_APP_URL = 'https://www.playstation.com/playstation-app/';

export type ConsoleSharePlatform = 'xbox' | 'playstation';

/**
 * Formats a concise, plain-text squad message ready for Xbox Messages or PlayStation Messages.
 */
export function formatPoiConsoleMessage(
  loc: ResolvedLocation,
  platform: ConsoleSharePlatform,
  options: {
    chapter: number;
    elevMeters?: number | null;
    youtubeUrl: string;
    isDiscovered: boolean;
  }
): string {
  const worldPt =
    loc.worldPoint ?? legacyMapPointToGtadbWorld(loc.mapPoint);
  const tag = platform === 'xbox' ? '[GTA 6 · Xbox Squad]' : '[GTA 6 · PlayStation Squad]';
  const lines: string[] = [
    `${tag} ${loc.seed.gameLabel} (Ch ${options.chapter})`,
    `Location: ${loc.seed.gameDistrict}, ${loc.seed.regionName}${loc.county ? ` (${loc.county})` : ''}`,
    `Coords: ${formatGtadbMeters(worldPt.x, worldPt.y)} · Elev ${formatElevationMeters(options.elevMeters ?? null)} · ${options.isDiscovered ? 'Cleared' : 'Active'}`,
  ];
  if (loc.seed.gameNote) {
    lines.push(loc.seed.gameNote);
  }
  const wikiUrl =
    loc.wikiSourceUrl ||
    loc.websiteUri ||
    buildWikigtaviLocationUrl({
      label: loc.seed.gameLabel,
      regionId: loc.seed.regionId,
      district: loc.seed.gameDistrict,
      categoryLabel: loc.seed.subCategoryLabel ?? loc.seed.categoryHint,
    });
  lines.push(`WikiGTAVI: ${wikiUrl}`, `Guide: ${options.youtubeUrl}`);
  return lines.join('\n');
}

/**
 * Formats a Saved Place snapshot & caption for Xbox Messages or PlayStation Messages.
 */
export function formatSavedPlaceConsoleMessage(
  snapshot: SavedPlaceSnapshot,
  platform: ConsoleSharePlatform
): string {
  const tag = platform === 'xbox' ? '[GTA 6 · Xbox Squad]' : '[GTA 6 · PlayStation Squad]';
  const coordStr = snapshot.camera.worldCenter
    ? formatGtadbMeters(snapshot.camera.worldCenter.x, snapshot.camera.worldCenter.y)
    : `Grid ${snapshot.camera.mapCenter.x.toFixed(1)}, ${snapshot.camera.mapCenter.y.toFixed(1)}`;
  const lines: string[] = [
    `${tag} ${snapshot.title}`,
    `Coords: ${coordStr} · Zoom ${snapshot.camera.zoom.toFixed(1)} · Tilt ${snapshot.camera.tilt.toFixed(0)}°`,
  ];
  if (snapshot.selectedLocationLabel) {
    lines.push(`Pinned POI: ${snapshot.selectedLocationLabel}`);
  }
  if (snapshot.note.trim()) {
    lines.push(`Note: ${snapshot.note.trim()}`);
  }
  return lines.join('\n');
}

/**
 * Copies plain text to the system clipboard with an execCommand fallback for sandboxed iframes.
 */
export async function copyTextToClipboard(text: string): Promise<boolean> {
  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // fall through to textarea fallback
    }
  }

  if (typeof document === 'undefined') return false;
  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.top = '-9999px';
    textarea.style.left = '-9999px';
    document.body.appendChild(textarea);
    textarea.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}

async function dataUrlToPngBlob(dataUrl: string): Promise<Blob> {
  const res = await fetch(dataUrl);
  const blob = await res.blob();
  if (blob.type === 'image/png') {
    return blob;
  }
  // Convert JPEG/WebP to PNG so ClipboardItem('image/png') is universally accepted
  return new Promise<Blob>((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = img.naturalWidth || 1280;
      canvas.height = img.naturalHeight || 720;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        reject(new Error('Unable to convert image for clipboard.'));
        return;
      }
      ctx.drawImage(img, 0, 0);
      canvas.toBlob((pngBlob) => {
        if (pngBlob) resolve(pngBlob);
        else reject(new Error('PNG encoding failed.'));
      }, 'image/png');
    };
    img.onerror = () => reject(new Error('Unable to decode saved image.'));
    img.src = dataUrl;
  });
}

function triggerDataUrlDownload(dataUrl: string, filename: string) {
  if (typeof document === 'undefined') return;
  const link = document.createElement('a');
  link.href = dataUrl;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

/**
 * Triggers a direct PNG file download of a captured map screenshot.
 */
export async function saveImageDataUrlToDisk(
  dataUrl: string,
  filename = 'leonida-map-screenshot.png'
): Promise<boolean> {
  try {
    const pngBlob = await dataUrlToPngBlob(dataUrl);
    const objectUrl = URL.createObjectURL(pngBlob);
    try {
      triggerDataUrlDownload(objectUrl, filename);
    } finally {
      window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1500);
    }
    return true;
  } catch {
    try {
      triggerDataUrlDownload(dataUrl, filename);
      return true;
    } catch {
      return false;
    }
  }
}

/**
 * Copies a PNG screenshot directly to the clipboard for instant Ctrl+V / Cmd+V into Google Keep.
 * Falls back gracefully to a PNG download if the browser/iframe blocks image clipboard writes.
 */
export async function copyImageDataUrlToClipboard(
  dataUrl: string,
  fallbackFilename = 'leonida-map-snapshot.png'
): Promise<'copied' | 'downloaded' | 'failed'> {
  try {
    if (
      typeof navigator !== 'undefined' &&
      navigator.clipboard?.write &&
      typeof ClipboardItem !== 'undefined'
    ) {
      const pngBlob = await dataUrlToPngBlob(dataUrl);
      await navigator.clipboard.write([
        new ClipboardItem({ 'image/png': pngBlob }),
      ]);
      return 'copied';
    }
  } catch {
    // Fall through to clean download fallback
  }

  try {
    triggerDataUrlDownload(dataUrl, fallbackFilename);
    return 'downloaded';
  } catch {
    return 'failed';
  }
}

export interface ConsoleShareResult {
  status: 'shared' | 'copied' | 'cancelled' | 'failed';
  platform: ConsoleSharePlatform;
  pngSaved: boolean;
}

/**
 * Shares a GTA 6 Leonida note & optional PNG screenshot via native Web Share (for Xbox / PlayStation apps)
 * or copies the formatted console message cleanly to the clipboard as a desktop fallback.
 */
export async function shareWithConsoleMessenger(options: {
  platform: ConsoleSharePlatform;
  title: string;
  text: string;
  imageDataUrl?: string;
  filename?: string;
}): Promise<ConsoleShareResult> {
  const { platform, title, text, imageDataUrl, filename = 'leonida-map-shot.png' } =
    options;

  if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
    try {
      if (imageDataUrl && typeof File !== 'undefined') {
        const pngBlob = await dataUrlToPngBlob(imageDataUrl);
        const pngFile = new File([pngBlob], filename, { type: 'image/png' });
        if (navigator.canShare?.({ files: [pngFile] })) {
          await navigator.share({ title, text, files: [pngFile] });
          return { status: 'shared', platform, pngSaved: true };
        }
      }
      await navigator.share({ title, text });
      return { status: 'shared', platform, pngSaved: false };
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        return { status: 'cancelled', platform, pngSaved: false };
      }
      // Fall through to clipboard copy fallback
    }
  }

  const copied = await copyTextToClipboard(text);
  let pngSaved = false;
  if (imageDataUrl) {
    pngSaved = await saveImageDataUrlToDisk(imageDataUrl, filename);
  }
  return {
    status: copied ? 'copied' : 'failed',
    platform,
    pngSaved,
  };
}

