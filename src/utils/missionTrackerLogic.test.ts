import test from 'node:test';
import assert from 'node:assert/strict';
import {
  GTA6_STORY_MISSIONS,
  buildMissionTrackerState,
  buildMissionYoutubeUrl,
  createDefaultMissionProgress,
  evaluateMissionProgress,
  isMissionAllowedInChapter,
  toggleMissionComplete,
  toggleMissionObjective,
} from './missionTrackerLogic';

test('missionTrackerLogic — catalog, chapter sync, progress math & YouTube links', async (t) => {
  await t.test('covers all 5 Leonida chapters with valid objectives and HTTPS YouTube walkthrough URLs', () => {
    assert.equal(GTA6_STORY_MISSIONS.length, 15);
    const chapters = new Set(GTA6_STORY_MISSIONS.map((m) => m.chapter));
    assert.deepEqual([...chapters].sort(), [1, 2, 3, 4, 5]);

    for (const mission of GTA6_STORY_MISSIONS) {
      assert.ok(mission.objectives.length >= 3, `${mission.id} should have >= 3 objectives`);
      assert.ok(mission.summary.length > 20, `${mission.id} should include a clear summary`);
      const yt = buildMissionYoutubeUrl(mission);
      assert.ok(
        yt.startsWith('https://www.youtube.com/results?search_query='),
        `Invalid YouTube link for ${mission.id}: ${yt}`
      );
      const evaluated = evaluateMissionProgress(mission, []);
      assert.ok(
        evaluated.wikiUrl.startsWith('https://www.wikigtavi.com/missions'),
        `Invalid WikiGTAVI link for ${mission.id}: ${evaluated.wikiUrl}`
      );
    }
  });

  await t.test('syncs accurately with map chapter filter across all, upto, and only scopes', () => {
    const ch1 = GTA6_STORY_MISSIONS.find((m) => m.chapter === 1)!;
    const ch2 = GTA6_STORY_MISSIONS.find((m) => m.chapter === 2)!;
    const ch4 = GTA6_STORY_MISSIONS.find((m) => m.chapter === 4)!;

    assert.equal(isMissionAllowedInChapter(ch4, 'all', 'upto'), true);
    assert.equal(isMissionAllowedInChapter(ch1, 2, 'upto'), true);
    assert.equal(isMissionAllowedInChapter(ch2, 2, 'upto'), true);
    assert.equal(isMissionAllowedInChapter(ch4, 2, 'upto'), false);

    assert.equal(isMissionAllowedInChapter(ch1, 2, 'only'), false);
    assert.equal(isMissionAllowedInChapter(ch2, 2, 'only'), true);
    assert.equal(isMissionAllowedInChapter(ch4, 2, 'only'), false);

    const onlyCh2 = buildMissionTrackerState(
      GTA6_STORY_MISSIONS,
      {},
      2,
      'only',
      'all'
    );
    assert.equal(onlyCh2.summary.totalMissions, 3);
    assert.ok(onlyCh2.allInChapter.every((m) => m.spec.chapter === 2));
  });

  await t.test('computes per-mission and aggregate progress percentages and partitions active vs completed', () => {
    const defaults = createDefaultMissionProgress();
    const ch1View = buildMissionTrackerState(
      GTA6_STORY_MISSIONS,
      defaults,
      1,
      'only',
      'all'
    );

    assert.equal(ch1View.summary.totalMissions, 3);
    assert.equal(ch1View.summary.completedMissions, 2);
    assert.equal(ch1View.summary.activeMissions, 1);
    // 8 of 9 objectives done in Chapter 1 -> 89%
    assert.equal(ch1View.summary.overallProgressPercent, 89);

    const partialMission = ch1View.activeList[0];
    assert.equal(partialMission.spec.id, 'ch1-highway-pawn-score');
    assert.equal(partialMission.progressPercent, 67);
    assert.equal(partialMission.isCompleted, false);

    // Complete final objective -> moves to completedList at 100%
    const completedMap = toggleMissionObjective(
      defaults,
      partialMission.spec,
      'ch1-m3-o3'
    );
    const updatedCh1 = buildMissionTrackerState(
      GTA6_STORY_MISSIONS,
      completedMap,
      1,
      'only',
      'all'
    );
    assert.equal(updatedCh1.summary.completedMissions, 3);
    assert.equal(updatedCh1.summary.activeMissions, 0);
    assert.equal(updatedCh1.summary.overallProgressPercent, 100);
  });

  await t.test('toggles entire mission completion and filters by status and search text', () => {
    const ch2Mission = GTA6_STORY_MISSIONS.find((m) => m.chapter === 2)!;
    const marked = toggleMissionComplete({}, ch2Mission);
    const evaluatedDone = evaluateMissionProgress(ch2Mission, marked[ch2Mission.id]);
    assert.equal(evaluatedDone.isCompleted, true);
    assert.equal(evaluatedDone.progressPercent, 100);

    const completedOnly = buildMissionTrackerState(
      GTA6_STORY_MISSIONS,
      marked,
      2,
      'only',
      'completed',
      'container'
    );
    assert.equal(completedOnly.filtered.length, 1);
    assert.equal(completedOnly.filtered[0].spec.id, ch2Mission.id);

    const unmarked = toggleMissionComplete(marked, ch2Mission);
    const evaluatedReset = evaluateMissionProgress(ch2Mission, unmarked[ch2Mission.id]);
    assert.equal(evaluatedReset.isCompleted, false);
    assert.equal(evaluatedReset.progressPercent, 0);
  });
});
