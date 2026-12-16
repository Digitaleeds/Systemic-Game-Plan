import assert from 'node:assert/strict';
import test from 'node:test';
import {
  PUBLISHED_BETA_ORIGIN,
  buildBubblewrapUsbKitScript,
  buildChromeBookmarkHtml,
  buildManifestUrl,
  buildTvPlannerUrl,
  resolvePublishedBetaOrigin,
} from './tvLauncher';

test('resolves dev origins to the canonical published beta URL for TV sharing', () => {
  assert.equal(
    resolvePublishedBetaOrigin(
      'https://ais-dev-66vlk75m6d5cfra4onnzo3-248399280274.us-east1.run.app'
    ),
    PUBLISHED_BETA_ORIGIN
  );
  assert.equal(
    resolvePublishedBetaOrigin('http://localhost:3000'),
    PUBLISHED_BETA_ORIGIN
  );
  assert.equal(
    resolvePublishedBetaOrigin(PUBLISHED_BETA_ORIGIN),
    PUBLISHED_BETA_ORIGIN
  );
  assert.equal(
    buildTvPlannerUrl('http://localhost:3000'),
    `${PUBLISHED_BETA_ORIGIN}/?tv=1`
  );
  assert.equal(
    buildManifestUrl('http://localhost:3000'),
    `${PUBLISHED_BETA_ORIGIN}/manifest.webmanifest`
  );
});

test('generates Chrome-importable Netscape bookmark HTML with escaped URLs', () => {
  const html = buildChromeBookmarkHtml(
    `${PUBLISHED_BETA_ORIGIN}/?tv=1`,
    'GTA-VI Planner <TV>'
  );
  assert.ok(html.includes('<!DOCTYPE NETSCAPE-Bookmark-file-1>'));
  assert.ok(html.includes(`HREF="${PUBLISHED_BETA_ORIGIN}/?tv=1"`));
  assert.ok(html.includes('GTA-VI Planner &lt;TV&gt;'));
});

test('generates Bubblewrap APK build script targeting live manifest URL', () => {
  const script = buildBubblewrapUsbKitScript(
    `${PUBLISHED_BETA_ORIGIN}/manifest.webmanifest`
  );
  assert.ok(script.includes('@bubblewrap/cli init'));
  assert.ok(script.includes(`${PUBLISHED_BETA_ORIGIN}/manifest.webmanifest`));
  assert.ok(script.includes('@bubblewrap/cli build'));
});
