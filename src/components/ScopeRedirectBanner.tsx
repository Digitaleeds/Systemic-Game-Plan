import React from 'react';
import { ArrowRight, Compass, RotateCcw, ShieldAlert } from 'lucide-react';
import type {
  Gta6ScopeEvaluation,
  ScopeRedirectSuggestion,
} from '../utils/gta6ScopeGuard';

interface ScopeRedirectBannerProps {
  evaluation: Gta6ScopeEvaluation;
  onSelectSuggestion: (suggestion: ScopeRedirectSuggestion) => void;
  onClearQuery?: () => void;
  compact?: boolean;
  testId?: string;
}

export const ScopeRedirectBanner: React.FC<ScopeRedirectBannerProps> =
  React.memo(
    ({
      evaluation,
      onSelectSuggestion,
      onClearQuery,
      compact = false,
      testId = 'gta6-scope-redirect-banner',
    }) => {
      if (evaluation.allowed) return null;

      return (
        <div
          role="status"
          aria-live="polite"
          data-testid={testId}
          className={`rounded-xl border border-[#BE185D]/35 dark:border-[#F472B6]/40 bg-[#FDF2F8] dark:bg-[#2B1040] text-[#3B0F4C] dark:text-[#FDF4FF] shadow-sm ${
            compact ? 'p-3 space-y-2' : 'p-4 space-y-2.5'
          }`}
        >
          <div className="flex items-start gap-2.5">
            <div className="w-7 h-7 rounded-lg bg-[#BE185D]/14 dark:bg-[#F472B6]/20 text-[#BE185D] dark:text-[#F472B6] flex items-center justify-center shrink-0 mt-0.5">
              <ShieldAlert className="w-4 h-4" aria-hidden="true" />
            </div>
            <div className="min-w-0 flex-1 space-y-1">
              <div className="font-display text-sm font-bold tracking-wide text-[#3B0F4C] dark:text-white">
                {evaluation.redirectTitle}
              </div>
              <p className="text-xs leading-relaxed text-[#5B216E] dark:text-[#E9D5FF]">
                {evaluation.redirectMessage}
              </p>
            </div>
          </div>

          {evaluation.suggestions.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
              {evaluation.suggestions.map((sug) => (
                <button
                  key={sug.label}
                  type="button"
                  data-testid={`scope-redirect-chip-${sug.label
                    .toLowerCase()
                    .replace(/[^a-z0-9]+/g, '-')}`}
                  onClick={() => onSelectSuggestion(sug)}
                  className="inline-flex items-center gap-1.5 min-h-7 px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-white dark:bg-[#3D1759] text-[#4A1259] dark:text-[#FDF4FF] border border-[#A21CAF]/25 dark:border-[#F472B6]/35 hover:border-[#BE185D] dark:hover:border-[#F472B6] hover:bg-[#FCE7F3] dark:hover:bg-[#4F1D73] cursor-pointer transition-colors"
                >
                  <Compass
                    className="w-3 h-3 text-[#BE185D] dark:text-[#F472B6] shrink-0"
                    aria-hidden="true"
                  />
                  <span>{sug.label}</span>
                  <ArrowRight className="w-3 h-3 opacity-75 shrink-0" aria-hidden="true" />
                </button>
              ))}

              {onClearQuery && (
                <button
                  type="button"
                  onClick={onClearQuery}
                  className="inline-flex items-center gap-1 min-h-7 px-2.5 py-1 rounded-lg text-[11px] font-medium text-[#6D2869] dark:text-[#E9D5FF] hover:text-[#3B0F4C] dark:hover:text-white hover:bg-[#BE185D]/10 dark:hover:bg-white/10 cursor-pointer transition-colors"
                >
                  <RotateCcw className="w-3 h-3 shrink-0" aria-hidden="true" />
                  <span>Clear search</span>
                </button>
              )}
            </div>
          )}
        </div>
      );
    }
  );
