import assert from 'node:assert/strict';
import test from 'node:test';
import {
  clampSplitRatio,
  computeSplitBasisPercentages,
  DEFAULT_SPLIT_RATIO,
  MAX_SPLIT_RATIO,
  MIN_SPLIT_RATIO,
  resolveWorkspaceVisibility,
  stepSplitRatioByKey,
} from './splitWorkspaceLogic.ts';

test('clampSplitRatio constrains split divider within safe usable bounds', () => {
  assert.equal(clampSplitRatio(0.1), MIN_SPLIT_RATIO);
  assert.equal(clampSplitRatio(0.92), MAX_SPLIT_RATIO);
  assert.equal(clampSplitRatio(0.5), 0.5);
  assert.equal(clampSplitRatio(Number.NaN), DEFAULT_SPLIT_RATIO);
});

test('computeSplitBasisPercentages respects pane swap ordering', () => {
  const guideLeft = computeSplitBasisPercentages(0.4, 'guide-left');
  assert.equal(guideLeft.guidePercent, 40);
  assert.equal(guideLeft.mapPercent, 60);
  assert.equal(guideLeft.leftPercent, 40);
  assert.equal(guideLeft.rightPercent, 60);

  const mapLeft = computeSplitBasisPercentages(0.4, 'map-left');
  assert.equal(mapLeft.guidePercent, 40);
  assert.equal(mapLeft.mapPercent, 60);
  assert.equal(mapLeft.leftPercent, 60);
  assert.equal(mapLeft.rightPercent, 40);
});

test('stepSplitRatioByKey handles keyboard resizing cleanly for both pane orders', () => {
  const rightGuideLeft = stepSplitRatioByKey(0.5, 'ArrowRight', 'guide-left');
  assert.equal(rightGuideLeft, 0.54);

  const rightMapLeft = stepSplitRatioByKey(0.5, 'ArrowRight', 'map-left');
  assert.equal(rightMapLeft, 0.46);

  assert.equal(stepSplitRatioByKey(0.5, 'Enter', 'guide-left'), null);
});

test('resolveWorkspaceVisibility reports correct pane visibility across all 4 modes', () => {
  assert.deepEqual(resolveWorkspaceVisibility('map'), {
    showGuidePane: false,
    showMapPane: true,
    showCodexPane: false,
    isSplit: false,
  });
  assert.deepEqual(resolveWorkspaceVisibility('split'), {
    showGuidePane: true,
    showMapPane: true,
    showCodexPane: false,
    isSplit: true,
  });
  assert.deepEqual(resolveWorkspaceVisibility('guide'), {
    showGuidePane: true,
    showMapPane: false,
    showCodexPane: false,
    isSplit: false,
  });
  assert.deepEqual(resolveWorkspaceVisibility('codex'), {
    showGuidePane: false,
    showMapPane: false,
    showCodexPane: true,
    isSplit: false,
  });
});
