import { AlertTriangle, X } from 'lucide-react';
import type { ConfirmActionRequest } from '../types/map';

interface ConfirmDialogProps {
  request: ConfirmActionRequest | null;
  isBusy: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}

export function ConfirmDialog({
  request,
  isBusy,
  onCancel,
  onConfirm,
}: ConfirmDialogProps) {
  if (!request) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-dialog-title"
      aria-describedby="confirm-dialog-desc"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#140628]/78 backdrop-blur-md p-4"
    >
      <div className="w-full max-w-md vice-glass-panel rounded-2xl p-5 space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-2.5">
            <AlertTriangle
              className={`w-5 h-5 shrink-0 mt-0.5 ${
                request.destructive
                  ? 'text-rose-600 dark:text-[#F87572]'
                  : 'text-[#D97706] dark:text-[#FFB458]'
              }`}
              aria-hidden="true"
            />
            <h2
              id="confirm-dialog-title"
              className="font-display text-lg font-bold text-[#240B3D] dark:text-white"
            >
              {request.title}
            </h2>
          </div>
          <button
            type="button"
            onClick={onCancel}
            disabled={isBusy}
            aria-label="Close confirmation dialog"
            className="min-w-8 min-h-8 flex items-center justify-center rounded-md text-[#5F3873] dark:text-[#F2CCE2] hover:bg-[#3B146B]/10 dark:hover:bg-white/15 cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <p
          id="confirm-dialog-desc"
          className="text-sm text-[#4A2260] dark:text-[#F4D2E8] leading-relaxed"
        >
          {request.description}
        </p>

        <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#C9349B]/18 dark:border-white/14">
          <button
            type="button"
            onClick={onCancel}
            disabled={isBusy}
            className="min-h-10 px-4 py-2 text-xs font-semibold rounded-lg border border-[#C9349B]/28 dark:border-white/22 text-[#3B146B] dark:text-[#FFE3EE] hover:bg-[#C9349B]/10 dark:hover:bg-white/12 cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={isBusy}
            className={`min-h-10 px-4 py-2 text-xs font-semibold rounded-lg cursor-pointer disabled:opacity-60 ${
              request.destructive
                ? 'bg-rose-600 hover:bg-rose-700 text-white'
                : 'vice-cta-primary'
            }`}
          >
            {isBusy ? 'Processing...' : request.confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
