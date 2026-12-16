import assert from 'node:assert/strict';
import test from 'node:test';
import {
  computeRemainingLockSeconds,
  computeSpotlightCardPosition,
  createEmptyTutorialProgress,
  loadTutorialProgress,
  markTutorialStepsCompleted,
  resetTutorialProgress,
  saveTutorialProgress,
  selectRemainingTutorialSteps,
  selectStartupTutorialBatch,
  TUTORIAL_FEATURE_STEPS,
  type StorageLike,
} from './tutorialSpotlightLogic';

function makeMemoryStorage(): StorageLike {
  const map = new Map<string, string>();
  return {
    getItem: (key) => map.get(key) ?? null,
    setItem: (key, val) => {
      map.set(key, val);
    },
    removeItem: (key) => {
      map.delete(key);
    },
  };
}

test('selectStartupTutorialBatch picks 3 features on first load and remaining 3 on next load', () => {
  const storage = makeMemoryStorage();
  const p0 = loadTutorialProgress(storage);
  const batch1 = selectStartupTutorialBatch(p0, 3);
  assert.equal(batch1.length, 3);
  assert.deepEqual(
    batch1.map((s) => s.id),
    ['workspace-switcher', 'menu-dock-trigger', 'routes-panel-target']
  );

  const remainingAfterBatch1 = selectRemainingTutorialSteps(p0, batch1);
  assert.equal(remainingAfterBatch1.length, 3);
  assert.deepEqual(
    remainingAfterBatch1.map((s) => s.id),
    ['spotlight-controls', 'mission-tracker-target', 'local-preset-card']
  );

  const p1 = saveTutorialProgress(
    markTutorialStepsCompleted(p0, batch1.map((s) => s.id)),
    storage
  );
  assert.equal(p1.dismissedAll, false);

  const batch2 = selectStartupTutorialBatch(loadTutorialProgress(storage), 3);
  assert.equal(batch2.length, 3);
  assert.deepEqual(
    batch2.map((s) => s.id),
    ['spotlight-controls', 'mission-tracker-target', 'local-preset-card']
  );

  const p2 = saveTutorialProgress(
    markTutorialStepsCompleted(p1, batch2.map((s) => s.id)),
    storage
  );
  assert.equal(p2.dismissedAll, true);
  assert.equal(selectStartupTutorialBatch(p2, 3).length, 0);

  const reset = resetTutorialProgress(storage);
  assert.equal(selectStartupTutorialBatch(reset, 2).length, 2);
});

test('computeRemainingLockSeconds enforces ~3 second viewing delay before Next unlocks', () => {
  const entered = 10_000;
  assert.equal(computeRemainingLockSeconds(entered, 10_000, 3000), 3);
  assert.equal(computeRemainingLockSeconds(entered, 10_950, 3000), 3);
  assert.equal(computeRemainingLockSeconds(entered, 11_000, 3000), 2);
  assert.equal(computeRemainingLockSeconds(entered, 12_100, 3000), 1);
  assert.equal(computeRemainingLockSeconds(entered, 12_999, 3000), 1);
  assert.equal(computeRemainingLockSeconds(entered, 13_000, 3000), 0);
  assert.equal(computeRemainingLockSeconds(entered, 15_500, 3000), 0);
});

test('computeSpotlightCardPosition places floating card beside target without overlapping or clipping', () => {
  const vp = { width: 1280, height: 800 };
  const card = { width: 320, height: 210 };

  // Left drawer target -> should appear cleanly to the right
  const leftDrawerPos = computeSpotlightCardPosition(
    { top: 62, left: 12, width: 344, height: 700 },
    vp,
    card,
    'right'
  );
  assert.equal(leftDrawerPos.placement, 'right');
  assert.ok(leftDrawerPos.left >= 12 + 344 + 14);

  // Right drawer target -> should appear cleanly to the left
  const rightDrawerPos = computeSpotlightCardPosition(
    { top: 62, left: 960, width: 308, height: 700 },
    vp,
    card,
    'left'
  );
  assert.equal(rightDrawerPos.placement, 'left');
  assert.ok(rightDrawerPos.left + card.width <= 960);

  // Top bar target -> should appear cleanly below
  const topBarPos = computeSpotlightCardPosition(
    { top: 10, left: 160, width: 240, height: 38 },
    vp,
    card,
    'bottom'
  );
  assert.equal(topBarPos.placement, 'bottom');
  assert.ok(topBarPos.top >= 10 + 38 + 14);

  // Clean fallback when target missing
  const fallbackPos = computeSpotlightCardPosition(
    null,
    vp,
    card,
    'bottom'
  );
  assert.equal(fallbackPos.placement, 'center');
  assert.ok(fallbackPos.left >= 12);
  assert.ok(fallbackPos.top >= 12);
  assert.equal(TUTORIAL_FEATURE_STEPS.length, 6);
  assert.deepEqual(createEmptyTutorialProgress().completedStepIds, []);
});
