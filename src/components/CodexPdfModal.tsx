import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  Download,
  FileText,
  Loader2,
  Printer,
  X,
} from 'lucide-react';
import type {
  CodexDatabaseId,
  CodexEntry,
  CodexPillarId,
} from '../types/codex';
import {
  type CodexPdfExportOptions,
  type CodexPdfScope,
  DEFAULT_CODEX_PDF_OPTIONS,
  type GuidePdfColorScheme,
  type GuidePdfOrientation,
  type GuidePdfPageSize,
  buildCodexPdfDocumentModel,
  exportCodexPdf,
} from '../utils/strategyGuidePdf';

interface CodexPdfModalProps {
  open: boolean;
  onClose: () => void;
  allEntries: ReadonlyArray<CodexEntry>;
  filteredEntries: ReadonlyArray<CodexEntry>;
  checkedSet: ReadonlySet<string>;
  activeCategory: CodexDatabaseId | 'all';
  activePillar: CodexPillarId | 'all';
}

const CODEX_SCOPE_OPTIONS: Array<{
  id: CodexPdfScope;
  label: string;
  sublabel: string;
}> = [
  {
    id: 'filtered',
    label: 'Current Category / Filter',
    sublabel: 'Matches active view',
  },
  {
    id: 'checked',
    label: 'Owned & Completed Checklist',
    sublabel: 'Tracked items only',
  },
  {
    id: 'summary-index',
    label: 'Complete 12-Database Index',
    sublabel: '1,359-entry breakdown',
  },
];

export const CodexPdfModal: React.FC<CodexPdfModalProps> = React.memo(
  ({
    open,
    onClose,
    allEntries,
    filteredEntries,
    checkedSet,
    activeCategory,
    activePillar,
  }) => {
    const [options, setOptions] = useState<CodexPdfExportOptions>(
      DEFAULT_CODEX_PDF_OPTIONS
    );
    const [isGenerating, setIsGenerating] = useState(false);
    const [exportResult, setExportResult] = useState<{
      filename: string;
      pageCount: number;
    } | null>(null);
    const [exportError, setExportError] = useState<string | null>(null);

    useEffect(() => {
      if (!open) return;
      const onKeyDown = (e: KeyboardEvent) => {
        if (e.key === 'Escape') onClose();
      };
      window.addEventListener('keydown', onKeyDown);
      return () => window.removeEventListener('keydown', onKeyDown);
    }, [open, onClose]);

    const previewModel = useMemo(
      () =>
        buildCodexPdfDocumentModel({
          allEntries,
          filteredEntries,
          checkedSet,
          activeCategory,
          activePillar,
          options,
        }),
      [
        allEntries,
        filteredEntries,
        checkedSet,
        activeCategory,
        activePillar,
        options,
      ]
    );

    if (!open) return null;

    const handleExportPdf = async () => {
      setIsGenerating(true);
      setExportError(null);
      setExportResult(null);
      try {
        const result = await exportCodexPdf(previewModel);
        setExportResult(result);
      } catch (err) {
        setExportError(
          err instanceof Error
            ? err.message
            : 'Unable to generate Codex PDF right now.'
        );
      } finally {
        setIsGenerating(false);
      }
    };

    const isPrintLight = options.colorScheme === 'print-light';
    const previewRows = previewModel.entries.slice(0, 4);

    return (
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="codex-pdf-modal-title"
        data-testid="codex-pdf-export-modal"
        className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#100419]/75"
      >
        <div className="vice-glass-panel rounded-2xl w-full max-w-5xl max-h-[90vh] flex flex-col overflow-hidden text-[#3B0F4C] dark:text-[#FDF4FF]">
          {/* Header */}
          <div className="px-6 py-4 border-b border-[#A21CAF]/18 dark:border-[#F472B6]/22 flex items-center justify-between gap-4 shrink-0">
            <div className="min-w-0">
              <p className="text-xs font-semibold text-[#BE185D] dark:text-[#F472B6]">
                Print-Ready Vector Dossier Studio
              </p>
              <h2
                id="codex-pdf-modal-title"
                className="font-display text-2xl font-extrabold text-[#3B0F4C] dark:text-[#FDF4FF] truncate"
              >
                Export Leonida Codex PDF
              </h2>
            </div>

            <button
              type="button"
              data-testid="codex-pdf-close-btn"
              onClick={onClose}
              aria-label="Close Codex PDF studio"
              className="w-9 h-9 rounded-xl border border-[#A21CAF]/22 dark:border-[#F472B6]/26 flex items-center justify-center text-[#5B216E] dark:text-[#E9D5FF] hover:bg-[#BE185D]/10 cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>

          {/* Body */}
          <div className="flex-1 min-h-0 overflow-y-auto atlas-scroll-smooth grid grid-cols-1 lg:grid-cols-[360px_1fr] divide-y lg:divide-y-0 lg:divide-x divide-[#A21CAF]/18 dark:divide-[#F472B6]/22">
            {/* Left Options */}
            <div className="p-5 sm:p-6 space-y-5">
              <div className="space-y-2">
                <h3 className="text-xs font-bold text-[#3B0F4C] dark:text-[#FDF4FF]">
                  Dossier Scope
                </h3>
                <div className="space-y-1.5">
                  {CODEX_SCOPE_OPTIONS.map((item) => {
                    const active = options.scope === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        data-testid={`codex-pdf-scope-${item.id}`}
                        aria-pressed={active}
                        onClick={() =>
                          setOptions((prev) => ({ ...prev, scope: item.id }))
                        }
                        className={`w-full text-left px-3 py-2.5 rounded-xl border transition-colors cursor-pointer ${
                          active
                            ? 'bg-[#BE185D]/12 dark:bg-[#F472B6]/16 border-[#BE185D]/45 dark:border-[#F472B6]/55'
                            : 'border-[#A21CAF]/16 dark:border-[#F472B6]/20 hover:bg-[#A21CAF]/6 dark:hover:bg-white/5'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-bold text-[#3B0F4C] dark:text-[#FDF4FF]">
                            {item.label}
                          </span>
                          <span className="text-[11px] text-[#6D2869] dark:text-[#E9D5FF]/80">
                            {item.sublabel}
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label
                    htmlFor="codex-pdf-page-size"
                    className="block text-xs font-bold"
                  >
                    Paper Size
                  </label>
                  <select
                    id="codex-pdf-page-size"
                    value={options.pageSize}
                    onChange={(e) =>
                      setOptions((prev) => ({
                        ...prev,
                        pageSize: e.target.value as GuidePdfPageSize,
                      }))
                    }
                    className="vice-input w-full min-h-9 px-2.5 py-1.5 rounded-xl text-xs font-medium"
                  >
                    <option value="letter">US Letter (8.5 × 11)</option>
                    <option value="a4">A4 (210 × 297 mm)</option>
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="codex-pdf-orientation"
                    className="block text-xs font-bold"
                  >
                    Orientation
                  </label>
                  <select
                    id="codex-pdf-orientation"
                    value={options.orientation}
                    onChange={(e) =>
                      setOptions((prev) => ({
                        ...prev,
                        orientation: e.target.value as GuidePdfOrientation,
                      }))
                    }
                    className="vice-input w-full min-h-9 px-2.5 py-1.5 rounded-xl text-xs font-medium"
                  >
                    <option value="portrait">Portrait</option>
                    <option value="landscape">Landscape</option>
                  </select>
                </div>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="codex-pdf-max-rows"
                  className="block text-xs font-bold"
                >
                  Detailed Entry Rows Cap
                </label>
                <select
                  id="codex-pdf-max-rows"
                  value={options.maxDetailedEntries}
                  onChange={(e) =>
                    setOptions((prev) => ({
                      ...prev,
                      maxDetailedEntries: Number(e.target.value),
                    }))
                  }
                  className="vice-input w-full min-h-9 px-2.5 py-1.5 rounded-xl text-xs font-medium"
                >
                  <option value={40}>Up to 40 Entries (Compact)</option>
                  <option value={80}>Up to 80 Entries (Standard)</option>
                  <option value={160}>Up to 160 Entries (Extended)</option>
                  <option value={400}>Up to 400 Entries (Complete Category)</option>
                </select>
              </div>

              <div className="space-y-1.5">
                <span className="block text-xs font-bold">PDF Color Edition</span>
                <div className="grid grid-cols-2 gap-1 p-1 vice-segmented-track rounded-lg">
                  {(
                    [
                      { id: 'print-light', label: 'Clean Print Light' },
                      { id: 'editorial-dark', label: 'Vice Night Dark' },
                    ] as const
                  ).map((scheme) => (
                    <button
                      key={scheme.id}
                      type="button"
                      data-testid={`codex-pdf-scheme-${scheme.id}`}
                      aria-pressed={options.colorScheme === scheme.id}
                      onClick={() =>
                        setOptions((prev) => ({
                          ...prev,
                          colorScheme: scheme.id as GuidePdfColorScheme,
                        }))
                      }
                      className={`min-h-8 px-2 py-1 text-xs font-semibold rounded-md whitespace-nowrap cursor-pointer transition-colors ${
                        options.colorScheme === scheme.id
                          ? 'vice-cta-primary'
                          : 'text-[#5B216E] dark:text-[#E9D5FF]'
                      }`}
                    >
                      {scheme.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Right Sheet Preview */}
            <div className="p-5 sm:p-6 bg-[#F3E5F2]/65 dark:bg-[#12061B]/65 flex flex-col gap-4">
              <div className="text-xs font-medium text-[#5B216E] dark:text-[#E9D5FF] font-mono-tabular">
                {previewModel.summary.printedEntryCount} detailed entries · 12-DB overview matrix ·{' '}
                {previewModel.options.pageSize.toUpperCase()}{' '}
                {previewModel.options.orientation}
              </div>

              <div
                data-testid="codex-pdf-sheet-preview"
                className={`rounded-xl border shadow-sm p-6 space-y-4 transition-colors ${
                  isPrintLight
                    ? 'bg-white text-[#240B30] border-[#D8C2E0]'
                    : 'bg-[#160921] text-[#FDF4FF] border-[#6C2B80]'
                }`}
              >
                <div
                  className={`pb-2 border-b flex items-center justify-between text-[10px] font-semibold ${
                    isPrintLight
                      ? 'border-[#D8C2E0] text-[#5B2E6C]'
                      : 'border-[#6C2B80] text-[#D8B4DE]'
                  }`}
                >
                  <span>GTA-VI PLANNER · LEONIDA CODEX</span>
                  <span>Updates: www.wikigtavi.com</span>
                </div>

                <div className="space-y-2">
                  <div
                    className={`h-1 rounded-full ${
                      isPrintLight ? 'bg-[#9D174D]' : 'bg-[#DB2777]'
                    }`}
                  />
                  <div
                    className={`text-[11px] font-bold tracking-wide uppercase ${
                      isPrintLight ? 'text-[#9D174D]' : 'text-[#F472B6]'
                    }`}
                  >
                    {previewModel.scopeLabel}
                  </div>
                  <h3 className="font-display text-2xl font-extrabold leading-tight">
                    {previewModel.title}
                  </h3>
                  <div
                    className={`grid grid-cols-3 gap-3 p-3 rounded-lg border text-xs ${
                      isPrintLight
                        ? 'bg-[#FAF5FB] border-[#D8C2E0]'
                        : 'bg-[#240F34] border-[#6C2B80]'
                    }`}
                  >
                    <div>
                      <div className="text-[10px] opacity-75">Catalog</div>
                      <div className="font-bold font-mono-tabular">
                        12 DBs ({previewModel.summary.totalCatalogEntries.toLocaleString()})
                      </div>
                    </div>
                    <div>
                      <div className="text-[10px] opacity-75">Checklist</div>
                      <div className="font-bold font-mono-tabular">
                        {previewModel.summary.totalChecked} /{' '}
                        {previewModel.summary.totalCatalogEntries} (
                        {previewModel.summary.completionPercent}%)
                      </div>
                    </div>
                    <div>
                      <div className="text-[10px] opacity-75">Dossier Rows</div>
                      <div className="font-bold font-mono-tabular">
                        {previewModel.summary.printedEntryCount}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Compact 12-DB Breakdown Sample */}
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-x-4 gap-y-1 text-[11px] pt-1">
                  {previewModel.categoryBreakdown.map((cat) => (
                    <div
                      key={cat.id}
                      className="flex items-center justify-between gap-2"
                    >
                      <span className="truncate font-medium">{cat.label}</span>
                      <span className="font-mono-tabular opacity-80">
                        {cat.checked}/{cat.total}
                      </span>
                    </div>
                  ))}
                </div>

                {/* Sample Entries */}
                {previewRows.length > 0 ? (
                  <div
                    className={`pt-3 border-t space-y-2 ${
                      isPrintLight ? 'border-[#D8C2E0]' : 'border-[#6C2B80]'
                    }`}
                  >
                    {previewRows.map((row) => (
                      <div
                        key={row.entry.id}
                        className={`p-2.5 rounded-lg border text-xs flex items-start gap-2.5 ${
                          isPrintLight
                            ? 'bg-[#FAF5FB] border-[#D8C2E0]'
                            : 'bg-[#240F34] border-[#6C2B80]'
                        }`}
                      >
                        <span
                          className={`mt-0.5 w-3.5 h-3.5 rounded-xs border flex items-center justify-center shrink-0 ${
                            row.checked
                              ? 'bg-[#0D9488] border-[#0D9488] text-white'
                              : isPrintLight
                                ? 'border-[#9D174D]'
                                : 'border-[#F472B6]'
                          }`}
                        >
                          {row.checked && (
                            <Check className="w-2.5 h-2.5" aria-hidden="true" />
                          )}
                        </span>
                        <div className="min-w-0">
                          <div className="font-bold truncate">{row.entry.name}</div>
                          <div className="text-[11px] opacity-80 truncate">
                            {row.entry.subtitle}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs italic opacity-75 pt-2">
                    No entries currently match this scope. Adjust filters or check items first.
                  </p>
                )}

                <div
                  className={`pt-2 border-t flex items-center justify-between text-[10px] ${
                    isPrintLight
                      ? 'border-[#D8C2E0] text-[#5B2E6C]'
                      : 'border-[#6C2B80] text-[#D8B4DE]'
                  }`}
                >
                  <span>File: {previewModel.filename}</span>
                  <span className="font-mono-tabular">Page 1</span>
                </div>
              </div>
            </div>
          </div>

          {/* Footer */}
          <div className="px-6 py-3.5 border-t border-[#A21CAF]/18 dark:border-[#F472B6]/22 flex flex-wrap items-center justify-between gap-3 shrink-0">
            <div className="min-w-0 text-xs">
              {exportError ? (
                <span
                  role="alert"
                  className="font-semibold text-rose-700 dark:text-[#FFA3B0]"
                >
                  {exportError}
                </span>
              ) : exportResult ? (
                <span
                  role="status"
                  data-testid="codex-pdf-export-success"
                  className="font-semibold text-[#0F766E] dark:text-[#5EEAD4] inline-flex items-center gap-1.5"
                >
                  <Check className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>
                    Exported {exportResult.filename} ({exportResult.pageCount}{' '}
                    {exportResult.pageCount === 1 ? 'page' : 'pages'})
                  </span>
                </span>
              ) : (
                <span className="text-[#6D2869] dark:text-[#E9D5FF]/85 inline-flex items-center gap-1.5">
                  <FileText className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>
                    Selectable vector text, checklist boxes &amp; stat lines
                  </span>
                </span>
              )}
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={onClose}
                className="vice-dock-pill min-h-10 px-4 py-2 rounded-xl text-xs font-semibold cursor-pointer whitespace-nowrap"
              >
                Cancel
              </button>

              <button
                type="button"
                data-testid="codex-pdf-download-btn"
                disabled={isGenerating}
                onClick={() => void handleExportPdf()}
                className="vice-cta-primary inline-flex items-center gap-2 min-h-10 px-5 py-2 rounded-xl text-xs font-semibold cursor-pointer whitespace-nowrap disabled:opacity-60"
              >
                {isGenerating ? (
                  <Loader2
                    className="w-4 h-4 animate-spin shrink-0"
                    aria-hidden="true"
                  />
                ) : (
                  <Download className="w-4 h-4 shrink-0" aria-hidden="true" />
                )}
                <span>
                  {isGenerating ? 'Building PDF...' : 'Download Codex PDF'}
                </span>
                <Printer
                  className="w-3.5 h-3.5 shrink-0 opacity-85"
                  aria-hidden="true"
                />
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }
);
