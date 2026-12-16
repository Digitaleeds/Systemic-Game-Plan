import { useRef, useState } from 'react';
import {
  Camera,
  Check,
  CheckCircle2,
  ClipboardCopy,
  Download,
  ExternalLink,
  Eye,
  Gamepad2,
  Image as ImageIcon,
  Loader2,
  MapPin,
  MessageSquare,
  Trash2,
  Upload,
} from 'lucide-react';
import type { MapViewMode, SavedPlaceSnapshot } from '../types/map';
import {
  GOOGLE_KEEP_URL,
  PLAYSTATION_APP_URL,
  XBOX_MESSAGES_URL,
  type ConsoleSharePlatform,
  copyImageDataUrlToClipboard,
  copyTextToClipboard,
  formatSavedPlaceConsoleMessage,
  formatSavedPlaceKeepNote,
  formatSavedPlacesBundleKeepNote,
  saveImageDataUrlToDisk,
  shareWithConsoleMessenger,
} from '../utils/missionKeepHelpers';

interface SavedPlacesPanelProps {
  savedPlaces: SavedPlaceSnapshot[];
  viewMode: MapViewMode;
  selectedLocationLabel: string | null;
  isCapturing: boolean;
  captureStatus: string | null;
  onCaptureSnapshot: (customTitle?: string, customNote?: string) => Promise<void>;
  onImportImageFile: (file: File, customTitle?: string, customNote?: string) => Promise<void>;
  onInspectPlace: (snapshot: SavedPlaceSnapshot) => void;
  onRestorePlaceView: (snapshot: SavedPlaceSnapshot) => void;
  onDeletePlace: (id: string) => void;
}

const MODE_LABELS: Record<MapViewMode, string> = {
  mapgenie: 'Leonida 3D',
  leonidaSatellite: 'Satellite 3D',
  leonidaAtlas: 'Satellite 3D',
};

function formatSavedDate(iso: string): string {
  try {
    return new Date(iso).toLocaleDateString(undefined, {
      month: 'short',
      day: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
    });
  } catch {
    return iso;
  }
}

export function SavedPlacesPanel({
  savedPlaces,
  viewMode,
  selectedLocationLabel,
  isCapturing,
  captureStatus,
  onCaptureSnapshot,
  onImportImageFile,
  onInspectPlace,
  onRestorePlaceView,
  onDeletePlace,
}: SavedPlacesPanelProps) {
  const [titleInput, setTitleInput] = useState('');
  const [noteInput, setNoteInput] = useState('');
  const [keepNotice, setKeepNotice] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const flashKeepNotice = (msg: string, itemKey?: string) => {
    setKeepNotice(msg);
    if (itemKey) setCopiedId(itemKey);
    window.setTimeout(() => {
      setKeepNotice((cur) => (cur === msg ? null : cur));
      if (itemKey) {
        setCopiedId((cur) => (cur === itemKey ? null : cur));
      }
    }, 2800);
  };

  const handleCopyAllForKeep = async () => {
    const text = formatSavedPlacesBundleKeepNote(savedPlaces);
    const ok = await copyTextToClipboard(text);
    flashKeepNotice(
      ok
        ? `Copied ${savedPlaces.length} saved places — paste into Google Keep.`
        : 'Clipboard blocked — copy saved notes manually.'
    );
  };

  const handleCopyItemNote = async (item: SavedPlaceSnapshot) => {
    const ok = await copyTextToClipboard(formatSavedPlaceKeepNote(item));
    flashKeepNotice(
      ok
        ? `Copied "${item.title}" note for Google Keep.`
        : 'Clipboard blocked — copy details manually.',
      `note-${item.id}`
    );
  };

  const handleCopyItemPng = async (item: SavedPlaceSnapshot) => {
    const slug =
      item.title.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'leonida-place';
    const result = await copyImageDataUrlToClipboard(
      item.imageDataUrl,
      `${slug}.png`
    );
    if (result === 'copied') {
      flashKeepNotice(
        `Copied "${item.title}" PNG — paste directly into Google Keep.`,
        `png-${item.id}`
      );
    } else if (result === 'downloaded') {
      flashKeepNotice(
        `Downloaded "${item.title}" PNG — drag into Google Keep.`,
        `png-${item.id}`
      );
    } else {
      flashKeepNotice('Unable to copy screenshot image right now.');
    }
  };

  const handleSaveItemPng = async (item: SavedPlaceSnapshot) => {
    const slug =
      item.title.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'leonida-place';
    const ok = await saveImageDataUrlToDisk(item.imageDataUrl, `${slug}.png`);
    flashKeepNotice(
      ok
        ? `Saved "${item.title}" PNG screenshot.`
        : 'Unable to save screenshot image right now.',
      `save-${item.id}`
    );
  };

  const handleShareItemConsole = async (
    item: SavedPlaceSnapshot,
    platform: ConsoleSharePlatform
  ) => {
    const label = platform === 'xbox' ? 'Xbox Messages' : 'PlayStation Messages';
    const slug =
      item.title.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'leonida-place';
    const res = await shareWithConsoleMessenger({
      platform,
      title: `${item.title} · GTA 6 Leonida`,
      text: formatSavedPlaceConsoleMessage(item, platform),
      imageDataUrl: item.imageDataUrl,
      filename: `${slug}.png`,
    });
    if (res.status === 'shared') {
      flashKeepNotice(
        res.pngSaved
          ? `Shared "${item.title}" & PNG to ${label}.`
          : `Shared "${item.title}" to ${label}.`,
        `${platform}-${item.id}`
      );
    } else if (res.status === 'copied') {
      flashKeepNotice(
        res.pngSaved
          ? `Copied ${label} note & saved PNG for "${item.title}".`
          : `Copied ${label} note for "${item.title}".`,
        `${platform}-${item.id}`
      );
    } else if (res.status === 'cancelled') {
      flashKeepNotice(`Cancelled ${label} share.`);
    } else {
      flashKeepNotice(`Unable to share to ${label} right now.`);
    }
  };

  const handleCaptureClick = async (e: React.FormEvent) => {
    e.preventDefault();
    await onCaptureSnapshot(titleInput.trim() || undefined, noteInput.trim() || undefined);
    setTitleInput('');
    setNoteInput('');
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    await onImportImageFile(file, titleInput.trim() || undefined, noteInput.trim() || undefined);
    setTitleInput('');
    setNoteInput('');
    e.target.value = '';
  };

  return (
    <div className="flex-1 overflow-y-auto flex flex-col">
      {/* High-Resolution Screenshot Capture Form */}
      <form
        onSubmit={(e) => void handleCaptureClick(e)}
        className="p-4 border-b border-[#C9349B]/18 dark:border-white/14 space-y-2.5 bg-[#C9349B]/5 dark:bg-black/20"
      >
        <div>
          <h3 className="text-xs font-semibold text-[#240B3D] dark:text-white">
            Save high-resolution map snapshot
          </h3>
          <p className="text-[11px] text-[#5F3873] dark:text-[#E8C0DA] mt-0.5 leading-relaxed">
            Captures the current map view to local browser storage for offline Saved Places reference.
          </p>
        </div>

        <input
          type="text"
          aria-label="Saved place title"
          value={titleInput}
          onChange={(e) => setTitleInput(e.target.value)}
          placeholder={
            selectedLocationLabel
              ? `Title (default: ${selectedLocationLabel})`
              : 'Place name (e.g. Vice Beach Safehouse Route)'
          }
          className="w-full min-h-9 px-2.5 py-1.5 text-xs rounded-lg vice-input"
        />

        <input
          type="text"
          aria-label="Saved place reference note"
          value={noteInput}
          onChange={(e) => setNoteInput(e.target.value)}
          placeholder="Optional note (e.g. Stash behind pier)"
          className="w-full min-h-9 px-2.5 py-1.5 text-xs rounded-lg vice-input"
        />

        <div className="flex items-center gap-2">
          <button
            type="submit"
            disabled={isCapturing}
            data-testid="capture-snapshot-btn"
            className="flex-1 min-h-9 px-3 py-1.5 text-xs font-semibold rounded-lg vice-cta-primary disabled:opacity-60 inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer transition-all"
          >
            {isCapturing ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" aria-hidden="true" />
                <span>Capturing...</span>
              </>
            ) : (
              <>
                <Camera className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Capture map view</span>
              </>
            )}
          </button>

          <button
            type="button"
            disabled={isCapturing}
            onClick={() => fileInputRef.current?.click()}
            title="Import an existing screenshot into Saved Places"
            className="min-h-9 px-2.5 py-1.5 text-xs font-semibold rounded-lg border border-[#C9349B]/26 dark:border-white/22 text-[#3B146B] dark:text-[#FFE3EE] hover:bg-[#C9349B]/10 dark:hover:bg-white/12 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Upload className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Import</span>
          </button>

          <input
            ref={fileInputRef}
            type="file"
            accept="image/png,image/jpeg,image/webp"
            onChange={(e) => void handleFileChange(e)}
            className="hidden"
          />
        </div>

        {captureStatus && (
          <div
            role="status"
            data-testid="capture-status-msg"
            className="flex items-start gap-1.5 text-[11px] text-emerald-800 dark:text-[#86F8CC] font-medium pt-0.5"
          >
            <CheckCircle2 className="w-3.5 h-3.5 shrink-0 mt-0.5" aria-hidden="true" />
            <span>{captureStatus}</span>
          </div>
        )}
      </form>

      {/* Saved Places Header Strip & Google Keep Quick Export */}
      <div className="px-4 py-2.5 border-b border-[#C9349B]/18 dark:border-white/14 space-y-2 text-xs text-[#5F3873] dark:text-[#E8C0DA]">
        <div className="flex items-center justify-between gap-2">
          <span className="font-semibold text-[#240B3D] dark:text-white">
            Saved Places
          </span>
          <span className="font-mono-tabular">
            {savedPlaces.length} stored · {MODE_LABELS[viewMode]}
          </span>
        </div>

        <div className="flex items-center justify-between gap-2">
          {savedPlaces.length > 0 ? (
            <button
              type="button"
              data-testid="saved-copy-all-keep-btn"
              onClick={() => void handleCopyAllForKeep()}
              className="min-h-7 px-2 py-1 text-[11px] font-semibold rounded-md border border-[#C9349B]/26 dark:border-white/20 text-[#3B146B] dark:text-[#FFE3EE] hover:bg-[#C9349B]/10 dark:hover:bg-white/12 inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors"
            >
              <ClipboardCopy className="w-3 h-3 shrink-0" aria-hidden="true" />
              <span>Copy all</span>
            </button>
          ) : (
            <span className="text-[11px] text-[#5F3873] dark:text-[#E8C0DA]">
              Keep &amp; console share
            </span>
          )}

          <div className="flex items-center gap-2.5 shrink-0">
            <a
              href={GOOGLE_KEEP_URL}
              target="_blank"
              rel="noopener noreferrer"
              data-testid="saved-open-keep-link"
              className="text-[11px] font-semibold text-[#A3217D] dark:text-[#FFB458] hover:underline inline-flex items-center gap-0.5 whitespace-nowrap"
            >
              <span>Keep</span>
              <ExternalLink className="w-3 h-3" aria-hidden="true" />
            </a>
            <a
              href={XBOX_MESSAGES_URL}
              target="_blank"
              rel="noopener noreferrer"
              data-testid="saved-open-xbox-link"
              className="text-[11px] font-semibold text-[#15803D] dark:text-[#86EFAC] hover:underline inline-flex items-center gap-0.5 whitespace-nowrap"
            >
              <span>Xbox</span>
              <ExternalLink className="w-3 h-3" aria-hidden="true" />
            </a>
            <a
              href={PLAYSTATION_APP_URL}
              target="_blank"
              rel="noopener noreferrer"
              data-testid="saved-open-psn-link"
              className="text-[11px] font-semibold text-[#0369A1] dark:text-[#7DD3FC] hover:underline inline-flex items-center gap-0.5 whitespace-nowrap"
            >
              <span>PS App</span>
              <ExternalLink className="w-3 h-3" aria-hidden="true" />
            </a>
          </div>
        </div>

        {keepNotice && (
          <div
            role="status"
            data-testid="saved-keep-status"
            className="flex items-start gap-1.5 text-[11px] font-medium text-emerald-800 dark:text-[#86F8CC]"
          >
            <Check className="w-3.5 h-3.5 shrink-0 mt-0.5" aria-hidden="true" />
            <span>{keepNotice}</span>
          </div>
        )}
      </div>

      {/* Saved Places Gallery List */}
      {savedPlaces.length === 0 ? (
        <div className="p-6 text-center space-y-2">
          <p className="text-xs font-semibold text-[#3B146B] dark:text-white">
            No saved place snapshots yet
          </p>
          <p className="text-[11px] text-[#5F3873] dark:text-[#E8C0DA] leading-relaxed">
            Click Capture map view above (or the Snapshot button on the map) to save high-resolution references directly in your browser.
          </p>
        </div>
      ) : (
        <ul
          className="divide-y divide-[#C9349B]/16 dark:divide-white/12"
          data-testid="saved-places-list"
        >
          {savedPlaces.map((item) => (
            <li key={item.id} className="p-3.5 space-y-2.5">
              <button
                type="button"
                onClick={() => onInspectPlace(item)}
                className="group relative block w-full aspect-[16/10] rounded-lg overflow-hidden bg-[#1A0B36] border border-[#C9349B]/24 dark:border-white/20 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#FFB458]"
                aria-label={`Inspect full resolution snapshot of ${item.title}`}
              >
                <img
                  src={item.thumbnailDataUrl || item.imageDataUrl}
                  alt={item.title}
                  className="w-full h-full object-cover transition-transform duration-200 group-hover:scale-[1.02]"
                />
                <span className="absolute bottom-2 right-2 px-2 py-0.5 rounded bg-[#1D0835]/85 text-[#FFE3EE] text-[10px] font-mono-tabular border border-white/15">
                  {item.width}×{item.height}
                </span>
              </button>

              <div className="space-y-0.5">
                <div className="text-sm font-semibold text-[#240B3D] dark:text-white truncate">
                  {item.title}
                </div>
                <div className="text-[11px] text-[#5F3873] dark:text-[#E8C0DA] font-mono-tabular truncate">
                  {MODE_LABELS[item.viewMode]} · {formatSavedDate(item.createdAt)}
                </div>
                {item.note && (
                  <p className="text-xs text-[#4A2260] dark:text-[#F4D2E8] leading-snug pt-0.5 line-clamp-2">
                    {item.note}
                  </p>
                )}
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => onInspectPlace(item)}
                  className="flex-1 min-h-8 px-2.5 py-1 text-xs font-semibold rounded-md vice-subsurface text-[#240B3D] dark:text-white hover:bg-[#C9349B]/12 dark:hover:bg-white/15 inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer"
                >
                  <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Inspect</span>
                </button>

                <button
                  type="button"
                  onClick={() => onRestorePlaceView(item)}
                  className="flex-1 min-h-8 px-2.5 py-1 text-xs font-semibold rounded-md border border-[#C9349B]/24 dark:border-white/20 text-[#3B146B] dark:text-[#FFE3EE] hover:bg-[#C9349B]/10 dark:hover:bg-white/12 inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer"
                >
                  <MapPin className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Go to view</span>
                </button>

                <a
                  href={item.imageDataUrl}
                  download={`${item.title.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'leonida-place'}.png`}
                  aria-label={`Download ${item.title} PNG`}
                  title="Download high-resolution PNG"
                  className="min-w-8 min-h-8 flex items-center justify-center rounded-md border border-[#C9349B]/24 dark:border-white/20 text-[#3B146B] dark:text-[#FFE3EE] hover:bg-[#C9349B]/10 dark:hover:bg-white/12"
                >
                  <Download className="w-3.5 h-3.5" aria-hidden="true" />
                </a>

                <button
                  type="button"
                  onClick={() => onDeletePlace(item.id)}
                  aria-label={`Delete saved place ${item.title}`}
                  title="Delete saved snapshot"
                  className="min-w-8 min-h-8 flex items-center justify-center rounded-md border border-rose-500/35 text-rose-700 dark:text-[#FFA3B0] hover:bg-rose-500/15 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </div>

              {/* Google Keep & Screenshot Save Actions */}
              <div className="grid grid-cols-3 gap-1.5">
                <button
                  type="button"
                  data-testid={`saved-copy-png-${item.id}`}
                  onClick={() => void handleCopyItemPng(item)}
                  className="min-h-7 px-1.5 py-1 text-[11px] font-semibold rounded-md border border-[#C9349B]/22 dark:border-white/18 text-[#3B146B] dark:text-[#FFE3EE] hover:bg-[#C9349B]/10 dark:hover:bg-white/12 inline-flex items-center justify-center gap-1 whitespace-nowrap cursor-pointer transition-colors"
                >
                  {copiedId === `png-${item.id}` ? (
                    <Check className="w-3 h-3 text-emerald-600 dark:text-[#5EF2B8] shrink-0" aria-hidden="true" />
                  ) : (
                    <ImageIcon className="w-3 h-3 shrink-0" aria-hidden="true" />
                  )}
                  <span>
                    {copiedId === `png-${item.id}` ? 'PNG ready' : 'Copy PNG'}
                  </span>
                </button>

                <button
                  type="button"
                  data-testid={`saved-save-png-${item.id}`}
                  onClick={() => void handleSaveItemPng(item)}
                  className="min-h-7 px-1.5 py-1 text-[11px] font-semibold rounded-md border border-[#C9349B]/22 dark:border-white/18 text-[#3B146B] dark:text-[#FFE3EE] hover:bg-[#C9349B]/10 dark:hover:bg-white/12 inline-flex items-center justify-center gap-1 whitespace-nowrap cursor-pointer transition-colors"
                >
                  {copiedId === `save-${item.id}` ? (
                    <Check className="w-3 h-3 text-emerald-600 dark:text-[#5EF2B8] shrink-0" aria-hidden="true" />
                  ) : (
                    <Download className="w-3 h-3 shrink-0" aria-hidden="true" />
                  )}
                  <span>
                    {copiedId === `save-${item.id}` ? 'Saved!' : 'Save PNG'}
                  </span>
                </button>

                <button
                  type="button"
                  data-testid={`saved-copy-note-${item.id}`}
                  onClick={() => void handleCopyItemNote(item)}
                  className="min-h-7 px-1.5 py-1 text-[11px] font-semibold rounded-md border border-[#C9349B]/22 dark:border-white/18 text-[#3B146B] dark:text-[#FFE3EE] hover:bg-[#C9349B]/10 dark:hover:bg-white/12 inline-flex items-center justify-center gap-1 whitespace-nowrap cursor-pointer transition-colors"
                >
                  {copiedId === `note-${item.id}` ? (
                    <Check className="w-3 h-3 text-emerald-600 dark:text-[#5EF2B8] shrink-0" aria-hidden="true" />
                  ) : (
                    <ClipboardCopy className="w-3 h-3 shrink-0" aria-hidden="true" />
                  )}
                  <span>
                    {copiedId === `note-${item.id}` ? 'Copied!' : 'Copy note'}
                  </span>
                </button>
              </div>

              {/* Xbox & PlayStation Messages Share Row */}
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  data-testid={`saved-share-xbox-${item.id}`}
                  onClick={() => void handleShareItemConsole(item, 'xbox')}
                  className="min-h-7 px-2 py-1 text-[11px] font-semibold rounded-md border border-[#107C10]/40 dark:border-[#6EE7B7]/40 bg-[#107C10]/10 dark:bg-[#107C10]/24 text-[#14532D] dark:text-[#BBF7D0] hover:bg-[#107C10]/18 dark:hover:bg-[#107C10]/36 inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors"
                >
                  {copiedId === `xbox-${item.id}` ? (
                    <Check className="w-3 h-3 shrink-0" aria-hidden="true" />
                  ) : (
                    <Gamepad2 className="w-3 h-3 shrink-0" aria-hidden="true" />
                  )}
                  <span>
                    {copiedId === `xbox-${item.id}` ? 'Xbox ready' : 'Xbox Msg'}
                  </span>
                </button>

                <button
                  type="button"
                  data-testid={`saved-share-psn-${item.id}`}
                  onClick={() => void handleShareItemConsole(item, 'playstation')}
                  className="min-h-7 px-2 py-1 text-[11px] font-semibold rounded-md border border-[#006FCD]/40 dark:border-[#7DD3FC]/40 bg-[#006FCD]/10 dark:bg-[#006FCD]/24 text-[#0C4A6E] dark:text-[#BAE6FD] hover:bg-[#006FCD]/18 dark:hover:bg-[#006FCD]/36 inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors"
                >
                  {copiedId === `playstation-${item.id}` ? (
                    <Check className="w-3 h-3 shrink-0" aria-hidden="true" />
                  ) : (
                    <MessageSquare className="w-3 h-3 shrink-0" aria-hidden="true" />
                  )}
                  <span>
                    {copiedId === `playstation-${item.id}` ? 'PSN ready' : 'PS Messages'}
                  </span>
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
