import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_STRATEGY_GUIDE_PREFERENCES,
  GUIDE_CUSTOMIZABLE_OPTIONS,
  GUIDE_SIDE_VIEW_PRESETS,
  countActiveGuideCustomizations,
  sanitizeMissionBookmarks,
  sanitizeMissionNotes,
  sanitizeStrategyGuidePreferences,
  toggleMissionBookmark,
  updateMissionFieldNote,
} from './strategyGuidePreferences.ts';

test('strategyGuidePreferences — defaults, sanitization, bookmarks & field notes', async (t) => {
  await t.test('sanitizes partial and invalid preference payloads safely', () => {
    const fallback = sanitizeStrategyGuidePreferences(null);
    assert.deepEqual(fallback, DEFAULT_STRATEGY_GUIDE_PREFERENCES);

    const custom = sanitizeStrategyGuidePreferences({
      sideViewMode: 'checklist',
      paperSurface: 'archival',
      fontScale: 'large',
      columnWidth: 'wide',
      showPosterBanner: false,
      spoilerSafeMode: true,
      invalidField: 'ignored',
      showBriefing: 'not-a-boolean',
    });

    assert.equal(custom.sideViewMode, 'checklist');
    assert.equal(custom.paperSurface, 'archival');
    assert.equal(custom.fontScale, 'large');
    assert.equal(custom.columnWidth, 'wide');
    assert.equal(custom.showPosterBanner, false);
    assert.equal(custom.spoilerSafeMode, true);
    assert.equal(custom.showBriefing, true);
    assert.equal(countActiveGuideCustomizations(custom), 6);
  });

  await t.test('exposes distinct side view presets and wiki toggle metadata', () => {
    const ids = GUIDE_SIDE_VIEW_PRESETS.map((p) => p.id);
    assert.deepEqual(ids, ['split-wiki', 'focused', 'checklist']);
    assert.ok(GUIDE_CUSTOMIZABLE_OPTIONS.length >= 9);
    assert.ok(
      GUIDE_CUSTOMIZABLE_OPTIONS.some((opt) => opt.key === 'showWikiIntelPanel')
    );
  });

  await t.test('toggles bookmarks uniquely and cleans field notes', () => {
    const a = toggleMissionBookmark([], 'ch1-keys-parole-run');
    assert.deepEqual(a, ['ch1-keys-parole-run']);
    const b = toggleMissionBookmark(a, 'ch1-keys-parole-run');
    assert.deepEqual(b, []);

    const sanitized = sanitizeMissionBookmarks([
      'm1',
      'm1',
      '',
      42,
      'm2',
    ]);
    assert.deepEqual(sanitized, ['m1', 'm2']);

    const notes1 = updateMissionFieldNote({}, 'm1', 'Approach from south pier');
    assert.equal(notes1.m1, 'Approach from south pier');
    const notes2 = updateMissionFieldNote(notes1, 'm1', '   ');
    assert.equal(notes2.m1, undefined);

    const parsedNotes = sanitizeMissionNotes({
      m1: 'Keep bike in alley',
      m2: '   ',
      m3: 99,
    });
    assert.deepEqual(parsedNotes, { m1: 'Keep bike in alley' });
  });
});
