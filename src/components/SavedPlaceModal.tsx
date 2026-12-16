import { useEffect, useState } from 'react';
import {
  Check,
  ClipboardCopy,
  Download,
  ExternalLink,
  Gamepad2,
  Image as ImageIcon,
  MapPin,
  MessageSquare,
  Trash2,
  X,
} from 'lucide-react';
import type { SavedPlaceSnapshot } from '../types/map';
import {
  GOOGLE_KEEP_URL,
  PLAYSTATION_APP_URL,
  XBOX_MESSAGES_URL,
  type ConsoleSharePlatform,
  copyImageDataUrlToClipboard,
  copyTextToClipboard,
  formatSavedPlaceConsoleMessage,
  formatSavedPlaceKeepNote,
  saveImageDataUrlToDisk,
  shareWithConsoleMessenger,
} from '../utils/missionKeepHelpers';

interface SavedPlaceModalProps {
  snapshot: SavedPlaceSnapshot | null;
  onClose: () => void;
  onUpdateMeta: (id: string, patch: { title: string; note: string }) => void;
  onRestoreView: (snapshot: SavedPlaceSnapshot) => void;
  onDelete: (id: string) => void;
}

export function SavedPlaceModal({
  snapshot,
  onClose,
  onUpdateMeta,
  onRestoreView,
  onDelete,
}: SavedPlaceModalProps) {
  const [title, setTitle] = useState('');
  const [note, setNote] = useState('');
  const [savedFeedback, setSavedFeedback] = useState(false);
  const [keepStatus, setKeepStatus] = useState<string | null>(null);

  useEffect(() => {
    if (snapshot) {
      setTitle(snapshot.title);
      setNote(snapshot.note);
      setSavedFeedback(false);
      setKeepStatus(null);
    }
  }, [snapshot]);

  if (!snapshot) return null;

  const showKeepStatus = (msg: string) => {
    setKeepStatus(msg);
    window.setTimeout(() => {
      setKeepStatus((cur) => (cur === msg ? null : cur));
    }, 3000);
  };

  const buildFilename = () => {
    const slug =
      (title || snapshot.title).toLowerCase().replace(/[^a-z0-9]+/g, '-') ||
      'leonida-place';
    return `${slug}.png`;
  };

  const handleCopyKeepPng = async () => {
    const result = await copyImageDataUrlToClipboard(
      snapshot.imageDataUrl,
      buildFilename()
    );
    if (result === 'copied') {
      showKeepStatus('PNG screenshot copied — paste straight into Google Keep.');
    } else if (result === 'downloaded') {
      showKeepStatus('PNG downloaded — drag into your Google Keep note.');
    } else {
      showKeepStatus('Unable to copy PNG screenshot right now.');
    }
  };

  const handleCopyKeepNote = async () => {
    const ok = await copyTextToClipboard(
      formatSavedPlaceKeepNote({ ...snapshot, title, note })
    );
    showKeepStatus(
      ok
        ? 'Note text copied — paste into Google Keep.'
        : 'Clipboard blocked — copy details manually.'
    );
  };

  const handleSavePng = async () => {
    const ok = await saveImageDataUrlToDisk(snapshot.imageDataUrl, buildFilename());
    showKeepStatus(
      ok
        ? 'PNG screenshot saved to your device.'
        : 'Unable to save PNG screenshot right now.'
    );
  };

  const handleShareConsole = async (platform: ConsoleSharePlatform) => {
    const label = platform === 'xbox' ? 'Xbox Messages' : 'PlayStation Messages';
    const messageText = formatSavedPlaceConsoleMessage(
      { ...snapshot, title, note },
      platform
    );
    const res = await shareWithConsoleMessenger({
      platform,
      title: `${title || snapshot.title} · GTA 6 Leonida`,
      text: messageText,
      imageDataUrl: snapshot.imageDataUrl,
      filename: buildFilename(),
    });
    if (res.status === 'shared') {
      showKeepStatus(
        res.pngSaved
          ? `Shared snapshot & note to ${label}.`
          : `Shared note to ${label}.`
      );
    } else if (res.status === 'copied') {
      showKeepStatus(
        res.pngSaved
          ? `Copied ${label} message & saved PNG — paste in ${label}.`
          : `Copied ${label} message — paste in ${label}.`
      );
    } else if (res.status === 'cancelled') {
      showKeepStatus(`Cancelled ${label} share.`);
    } else {
      showKeepStatus(`Unable to share to ${label} right now.`);
    }
  };

  const handleSaveMeta = (e: React.FormEvent) => {
    e.preventDefault();
    onUpdateMeta(snapshot.id, { title, note });
    setSavedFeedback(true);
    window.setTimeout(() => setSavedFeedback(false), 1800);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Saved Place reference: ${snapshot.title}`}
      data-testid="saved-place-modal"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-[#140628]/78 backdrop-blur-md"
      onClick={onClose}
    >
      <div
        className="w-full max-w-5xl max-h-[92vh] flex flex-col rounded-2xl vice-glass-panel backdrop-blur-2xl backdrop-saturate-150 overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-4 py-3 vice-panel-header flex items-center justify-between gap-3">
          <div className="min-w-0">
            <h2 className="font-display text-lg sm:text-xl font-bold text-[#240B3D] dark:text-white truncate">
              {snapshot.title}
            </h2>
            <p className="text-xs font-mono-tabular text-[#5F3873] dark:text-[#E8C0DA]">
              {snapshot.width}×{snapshot.height} px · Grid{' '}
              {snapshot.camera.mapCenter.x.toFixed(1)},{' '}
              {snapshot.camera.mapCenter.y.toFixed(1)} · Tilt{' '}
              {snapshot.camera.tilt.toFixed(0)}°
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close reference preview"
            className="min-w-9 min-h-9 flex items-center justify-center rounded-lg text-[#542868] dark:text-[#F4D2E8] hover:bg-[#3B146B]/10 dark:hover:bg-white/15 cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {/* High-Resolution Image Viewport */}
        <div className="flex-1 min-h-0 bg-[#15082A] flex items-center justify-center overflow-auto p-3">
          <img
            src={snapshot.imageDataUrl}
            alt={snapshot.title}
            className="max-w-full max-h-[58vh] object-contain rounded-lg shadow-2xl border border-white/10"
          />
        </div>

        {/* Editable Reference Metadata & Actions */}
        <form
          onSubmit={handleSaveMeta}
          className="p-4 border-t border-[#C9349B]/20 dark:border-white/14 bg-[#C9349B]/5 dark:bg-black/20 space-y-3"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <input
              type="text"
              aria-label="Edit saved place title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="min-h-9 px-3 py-1.5 text-xs rounded-lg vice-input"
            />
            <input
              type="text"
              aria-label="Edit saved place note"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Reference note..."
              className="min-h-9 px-3 py-1.5 text-xs rounded-lg vice-input"
            />
          </div>

          {keepStatus && (
            <p
              role="status"
              data-testid="modal-keep-status"
              className="text-xs font-medium text-emerald-800 dark:text-[#86F8CC] flex items-center gap-1.5"
            >
              <Check className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>{keepStatus}</span>
            </p>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="submit"
                className="min-h-9 px-3.5 py-1.5 text-xs font-semibold rounded-lg vice-cta-primary inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
              >
                {savedFeedback && <Check className="w-3.5 h-3.5" aria-hidden="true" />}
                <span>{savedFeedback ? 'Saved changes' : 'Save note'}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  onRestoreView(snapshot);
                  onClose();
                }}
                className="min-h-9 px-3 py-1.5 text-xs font-semibold rounded-lg border border-[#C9349B]/28 dark:border-white/22 text-[#3B146B] dark:text-[#FFE3EE] hover:bg-[#C9349B]/10 dark:hover:bg-white/12 inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
              >
                <MapPin className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Jump to map view</span>
              </button>

              <button
                type="button"
                data-testid="modal-copy-keep-png-btn"
                onClick={() => void handleCopyKeepPng()}
                className="min-h-9 px-3 py-1.5 text-xs font-semibold rounded-lg border border-[#C9349B]/28 dark:border-white/22 text-[#3B146B] dark:text-[#FFE3EE] hover:bg-[#C9349B]/10 dark:hover:bg-white/12 inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
              >
                <ImageIcon className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Copy PNG for Keep</span>
              </button>

              <button
                type="button"
                data-testid="modal-copy-keep-note-btn"
                onClick={() => void handleCopyKeepNote()}
                className="min-h-9 px-3 py-1.5 text-xs font-semibold rounded-lg border border-[#C9349B]/28 dark:border-white/22 text-[#3B146B] dark:text-[#FFE3EE] hover:bg-[#C9349B]/10 dark:hover:bg-white/12 inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
              >
                <ClipboardCopy className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Copy note</span>
              </button>

              <button
                type="button"
                data-testid="modal-share-xbox-btn"
                onClick={() => void handleShareConsole('xbox')}
                className="min-h-9 px-3 py-1.5 text-xs font-semibold rounded-lg border border-[#107C10]/45 dark:border-[#6EE7B7]/45 bg-[#107C10]/10 dark:bg-[#107C10]/25 text-[#14532D] dark:text-[#BBF7D0] hover:bg-[#107C10]/18 dark:hover:bg-[#107C10]/38 inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
              >
                <Gamepad2 className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Xbox Messages</span>
              </button>

              <button
                type="button"
                data-testid="modal-share-psn-btn"
                onClick={() => void handleShareConsole('playstation')}
                className="min-h-9 px-3 py-1.5 text-xs font-semibold rounded-lg border border-[#006FCD]/45 dark:border-[#7DD3FC]/45 bg-[#006FCD]/10 dark:bg-[#006FCD]/25 text-[#0C4A6E] dark:text-[#BAE6FD] hover:bg-[#006FCD]/18 dark:hover:bg-[#006FCD]/38 inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
              >
                <MessageSquare className="w-3.5 h-3.5" aria-hidden="true" />
                <span>PS Messages</span>
              </button>

              <a
                href={GOOGLE_KEEP_URL}
                target="_blank"
                rel="noopener noreferrer"
                data-testid="modal-open-keep-link"
                className="min-h-9 px-3 py-1.5 text-xs font-semibold rounded-lg border border-[#C9349B]/28 dark:border-[#FFB458]/35 text-[#A3217D] dark:text-[#FFB458] hover:bg-[#C9349B]/10 dark:hover:bg-white/12 inline-flex items-center gap-1.5 whitespace-nowrap"
              >
                <span>Open Keep</span>
                <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
              </a>

              <a
                href={XBOX_MESSAGES_URL}
                target="_blank"
                rel="noopener noreferrer"
                data-testid="modal-open-xbox-link"
                className="min-h-9 px-3 py-1.5 text-xs font-semibold rounded-lg border border-[#107C10]/35 dark:border-[#6EE7B7]/35 text-[#15803D] dark:text-[#86EFAC] hover:bg-[#107C10]/10 dark:hover:bg-white/12 inline-flex items-center gap-1.5 whitespace-nowrap"
              >
                <span>Xbox</span>
                <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
              </a>

              <a
                href={PLAYSTATION_APP_URL}
                target="_blank"
                rel="noopener noreferrer"
                data-testid="modal-open-psn-link"
                className="min-h-9 px-3 py-1.5 text-xs font-semibold rounded-lg border border-[#006FCD]/35 dark:border-[#7DD3FC]/35 text-[#0369A1] dark:text-[#7DD3FC] hover:bg-[#006FCD]/10 dark:hover:bg-white/12 inline-flex items-center gap-1.5 whitespace-nowrap"
              >
                <span>PS App</span>
                <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
              </a>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                data-testid="modal-download-png-btn"
                onClick={() => void handleSavePng()}
                className="min-h-9 px-3 py-1.5 text-xs font-semibold rounded-lg border border-[#C9349B]/28 dark:border-white/22 text-[#3B146B] dark:text-[#FFE3EE] hover:bg-[#C9349B]/10 dark:hover:bg-white/12 inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Save PNG</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  onDelete(snapshot.id);
                  onClose();
                }}
                className="min-h-9 px-3 py-1.5 text-xs font-semibold rounded-lg border border-rose-500/40 text-rose-700 dark:text-[#FFA3B0] hover:bg-rose-500/15 inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Delete</span>
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
