import assert from 'node:assert/strict';
import { afterEach, describe, it } from 'node:test';
import { selectDiskCacheEvictions } from '../server/serverCachePolicy.ts';
import {
  alphaComposite,
  contrastRatioRgba,
  parseCssColor,
  rgbToHex,
  runComprehensiveContrastAudit,
} from './contrastAudit.ts';
import {
  buildSanitizedIssueReport,
  clearDiagnosticEvents,
  getDiagnosticEvents,
  recordDiagnosticEvent,
  sanitizeDiagnosticText,
} from './diagnosticsStore.ts';
import {
  computeAdaptiveRenderProfile,
  estimateGpuVramMb,
  selectEvictableCacheKeys,
} from './gpuResourcePool.ts';

describe('System Diagnostics, GPU Pooling, Contrast Audit & Server Cache Policy', () => {
  afterEach(() => {
    clearDiagnosticEvents();
  });

  it('evicts oldest server disk cache files first when file count or byte budget is exceeded', () => {
    const files = [
      { filePath: '/tmp/a.jpg', bytes: 4000, mtimeMs: 100 },
      { filePath: '/tmp/b.jpg', bytes: 5000, mtimeMs: 200 },
      { filePath: '/tmp/c.jpg', bytes: 3000, mtimeMs: 300 },
      { filePath: '/tmp/d.jpg', bytes: 3500, mtimeMs: 400 },
    ];

    assert.deepEqual(
      selectDiskCacheEvictions(files, { maxFiles: 10, maxBytes: 50_000 }),
      []
    );

    const byBytes = selectDiskCacheEvictions(files, {
      maxFiles: 10,
      maxBytes: 7000,
    });
    assert.deepEqual(
      byBytes.map((f) => f.filePath),
      ['/tmp/a.jpg', '/tmp/b.jpg']
    );

    const byFiles = selectDiskCacheEvictions(files, {
      maxFiles: 2,
      maxBytes: 100_000,
    });
    assert.deepEqual(
      byFiles.map((f) => f.filePath),
      ['/tmp/a.jpg', '/tmp/b.jpg']
    );
  });

  it('adapts DPR, shadow pass, cache limits, and idle release based on GPU conditions', () => {
    const sw = computeAdaptiveRenderProfile({
      nativeDpr: 2,
      isSoftwareGl: true,
      isInteracting: false,
      tiltDeg: 52,
      powerSaver: false,
      isMapVisible: true,
      isTabHidden: false,
    });
    assert.equal(sw.targetDpr, 1);
    assert.equal(sw.shadowsEnabled, false);
    assert.equal(sw.maxAnisotropy, 1);

    const dragging = computeAdaptiveRenderProfile({
      nativeDpr: 2,
      isSoftwareGl: false,
      isInteracting: true,
      tiltDeg: 50,
      powerSaver: false,
      isMapVisible: true,
      isTabHidden: false,
    });
    const settled = computeAdaptiveRenderProfile({
      nativeDpr: 2,
      isSoftwareGl: false,
      isInteracting: false,
      tiltDeg: 50,
      powerSaver: false,
      isMapVisible: true,
      isTabHidden: false,
    });
    assert.equal(dragging.targetDpr, 1.25);
    assert.equal(settled.targetDpr, 1.75);
    assert.equal(settled.shadowsEnabled, true);

    const topDown = computeAdaptiveRenderProfile({
      nativeDpr: 2,
      isSoftwareGl: false,
      isInteracting: false,
      tiltDeg: 0,
      powerSaver: false,
      isMapVisible: false,
      isTabHidden: false,
    });
    assert.equal(topDown.shadowsEnabled, false);
    assert.equal(topDown.shouldReleaseIdle, true);

    const evictKeys = selectEvictableCacheKeys(
      [
        { key: 'cur-old', lastUsed: 10, isCurrentStyle: true },
        { key: 'cur-new', lastUsed: 50, isCurrentStyle: true },
        { key: 'other-new', lastUsed: 90, isCurrentStyle: false },
        { key: 'other-old', lastUsed: 5, isCurrentStyle: false },
      ],
      2
    );
    assert.deepEqual(evictKeys, ['other-old', 'other-new']);

    const vramIdle = estimateGpuVramMb({
      tileTextures: 0,
      tileMeshes: 0,
      illustratedLoaded: false,
      shadowMapSize: 1024,
      shadowsEnabled: false,
      viewportWidth: 1280,
      viewportHeight: 800,
      dpr: 1,
    });
    const vramBusy = estimateGpuVramMb({
      tileTextures: 80,
      tileMeshes: 64,
      illustratedLoaded: true,
      shadowMapSize: 1024,
      shadowsEnabled: true,
      viewportWidth: 1280,
      viewportHeight: 800,
      dpr: 1.75,
    });
    assert.ok(vramBusy > vramIdle + 40);
  });

  it('computes RGBA alpha-composited contrast ratios and passes all palette tokens in light & dark audits', () => {
    const white = parseCssColor('#FFFFFF');
    const plum = parseCssColor('rgb(59, 15, 76)');
    const semiDark = parseCssColor('rgba(27, 10, 43, 0.92)');
    assert.ok(white && plum && semiDark);

    const oklabWhite95 = parseCssColor('oklab(0.999994 0.000045 0.00002 / 0.95)');
    const oklchWhite = parseCssColor('oklch(1 0 0)');
    const srgbWhite = parseCssColor('color(srgb 1 1 1 / 0.95)');
    assert.ok(oklabWhite95 && oklabWhite95.r >= 250 && Math.abs(oklabWhite95.a - 0.95) < 0.01);
    assert.ok(oklchWhite && oklchWhite.r >= 254 && oklchWhite.g >= 254 && oklchWhite.b >= 254);
    assert.ok(srgbWhite && srgbWhite.r === 255 && Math.abs(srgbWhite.a - 0.95) < 0.01);

    const composited = alphaComposite(semiDark, white);
    assert.equal(rgbToHex(composited), '#2D1E3C');
    assert.ok(contrastRatioRgba(white, composited) >= 12);

    for (const theme of ['light', 'dark'] as const) {
      const report = runComprehensiveContrastAudit(theme);
      assert.equal(report.theme, theme);
      assert.ok(report.tokenChecks.length >= 16);
      assert.equal(
        report.failedCount,
        0,
        `Contrast audit failed in ${theme}: ${JSON.stringify(
          report.tokenChecks.filter((c) => !c.passes)
        )}`
      );
    }
  });

  it('redacts sensitive secrets from diagnostic logs, caps the ring buffer at 50, and stamps GTA-VI Planner', () => {
    const redacted = sanitizeDiagnosticText(
      'GET /api/user?apiKey=AIzaSecret123&token=tok999 failed with Bearer abc.def.ghi for player@vice.city'
    );
    assert.equal(redacted.includes('AIzaSecret123'), false);
    assert.equal(redacted.includes('tok999'), false);
    assert.equal(redacted.includes('abc.def.ghi'), false);
    assert.equal(redacted.includes('player@vice.city'), false);
    assert.ok(redacted.includes('[REDACTED]'));
    assert.ok(redacted.includes('[email-redacted]'));

    for (let i = 0; i < 65; i++) {
      recordDiagnosticEvent({
        source: 'runtime',
        severity: 'warn',
        message: `Diagnostic check #${i}`,
      });
    }
    const events = getDiagnosticEvents();
    assert.equal(events.length, 50);
    assert.equal(events[0].message, 'Diagnostic check #64');

    const bundle = buildSanitizedIssueReport({
      userSummary: 'Contact test@example.com with Bearer secretTokenValue',
      reproSteps: 'Opened diagnostics modal',
      theme: 'dark',
      workspaceMode: 'map',
      tileStyle: 'illustrated',
      gpuTelemetry: null,
      cacheStats: null,
      contrastAudit: null,
    });
    assert.equal(bundle.appTitle, 'GTA-VI Planner');
    assert.equal(bundle.userSummary.includes('secretTokenValue'), false);
    assert.equal(bundle.userSummary.includes('test@example.com'), false);
    assert.equal(bundle.recentEvents.length, 50);
  });
});
