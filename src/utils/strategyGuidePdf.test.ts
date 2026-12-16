import test from 'node:test';
import assert from 'node:assert/strict';
import { LEONIDA_CODEX_ENTRIES } from '../data/leonidaCodexCatalog.ts';
import {
  DEFAULT_CODEX_PDF_OPTIONS,
  DEFAULT_GUIDE_PDF_OPTIONS,
  buildCodexPdfDocumentModel,
  buildGuidePdfDocumentModel,
  buildGuidePdfFilename,
  sanitizePdfText,
} from './strategyGuidePdf.ts';
import {
  GTA6_STORY_MISSIONS,
  createDefaultMissionProgress,
  evaluateMissionProgress,
} from './missionTrackerLogic.ts';

test('strategyGuidePdf — document builder, scopes, filenames & WinAnsi sanitization', async (t) => {
  const progressMap = createDefaultMissionProgress();

  await t.test('sanitizes typographic unicode into crisp PDF-safe text', () => {
    const cleaned = sanitizePdfText(
      'Ch 1 · Key Lento — “Coast” → $4,500… ★'
    );
    assert.equal(cleaned, 'Ch 1 | Key Lento - "Coast" -> $4,500...');
  });

  await t.test('builds single-mission PDF model with field notes and WikiGTAVI URL', () => {
    const target = GTA6_STORY_MISSIONS[2]; // M-03 Sunrise Strip Takedown
    const model = buildGuidePdfDocumentModel({
      missions: GTA6_STORY_MISSIONS,
      progressMap,
      activeChapter: 'all',
      chapterScope: 'upto',
      selectedMissionId: target.id,
      options: {
        ...DEFAULT_GUIDE_PDF_OPTIONS,
        scope: 'current',
        colorScheme: 'print-light',
      },
      notesByMission: {
        [target.id]: 'Park facing east in the service alley.',
      },
      generatedAt: new Date('2026-12-11T10:00:00.000Z'),
    });

    assert.equal(model.entries.length, 1);
    assert.equal(model.entries[0].mission.spec.id, target.id);
    assert.equal(
      model.entries[0].fieldNote,
      'Park facing east in the service alley.'
    );
    assert.ok(model.entries[0].safeWikiUrl.startsWith('https://www.wikigtavi.com/'));
    assert.equal(
      model.filename,
      'GTA-VI-Strategy-Guide-M-03-sunrise-strip-takedown.pdf'
    );
    assert.equal(model.generatedDisplay, '2026-12-11');
  });

  await t.test('builds chapter-only and full-campaign PDF models accurately', () => {
    const chapterOnly = buildGuidePdfDocumentModel({
      missions: GTA6_STORY_MISSIONS,
      progressMap,
      activeChapter: 2,
      chapterScope: 'only',
      selectedMissionId: 'ch2-gellhorn-yard-heist',
      options: {
        ...DEFAULT_GUIDE_PDF_OPTIONS,
        scope: 'chapter',
      },
    });
    assert.equal(chapterOnly.entries.length, 3);
    assert.deepEqual(chapterOnly.summary.chapters, [2]);
    assert.equal(
      chapterOnly.filename,
      'GTA-VI-Strategy-Guide-Chapter-2.pdf'
    );

    const campaign = buildGuidePdfDocumentModel({
      missions: GTA6_STORY_MISSIONS,
      progressMap,
      activeChapter: 2,
      chapterScope: 'only',
      selectedMissionId: 'ch2-gellhorn-yard-heist',
      options: {
        ...DEFAULT_GUIDE_PDF_OPTIONS,
        scope: 'campaign',
      },
    });
    assert.equal(campaign.entries.length, GTA6_STORY_MISSIONS.length);
    assert.deepEqual(campaign.summary.chapters, [1, 2, 3, 4, 5]);
    assert.equal(
      campaign.filename,
      'GTA-VI-Leonida-Complete-Strategy-Guide.pdf'
    );
  });

  await t.test('builds stable slugged filename for mission scope', () => {
    const evaluated = evaluateMissionProgress(GTA6_STORY_MISSIONS[0], []);
    assert.equal(
      buildGuidePdfFilename('current', 1, evaluated),
      'GTA-VI-Strategy-Guide-M-01-low-tide-parole.pdf'
    );
  });

  await t.test('builds Leonida Codex PDF dossier model across all 12 databases', () => {
    const weaponsOnly = LEONIDA_CODEX_ENTRIES.filter((e) => e.category === 'weapons');
    const codexModel = buildCodexPdfDocumentModel({
      allEntries: LEONIDA_CODEX_ENTRIES,
      filteredEntries: weaponsOnly,
      checkedSet: new Set(['wpn-1', 'char-lucia-caminos']),
      activeCategory: 'weapons',
      activePillar: 'arsenal',
      options: DEFAULT_CODEX_PDF_OPTIONS,
      generatedAt: new Date('2026-12-12T10:00:00.000Z'),
    });

    assert.equal(codexModel.categoryBreakdown.length, 12);
    assert.equal(codexModel.summary.totalCatalogEntries, 1359);
    assert.equal(codexModel.summary.totalChecked, 2);
    assert.equal(codexModel.filename, 'GTA-VI-Leonida-Codex-weapons.pdf');
    assert.equal(codexModel.entries.length, DEFAULT_CODEX_PDF_OPTIONS.maxDetailedEntries);
  });
});
