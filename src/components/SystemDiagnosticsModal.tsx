import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Activity,
  AlertCircle,
  Check,
  CheckCircle2,
  Copy,
  Download,
  Eye,
  FileWarning,
  RefreshCw,
  ShieldCheck,
  Trash2,
  X,
  Zap,
} from 'lucide-react';
import type { GtadbTileStyle, ThemeMode } from '../types/map';
import {
  type CacheStatsSnapshot,
  type ClearCacheResult,
  fetchCacheStats,
  formatBytesCompact,
} from '../utils/cacheManager';
import { runComprehensiveContrastAudit } from '../utils/contrastAudit';
import {
  buildSanitizedIssueReport,
  clearDiagnosticEvents,
  type ContrastAuditReport,
  type DiagnosticEvent,
  getDiagnosticEvents,
  recordDiagnosticEvent,
  subscribeDiagnostics,
} from '../utils/diagnosticsStore';
import type { GpuTelemetrySnapshot } from '../utils/gpuResourcePool';
import type { AppWorkspaceMode } from '../utils/splitWorkspaceLogic';

type DiagnosticsTab = 'health' | 'contrast' | 'logs' | 'report';

interface SystemDiagnosticsModalProps {
  isOpen: boolean;
  onClose: () => void;
  theme: ThemeMode;
  workspaceMode: AppWorkspaceMode;
  tileStyle: GtadbTileStyle;
  powerSaverMode: boolean;
  onTogglePowerSaverMode: () => void;
  getGpuTelemetry: () => GpuTelemetrySnapshot | null;
  onFreeUpCache: () => Promise<ClearCacheResult>;
}

export const SystemDiagnosticsModal = React.memo(function SystemDiagnosticsModal({
  isOpen,
  onClose,
  theme,
  workspaceMode,
  tileStyle,
  powerSaverMode,
  onTogglePowerSaverMode,
  getGpuTelemetry,
  onFreeUpCache,
}: SystemDiagnosticsModalProps) {
  const [activeTab, setActiveTab] = useState<DiagnosticsTab>('health');
  const [gpuSnapshot, setGpuSnapshot] = useState<GpuTelemetrySnapshot | null>(null);
  const [cacheStats, setCacheStats] = useState<CacheStatsSnapshot | null>(null);
  const [contrastReport, setContrastReport] = useState<ContrastAuditReport | null>(
    null
  );
  const [events, setEvents] = useState<DiagnosticEvent[]>(() =>
    getDiagnosticEvents()
  );
  const [isTrimming, setIsTrimming] = useState(false);
  const [trimMessage, setTrimMessage] = useState<string | null>(null);
  const [issueSummary, setIssueSummary] = useState('');
  const [reproSteps, setReproSteps] = useState('');
  const [reportFeedback, setReportFeedback] = useState<string | null>(null);

  const refreshMetrics = useCallback(() => {
    setGpuSnapshot(getGpuTelemetry());
    void fetchCacheStats().then((stats) => setCacheStats(stats));
  }, [getGpuTelemetry]);

  const runContrastScan = useCallback(() => {
    const report = runComprehensiveContrastAudit(theme);
    setContrastReport(report);
    if (report.failedCount > 0) {
      recordDiagnosticEvent({
        source: 'contrast',
        severity: 'warn',
        message: `Contrast QA flagged ${report.failedCount} pair(s) below WCAG threshold in ${theme} mode.`,
      });
    }
    return report;
  }, [theme]);

  useEffect(() => {
    const unsub = subscribeDiagnostics(() => {
      setEvents(getDiagnosticEvents());
    });
    return unsub;
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    refreshMetrics();
    runContrastScan();

    const interval = window.setInterval(() => {
      setGpuSnapshot(getGpuTelemetry());
    }, 1500);

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);

    return () => {
      window.clearInterval(interval);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [getGpuTelemetry, isOpen, onClose, refreshMetrics, runContrastScan]);

  const sortedContrastChecks = useMemo(() => {
    if (!contrastReport) return [];
    const combined = [
      ...contrastReport.tokenChecks.map((c) => ({ ...c, kind: 'Token' })),
      ...contrastReport.domChecks.map((c) => ({ ...c, kind: 'DOM' })),
    ];
    return combined.sort((a, b) => {
      if (a.passes !== b.passes) return a.passes ? 1 : -1;
      return a.ratio - b.ratio;
    });
  }, [contrastReport]);

  if (!isOpen) return null;

  const handleTrimNow = async () => {
    if (isTrimming) return;
    setIsTrimming(true);
    setTrimMessage(null);
    try {
      const res = await onFreeUpCache();
      setTrimMessage(
        `Trimmed ${res.clearedGpuTiles} textures, ${res.clearedGpuMeshes} GPU meshes, freed ${formatBytesCompact(res.freedBytes)}`
      );
      refreshMetrics();
    } finally {
      setIsTrimming(false);
    }
  };

  const buildCurrentBundle = () =>
    buildSanitizedIssueReport({
      userSummary: issueSummary,
      reproSteps,
      theme,
      workspaceMode,
      tileStyle,
      gpuTelemetry: gpuSnapshot ?? getGpuTelemetry(),
      cacheStats,
      contrastAudit: contrastReport ?? runContrastScan(),
    });

  const handleCopyReport = async () => {
    const bundle = buildCurrentBundle();
    try {
      await navigator.clipboard.writeText(JSON.stringify(bundle, null, 2));
      setReportFeedback('Copied diagnostic JSON to clipboard.');
    } catch {
      setReportFeedback('Clipboard unavailable — use Download JSON instead.');
    }
  };

  const handleDownloadReport = () => {
    const bundle = buildCurrentBundle();
    const blob = new Blob([JSON.stringify(bundle, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `gta-vi-planner-diagnostics-${Date.now()}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    setReportFeedback('Downloaded diagnostic bundle.');
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="GTA-VI Planner System Health, Contrast QA & Fast Issue Support"
      data-testid="system-diagnostics-modal"
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/55 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <div
        className="w-full max-w-3xl max-h-[88dvh] flex flex-col rounded-2xl vice-glass-panel overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-3.5 vice-panel-header flex items-center justify-between gap-3 shrink-0">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <ShieldCheck
                className="w-4 h-4 text-[#BE185D] dark:text-[#F472B6] shrink-0"
                aria-hidden="true"
              />
              <h2 className="font-display text-lg font-extrabold tracking-wide text-[#3B0F4C] dark:text-[#FDF4FF] truncate">
                GTA-VI Planner · System Health &amp; Contrast QA
              </h2>
            </div>
            <p className="text-xs text-[#5B216E] dark:text-[#E9D5FF] truncate">
              GPU memory pooling, WCAG contrast verification, and fast issue reporting (Alt+Shift+D)
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close System Diagnostics"
            data-testid="diagnostics-close-btn"
            className="w-9 h-9 rounded-xl flex items-center justify-center text-[#5B216E] dark:text-[#E9D5FF] hover:bg-[#BE185D]/12 dark:hover:bg-[#F472B6]/18 cursor-pointer shrink-0 transition-colors"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {/* Navigation Tabs */}
        <div className="px-5 pt-3 pb-2.5 border-b border-[#A21CAF]/18 dark:border-[#F472B6]/20 shrink-0">
          <div
            role="tablist"
            aria-label="Diagnostics sections"
            className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 p-1 rounded-xl vice-segmented-track"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'health'}
              data-testid="diag-tab-health"
              onClick={() => setActiveTab('health')}
              className={`min-h-9 px-2.5 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                activeTab === 'health'
                  ? 'vice-cta-primary'
                  : 'text-[#3B0F4C] dark:text-[#FDF4FF]'
              }`}
            >
              <Activity className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>GPU &amp; Memory</span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'contrast'}
              data-testid="diag-tab-contrast"
              onClick={() => setActiveTab('contrast')}
              className={`min-h-9 px-2.5 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                activeTab === 'contrast'
                  ? 'vice-cta-primary'
                  : 'text-[#3B0F4C] dark:text-[#FDF4FF]'
              }`}
            >
              <Eye className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>
                Contrast QA
                {contrastReport ? ` (${contrastReport.passedCount}/${contrastReport.totalChecked})` : ''}
              </span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'logs'}
              data-testid="diag-tab-logs"
              onClick={() => setActiveTab('logs')}
              className={`min-h-9 px-2.5 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                activeTab === 'logs'
                  ? 'vice-cta-primary'
                  : 'text-[#3B0F4C] dark:text-[#FDF4FF]'
              }`}
            >
              <FileWarning className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Events ({events.length})</span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'report'}
              data-testid="diag-tab-report"
              onClick={() => setActiveTab('report')}
              className={`min-h-9 px-2.5 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                activeTab === 'report'
                  ? 'vice-cta-primary'
                  : 'text-[#3B0F4C] dark:text-[#FDF4FF]'
              }`}
            >
              <Zap className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Issue Report</span>
            </button>
          </div>
        </div>

        {/* Content Body */}
        <div className="flex-1 min-h-0 overflow-y-auto atlas-scroll-smooth p-5 space-y-4">
          {activeTab === 'health' && (
            <div className="space-y-4">
              {/* Structured Metric Grid (single elevation, tabular figures) */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                <div className="rounded-xl p-3 border border-[#A21CAF]/18 dark:border-[#F472B6]/22 bg-white/80 dark:bg-[#1B0A2B]/80">
                  <span className="block text-[11px] font-semibold text-[#5B216E] dark:text-[#E9D5FF]">
                    Frame Rate
                  </span>
                  <span
                    data-testid="diag-fps-value"
                    className="font-mono-tabular text-lg font-bold text-[#3B0F4C] dark:text-[#FDF4FF]"
                  >
                    {gpuSnapshot ? `${gpuSnapshot.fpsEstimate} FPS` : 'Idle'}
                  </span>
                </div>

                <div className="rounded-xl p-3 border border-[#A21CAF]/18 dark:border-[#F472B6]/22 bg-white/80 dark:bg-[#1B0A2B]/80">
                  <span className="block text-[11px] font-semibold text-[#5B216E] dark:text-[#E9D5FF]">
                    Est. GPU VRAM
                  </span>
                  <span
                    data-testid="diag-vram-value"
                    className="font-mono-tabular text-lg font-bold text-[#3B0F4C] dark:text-[#FDF4FF]"
                  >
                    {gpuSnapshot ? `${gpuSnapshot.estimatedVramMb} MB` : '0 MB'}
                  </span>
                </div>

                <div className="rounded-xl p-3 border border-[#A21CAF]/18 dark:border-[#F472B6]/22 bg-white/80 dark:bg-[#1B0A2B]/80">
                  <span className="block text-[11px] font-semibold text-[#5B216E] dark:text-[#E9D5FF]">
                    Active / Pooled
                  </span>
                  <span
                    data-testid="diag-meshes-value"
                    className="font-mono-tabular text-lg font-bold text-[#3B0F4C] dark:text-[#FDF4FF]"
                  >
                    {gpuSnapshot
                      ? `${gpuSnapshot.activeTileMeshes} / ${gpuSnapshot.pooledMeshSlots}`
                      : '0 / 0'}
                  </span>
                </div>

                <div className="rounded-xl p-3 border border-[#A21CAF]/18 dark:border-[#F472B6]/22 bg-white/80 dark:bg-[#1B0A2B]/80">
                  <span className="block text-[11px] font-semibold text-[#5B216E] dark:text-[#E9D5FF]">
                    Reclaimable Cache
                  </span>
                  <span
                    data-testid="diag-cache-value"
                    className="font-mono-tabular text-lg font-bold text-[#3B0F4C] dark:text-[#FDF4FF]"
                  >
                    {cacheStats
                      ? formatBytesCompact(cacheStats.totalReclaimableBytes)
                      : 'Checking…'}
                  </span>
                </div>
              </div>

              {/* Renderer Breakdown Table */}
              <div className="rounded-xl border border-[#A21CAF]/18 dark:border-[#F472B6]/22 overflow-hidden bg-white/75 dark:bg-[#1B0A2B]/75">
                <table className="w-full text-xs text-left">
                  <tbody className="divide-y divide-[#A21CAF]/14 dark:divide-[#F472B6]/16">
                    <tr>
                      <td className="px-3.5 py-2.5 font-medium text-[#5B216E] dark:text-[#E9D5FF]">
                        WebGL Backend &amp; DPR
                      </td>
                      <td className="px-3.5 py-2.5 text-right font-mono-tabular font-semibold text-[#3B0F4C] dark:text-[#FDF4FF]">
                        {gpuSnapshot
                          ? `${gpuSnapshot.backend} · ${gpuSnapshot.dpr}x`
                          : 'Standby'}
                      </td>
                    </tr>
                    <tr>
                      <td className="px-3.5 py-2.5 font-medium text-[#5B216E] dark:text-[#E9D5FF]">
                        Shadow Pass
                      </td>
                      <td className="px-3.5 py-2.5 text-right font-mono-tabular font-semibold text-[#3B0F4C] dark:text-[#FDF4FF]">
                        {gpuSnapshot?.shadowsEnabled
                          ? `Enabled (${gpuSnapshot.shadowMapSize}px)`
                          : 'Off (2D / Saver)'}
                      </td>
                    </tr>
                    <tr>
                      <td className="px-3.5 py-2.5 font-medium text-[#5B216E] dark:text-[#E9D5FF]">
                        Idle / Off-Tab Releases
                      </td>
                      <td className="px-3.5 py-2.5 text-right font-mono-tabular font-semibold text-[#3B0F4C] dark:text-[#FDF4FF]">
                        {gpuSnapshot?.idleTrimCount ?? 0}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>

              {/* Power-Saver & Trim Controls */}
              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <button
                  type="button"
                  role="switch"
                  aria-checked={powerSaverMode}
                  onClick={onTogglePowerSaverMode}
                  data-testid="diag-power-saver-switch"
                  className="min-h-10 px-3.5 py-2 rounded-xl border border-[#A21CAF]/24 dark:border-[#F472B6]/28 bg-white/80 dark:bg-[#2F1547]/80 text-xs font-semibold text-[#3B0F4C] dark:text-[#FDF4FF] inline-flex items-center gap-2.5 cursor-pointer"
                >
                  <span>Power-Saver Render Mode</span>
                  <span
                    className={`px-2 py-0.5 rounded-md font-mono-tabular text-[11px] font-bold ${
                      powerSaverMode
                        ? 'bg-[#15803D] text-white'
                        : 'bg-[#F6E6F7] dark:bg-[#12071C] text-[#5B216E] dark:text-[#E9D5FF]'
                    }`}
                  >
                    {powerSaverMode ? 'ON' : 'AUTO'}
                  </span>
                </button>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={refreshMetrics}
                    className="min-h-10 px-3 py-2 rounded-xl border border-[#A21CAF]/24 dark:border-[#F472B6]/28 bg-white/80 dark:bg-[#2F1547]/80 text-xs font-semibold text-[#3B0F4C] dark:text-[#FDF4FF] inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Refresh</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => void handleTrimNow()}
                    disabled={isTrimming}
                    data-testid="diag-trim-gpu-btn"
                    className="vice-cta-primary min-h-10 px-4 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-2 cursor-pointer disabled:opacity-60"
                  >
                    <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{isTrimming ? 'Trimming…' : 'Trim GPU & Cache'}</span>
                  </button>
                </div>
              </div>

              {trimMessage && (
                <p
                  data-testid="diag-trim-feedback"
                  className="text-xs font-semibold text-[#15803D] dark:text-[#4ADE80]"
                >
                  {trimMessage}
                </p>
              )}
            </div>
          )}

          {activeTab === 'contrast' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  {contrastReport && contrastReport.failedCount === 0 ? (
                    <CheckCircle2
                      className="w-4 h-4 text-[#15803D] dark:text-[#4ADE80] shrink-0"
                      aria-hidden="true"
                    />
                  ) : (
                    <AlertCircle
                      className="w-4 h-4 text-[#B91C1C] dark:text-[#FCA5A5] shrink-0"
                      aria-hidden="true"
                    />
                  )}
                  <span
                    data-testid="diag-contrast-summary"
                    className="text-xs font-semibold text-[#3B0F4C] dark:text-[#FDF4FF]"
                  >
                    {contrastReport
                      ? `${contrastReport.passedCount} passed · ${contrastReport.failedCount} flagged (${contrastReport.theme} mode)`
                      : 'Running contrast scan…'}
                  </span>
                </div>

                <button
                  type="button"
                  onClick={runContrastScan}
                  data-testid="diag-run-contrast-btn"
                  className="vice-cta-primary min-h-9 px-3.5 py-1.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Re-Scan UI Contrast</span>
                </button>
              </div>

              <div className="rounded-xl border border-[#A21CAF]/18 dark:border-[#F472B6]/22 overflow-hidden bg-white/80 dark:bg-[#1B0A2B]/80">
                <table className="w-full text-xs text-left">
                  <thead className="border-b border-[#A21CAF]/18 dark:border-[#F472B6]/20 text-[11px] uppercase tracking-wider text-[#5B216E] dark:text-[#E9D5FF]">
                    <tr>
                      <th className="px-3.5 py-2.5">Surface / Element</th>
                      <th className="px-3 py-2.5">Colors</th>
                      <th className="px-3 py-2.5 text-right">Ratio</th>
                      <th className="px-3.5 py-2.5 text-right">WCAG AA</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#A21CAF]/12 dark:divide-[#F472B6]/14">
                    {sortedContrastChecks.map((item, idx) => (
                      <tr key={`${item.kind}-${item.label}-${idx}`}>
                        <td className="px-3.5 py-2 font-medium text-[#3B0F4C] dark:text-[#FDF4FF]">
                          <span className="font-mono-tabular text-[10px] uppercase mr-1.5 text-[#5B216E] dark:text-[#E9D5FF]">
                            [{item.kind}]
                          </span>
                          {item.label}
                        </td>
                        <td className="px-3 py-2 font-mono-tabular text-[11px] text-[#5B216E] dark:text-[#E9D5FF]">
                          <span className="inline-flex items-center gap-1.5">
                            <span
                              className="inline-block w-3 h-3 rounded-xs border border-black/20"
                              style={{ backgroundColor: item.foreground }}
                              aria-hidden="true"
                            />
                            {item.foreground} on{' '}
                            <span
                              className="inline-block w-3 h-3 rounded-xs border border-black/20"
                              style={{ backgroundColor: item.background }}
                              aria-hidden="true"
                            />
                            {item.background}
                          </span>
                        </td>
                        <td className="px-3 py-2 text-right font-mono-tabular font-semibold text-[#3B0F4C] dark:text-[#FDF4FF]">
                          {item.ratio.toFixed(2)}:1
                        </td>
                        <td className="px-3.5 py-2 text-right font-mono-tabular font-bold">
                          <span
                            className={
                              item.passes
                                ? 'text-[#15803D] dark:text-[#4ADE80]'
                                : 'text-[#B91C1C] dark:text-[#FCA5A5]'
                            }
                          >
                            {item.passes ? 'PASS' : `FAIL (<${item.requiredRatio})`}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {activeTab === 'logs' && (
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-[#5B216E] dark:text-[#E9D5FF]">
                  Recent runtime, promise, WebGL &amp; QA events (up to 50)
                </span>
                <button
                  type="button"
                  onClick={clearDiagnosticEvents}
                  data-testid="diag-clear-events-btn"
                  className="min-h-8 px-3 py-1 rounded-lg border border-[#A21CAF]/24 dark:border-[#F472B6]/28 text-xs font-semibold text-[#3B0F4C] dark:text-[#FDF4FF] cursor-pointer"
                >
                  Clear Log
                </button>
              </div>

              {events.length === 0 ? (
                <div
                  data-testid="diag-empty-events"
                  className="rounded-xl p-6 text-center border border-[#A21CAF]/18 dark:border-[#F472B6]/22 bg-white/75 dark:bg-[#1B0A2B]/75 space-y-1.5"
                >
                  <CheckCircle2
                    className="w-6 h-6 mx-auto text-[#15803D] dark:text-[#4ADE80]"
                    aria-hidden="true"
                  />
                  <p className="text-xs font-semibold text-[#3B0F4C] dark:text-[#FDF4FF]">
                    No runtime errors or WebGL faults recorded
                  </p>
                  <p className="text-xs text-[#5B216E] dark:text-[#E9D5FF]">
                    Errors, context resets, and contrast flags will appear here automatically.
                  </p>
                </div>
              ) : (
                <div className="rounded-xl border border-[#A21CAF]/18 dark:border-[#F472B6]/22 divide-y divide-[#A21CAF]/14 dark:divide-[#F472B6]/16 bg-white/80 dark:bg-[#1B0A2B]/80">
                  {events.map((ev) => (
                    <div key={ev.id} className="px-3.5 py-2.5 space-y-1">
                      <div className="flex items-center justify-between gap-2 text-[11px]">
                        <span
                          className={`font-mono-tabular font-bold uppercase ${
                            ev.severity === 'error'
                              ? 'text-[#B91C1C] dark:text-[#FCA5A5]'
                              : ev.severity === 'warn'
                                ? 'text-[#B45309] dark:text-[#FBBF24]'
                                : 'text-[#15803D] dark:text-[#4ADE80]'
                          }`}
                        >
                          {ev.source} · {ev.severity}
                        </span>
                        <span className="font-mono-tabular text-[#5B216E] dark:text-[#E9D5FF]">
                          {ev.timestamp.slice(11, 19)} UTC
                        </span>
                      </div>
                      <p className="text-xs font-medium text-[#3B0F4C] dark:text-[#FDF4FF] break-words">
                        {ev.message}
                      </p>
                      {ev.context && (
                        <p className="font-mono-tabular text-[11px] text-[#5B216E] dark:text-[#E9D5FF] break-words">
                          {ev.context}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {activeTab === 'report' && (
            <div className="space-y-4">
              <div className="space-y-1.5">
                <label
                  htmlFor="diag-issue-summary"
                  className="block text-xs font-semibold text-[#3B0F4C] dark:text-[#FDF4FF]"
                >
                  Issue Summary
                </label>
                <input
                  id="diag-issue-summary"
                  type="text"
                  value={issueSummary}
                  onChange={(e) => setIssueSummary(e.target.value)}
                  placeholder="Describe what looks off or slowed down…"
                  data-testid="diag-issue-summary-input"
                  className="w-full min-h-10 px-3 py-2 rounded-xl text-xs vice-input"
                />
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="diag-repro-steps"
                  className="block text-xs font-semibold text-[#3B0F4C] dark:text-[#FDF4FF]"
                >
                  Quick Reproduction Steps (Optional)
                </label>
                <textarea
                  id="diag-repro-steps"
                  rows={3}
                  value={reproSteps}
                  onChange={(e) => setReproSteps(e.target.value)}
                  placeholder="e.g. Switched to 3D Skyline while zoomed into Vice Beach…"
                  data-testid="diag-repro-steps-input"
                  className="w-full px-3 py-2 rounded-xl text-xs vice-input resize-y"
                />
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => void handleCopyReport()}
                  data-testid="diag-copy-json-btn"
                  className="vice-cta-primary min-h-10 px-4 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-2 cursor-pointer"
                >
                  {reportFeedback?.includes('Copied') ? (
                    <Check className="w-3.5 h-3.5" aria-hidden="true" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                  )}
                  <span>Copy Diagnostic Bundle</span>
                </button>

                <button
                  type="button"
                  onClick={handleDownloadReport}
                  data-testid="diag-download-json-btn"
                  className="min-h-10 px-4 py-2 rounded-xl border border-[#A21CAF]/26 dark:border-[#F472B6]/30 bg-white/80 dark:bg-[#2F1547]/80 text-xs font-semibold text-[#3B0F4C] dark:text-[#FDF4FF] inline-flex items-center gap-2 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Download .json</span>
                </button>
              </div>

              {reportFeedback && (
                <p
                  data-testid="diag-report-feedback"
                  className="text-xs font-semibold text-[#15803D] dark:text-[#4ADE80]"
                >
                  {reportFeedback}
                </p>
              )}

              <p className="text-xs text-[#5B216E] dark:text-[#E9D5FF] leading-relaxed">
                Bundles include viewport size, GPU pool counts, live contrast audit results, and sanitized events. Email addresses and tokens are automatically redacted.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
});
