import React from 'react';
import { AlertTriangle, Copy, Check, RotateCcw, Trash2 } from 'lucide-react';
import { clearNonEssentialCaches } from '../utils/cacheManager';
import {
  buildSanitizedIssueReport,
  recordDiagnosticEvent,
} from '../utils/diagnosticsStore';

interface AppErrorBoundaryProps {
  children: React.ReactNode;
}

interface AppErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
  copiedReport: boolean;
  cacheCleared: boolean;
}

export class AppErrorBoundary extends React.Component<
  AppErrorBoundaryProps,
  AppErrorBoundaryState
> {
  constructor(props: AppErrorBoundaryProps) {
    super(props);
    this.state = {
      hasError: false,
      errorMessage: '',
      copiedReport: false,
      cacheCleared: false,
    };
  }

  static getDerivedStateFromError(error: Error): Partial<AppErrorBoundaryState> {
    return {
      hasError: true,
      errorMessage: error?.message || 'Unexpected workspace render error.',
    };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo): void {
    recordDiagnosticEvent({
      source: 'runtime',
      severity: 'error',
      message: error?.message || 'React render boundary caught an exception',
      context: info?.componentStack?.split('\n')[1]?.trim(),
    });
  }

  private handleRestore = (): void => {
    recordDiagnosticEvent({
      source: 'recovery',
      severity: 'info',
      message: 'User triggered workspace boundary recovery.',
    });
    this.setState({
      hasError: false,
      errorMessage: '',
      copiedReport: false,
      cacheCleared: false,
    });
  };

  private handleClearTempCache = async (): Promise<void> => {
    await clearNonEssentialCaches();
    this.setState({ cacheCleared: true });
  };

  private handleCopyReport = async (): Promise<void> => {
    const payload = buildSanitizedIssueReport({
      userSummary: `Render recovery triggered: ${this.state.errorMessage}`,
      reproSteps: 'Automatic capture from AppErrorBoundary',
      theme: document.documentElement.classList.contains('dark') ? 'dark' : 'light',
      workspaceMode: 'unknown',
      tileStyle: 'unknown',
      gpuTelemetry: null,
      cacheStats: null,
      contrastAudit: null,
    });
    try {
      await navigator.clipboard.writeText(JSON.stringify(payload, null, 2));
      this.setState({ copiedReport: true });
    } catch {
      // Clipboard blocked in restricted context
    }
  };

  render(): React.ReactNode {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div
        role="alert"
        data-testid="app-error-boundary"
        className="min-h-screen w-full flex items-center justify-center p-6 bg-[#FAF0F8] dark:bg-[#160921] text-[#3B0F4C] dark:text-[#FDF4FF]"
      >
        <div className="w-full max-w-lg rounded-2xl vice-glass-panel p-6 space-y-5">
          <div className="flex items-start gap-3.5">
            <div className="w-10 h-10 rounded-xl bg-[#DC2626]/14 border border-[#DC2626]/30 flex items-center justify-center shrink-0">
              <AlertTriangle
                className="w-5 h-5 text-[#B91C1C] dark:text-[#FCA5A5]"
                aria-hidden="true"
              />
            </div>
            <div className="min-w-0 space-y-1">
              <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#B91C1C] dark:text-[#FCA5A5]">
                GTA-VI Planner Recovery
              </p>
              <h1 className="font-display text-2xl font-extrabold tracking-wide">
                View hit a snag
              </h1>
              <p className="text-sm text-[#5B216E] dark:text-[#E9D5FF] leading-relaxed">
                Your checklist, saved places, and guide progress remain safe. Restore the view or copy a diagnostic bundle for fast support.
              </p>
            </div>
          </div>

          <div className="rounded-xl p-3 border border-[#A21CAF]/20 dark:border-[#F472B6]/24 bg-white/75 dark:bg-[#12071C]/75">
            <p className="font-mono-tabular text-xs text-[#3B0F4C] dark:text-[#FDF4FF] break-words">
              {this.state.errorMessage}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={this.handleRestore}
              data-testid="error-boundary-restore-btn"
              className="vice-cta-primary min-h-10 px-4 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-2 cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" aria-hidden="true" />
              <span>Restore Workspace</span>
            </button>

            <button
              type="button"
              onClick={() => void this.handleClearTempCache()}
              data-testid="error-boundary-clear-cache-btn"
              className="min-h-10 px-3.5 py-2 rounded-xl border border-[#A21CAF]/26 dark:border-[#F472B6]/30 bg-white/80 dark:bg-[#2F1547]/80 text-xs font-semibold text-[#3B0F4C] dark:text-[#FDF4FF] inline-flex items-center gap-2 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
              <span>
                {this.state.cacheCleared ? 'Temp Cache Cleared' : 'Clear Temp Cache'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => void this.handleCopyReport()}
              data-testid="error-boundary-copy-report-btn"
              className="min-h-10 px-3.5 py-2 rounded-xl border border-[#A21CAF]/26 dark:border-[#F472B6]/30 bg-white/80 dark:bg-[#2F1547]/80 text-xs font-semibold text-[#3B0F4C] dark:text-[#FDF4FF] inline-flex items-center gap-2 cursor-pointer"
            >
              {this.state.copiedReport ? (
                <Check className="w-3.5 h-3.5 text-[#15803D] dark:text-[#4ADE80]" aria-hidden="true" />
              ) : (
                <Copy className="w-3.5 h-3.5" aria-hidden="true" />
              )}
              <span>{this.state.copiedReport ? 'Copied Bundle' : 'Copy Issue Report'}</span>
            </button>
          </div>
        </div>
      </div>
    );
  }
}
