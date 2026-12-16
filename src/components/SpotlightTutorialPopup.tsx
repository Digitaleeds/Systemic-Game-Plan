import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import {
  Check,
  ChevronRight,
  Clock,
  Sparkles,
  X,
} from 'lucide-react';
import {
  computeRemainingLockSeconds,
  computeSpotlightCardPosition,
  TUTORIAL_FEATURE_STEPS,
  TUTORIAL_STEP_VIEW_DELAY_MS,
  type RectBox,
  type TutorialFeatureStep,
} from '../utils/tutorialSpotlightLogic';

interface SpotlightTutorialPopupProps {
  isOpen: boolean;
  steps: TutorialFeatureStep[];
  stepIndex: number;
  completedStepIds: string[];
  remainingStepsCount: number;
  stepViewDelayMs?: number;
  onAdvanceStep: () => void;
  onDoneForNow: () => void;
  onKeepLearning: () => void;
  onSkip: () => void;
}

export const SpotlightTutorialPopup: React.FC<SpotlightTutorialPopupProps> = ({
  isOpen,
  steps,
  stepIndex,
  completedStepIds,
  remainingStepsCount,
  stepViewDelayMs = TUTORIAL_STEP_VIEW_DELAY_MS,
  onAdvanceStep,
  onDoneForNow,
  onKeepLearning,
  onSkip,
}) => {
  const currentStep = steps[stepIndex] ?? null;
  const cardRef = useRef<HTMLDivElement | null>(null);
  const stepEnteredAtRef = useRef<number>(Date.now());

  const [lockSeconds, setLockSeconds] = useState<number>(() =>
    Math.ceil(stepViewDelayMs / 1000)
  );
  const [targetRect, setTargetRect] = useState<RectBox | null>(null);
  const [cardPos, setCardPos] = useState<{
    top: number;
    left: number;
    placement: 'bottom' | 'right' | 'left' | 'top' | 'center';
  }>({ top: 80, left: 24, placement: 'center' });

  // Reset the ~3 second live viewing delay after the highlighted feature paints
  useEffect(() => {
    if (!isOpen || !currentStep) return;
    setLockSeconds(Math.ceil(stepViewDelayMs / 1000));
    let intervalId: number | null = null;
    const rafId = window.requestAnimationFrame(() => {
      const enteredAt = Date.now();
      stepEnteredAtRef.current = enteredAt;
      setLockSeconds(computeRemainingLockSeconds(enteredAt, enteredAt, stepViewDelayMs));

      intervalId = window.setInterval(() => {
        const remaining = computeRemainingLockSeconds(
          stepEnteredAtRef.current,
          Date.now(),
          stepViewDelayMs
        );
        setLockSeconds(remaining);
        if (remaining <= 0 && intervalId !== null) {
          window.clearInterval(intervalId);
          intervalId = null;
        }
      }, 120);
    });

    return () => {
      window.cancelAnimationFrame(rafId);
      if (intervalId !== null) {
        window.clearInterval(intervalId);
      }
    };
  }, [currentStep, isOpen, stepIndex, stepViewDelayMs]);

  // Escape closes/skips cleanly
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onSkip();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onSkip]);

  const measureAndPosition = useCallback(() => {
    if (!isOpen || !currentStep) return;
    const targetEl = document.querySelector<HTMLElement>(
      `[data-tutorial-target="${currentStep.id}"]`
    );

    const vw = window.innerWidth;
    const vh = window.innerHeight;
    let rectBox: RectBox | null = null;

    if (targetEl) {
      const r = targetEl.getBoundingClientRect();
      if (r.width > 4 && r.height > 4) {
        const pad = 4;
        const clampedTop = Math.max(6, r.top - pad);
        const clampedLeft = Math.max(6, r.left - pad);
        const clampedBottom = Math.min(vh - 6, r.bottom + pad);
        const clampedRight = Math.min(vw - 6, r.right + pad);
        if (clampedRight > clampedLeft && clampedBottom > clampedTop) {
          rectBox = {
            top: clampedTop,
            left: clampedLeft,
            width: clampedRight - clampedLeft,
            height: clampedBottom - clampedTop,
          };
        }
      }
    }

    setTargetRect(rectBox);

    const measuredCard = cardRef.current?.getBoundingClientRect();
    const cardSize = {
      width: measuredCard && measuredCard.width > 120 ? measuredCard.width : 332,
      height: measuredCard && measuredCard.height > 80 ? measuredCard.height : 200,
    };

    const nextPos = computeSpotlightCardPosition(
      rectBox,
      { width: vw, height: vh },
      cardSize,
      currentStep.preferredPlacement
    );
    setCardPos(nextPos);
  }, [currentStep, isOpen]);

  useLayoutEffect(() => {
    if (!isOpen || !currentStep) return;
    measureAndPosition();
    // Re-measure after drawer/transition animations settle
    const t1 = window.setTimeout(measureAndPosition, 80);
    const t2 = window.setTimeout(measureAndPosition, 290);

    const targetEl = document.querySelector<HTMLElement>(
      `[data-tutorial-target="${currentStep.id}"]`
    );
    const ro =
      typeof ResizeObserver !== 'undefined' && targetEl
        ? new ResizeObserver(() => measureAndPosition())
        : null;
    if (ro && targetEl) {
      ro.observe(targetEl);
    }

    window.addEventListener('resize', measureAndPosition);
    window.addEventListener('scroll', measureAndPosition, true);
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      ro?.disconnect();
      window.removeEventListener('resize', measureAndPosition);
      window.removeEventListener('scroll', measureAndPosition, true);
    };
  }, [currentStep, isOpen, measureAndPosition]);

  if (!isOpen || !currentStep) return null;

  const isLastStepInBatch = stepIndex >= steps.length - 1;
  const isLocked = lockSeconds > 0;
  const totalFeatures = TUTORIAL_FEATURE_STEPS.length;
  const displayLearned = Math.min(
    totalFeatures,
    new Set([...completedStepIds, currentStep.id]).size
  );

  return (
    <>
      {/* Live Spotlight Highlight Ring around the active UI feature (non-blocking) */}
      {targetRect && (
        <div
          aria-hidden="true"
          data-testid="tutorial-spotlight-ring"
          style={{
            top: `${targetRect.top}px`,
            left: `${targetRect.left}px`,
            width: `${targetRect.width}px`,
            height: `${targetRect.height}px`,
          }}
          className="fixed z-40 pointer-events-none rounded-xl border-2 border-[#BE185D] dark:border-[#F472B6] shadow-[0_0_0_4px_rgba(190,24,93,0.18),0_0_24px_rgba(190,24,93,0.28)] dark:shadow-[0_0_0_4px_rgba(244,114,182,0.24),0_0_28px_rgba(244,114,182,0.34)] transition-[top,left,width,height] duration-200 ease-out"
        />
      )}

      {/* Minimalistic Floating Spotlight Card positioned beside the highlighted UI */}
      <aside
        ref={cardRef}
        role="dialog"
        aria-modal="false"
        aria-labelledby="spotlight-tutorial-title"
        data-testid="spotlight-tutorial-popup"
        data-step-id={currentStep.id}
        data-placement={cardPos.placement}
        style={{
          top: `${cardPos.top}px`,
          left: `${cardPos.left}px`,
        }}
        className="fixed z-50 w-[min(336px,calc(100vw-1.5rem))] vice-glass-panel rounded-2xl overflow-hidden transition-[top,left] duration-200 ease-out"
      >
        <div className="px-4 py-3 vice-panel-header flex items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 text-[11px] font-mono-tabular text-[#8F196C] dark:text-[#F472B6] font-semibold">
              <Sparkles className="w-3 h-3 shrink-0" aria-hidden="true" />
              <span>
                Feature {stepIndex + 1} of {steps.length}
              </span>
              <span aria-hidden="true">·</span>
              <span>
                {displayLearned}/{totalFeatures} viewed
              </span>
            </div>
            <h2
              id="spotlight-tutorial-title"
              className="font-display text-base font-bold text-[#240B3D] dark:text-[#FDF4FF] leading-snug mt-0.5"
            >
              {currentStep.title}
            </h2>
          </div>

          <button
            type="button"
            onClick={onSkip}
            aria-label="Close tutorial"
            data-testid="tutorial-close-btn"
            className="min-w-8 min-h-8 rounded-lg flex items-center justify-center text-[#5D2978] dark:text-[#F5D0FE] hover:bg-[#BE185D]/10 dark:hover:bg-white/10 cursor-pointer shrink-0 transition-colors"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <div className="px-4 py-3 space-y-2">
          <p className="text-xs text-[#3B146B] dark:text-[#F5E1FF] leading-relaxed">
            {currentStep.description}
          </p>
          <p className="text-[11px] font-medium text-[#6B4380] dark:text-[#E8C5DB] leading-snug">
            {currentStep.hint}
          </p>
        </div>

        <div className="px-4 py-3 border-t border-[#A21CAF]/16 dark:border-[#F472B6]/18 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={onSkip}
            data-testid="tutorial-skip-btn"
            className="min-h-8 px-2.5 py-1 text-xs font-semibold rounded-lg text-[#5D2978] dark:text-[#E8C5DB] hover:bg-[#BE185D]/10 dark:hover:bg-white/10 whitespace-nowrap cursor-pointer transition-colors"
          >
            Skip
          </button>

          {!isLastStepInBatch ? (
            <button
              type="button"
              disabled={isLocked}
              onClick={onAdvanceStep}
              data-testid="tutorial-next-btn"
              className="min-h-9 px-3.5 py-1.5 text-xs font-semibold rounded-lg vice-cta-primary disabled:opacity-55 disabled:cursor-not-allowed inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-opacity"
            >
              {isLocked ? (
                <>
                  <Clock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span className="font-mono-tabular">Next ({lockSeconds}s)</span>
                </>
              ) : (
                <>
                  <span>Next</span>
                  <ChevronRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                </>
              )}
            </button>
          ) : isLocked ? (
            <button
              type="button"
              disabled
              data-testid="tutorial-next-btn"
              className="min-h-9 px-3.5 py-1.5 text-xs font-semibold rounded-lg vice-cta-primary opacity-55 cursor-not-allowed inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <Clock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span className="font-mono-tabular">Viewing ({lockSeconds}s)</span>
            </button>
          ) : remainingStepsCount > 0 ? (
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={onDoneForNow}
                data-testid="tutorial-done-for-now-btn"
                className="min-h-9 px-2.5 py-1.5 text-xs font-semibold rounded-lg border border-[#C9349B]/32 dark:border-[#FFD5E4]/25 text-[#3B0F4C] dark:text-[#FDF4FF] hover:bg-[#C9349B]/10 dark:hover:bg-white/10 whitespace-nowrap cursor-pointer transition-colors"
              >
                Done for now
              </button>
              <button
                type="button"
                onClick={onKeepLearning}
                data-testid="tutorial-keep-learning-btn"
                className="min-h-9 px-3 py-1.5 text-xs font-semibold rounded-lg vice-cta-primary inline-flex items-center gap-1 whitespace-nowrap cursor-pointer"
              >
                <span>Keep Learning</span>
                <ChevronRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={onDoneForNow}
              data-testid="tutorial-finish-btn"
              className="min-h-9 px-3.5 py-1.5 text-xs font-semibold rounded-lg vice-cta-primary inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              <Check className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Done</span>
            </button>
          )}
        </div>
      </aside>
    </>
  );
};
