import type { CacheStatsSnapshot } from './cacheManager.ts';
import type { GpuTelemetrySnapshot } from './gpuResourcePool.ts';

export type DiagnosticEventSource =
  | 'runtime'
  | 'promise'
  | 'webgl'
  | 'api'
  | 'contrast'
  | 'recovery';

export type DiagnosticSeverity = 'info' | 'warn' | 'error';

export interface DiagnosticEvent {
  id: string;
  timestamp: string;
  source: DiagnosticEventSource;
  severity: DiagnosticSeverity;
  message: string;
  context?: string;
}

export interface ContrastAuditEntrySummary {
  label: string;
  foreground: string;
  background: string;
  ratio: number;
  requiredRatio: number;
  passes: boolean;
  selectorHint?: string;
}

export interface ContrastAuditReport {
  checkedAt: string;
  theme: 'light' | 'dark';
  totalChecked: number;
  passedCount: number;
  failedCount: number;
  tokenChecks: ContrastAuditEntrySummary[];
  domChecks: ContrastAuditEntrySummary[];
}

export interface FastIssueReportPayload {
  appTitle: 'GTA-VI Planner';
  generatedAt: string;
  userSummary: string;
  reproSteps: string;
  environment: {
    userAgent: string;
    viewport: string;
    devicePixelRatio: number;
    online: boolean;
    theme: string;
    workspaceMode: string;
    tileStyle: string;
  };
  gpuTelemetry: GpuTelemetrySnapshot | null;
  cacheStats: CacheStatsSnapshot | null;
  contrastAudit: ContrastAuditReport | null;
  recentEvents: DiagnosticEvent[];
}

const MAX_DIAGNOSTIC_EVENTS = 50;
const diagnosticEvents: DiagnosticEvent[] = [];
const listeners = new Set<() => void>();
let eventSeq = 0;
let globalCaptureInstalled = false;

/**
 * Strips bearer tokens, emails, and sensitive query parameters from diagnostic text.
 */
export function sanitizeDiagnosticText(input: string): string {
  return String(input || '')
    .replace(/Bearer\s+[A-Za-z0-9._-]+/gi, 'Bearer [REDACTED]')
    .replace(/([?&](?:token|key|apiKey|code|auth|secret)=)[^&\s]+/gi, '$1[REDACTED]')
    .replace(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, '[email-redacted]')
    .slice(0, 420);
}

function notifyListeners(): void {
  for (const listener of listeners) {
    try {
      listener();
    } catch {
      // ignore subscriber failure
    }
  }
}

export function recordDiagnosticEvent(input: {
  source: DiagnosticEventSource;
  severity: DiagnosticSeverity;
  message: string;
  context?: string;
}): DiagnosticEvent {
  const cleanMsg = sanitizeDiagnosticText(input.message);
  const cleanCtx = input.context ? sanitizeDiagnosticText(input.context) : undefined;

  const latest = diagnosticEvents[0];
  if (
    latest &&
    latest.source === input.source &&
    latest.severity === input.severity &&
    latest.message === cleanMsg
  ) {
    latest.timestamp = new Date().toISOString();
    notifyListeners();
    return latest;
  }

  eventSeq++;
  const ev: DiagnosticEvent = {
    id: `diag-${eventSeq}`,
    timestamp: new Date().toISOString(),
    source: input.source,
    severity: input.severity,
    message: cleanMsg,
    context: cleanCtx,
  };
  diagnosticEvents.unshift(ev);
  if (diagnosticEvents.length > MAX_DIAGNOSTIC_EVENTS) {
    diagnosticEvents.length = MAX_DIAGNOSTIC_EVENTS;
  }
  notifyListeners();
  return ev;
}

export function getDiagnosticEvents(): DiagnosticEvent[] {
  return [...diagnosticEvents];
}

export function clearDiagnosticEvents(): void {
  diagnosticEvents.length = 0;
  notifyListeners();
}

export function subscribeDiagnostics(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function installGlobalErrorCapture(): () => void {
  if (typeof window === 'undefined' || globalCaptureInstalled) {
    return () => {};
  }
  globalCaptureInstalled = true;

  const onError = (ev: ErrorEvent) => {
    const msg = ev.message || 'Unhandled script error';
    if (/ResizeObserver loop/i.test(msg)) return;
    recordDiagnosticEvent({
      source: 'runtime',
      severity: 'error',
      message: msg,
      context: ev.filename ? `${ev.filename}:${ev.lineno ?? 0}` : undefined,
    });
  };

  const onRejection = (ev: PromiseRejectionEvent) => {
    const reason =
      ev.reason instanceof Error
        ? ev.reason.message
        : typeof ev.reason === 'string'
          ? ev.reason
          : 'Unhandled async promise rejection';
    recordDiagnosticEvent({
      source: 'promise',
      severity: 'error',
      message: reason,
    });
  };

  window.addEventListener('error', onError);
  window.addEventListener('unhandledrejection', onRejection);

  return () => {
    window.removeEventListener('error', onError);
    window.removeEventListener('unhandledrejection', onRejection);
    globalCaptureInstalled = false;
  };
}

export function buildSanitizedIssueReport(params: {
  userSummary: string;
  reproSteps: string;
  theme: string;
  workspaceMode: string;
  tileStyle: string;
  gpuTelemetry: GpuTelemetrySnapshot | null;
  cacheStats: CacheStatsSnapshot | null;
  contrastAudit: ContrastAuditReport | null;
}): FastIssueReportPayload {
  const nav = typeof navigator !== 'undefined' ? navigator : null;
  const win = typeof window !== 'undefined' ? window : null;

  return {
    appTitle: 'GTA-VI Planner',
    generatedAt: new Date().toISOString(),
    userSummary: sanitizeDiagnosticText(params.userSummary.trim() || 'Issue report'),
    reproSteps: sanitizeDiagnosticText(params.reproSteps.trim()),
    environment: {
      userAgent: sanitizeDiagnosticText(nav?.userAgent ?? 'node-test'),
      viewport: win ? `${win.innerWidth}x${win.innerHeight}` : '0x0',
      devicePixelRatio: win ? Number((win.devicePixelRatio || 1).toFixed(2)) : 1,
      online: nav ? nav.onLine : true,
      theme: params.theme,
      workspaceMode: params.workspaceMode,
      tileStyle: params.tileStyle,
    },
    gpuTelemetry: params.gpuTelemetry,
    cacheStats: params.cacheStats,
    contrastAudit: params.contrastAudit,
    recentEvents: getDiagnosticEvents(),
  };
}
